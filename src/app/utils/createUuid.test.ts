import { afterEach, describe, expect, it, vi } from 'vitest';
import { createUuid } from './createUuid';

afterEach(() => { vi.unstubAllGlobals(); });

describe('createUuid', () => {
  it('uses native randomUUID when available', () => {
    const id = 'cb129fee-494a-44d2-8920-9764e00dec2b';
    vi.stubGlobal('crypto', { randomUUID: () => id });
    expect(createUuid()).toBe(id);
  });

  it('creates distinct UUIDs with v4 version and variant bits on HTTP pages', () => {
    const getRandomValues = vi.fn()
      .mockImplementationOnce((bytes: Uint8Array) => bytes.fill(0))
      .mockImplementationOnce((bytes: Uint8Array) => bytes.fill(255));
    vi.stubGlobal('crypto', { getRandomValues });
    expect(createUuid()).toBe('00000000-0000-4000-8000-000000000000');
    expect(createUuid()).toBe('ffffffff-ffff-4fff-bfff-ffffffffffff');
  });
});
