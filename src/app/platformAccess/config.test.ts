import { describe, expect, it } from 'vitest';
import { jdbcUrl, loadRecords, updateRecords, validateRecord, type Model, type Source } from './config';

const sample = () => loadRecords({ getItem: () => null });

describe('platform access configuration', () => {
  it('formats IPv6 and Oracle service URLs', () => {
    const source = sample()[0] as Source;
    const oracle: Source = { ...source, type: 'Oracle', host: '::1', port: '1521', database: 'test service' };
    expect(jdbcUrl(oracle)).toBe('jdbc:oracle:thin:@//[::1]:1521/test%20service');
    expect(validateRecord(oracle)).toBe('');
    expect(validateRecord({ ...oracle, port: '65536' })).not.toBe('');
    expect(validateRecord({ ...oracle, host: 'host:1521' })).not.toBe('');
  });

  it('rejects API URLs with embedded credentials and paths with queries', () => {
    const model = sample().find((item): item is Model => item.kind === 'models')!;
    expect(validateRecord(model)).toBe('');
    expect(validateRecord({ ...model, url: 'https://user:secret@example.com' })).not.toBe('');
    expect(validateRecord({ ...model, path: '/chat?key=secret' })).not.toBe('');
  });

  it('retains knowledge model links when disabled and clears them when deleted or retyped', () => {
    const [model] = sample().filter((item): item is Model => item.kind === 'models');
    const records = sample().map((item) => item.kind === 'knowledge' ? { ...item, chat: model.id } : item);
    const knowledge = (next: ReturnType<typeof updateRecords>) => next.find((item) => item.kind === 'knowledge');
    expect(knowledge(updateRecords(records, { ...model, enabled: false }))?.chat).toBe(model.id);
    expect(knowledge(updateRecords(records, { ...model, type: 'Embedding' }))?.chat).toBe('');
    expect(knowledge(updateRecords(records, model, true))?.chat).toBe('');
  });

  it('keeps a single default per model type and preserves an intentionally empty list', () => {
    const [model] = sample().filter((item): item is Model => item.kind === 'models');
    const first = updateRecords(sample(), { ...model, id: 'another-llm' });
    const combined = updateRecords(first, { ...model, id: 'embedding', type: 'Embedding' });
    expect(combined.filter((item) => item.kind === 'models' && item.isDefault).map(({ id }) => id)).toEqual(['embedding', 'another-llm']);
    expect(loadRecords({ getItem: () => '[]' })).toEqual([]);
  });
});
