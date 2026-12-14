import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { deleteKnowledgeLibrary, getKnowledgeLibrary, listKnowledgeLibraries, saveKnowledgeLibrary, updateKnowledgeLibraryStatus } from './api';

const STORAGE_KEY = 'chatbi-medical-knowledge-demo-v1';

function memoryStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
  };
}

beforeEach(() => {
  vi.stubGlobal('window', { localStorage: memoryStorage(), sessionStorage: memoryStorage() });
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('No knowledge server in the static demo')));
});

afterEach(() => { vi.unstubAllGlobals(); });

describe('browser-only knowledge demo', () => {
  it('loads the original three libraries and create permission without a backend', async () => {
    const result = await listKnowledgeLibraries();

    expect(result.libraries.map(({ name, visibility }) => ({ name, visibility }))).toEqual([
      { name: '3333333333333333333', visibility: 'private' },
      { name: '2222222222222222222', visibility: 'restricted' },
      { name: '1111111111111111111', visibility: 'team' },
    ]);
    expect(result.session).toMatchObject({ userId: 'admin', canManage: true });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('preserves existing browser data and persists create, edit, status and delete operations', async () => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ libraries: [], items: [] }));
    const input = { name: '本地知识库', description: '已保存的资料', visibility: 'team' as const, status: 'enabled' as const, memberIds: [] };
    const created = await saveKnowledgeLibrary(input);
    await saveKnowledgeLibrary({ ...input, name: '更新后的知识库' }, created.id);
    await updateKnowledgeLibraryStatus(created.id, 'disabled');

    expect((await listKnowledgeLibraries()).libraries).toMatchObject([{ id: created.id, name: '更新后的知识库', status: 'disabled' }]);
    expect((await getKnowledgeLibrary(created.id)).library).toMatchObject({ id: created.id, canManage: true });
    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY)!).libraries).toMatchObject([{ id: created.id, name: '更新后的知识库', status: 'disabled' }]);

    await deleteKnowledgeLibrary(created.id);
    expect((await listKnowledgeLibraries()).libraries).toEqual([]);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('retains the current user visibility and management permissions', async () => {
    window.sessionStorage.setItem('chatbi-medical-auth-username', 'member');
    const result = await listKnowledgeLibraries();

    expect(result.session.canManage).toBe(false);
    expect(result.libraries.map(({ visibility }) => visibility)).toEqual(['restricted', 'team']);
    expect(result.libraries.every(({ canManage, canEdit }) => !canManage && !canEdit)).toBe(true);
    await expect(getKnowledgeLibrary('demo-library-333')).rejects.toThrow('知识库不存在或你没有查看权限');
  });

  it('honors an aborted page load without issuing a request', async () => {
    const controller = new AbortController();
    controller.abort();

    await expect(listKnowledgeLibraries(controller.signal)).rejects.toMatchObject({ name: 'AbortError' });
    expect(fetch).not.toHaveBeenCalled();
  });
});
