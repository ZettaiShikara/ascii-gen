import { mergeSavedState } from './storage';
import type { AsciiState } from './types';

const PROJECT_FORMAT = 'ascii-gen-project';
const PROJECT_VERSION = 1;
const PROJECT_MAGIC = new TextEncoder().encode('ASCII-GEN-PROJECT\n');
const PROJECT_HEADER_BYTES = PROJECT_MAGIC.byteLength + 4;
const MAX_PROJECT_METADATA_BYTES = 1024 * 1024;
export const MAX_PROJECT_ASSET_BYTES = 100 * 1024 * 1024;

export type ProjectAssetKind = 'model' | 'image' | 'video';
export const MAX_PROJECT_FILE_BYTES =
  MAX_PROJECT_ASSET_BYTES + MAX_PROJECT_METADATA_BYTES + PROJECT_HEADER_BYTES;

export interface ProjectAsset {
  kind: ProjectAssetKind;
  name: string;
  mimeType: string;
  bytes: Uint8Array;
}

export interface AsciiProject {
  state: AsciiState;
  asset?: ProjectAsset;
}

function isProjectAssetKind(value: unknown): value is ProjectAssetKind {
  return value === 'model' || value === 'image' || value === 'video';
}

function isSafeFileName(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= 255 &&
    value !== '.' &&
    value !== '..' &&
    !/[\\/\u0000-\u001f]/.test(value)
  );
}

function validateSourceKind(state: AsciiState, asset?: ProjectAsset): void {
  if (!asset) {
    if (state.sourceKind !== 'shape' && state.sourceKind !== 'animated') {
      throw new Error('This project needs an embedded source file to open.');
    }
    return;
  }

  const expectedSourceKind =
    asset.kind === 'model' ? 'model' : asset.kind === 'video' ? 'video' : 'image';
  if (state.sourceKind !== expectedSourceKind) {
    throw new Error('The embedded file does not match the project source.');
  }
}

export function serializeProject(state: AsciiState, asset?: ProjectAsset): Uint8Array {
  validateSourceKind(state, asset);
  if (asset && asset.bytes.byteLength > MAX_PROJECT_ASSET_BYTES) {
    throw new Error('Embedded files must be 100 MB or smaller.');
  }
  if (asset && !isSafeFileName(asset.name)) {
    throw new Error('The embedded file has an invalid name.');
  }
  if (
    asset &&
    (asset.mimeType.length > 127 || /[\u0000-\u001f]/.test(asset.mimeType))
  ) {
    throw new Error('The embedded file has an invalid type.');
  }

  const metadata = new TextEncoder().encode(
    JSON.stringify({
      format: PROJECT_FORMAT,
      version: PROJECT_VERSION,
      state,
      asset: asset
        ? {
            kind: asset.kind,
            name: asset.name,
            mimeType: asset.mimeType,
            size: asset.bytes.byteLength,
          }
        : undefined,
    }),
  );
  if (metadata.byteLength > MAX_PROJECT_METADATA_BYTES) {
    throw new Error('The project settings are too large to save.');
  }

  const project = new Uint8Array(
    PROJECT_HEADER_BYTES + metadata.byteLength + (asset?.bytes.byteLength ?? 0),
  );
  project.set(PROJECT_MAGIC);
  new DataView(project.buffer).setUint32(PROJECT_MAGIC.byteLength, metadata.byteLength, true);
  project.set(metadata, PROJECT_HEADER_BYTES);
  if (asset) project.set(asset.bytes, PROJECT_HEADER_BYTES + metadata.byteLength);
  return project;
}

export function parseProject(bytes: Uint8Array): AsciiProject {
  if (bytes.byteLength > MAX_PROJECT_FILE_BYTES) {
    throw new Error('This project is too large to open. Embedded files must be 100 MB or smaller.');
  }
  if (bytes.byteLength < PROJECT_HEADER_BYTES) {
    throw new Error('This is not a valid ASCII Gen project file.');
  }
  for (let i = 0; i < PROJECT_MAGIC.byteLength; i++) {
    if (bytes[i] !== PROJECT_MAGIC[i]) {
      throw new Error('This is not an ASCII Gen project file.');
    }
  }

  const metadataLength = new DataView(
    bytes.buffer,
    bytes.byteOffset,
    bytes.byteLength,
  ).getUint32(PROJECT_MAGIC.byteLength, true);
  const metadataEnd = PROJECT_HEADER_BYTES + metadataLength;
  if (metadataLength > MAX_PROJECT_METADATA_BYTES || metadataEnd > bytes.byteLength) {
    throw new Error('The project contains invalid settings data.');
  }

  let raw: unknown;
  try {
    raw = JSON.parse(
      new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(PROJECT_HEADER_BYTES, metadataEnd)),
    );
  } catch {
    throw new Error('The project contains invalid settings data.');
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('This is not a valid ASCII Gen project file.');
  }

  const document = raw as Record<string, unknown>;
  if (document.format !== PROJECT_FORMAT) {
    throw new Error('This is not an ASCII Gen project file.');
  }
  if (document.version !== PROJECT_VERSION) {
    throw new Error(`Unsupported project version: ${String(document.version)}.`);
  }
  if (!document.state || typeof document.state !== 'object' || Array.isArray(document.state)) {
    throw new Error('The project is missing valid settings.');
  }

  const rawState = document.state as Record<string, unknown>;
  const state = mergeSavedState(rawState);

  let asset: ProjectAsset | undefined;
  if (document.asset !== undefined) {
    if (!document.asset || typeof document.asset !== 'object' || Array.isArray(document.asset)) {
      throw new Error('The project contains invalid embedded file information.');
    }
    const rawAsset = document.asset as Record<string, unknown>;
    if (!isProjectAssetKind(rawAsset.kind) || !isSafeFileName(rawAsset.name)) {
      throw new Error('The project contains an unsupported embedded file.');
    }
    if (
      typeof rawAsset.size !== 'number' ||
      !Number.isSafeInteger(rawAsset.size) ||
      rawAsset.size < 0 ||
      rawAsset.size > MAX_PROJECT_ASSET_BYTES ||
      metadataEnd + rawAsset.size !== bytes.byteLength
    ) {
      throw new Error('The project contains invalid embedded file data.');
    }
    if (
      typeof rawAsset.mimeType !== 'string' ||
      rawAsset.mimeType.length > 127 ||
      /[\u0000-\u001f]/.test(rawAsset.mimeType)
    ) {
      throw new Error('The project contains an invalid file type.');
    }
    asset = {
      kind: rawAsset.kind,
      name: rawAsset.name,
      mimeType: rawAsset.mimeType,
      bytes: bytes.slice(metadataEnd),
    };
    const expectedSourceKind =
      asset.kind === 'model' ? 'model' : asset.kind === 'video' ? 'video' : 'image';
    if (rawState.sourceKind !== expectedSourceKind) {
      throw new Error('The embedded file does not match the project source.');
    }
    state.sourceKind = expectedSourceKind;
  } else {
    if (rawState.sourceKind !== 'shape' && rawState.sourceKind !== 'animated') {
      throw new Error('This project needs an embedded source file to open.');
    }
    state.sourceKind = rawState.sourceKind;
    if (metadataEnd !== bytes.byteLength) {
      throw new Error('The project contains unexpected trailing data.');
    }
  }

  validateSourceKind(state, asset);
  return { state, asset };
}
