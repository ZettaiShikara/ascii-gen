export type OnlineMediaProvider = 'wikimedia' | 'nasa' | 'artic' | 'met' | 'cleveland' | 'openverse';

export interface OnlineMediaPhoto {
  id: string;
  pageUrl: string;
  previewUrl: string;
  user: string;
  tags: string;
  license: string;
}

export interface OnlineMediaSearchResult {
  total: number;
  photos: OnlineMediaPhoto[];
}

export interface OnlineMediaImage {
  name: string;
  mimeType: string;
  bytes: Uint8Array;
}

interface DownloadEntry {
  url: string;
  name: string;
  host: string;
}

const MAX_RESPONSE_BYTES = 5 * 1024 * 1024;
const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
const RESULT_LIMIT = 20;
const downloads = new Map<string, DownloadEntry>();

const API_HOSTS: Record<OnlineMediaProvider, string> = {
  wikimedia: 'commons.wikimedia.org',
  nasa: 'images-api.nasa.gov',
  artic: 'api.artic.edu',
  met: 'collectionapi.metmuseum.org',
  cleveland: 'openaccess-api.clevelandart.org',
  openverse: 'api.openverse.org',
};

const PAGE_HOSTS: Record<OnlineMediaProvider, string> = {
  wikimedia: 'commons.wikimedia.org',
  nasa: 'images.nasa.gov',
  artic: 'www.artic.edu',
  met: 'www.metmuseum.org',
  cleveland: 'clevelandart.org',
  openverse: 'api.openverse.org',
};

function safeText(value: unknown, fallback: string, limit = 180): string {
  if (typeof value !== 'string') return fallback;
  return value.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, limit) || fallback;
}

function checkedUrl(raw: unknown, host: string): string | null {
  if (typeof raw !== 'string') return null;
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' && url.hostname === host && !url.port && !url.username && !url.password
      ? url.href
      : null;
  } catch {
    return null;
  }
}

function checkedExternalHttpsUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' && !url.port && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

async function fetchJson<T>(rawUrl: string, host: string, userAgent = 'ASCII-Gen/2.x'): Promise<T> {
  const url = checkedUrl(rawUrl, host);
  if (!url) throw new Error('Online media service returned an unexpected address.');
  const response = await fetch(url, {
    headers: { 'User-Agent': userAgent, Accept: 'application/json' },
    signal: AbortSignal.timeout(15_000),
  }).catch(() => {
    throw new Error('Online media service could not be reached. Check your internet connection.');
  });
  if (checkedUrl(response.url, host) === null) throw new Error('Online media service redirected to an unexpected address.');
  if (!response.ok) throw new Error(`Online media search failed (HTTP ${response.status}).`);
  const body = await readLimitedText(response, MAX_RESPONSE_BYTES);
  try {
    return JSON.parse(body) as T;
  } catch {
    throw new Error('Online media service returned an unreadable response.');
  }
}

function remember(
  provider: OnlineMediaProvider,
  photos: OnlineMediaPhoto[],
  host: string,
  downloadUrlFor: (photo: OnlineMediaPhoto) => string = (photo) => photo.previewUrl,
): OnlineMediaPhoto[] {
  for (const key of downloads.keys()) {
    if (key.startsWith(`${provider}:`)) downloads.delete(key);
  }
  for (const photo of photos) {
    const url = checkedUrl(photo.previewUrl, host);
    const downloadUrl = checkedUrl(downloadUrlFor(photo), host);
    const pageUrl = provider === 'openverse'
      ? checkedExternalHttpsUrl(photo.pageUrl)
      : checkedUrl(photo.pageUrl, PAGE_HOSTS[provider]);
    if (!url || !downloadUrl || !pageUrl || !photo.id) continue;
    photo.previewUrl = url;
    photo.pageUrl = pageUrl;
    downloads.set(`${provider}:${photo.id}`, {
      url: downloadUrl,
      name: `${provider}-${photo.id}.jpg`,
      host,
    });
  }
  return photos.filter((photo) => downloads.has(`${provider}:${photo.id}`)).slice(0, RESULT_LIMIT);
}

async function searchWikimedia(query: string): Promise<OnlineMediaSearchResult> {
  const url = new URL('https://commons.wikimedia.org/w/api.php');
  url.search = new URLSearchParams({
    action: 'query',
    format: 'json',
    formatversion: '2',
    generator: 'search',
    gsrnamespace: '6',
    gsrsearch: `${query} filetype:bitmap`,
    gsrlimit: String(RESULT_LIMIT),
    prop: 'imageinfo',
    iiprop: 'url|extmetadata',
    iiurlwidth: '600',
  }).toString();
  const payload = await fetchJson<{
    query?: { pages?: Array<{ pageid?: number; title?: string; imageinfo?: Array<{ thumburl?: string; url?: string; extmetadata?: Record<string, { value?: string }> }> }> };
  }>(url.href, API_HOSTS.wikimedia, 'ASCII-Gen/2.x (desktop media search)');
  const pages = payload.query?.pages ?? [];
  const photos: OnlineMediaPhoto[] = [];
  for (const page of pages) {
    const image = page.imageinfo?.[0];
    const fileTitle = safeText(page.title, 'Wikimedia Commons image');
    const license = safeText(image?.extmetadata?.LicenseShortName?.value, 'Check file page for license', 100);
    const artist = safeText(image?.extmetadata?.Artist?.value, 'Commons contributor', 100);
    const name = fileTitle.replace(/^File:/i, '');
    if (!page.pageid || !image?.thumburl) continue;
    photos.push({
      id: String(page.pageid),
      pageUrl: `https://commons.wikimedia.org/wiki/${encodeURIComponent(fileTitle.replace(/ /g, '_'))}`,
      previewUrl: image.thumburl,
      user: artist,
      tags: name,
      license,
    });
  }
  return { total: photos.length, photos: remember('wikimedia', photos, 'upload.wikimedia.org') };
}

async function searchNasa(query: string): Promise<OnlineMediaSearchResult> {
  const url = new URL('https://images-api.nasa.gov/search');
  url.search = new URLSearchParams({ q: query, media_type: 'image', page_size: String(RESULT_LIMIT) }).toString();
  const payload = await fetchJson<{
    collection?: { metadata?: { total_hits?: number }; items?: Array<{ data?: Array<{ nasa_id?: string; title?: string; center?: string; photographer?: string; media_type?: string }>; links?: Array<{ href?: string }> }> };
  }>(url.href, API_HOSTS.nasa);
  const items = payload.collection?.items ?? [];
  const photos: OnlineMediaPhoto[] = [];
  for (const item of items) {
    const data = item.data?.[0];
    const nasaId = safeText(data?.nasa_id, '', 100);
    const previewUrl = item.links?.find((link) => typeof link.href === 'string')?.href;
    if (!nasaId || data?.media_type !== 'image' || !previewUrl) continue;
    photos.push({
      id: nasaId,
      pageUrl: `https://images.nasa.gov/details/${encodeURIComponent(nasaId)}`,
      previewUrl,
      user: safeText(data.photographer || data.center, 'NASA Image and Video Library', 100),
      tags: safeText(data.title, 'NASA image'),
      license: 'NASA Library · check item rights',
    });
  }
  return {
    total: Math.max(0, payload.collection?.metadata?.total_hits ?? photos.length),
    photos: remember('nasa', photos, 'images-assets.nasa.gov'),
  };
}

async function searchArtInstitute(query: string): Promise<OnlineMediaSearchResult> {
  const url = new URL('https://api.artic.edu/api/v1/artworks/search');
  url.search = new URLSearchParams({
    q: query,
    size: String(RESULT_LIMIT),
    fields: 'id,title,image_id,artist_title,is_public_domain',
    'query[term][is_public_domain]': 'true',
  }).toString();
  const payload = await fetchJson<{
    pagination?: { total?: number };
    data?: Array<{ id?: number; title?: string; image_id?: string; artist_title?: string; is_public_domain?: boolean }>;
  }>(url.href, API_HOSTS.artic);
  const photos = (payload.data ?? []).flatMap((item) => {
    if (!item.id || !item.image_id || item.is_public_domain !== true) return [];
    const imageId = encodeURIComponent(item.image_id);
    return [{
      id: String(item.id),
      pageUrl: `https://www.artic.edu/artworks/${item.id}`,
      previewUrl: `https://www.artic.edu/iiif/2/${imageId}/full/843,/0/default.jpg`,
      user: safeText(item.artist_title, 'Unknown artist'),
      tags: safeText(item.title, 'Art Institute of Chicago artwork'),
      license: 'Public Domain (Art Institute of Chicago)',
    }];
  });
  return { total: Math.max(0, payload.pagination?.total ?? photos.length), photos: remember('artic', photos, 'www.artic.edu') };
}

async function searchMet(query: string): Promise<OnlineMediaSearchResult> {
  const searchUrl = new URL('https://collectionapi.metmuseum.org/public/collection/v1.1/search');
  searchUrl.search = new URLSearchParams({ q: query, hasImages: 'true', limit: String(RESULT_LIMIT), offset: '0' }).toString();
  const search = await fetchJson<{ total?: number; objectIDs?: number[] }>(searchUrl.href, API_HOSTS.met);
  const objectIds = (search.objectIDs ?? []).slice(0, RESULT_LIMIT).filter(Number.isSafeInteger);
  const details = await Promise.all(objectIds.map(async (id) => {
    try {
      const payload = await fetchJson<{
        objectID?: number; title?: string; artistDisplayName?: string; primaryImageSmall?: string;
        objectURL?: string; isPublicDomain?: boolean;
      }>(`https://collectionapi.metmuseum.org/public/collection/v1/objects/${id}`, API_HOSTS.met);
      if (!payload.isPublicDomain || !payload.primaryImageSmall || !payload.objectID) return null;
      return {
        id: String(payload.objectID),
        pageUrl: payload.objectURL || `https://www.metmuseum.org/art/collection/search/${payload.objectID}`,
        previewUrl: payload.primaryImageSmall,
        user: safeText(payload.artistDisplayName, 'Unknown artist'),
        tags: safeText(payload.title, 'Met collection artwork'),
        license: 'Open Access · Public Domain (CC0)',
      } satisfies OnlineMediaPhoto;
    } catch {
      return null;
    }
  }));
  const photos = details.filter((photo): photo is OnlineMediaPhoto => photo !== null);
  return { total: Math.max(0, search.total ?? photos.length), photos: remember('met', photos, 'images.metmuseum.org') };
}

async function searchCleveland(query: string): Promise<OnlineMediaSearchResult> {
  const url = new URL('https://openaccess-api.clevelandart.org/api/artworks/');
  url.search = new URLSearchParams({ q: query, has_image: '1', cc0: '', limit: String(RESULT_LIMIT) }).toString();
  const payload = await fetchJson<{
    info?: { total?: number };
    data?: Array<{
      id?: number;
      title?: string;
      url?: string;
      share_license_status?: string;
      creators?: Array<{ description?: string }>;
      images?: { web?: { url?: string } };
    }>;
  }>(url.href, API_HOSTS.cleveland);
  const photos = (payload.data ?? []).flatMap((item) => {
    if (!item.id || item.share_license_status !== 'CC0' || !item.images?.web?.url) return [];
    const artists = item.creators?.map((creator) => creator.description).filter(Boolean).join(', ');
    return [{
      id: String(item.id),
      pageUrl: safeText(item.url, `https://clevelandart.org/art/${item.id}`, 500),
      previewUrl: item.images.web.url,
      user: safeText(artists, 'Cleveland Museum of Art'),
      tags: safeText(item.title, 'Cleveland Museum of Art artwork'),
      license: 'CC0 · Public Domain',
    }];
  });
  return {
    total: Math.max(0, payload.info?.total ?? photos.length),
    photos: remember('cleveland', photos, 'openaccess-cdn.clevelandart.org'),
  };
}

async function searchOpenverse(query: string): Promise<OnlineMediaSearchResult> {
  const url = new URL('https://api.openverse.org/v1/images/');
  url.search = new URLSearchParams({ q: query, page_size: String(RESULT_LIMIT), mature: 'false' }).toString();
  const payload = await fetchJson<{
    result_count?: number;
    results?: Array<{
      id?: string;
      foreign_landing_url?: string;
      title?: string;
      creator?: string;
      license?: string;
      license_version?: string;
    }>;
  }>(url.href, API_HOSTS.openverse);
  const photos = (payload.results ?? []).flatMap((item) => {
    const id = safeText(item.id, '', 50);
    if (!/^[\da-f-]{36}$/i.test(id) || !item.foreign_landing_url) return [];
    const version = item.license_version ? ` ${safeText(item.license_version, '', 20)}` : '';
    return [{
      id,
      pageUrl: item.foreign_landing_url,
      previewUrl: `https://api.openverse.org/v1/images/${id}/thumb/`,
      user: safeText(item.creator, 'Creator not listed'),
      tags: safeText(item.title, 'Openverse image'),
      license: `${safeText(item.license, 'License varies', 30).toUpperCase()}${version} · see source page`,
    } satisfies OnlineMediaPhoto];
  });
  return {
    total: Math.max(0, payload.result_count ?? photos.length),
    photos: remember('openverse', photos, API_HOSTS.openverse, (photo) => `${photo.previewUrl}?full_size=true`),
  };
}

export async function searchOnlineMedia(
  provider: OnlineMediaProvider,
  rawQuery: string,
): Promise<OnlineMediaSearchResult> {
  const query = rawQuery.trim().slice(0, 100);
  if (!query) throw new Error('Enter something to search for.');
  switch (provider) {
    case 'wikimedia': return searchWikimedia(query);
    case 'nasa': return searchNasa(query);
    case 'artic': return searchArtInstitute(query);
    case 'met': return searchMet(query);
    case 'cleveland': return searchCleveland(query);
    case 'openverse': return searchOpenverse(query);
  }
}

async function readLimitedImage(response: Response): Promise<Uint8Array> {
  const contentLength = Number(response.headers.get('content-length'));
  if (Number.isFinite(contentLength) && contentLength > MAX_IMAGE_BYTES) {
    throw new Error('This image is too large to import (15 MB max).');
  }
  if (!response.body) throw new Error('Image service returned an empty image.');
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_IMAGE_BYTES) {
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

async function readLimitedText(response: Response, maxBytes: number): Promise<string> {
  const contentLength = Number(response.headers.get('content-length'));
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    await response.body?.cancel();
    throw new Error('Online media response was too large.');
  }
  if (!response.body) throw new Error('Online media service returned an empty response.');
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let total = 0;
  let text = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new Error('Online media response was too large.');
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
  } finally {
    reader.releaseLock();
  }
  return text;
}

async function fetchImage(url: string, host: string): Promise<Response> {
  let currentUrl = url;
  for (let redirects = 0; redirects <= 3; redirects += 1) {
    const response = await fetch(currentUrl, {
      redirect: 'manual',
      signal: AbortSignal.timeout(20_000),
    }).catch(() => {
      throw new Error('Could not download that image. Try again.');
    });
    if (response.status < 300 || response.status >= 400) {
      if (checkedUrl(response.url, host) === null) throw new Error('Image service redirected to an unexpected address.');
      return response;
    }
    const location = response.headers.get('location');
    if (!location || redirects === 3) throw new Error('Image service redirect could not be followed.');
    currentUrl = checkedUrl(new URL(location, currentUrl).href, host) ?? '';
    if (!currentUrl) throw new Error('Image service redirected to an unexpected address.');
  }
  throw new Error('Image service redirect could not be followed.');
}

function detectImageMime(bytes: Uint8Array): string | null {
  if (bytes.length >= 8 && bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71) return 'image/png';
  if (bytes.length >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return 'image/jpeg';
  if (bytes.length >= 6 && new TextDecoder().decode(bytes.subarray(0, 6)).startsWith('GIF8')) return 'image/gif';
  if (bytes.length >= 12 && new TextDecoder().decode(bytes.subarray(0, 4)) === 'RIFF' && new TextDecoder().decode(bytes.subarray(8, 12)) === 'WEBP') return 'image/webp';
  return null;
}

export async function downloadOnlineMedia(provider: OnlineMediaProvider, id: string): Promise<OnlineMediaImage> {
  if (id.length > 200) throw new Error('Invalid online image.');
  const entry = downloads.get(`${provider}:${id}`);
  if (!entry) throw new Error('Search for this image again before importing it.');
  const url = checkedUrl(entry.url, entry.host);
  if (!url) throw new Error('Image service returned an unexpected image address.');
  const response = await fetchImage(url, entry.host);
  if (!response.ok) throw new Error(`Image download failed (HTTP ${response.status}).`);
  const bytes = await readLimitedImage(response);
  const mimeType = detectImageMime(bytes);
  if (!mimeType) throw new Error('Image service returned an unsupported image format.');
  const extension = mimeType === 'image/jpeg' ? 'jpg' : mimeType.slice('image/'.length);
  return { name: `${entry.name.replace(/\.jpg$/, '')}.${extension}`, mimeType, bytes };
}

export async function openOnlineMediaPage(provider: OnlineMediaProvider, rawUrl: string): Promise<string> {
  const url = provider === 'openverse'
    ? checkedExternalHttpsUrl(rawUrl)
    : checkedUrl(rawUrl, PAGE_HOSTS[provider]);
  if (!url) throw new Error('Only official pages for this media source can be opened.');
  return url;
}
