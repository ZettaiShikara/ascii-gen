import { describe, expect, it } from 'vitest';
import { parseProject, serializeProject } from '../src/renderer/state/project';
import { DEFAULT_ASCII_STATE } from '../src/renderer/state/types';

function updateProjectMetadata(
  project: Uint8Array,
  update: (metadata: Record<string, unknown>) => void,
): Uint8Array {
  const magicBytes = new TextEncoder().encode('ASCII-GEN-PROJECT\n').byteLength;
  const headerBytes = magicBytes + 4;
  const metadataLength = new DataView(project.buffer).getUint32(magicBytes, true);
  const metadata = JSON.parse(
    new TextDecoder().decode(project.subarray(headerBytes, headerBytes + metadataLength)),
  ) as Record<string, unknown>;
  update(metadata);
  const updatedMetadata = new TextEncoder().encode(JSON.stringify(metadata));
  const assetBytes = project.subarray(headerBytes + metadataLength);
  const result = new Uint8Array(headerBytes + updatedMetadata.byteLength + assetBytes.byteLength);
  result.set(project.subarray(0, magicBytes));
  new DataView(result.buffer).setUint32(magicBytes, updatedMetadata.byteLength, true);
  result.set(updatedMetadata, headerBytes);
  result.set(assetBytes, headerBytes + updatedMetadata.byteLength);
  return result;
}

describe('ASCII Gen projects', () => {
  it('round-trips settings for built-in scenes', () => {
    const state = { ...DEFAULT_ASCII_STATE, columns: 240, sourceKind: 'animated' as const };
    const project = parseProject(serializeProject(state));

    expect(project.state.columns).toBe(240);
    expect(project.state.sourceKind).toBe('animated');
    expect(project.asset).toBeUndefined();
  });

  it('embeds and restores media bytes with the rendering settings', () => {
    const state = { ...DEFAULT_ASCII_STATE, sourceKind: 'video' as const, mediaMode: 'relief' as const };
    const bytes = new Uint8Array([0, 1, 2, 127, 128, 255]);
    const text = serializeProject(state, {
      kind: 'video',
      name: 'sample.mp4',
      mimeType: 'video/mp4',
      bytes,
    });
    const project = parseProject(text);

    expect(project.state.sourceKind).toBe('video');
    expect(project.state.mediaMode).toBe('relief');
    expect(project.asset).toMatchObject({
      kind: 'video',
      name: 'sample.mp4',
      mimeType: 'video/mp4',
    });
    expect(project.asset?.bytes).toEqual(bytes);
  });

  it('rejects unsupported, mismatched, and unsafe project data', () => {
    const state = { ...DEFAULT_ASCII_STATE, sourceKind: 'image' as const };
    const imageProject = serializeProject(state, {
      kind: 'image',
      name: 'source.png',
      mimeType: 'image/png',
      bytes: new Uint8Array([1]),
    });
    const mismatch = updateProjectMetadata(imageProject, (metadata) => {
      (metadata.state as Record<string, unknown>).sourceKind = 'video';
    });
    expect(() => parseProject(mismatch)).toThrow('does not match');

    const unsafeName = updateProjectMetadata(imageProject, (metadata) => {
      (metadata.asset as Record<string, unknown>).name = '../source.png';
    });
    expect(() => parseProject(unsafeName)).toThrow('unsupported embedded file');

    const invalidSize = updateProjectMetadata(imageProject, (metadata) => {
      (metadata.asset as Record<string, unknown>).size = 2;
    });
    expect(() => parseProject(invalidSize)).toThrow('invalid embedded file data');
    expect(() => parseProject(new Uint8Array([1, 2, 3]))).toThrow('not a valid ASCII Gen project');
  });

  it('does not allow live webcam sources to be saved without an embedded file', () => {
    const state = { ...DEFAULT_ASCII_STATE, sourceKind: 'webcam' as const };
    expect(() => serializeProject(state)).toThrow('needs an embedded source file');
  });
});
