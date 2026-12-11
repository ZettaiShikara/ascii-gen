import { app, safeStorage, shell } from 'electron';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';

const API_KEY_FILE = 'pixabay-api-key.enc';
const CACHE_FILE = 'pixabay-search-cache.json';
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const CACHE_ENTRY_LIMIT = 50;
const SEARCH_PAGE_SIZE = 20;
const MAX_IMAGE_BYTES = 15 * 1024 * 1024;

export type PixabayOrientation = 'all' | 'horizontal' | 'vertical';
export type PixabayImageType = 'photo' | 'illustration' | 'all';

export interface PixabayPhotoResult {
  id: number;
  pageUrl: string;
  previewUrl: string;
  user: string;
  tags: string;
  width: number;
  height: number;
}

export interface PixabaySearchResult {
  total: number;
  photos: PixabayPhotoResult[];
}

export interface PixabayImagePayload {
  name: string;
  mimeType: string;
  bytes: Uint8Array;
}

interface CachedPhoto extends PixabayPhotoResult {
  downloadUrl: string;
}

interface SearchCacheEntry {
  fetchedAt: number;
  result: PixabaySearchResult;
  downloadUrls: Record<string, string>;
}

interface SearchCacheFile {
  version: 1;
  entries: Record<string, SearchCacheEntry>;
}

interface PixabayApiHit {
  id?: unknown;
  pageURL?: unknown;
  previewURL?: unknown;
  webformatURL?: unknown;
  user?: unknown;
  tags?: unknown;
  imageWidth?: unknown;
  imageHeight?: unknown;
}

interface PixabayApiResponse {
  total?: unknown;
  totalHits?: unknown;
  hits?: unknown;
}

const downloadUrlsById = new Map<number, string>();

function userDataFile(name: string): string {
  return path.join(app.getPath('userData'), name);
}

function isValidApiKey(value: string): boolean {
  return /^[A-Za-z0-9_-]{16,128}$/.test(value);
}

export async function getPixabayApiKeyStatus(): Promise<{ configured: boolean }> {
  try {
    await fs.access(userDataFile(API_KEY_FILE));
    return { configured: true };
  } catch {
    return { configured: false };
  }
}

export async function savePixabayApiKey(rawKey: string): Promise<void> {
  const key = rawKey.trim();
  if (!isValidApiKey(key)) {
    throw new Error('That Pixabay API key does not look valid.');
  }
  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error('Windows secure storage is not ready. Restart ASCII Gen and try again.');
  }

  const directory = app.getPath('userData');
  await fs.mkdir(directory, { recursive: true });
  const encrypted = safeStorage.encryptString(key);
  await fs.writeFile(userDataFile(API_KEY_FILE), encrypted);
}

export async function clearPixabayApiKey(): Promise<void> {
  try {
    await fs.unlink(userDataFile(API_KEY_FILE));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
  downloadUrlsById.clear();
}

async function loadPixabayApiKey(): Promise<string> {
  let encrypted: Buffer;
  try {
    encrypted = await fs.readFile(userDataFile(API_KEY_FILE));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      throw new Error('Add your Pixabay API key before searching.');
    }
    throw error;
  }
  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error('Windows secure storage is unavailable. Restart ASCII Gen and try again.');
  }
  try {
    const key = safeStorage.decryptString(encrypted);
    if (!isValidApiKey(key)) throw new Error('Stored key is invalid.');
    return key;
  } catch {
    throw new Error('Could not read the saved Pixabay key. Remove it and save it again.');
  }
}

function cacheKey(
  query: string,
  orientation: PixabayOrientation,
  imageType: PixabayImageType,
): string {
  return JSON.stringify([query.toLocaleLowerCase(), orientation, imageType, 'en', SEARCH_PAGE_SIZE]);
}

async function readSearchCache(): Promise<SearchCacheFile> {
  try {
    const contents = await fs.readFile(userDataFile(CACHE_FILE), 'utf8');
    if (contents.length > 5 * 1024 * 1024) return { version: 1, entries: {} };
    const parsed: unknown = JSON.parse(contents);
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      (parsed as SearchCacheFile).version !== 1 ||
      !(parsed as SearchCacheFile).entries ||
      typeof (parsed as SearchCacheFile).entries !== 'object'
    ) {
      return { version: 1, entries: {} };
    }
    const rawEntries = (parsed as SearchCacheFile).entries as Record<string, unknown>;
    const entries = Object.fromEntries(
      Object.entries(rawEntries)
        .map(([key, value]) => [key, sanitizeCacheEntry(value)] as const)
        .filter((entry): entry is readonly [string, SearchCacheEntry] => entry[1] !== null),
    );
    return { version: 1, entries };
  } catch {
    return { version: 1, entries: {} };
  }
}

function sanitizeCacheEntry(value: unknown): SearchCacheEntry | null {
  if (!value || typeof value !== 'object') return null;
  const entry = value as Partial<SearchCacheEntry>;
  if (
    typeof entry.fetchedAt !== 'number' ||
    !Number.isFinite(entry.fetchedAt) ||
    !entry.result ||
    typeof entry.result !== 'object' ||
    typeof entry.result.total !== 'number' ||
    !Number.isFinite(entry.result.total) ||
    !Array.isArray(entry.result.photos) ||
    entry.result.photos.length > SEARCH_PAGE_SIZE ||
    !entry.downloadUrls ||
    typeof entry.downloadUrls !== 'object'
  ) {
    return null;
  }

  const photos: PixabayPhotoResult[] = [];
  const downloadUrls: Record<string, string> = {};
  for (const rawPhoto of entry.result.photos) {
    if (!rawPhoto || typeof rawPhoto !== 'object') return null;
    const photo = rawPhoto as PixabayPhotoResult;
    const id = Number.isSafeInteger(photo.id) && photo.id > 0 ? photo.id : 0;
    const downloadUrl = (entry.downloadUrls as Record<string, unknown>)[String(id)];
    if (
      !id ||
      !isHttpsPixabayUrl(photo.pageUrl, 'pixabay.com', '/') ||
      !isPixabayPreviewUrl(photo.previewUrl) ||
      !isPixabayDownloadUrl(downloadUrl) ||
      typeof photo.user !== 'string' ||
      typeof photo.tags !== 'string' ||
      typeof photo.width !== 'number' ||
      !Number.isFinite(photo.width) ||
      typeof photo.height !== 'number' ||
      !Number.isFinite(photo.height)
    ) {
      return null;
    }
    photos.push({
      id,
      pageUrl: photo.pageUrl,
      previewUrl: photo.previewUrl,
      user: boundedText(photo.user, 100),
      tags: boundedText(photo.tags, 240),
      width: Math.max(0, Math.min(100_000, photo.width)),
      height: Math.max(0, Math.min(100_000, photo.height)),
    });
    downloadUrls[String(id)] = downloadUrl;
  }

  return {
    fetchedAt: entry.fetchedAt,
    result: { total: Math.max(0, entry.result.total), photos },
    downloadUrls,
  };
}

async function writeSearchCache(cache: SearchCacheFile): Promise<void> {
  const directory = app.getPath('userData');
  await fs.mkdir(directory, { recursive: true });
  const tempFile = userDataFile(`${CACHE_FILE}.${process.pid}.tmp`);
  await fs.writeFile(tempFile, JSON.stringify(cache), 'utf8');
  await fs.rename(tempFile, userDataFile(CACHE_FILE));
}

function isHttpsPixabayUrl(value: unknown, host: string, pathPrefix: string): value is string {
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value);
    return (
      url.protocol === 'https:' &&
      url.hostname === host &&
      !url.port &&
      !url.username &&
      !url.password &&
      url.pathname.startsWith(pathPrefix) &&
      !url.hash
    );
  } catch {
    return false;
  }
}

function isPixabayDownloadUrl(value: unknown): value is string {
  return (
    isHttpsPixabayUrl(value, 'pixabay.com', '/get/') ||
    (isHttpsPixabayUrl(value, 'cdn.pixabay.com', '/') &&
      /\.(?:jpe?g|png|webp)$/i.test(new URL(value).pathname))
  );
}

function isPixabayPreviewUrl(value: unknown): value is string {
  return (
    isHttpsPixabayUrl(value, 'cdn.pixabay.com', '/') &&
    /\.(?:jpe?g|png|webp)$/i.test(new URL(value).pathname)
  );
}

function boundedText(value: unknown, maxLength: number): string {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

function sanitizeHit(hit: PixabayApiHit): CachedPhoto | null {
  const id = typeof hit.id === 'number' && Number.isSafeInteger(hit.id) && hit.id > 0 ? hit.id : 0;
  if (
    !id ||
    !isHttpsPixabayUrl(hit.pageURL, 'pixabay.com', '/') ||
    !isPixabayPreviewUrl(hit.previewURL) ||
    !isPixabayDownloadUrl(hit.webformatURL)
  ) {
    return null;
  }
  return {
    id,
    pageUrl: hit.pageURL,
    previewUrl: hit.previewURL,
    downloadUrl: hit.webformatURL,
    user: boundedText(hit.user, 100) || 'Pixabay contributor',
    tags: boundedText(hit.tags, 240),
    width: typeof hit.imageWidth === 'number' ? Math.max(0, Math.min(100_000, hit.imageWidth)) : 0,
    height: typeof hit.imageHeight === 'number' ? Math.max(0, Math.min(100_000, hit.imageHeight)) : 0,
  };
}

function publicPhoto(photo: CachedPhoto): PixabayPhotoResult {
  return {
    id: photo.id,
    pageUrl: photo.pageUrl,
    previewUrl: photo.previewUrl,
    user: photo.user,
    tags: photo.tags,
    width: photo.width,
    height: photo.height,
  };
}

function rememberDownloadUrls(photos: CachedPhoto[]): void {
  for (const [id] of downloadUrlsById) {
    if (!photos.some((photo) => photo.id === id)) downloadUrlsById.delete(id);
  }
  photos.forEach((photo) => downloadUrlsById.set(photo.id, photo.downloadUrl));
}

export async function searchPixabayPhotos(
  rawQuery: string,
  orientationValue: string,
  imageTypeValue: string,
): Promise<PixabaySearchResult> {
  const query = rawQuery.trim().slice(0, 100);
  if (!query) throw new Error('Enter something to search for.');
  const orientation: PixabayOrientation =
    orientationValue === 'horizontal' || orientationValue === 'vertical'
      ? orientationValue
      : 'all';
  const imageType: PixabayImageType =
    imageTypeValue === 'illustration' || imageTypeValue === 'all'
      ? imageTypeValue
      : 'photo';
  const key = cacheKey(query, orientation, imageType);
  const cache = await readSearchCache();
  const cached = cache.entries[key];
  const now = Date.now();
  if (cached && now - cached.fetchedAt < CACHE_TTL_MS) {
    const photos = cached.result.photos.map((photo) => ({
      ...photo,
      downloadUrl: cached.downloadUrls[String(photo.id)] ?? '',
    }));
    rememberDownloadUrls(photos.filter((photo) => photo.downloadUrl));
    return cached.result;
  }

  const apiKey = await loadPixabayApiKey();
  const url = new URL('https://pixabay.com/api/');
  url.searchParams.set('key', apiKey);
  url.searchParams.set('q', query);
  url.searchParams.set('lang', 'en');
  url.searchParams.set('image_type', imageType);
  url.searchParams.set('orientation', orientation);
  url.searchParams.set('safesearch', 'true');
  url.searchParams.set('per_page', String(SEARCH_PAGE_SIZE));

  let response: Response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  } catch {
    throw new Error('Pixabay could not be reached. Check your internet connection and try again.');
  }
  if (response.status === 400 || response.status === 401 || response.status === 403) {
    throw new Error('Pixabay rejected that API key. Check it in the Online Photos panel.');
  }
  if (response.status === 429) {
    throw new Error('Pixabay search limit reached. Try again in a little while.');
  }
  if (!response.ok) throw new Error(`Pixabay search failed (HTTP ${response.status}).`);

  let payload: PixabayApiResponse;
  try {
    const body = await response.text();
    if (body.length > 2 * 1024 * 1024) throw new Error('Response too large.');
    payload = JSON.parse(body) as PixabayApiResponse;
  } catch {
    throw new Error('Pixabay returned an unreadable search response.');
  }
  const hits = Array.isArray(payload.hits) ? (payload.hits as PixabayApiHit[]) : [];
  const photos = hits.map(sanitizeHit).filter((photo): photo is CachedPhoto => photo !== null);
  const result: PixabaySearchResult = {
    total: typeof payload.total === 'number' ? Math.max(0, payload.total) : photos.length,
    photos: photos.map(publicPhoto),
  };
  rememberDownloadUrls(photos);

  const freshEntries = Object.fromEntries(
    Object.entries(cache.entries)
      .filter(([, entry]) => now - entry.fetchedAt < CACHE_TTL_MS)
      .sort((a, b) => b[1].fetchedAt - a[1].fetchedAt)
      .slice(0, CACHE_ENTRY_LIMIT - 1),
  );
  freshEntries[key] = {
    fetchedAt: now,
    result,
    downloadUrls: Object.fromEntries(photos.map((photo) => [String(photo.id), photo.downloadUrl])),
  };
  await writeSearchCache({ version: 1, entries: freshEntries });
  return result;
}

async function readLimitedBody(response: Response, maxBytes: number): Promise<Uint8Array> {
  const contentLength = Number(response.headers.get('content-length'));
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    throw new Error('This image is too large to import (15 MB max).');
  }
  if (!response.body) throw new Error('Pixabay returned an empty image.');
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new Error('This image is too large to import (15 MB max).');
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

export async function downloadPixabayPhoto(photoId: number): Promise<PixabayImagePayload> {
  if (!Number.isSafeInteger(photoId) || photoId <= 0) throw new Error('Invalid Pixabay photo.');
  const imageUrl = downloadUrlsById.get(photoId);
  if (!imageUrl || !isPixabayDownloadUrl(imageUrl)) {
    throw new Error('Search for this photo again before importing it.');
  }

  let url = new URL(imageUrl);
  let response: Response | null = null;
  for (let redirects = 0; redirects <= 2; redirects++) {
    try {
      response = await fetch(url, {
        redirect: 'manual',
        signal: AbortSignal.timeout(20_000),
      });
    } catch {
      throw new Error('Could not download that Pixabay photo. Try another result.');
    }
    if (response.status < 300 || response.status >= 400) break;
    const location = response.headers.get('location');
    if (!location || redirects === 2) throw new Error('Pixabay photo link could not be followed.');
    url = new URL(location, url);
    if (!isPixabayDownloadUrl(url.toString())) {
      throw new Error('Pixabay returned an unexpected photo link.');
    }
  }
  if (!response) throw new Error('Pixabay returned an empty image response.');
  if (!response.ok) throw new Error(`Photo download failed (HTTP ${response.status}).`);
  const mimeType = response.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase();
  const extension = mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg';
  if (!mimeType || !['image/jpeg', 'image/png', 'image/webp'].includes(mimeType)) {
    throw new Error('Pixabay returned an unsupported image format.');
  }
  const bytes = await readLimitedBody(response, MAX_IMAGE_BYTES);
  return { name: `pixabay-${photoId}.${extension}`, mimeType, bytes };
}

export async function openPixabayPage(value: string): Promise<void> {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error('Invalid Pixabay link.');
  }
  if (url.protocol !== 'https:' || url.hostname !== 'pixabay.com' || url.port || url.username || url.password) {
    throw new Error('Only official Pixabay pages can be opened from ASCII Gen.');
  }
  await shell.openExternal(url.toString());
}
