import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildDatasetAtomicMetrics, createCatalog, loadCatalog, matchesSearch, saveCatalog, type AssetField } from './catalog';

afterEach(() => vi.unstubAllGlobals());

describe('demo dataset business themes', () => {
  it('assigns every demo dataset a Chinese business theme distinct from its dataset name', () => {
    const { datasets } = createCatalog([]);
    expect(datasets).toHaveLength(49);
    for (const dataset of datasets) {
      expect(dataset.businessTheme).toMatch(/\p{Script=Han}/u);
      expect(dataset.businessTheme).not.toBe(dataset.name);
    }
    const outpatient = datasets.find(({ id }) => id === 'demo-fact_outpatient_fee');
    expect(outpatient).toMatchObject({ name: 'fact_outpatient_fee', businessTheme: '门诊费用分析' });
    expect(matchesSearch('门诊费用', outpatient!.businessTheme)).toBe(true);
  });

  it('updates only old default themes when loading a saved catalog', () => {
    const storage = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: storage.get.bind(storage), setItem: storage.set.bind(storage) });
    const defaults = createCatalog([]);
    const [outpatient, inpatient, drugUsage] = defaults.datasets;
    const voc = defaults.datasets.find(({ domainId }) => domainId === 'voc')!;
    const custom = { ...outpatient, id: 'custom-dataset', businessTheme: 'fact outpatient fee' };
    saveCatalog({ ...defaults, datasets: [
      { ...outpatient, name: '自定义数据集名称', enabled: false, businessTheme: 'fact outpatient fee' },
      { ...inpatient, businessTheme: '自定义住院主题' },
      { ...drugUsage, businessTheme: '' },
      { ...voc, businessTheme: voc.name },
      custom,
    ] });
    expect(loadCatalog([])).toEqual({ ...defaults, datasets: [
      { ...outpatient, name: '自定义数据集名称', enabled: false },
      { ...inpatient, businessTheme: '自定义住院主题' },
      { ...drugUsage, businessTheme: '' },
      voc,
      custom,
    ] });
  });
});

it('round-trips field configuration and the generated dataset metrics', () => {
  const storage = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: storage.get.bind(storage), setItem: storage.set.bind(storage) });
  const catalog = createCatalog([]);
  const [dataset] = catalog.datasets;
  const fields: AssetField[] = [
    { name: 'record_id', label: '记录数', sourceType: 'varchar(50)', role: '标识字段', extension: '主键', atomicMetric: true },
    { name: 'total_fee', label: '平均费用', sourceType: 'decimal(12,2)', role: '度量字段', defaultAggregation: 'AVG', description: '', atomicMetric: true },
    { name: 'private_code', label: '内部编码', role: '隐藏字段', atomicMetric: true },
  ];
  const configured = { ...dataset, fields, filterSql: 'total_fee > 0', atomicMetrics: buildDatasetAtomicMetrics(fields) };
  saveCatalog({ ...catalog, datasets: [configured] });

  const [restored] = loadCatalog([]).datasets;
  expect(restored.filterSql).toBe('total_fee > 0');
  expect(restored.fields).toMatchObject(fields);
  expect(restored.atomicMetrics).toEqual([
    { name: '记录数', key: 'record_id', formula: 'COUNT(DISTINCT record_id)' },
    { name: '平均费用', key: 'total_fee', formula: 'AVG(total_fee)' },
  ]);
});
