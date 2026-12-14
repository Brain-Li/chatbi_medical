import { createUuid } from '../utils/createUuid';

export const tabs = { sources: '数据源', models: '模型', knowledge: '知识库' } as const;
export type PlatformTab = keyof typeof tabs;
export const databaseTypes = { MySQL: '3306', PostgreSQL: '5432', ClickHouse: '8123', 'SelectDB（Doris）': '9030', Oracle: '1521' } as const;
export const modelTypes = ['LLM', 'Embedding', 'Rerank'] as const;
export const apiProtocols = ['OpenAI Chat Completions', 'OpenAI Responses', 'OpenAI Embeddings', 'Rerank'] as const;
export const visibilityOptions = ['当前租户全员可见', '仅管理员可见'] as const;

type Base = { id: string; name: string; visibility: typeof visibilityOptions[number]; enabled: boolean };
export type Source = Base & { kind: 'sources'; type: keyof typeof databaseTypes; host: string; port: string; database: string; username: string; readOnly: boolean; tenant: string; creator: string; updatedAt: string; description: string };
export type Model = Base & { kind: 'models'; provider: string; protocol: typeof apiProtocols[number]; type: typeof modelTypes[number]; model: string; url: string; path: string; context: string; output: string; images: boolean; isDefault: boolean; timeout: string };
export type Knowledge = Base & { kind: 'knowledge'; url: string; timeout: string; chat: string; embedding: string; rerank: string; description: string };
export type PlatformRecord = Source | Model | Knowledge;

export const modelSlots = [
  { key: 'chat', label: '对话模型', type: 'LLM' },
  { key: 'embedding', label: '向量模型', type: 'Embedding' },
  { key: 'rerank', label: '重排模型', type: 'Rerank' },
] as const;

export function newRecord(kind: PlatformTab, creator: string): PlatformRecord {
  const base: Base = { id: createUuid(), name: '', visibility: visibilityOptions[0], enabled: true };
  switch (kind) {
    case 'sources': return { ...base, kind, type: 'MySQL', host: '', port: databaseTypes.MySQL, database: '', username: '', readOnly: true, tenant: '默认租户', creator, updatedAt: '', description: '' };
    case 'models': return { ...base, kind, provider: '', protocol: apiProtocols[0], type: 'LLM', model: '', url: '', path: '/chat/completions', context: '', output: '', images: false, isDefault: false, timeout: '180' };
    case 'knowledge': return { ...base, kind, url: '', timeout: '15', chat: '', embedding: '', rerank: '', description: '' };
  }
}

const baseExample = { visibility: visibilityOptions[0], enabled: true } as const;
const sourceExample = { ...baseExample, kind: 'sources', username: '', readOnly: true, tenant: '默认租户', creator: 'admin', description: '' } as const;
const initialRecords: PlatformRecord[] = [
  { ...sourceExample, id: 'cmp', name: 'CMP数据', type: 'MySQL', host: 'db.example.com', port: '31000', database: 'futong_public_gjc', updatedAt: '2026/11/23 18:00:47' },
  { ...sourceExample, id: 'voc', name: '汽车VOC', type: 'SelectDB（Doris）', host: 'doris.example.com', port: '9030', database: 'voc_ms_td', updatedAt: '2026/11/26 17:39:41' },
  { ...sourceExample, id: 'demo', name: '演示数据', type: 'PostgreSQL', host: 'postgres.example.com', port: '5432', database: 'demo', updatedAt: '2026/11/26 12:45:18' },
  { ...baseExample, id: 'ds41', kind: 'models', name: 'DS41', provider: 'TMP', protocol: 'OpenAI Chat Completions', type: 'LLM', model: 'deepseek-v4.1-flash-1017-trae', url: 'https://model.example.com/v1', path: '/chat/completions', context: '2000000', output: '32768', images: true, isDefault: true, timeout: '180' },
  { ...baseExample, id: 'internal', kind: 'knowledge', name: '内部知识库', url: 'https://knowledge.example.com', timeout: '20', chat: '', embedding: '', rerank: '', description: '' },
];

export const storageKey = 'chatbi.platform-access.v1';
export function loadRecords(storage: Pick<Storage, 'getItem'>): PlatformRecord[] {
  try {
    const raw = storage.getItem(storageKey);
    if (raw) {
      const records = JSON.parse(raw);
      if (Array.isArray(records) && records.every((item) => item && Object.hasOwn(tabs, item.kind) && typeof item.id === 'string' && typeof item.name === 'string')) return records;
    }
  } catch { /* Use example configurations when local storage cannot be read. */ }
  return initialRecords;
}

export function updateRecords(records: PlatformRecord[], item: PlatformRecord, remove = false): PlatformRecord[] {
  const updated = remove ? records.filter(({ id }) => id !== item.id) : records.some(({ id }) => id === item.id)
    ? records.map((record) => record.id === item.id ? item : record)
    : [item, ...records];
  if (item.kind !== 'models') return updated;
  return updated.map((record) => {
    if (record.kind === 'models' && !remove && item.isDefault && record.type === item.type && record.id !== item.id && record.isDefault) return { ...record, isDefault: false };
    if (record.kind !== 'knowledge') return record;
    return modelSlots.reduce((next, { key, type }) => next[key] === item.id && (remove || type !== item.type) ? { ...next, [key]: '' } : next, record);
  });
}

export function sourceAddress({ host, port }: Source) {
  const address = host.trim();
  return `${address.includes(':') && !address.startsWith('[') ? `[${address}]` : address}:${port}`;
}

export function jdbcUrl(item: Source) {
  if (!item.host.trim() || !item.port || !item.database.trim()) return '';
  const protocol = { MySQL: 'mysql', PostgreSQL: 'postgresql', ClickHouse: 'clickhouse', 'SelectDB（Doris）': 'mysql', Oracle: 'oracle:thin:@' }[item.type];
  const prefix = item.type === 'Oracle' ? `jdbc:${protocol}//` : `jdbc:${protocol}://`;
  return `${prefix}${sourceAddress(item)}/${encodeURIComponent(item.database.trim())}`;
}

export function validateRecord(item: PlatformRecord) {
  if (!item.name.trim()) return '请输入名称。';
  if (item.kind === 'sources') {
    if (!item.host.trim() || /[\s/@?#\\]/.test(item.host.trim())) return '请输入有效的数据库主机，不含协议、端口和路径。';
    try { new URL(`http://${sourceAddress(item)}`); } catch { return '请输入有效的主机和端口。'; }
    if (!/^[0-9]+$/.test(item.port) || Number(item.port) < 1 || Number(item.port) > 65535) return '端口必须是 1 至 65535 的整数。';
    if (!item.database.trim()) return '请输入数据库或 Service 名称。';
  } else {
    try {
      const url = new URL(item.url.trim());
      if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) throw new Error();
    } catch { return '请输入有效的 HTTP(S) API 地址，不含凭据、查询参数或锚点。'; }
    if (!/^[0-9]+$/.test(item.timeout) || !Number.isSafeInteger(Number(item.timeout)) || Number(item.timeout) < 1) return '超时必须是正整数。';
    if (item.kind === 'models') {
      if (!item.model.trim()) return '请输入模型名称。';
      if (item.path.trim() && !/^\/(?!\/)[^\s?#\\]*$/.test(item.path.trim())) return '接口路径应以单个 / 开头，不含查询参数或锚点。';
      if ([item.context, item.output].some((value) => value && (!/^[0-9]+$/.test(value) || !Number.isSafeInteger(Number(value)) || Number(value) < 1))) return 'Token 数量必须是正整数。';
    }
  }
  return '';
}

export function searchableValues(item: PlatformRecord): string[] {
  switch (item.kind) {
    case 'sources': return [item.name, sourceAddress(item), item.database];
    case 'models': return [item.name, item.model, item.url, item.provider];
    case 'knowledge': return [item.name, item.url, item.description];
  }
}
