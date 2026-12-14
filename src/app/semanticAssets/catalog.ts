import type { AggregationMethod, DatasetFieldDefinition, SemanticDataset } from '../types';

export const assetLabels = { domains: '数据域', datasets: '数据集', memories: '记忆' } as const;
export type AssetTab = keyof typeof assetLabels;
export const visibilityOptions = ['当前租户全员可见', '当前租户指定成员可见', '仅自己可见'] as const;
export const legacyAdminVisibility = '仅管理员可见';
export const scopeOptions = ['全局', '数据域', '数据集'] as const;
export const categoryOptions = ['术语定义', '业务规则', '分析偏好'] as const;

interface RecordBase { id: string; name: string; updatedAt: string }
export const rowFilterOperators = ['=', '!=', 'IN', 'NOT IN'] as const;
export const rowFilterSources = { department: '部门编码', user: '用户编码' } as const;
export interface RowFilterRule {
  id: string;
  column: string;
  operator: typeof rowFilterOperators[number];
  source: keyof typeof rowFilterSources | '';
}

export interface Domain extends RecordBase {
  description: string;
  enabled: boolean;
  rowFilter: boolean;
  rowFilterRules?: RowFilterRule[];
  visibility: typeof visibilityOptions[number] | typeof legacyAdminVisibility;
}

export const fieldRoles = ['普通字段', '维度字段', '时间字段', '度量字段', '标识字段', '隐藏字段'] as const;
export const fieldAggregations = ['SUM', 'COUNT', 'COUNT DISTINCT', 'AVG', 'MAX', 'MIN'] as const satisfies readonly AggregationMethod[];
export const fieldExtensions = {
  普通字段: [],
  维度字段: ['枚举', '数据时间'],
  时间字段: ['数据时间'],
  度量字段: [],
  标识字段: ['主键', '外键'],
  隐藏字段: [],
} as const satisfies Record<typeof fieldRoles[number], readonly string[]>;

export interface AssetField extends Pick<DatasetFieldDefinition, 'dataType' | 'defaultAggregation'> {
  name: string;
  label: string;
  role: typeof fieldRoles[number];
  description?: string;
  sourceType?: string;
  extension?: typeof fieldExtensions[keyof typeof fieldExtensions][number];
  atomicMetric?: boolean;
}

interface DatasetAtomicMetric { name: string; key: string; formula: string }

export interface Dataset extends RecordBase {
  key: string;
  domainId: string;
  connection: string;
  schema: string;
  source: string;
  queryType: 'table_query' | 'sql_query';
  businessTheme: string;
  description: string;
  enabled: boolean;
  fields: AssetField[];
  filterSql?: string;
  atomicMetrics?: DatasetAtomicMetric[];
}

export function buildDatasetAtomicMetrics(fields: AssetField[]): DatasetAtomicMetric[] {
  return fields.filter(({ atomicMetric, role }) => atomicMetric && role !== '隐藏字段').map((field) => {
    const fallback = field.role === '度量字段' ? 'SUM' : field.role === '标识字段' ? 'COUNT DISTINCT' : 'COUNT';
    const aggregation = field.defaultAggregation && field.defaultAggregation !== 'NONE' ? field.defaultAggregation : fallback;
    const formula = aggregation === 'COUNT DISTINCT' ? `COUNT(DISTINCT ${field.name})` : `${aggregation}(${field.name})`;
    return { name: field.label, key: field.name, formula };
  });
}

export interface Memory extends RecordBase {
  scope: typeof scopeOptions[number];
  category: typeof categoryOptions[number];
  targetId: string;
  content: string;
  uses: number;
}

export interface Catalog { domains: Domain[]; datasets: Dataset[]; memories: Memory[] }

const storageKey = 'chatbi-semantic-assets-v1';
export const timeStamp = () => new Date().toLocaleString('zh-CN', { hour12: false });
export const matchesSearch = (query: string, ...values: string[]) =>
  values.some((value) => value.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));

const column = (name: string, label: string, role: AssetField['role'] = '普通字段', metadata?: Pick<AssetField, 'description' | 'dataType'>): AssetField => ({
  name, label, role,
  dataType: role === '时间字段' ? 'date' : role === '度量字段' ? 'number' : 'string',
  defaultAggregation: role === '度量字段' ? 'SUM' : undefined,
  ...metadata,
});
const date = column('datekey', '业务日期', '时间字段', { description: '用于按业务发生日期进行统计。' });
const department = column('department_code', '科室编码', '维度字段', { description: '用于关联科室资料并按科室汇总。' });
const feeFields = [
  date,
  department,
  column('patient_type', '患者类型', '维度字段', { description: '用于按患者类型拆分费用。' }),
  column('total_fee', '总费用', '度量字段', { description: '记录对应的医疗费用总额。' }),
  column('drug_fee', '药品费用', '度量字段', { description: '总费用中的药品费用。' }),
];

const cmpThemes = {
  tenant: '云平台租户管理',
  project: '云项目资源归属',
  account: '云账号管理',
  region: '云资源地域分布',
  availability_zone: '可用区资源分布',
  provider: '云服务商管理',
  service_catalog: '云服务目录管理',
  resource_group: '云资源分组管理',
  instance: '云主机实例管理',
  image: '云主机镜像管理',
  volume: '云硬盘资源管理',
  snapshot: '云硬盘快照管理',
  backup: '云资源备份管理',
  object_bucket: '对象存储桶管理',
  file_system: '共享文件存储管理',
  database_instance: '云数据库实例管理',
  cache_instance: '云缓存实例管理',
  container_cluster: '容器集群管理',
  node_pool: '集群节点资源管理',
  container_image: '容器镜像管理',
  virtual_network: '虚拟网络规划',
  subnet: '子网与地址管理',
  router: '云网络路由管理',
  public_ip: '公网地址分配',
  security_group: '实例访问控制',
  firewall_rule: '网络访问策略',
  load_balancer: '应用流量分发',
  dns_zone: '域名解析区域管理',
  certificate: '数字证书管理',
  vpn_gateway: '私网互联管理',
  quota: '云资源配额管理',
  usage: '云资源用量统计',
  billing: '云服务费用核算',
  budget: '云成本预算管理',
  alert: '云资源监控告警',
  audit_log: '云平台操作审计',
  work_order: '云服务工单跟踪',
};

export function createCatalog(existing: SemanticDataset[]): Catalog {
  const domains: Domain[] = [
    { id: 'medical', name: '演示·医疗经营', description: '门诊/住院费用与药品消耗，星型模型（事实表 + 科室/药械/日期维度）。', enabled: true, rowFilter: false, visibility: visibilityOptions[0], updatedAt: '2026/11/26 12:45:18' },
    { id: 'retail', name: '演示·电商销售', description: '订单明细与退款、渠道与商品维度。', enabled: false, rowFilter: false, visibility: visibilityOptions[0], updatedAt: '2026/12/11 09:35:55' },
    { id: 'cmp', name: 'CMP数据', description: '云管平台、CMP数据集', enabled: true, rowFilter: false, visibility: visibilityOptions[0], updatedAt: '2026/11/23 18:34:14' },
    { id: 'voc', name: '演示·汽车VOC', description: '面向车企的用户运营、质量管理和反馈分析。', enabled: true, rowFilter: false, visibility: visibilityOptions[0], updatedAt: '2026/11/23 15:02:12' },
  ];

  const demoTable = (source: string, suffix: string, businessTheme: string, fields: AssetField[], domainId = 'medical', name = source): Dataset => ({
    id: `demo-${source}`, name, key: `${source}_${suffix}`, domainId, fields,
    connection: domainId === 'voc' ? '汽车VOC' : domainId === 'cmp' ? 'CMP数据' : '演示数据',
    schema: domainId === 'medical' ? 'medical_demo' : `${domainId}_demo`,
    source, queryType: 'table_query', businessTheme,
    description: `业务对象：${source}。`, enabled: true, updatedAt: '2026/12/1 10:32:01',
  });

  const datasets: Dataset[] = [
    demoTable('fact_outpatient_fee', '307643', '门诊费用分析', [
      ...feeFields,
      column('visit_type', '就诊类型', '维度字段', { description: '用于区分门诊就诊类别。' }),
      column('visit_count', '就诊人次', '度量字段', { description: '记录对应的门诊就诊人次。' }),
      column('inspection_fee', '检查费用', '度量字段', { description: '总费用中的检查项目费用。' }),
      column('material_fee', '材料费用', '度量字段', { description: '总费用中的医用材料费用。' }),
      column('key_drug_fee', '重点药品费用', '度量字段', { description: '药品费用中归为重点药品的部分。' }),
      column('record_id', '记录标识', '标识字段', { description: '用于识别门诊费用记录。' }),
    ]),
    demoTable('fact_inpatient_fee', '747683', '住院费用分析', [...feeFields, column('case_id', '住院标识'), column('admission_count', '住院人次', '度量字段'), column('bed_fee', '床位费用', '度量字段')]),
    demoTable('fact_drug_usage', '235962', '药品用量与费用分析', [date, column('drug_code', '药品编码'), column('quantity', '药品数量', '度量字段'), column('amount', '药品金额', '度量字段')]),
    demoTable('dim_drug', '941551', '药品目录与分类', [column('drug_code', '药品编码'), column('drug_name', '药品名称', '维度字段'), column('drug_group', '药品分类', '维度字段')]),
    demoTable('dim_date', '628787', '业务统计日历', [date, column('year', '年份', '维度字段', { dataType: 'number' }), column('month', '月份', '维度字段', { dataType: 'number' }), column('day', '日', '维度字段', { dataType: 'number' })]),
    demoTable('dim_department', '765757', '医院与科室归属', [department, column('department_name', '科室名称', '维度字段'), column('hospital_name', '医院名称', '维度字段')]),
    demoTable('voc_anal_flow_model_tags_result_data_full_ext', '114168', '汽车用户反馈分析', [column('brand_name', '品牌', '维度字段'), column('model_name', '车系', '维度字段'), column('mention_count', '提及次数', '度量字段')], 'voc', '汽车VOC'),
    demoTable('dim_channel', '120560', '销售渠道分类', [column('channel_id', '渠道标识'), column('channel_name', '渠道名称', '维度字段'), column('channel_type', '渠道类型', '维度字段')], 'retail', '渠道维表'),
    demoTable('fact_order', '120561', '订单交易分析', [date, column('order_id', '订单标识'), column('order_amount', '订单金额', '度量字段')], 'retail', '订单明细'),
    demoTable('fact_refund', '120562', '订单退款分析', [date, column('order_id', '订单标识'), column('refund_amount', '退款金额', '度量字段')], 'retail', '退款明细'),
    demoTable('dim_product', '120563', '商品目录管理', [column('product_id', '商品标识'), column('product_name', '商品名称', '维度字段')], 'retail', '商品维表'),
    demoTable('dim_customer', '120564', '客户分群分析', [column('customer_id', '客户标识'), column('customer_segment', '客户分群', '维度字段')], 'retail', '客户维表'),
    ...Object.entries(cmpThemes).map(([name, businessTheme], index) => demoTable(`cmp_${name}`, String(310001 + index), businessTheme, [column('record_id', '记录标识'), column('tenant_id', '租户标识', '维度字段'), date], 'cmp')),
    ...existing.map((dataset): Dataset => ({
      id: dataset.id, key: dataset.id, name: dataset.name, domainId: '',
      source: dataset.tables[0]?.name ?? '', schema: '', connection: dataset.sourceName ?? '',
      queryType: dataset.querySql ? 'sql_query' : 'table_query',
      businessTheme: dataset.businessTheme, description: dataset.description, enabled: true, updatedAt: dataset.updatedAt,
      fields: (dataset.queryFields ?? dataset.tables[0]?.fields ?? []).map((field) => ({
        name: field.name,
        label: field.semanticName,
        role: field.fieldRole ?? '普通字段',
        dataType: field.dataType,
        defaultAggregation: field.defaultAggregation,
        description: field.description,
      })),
    })),
  ];

  const memories: Memory[] = [{
    id: 'demo-brand-memory', name: '长安引力', scope: '数据集', category: '术语定义',
    targetId: 'demo-voc_anal_flow_model_tags_result_data_full_ext', uses: 94, updatedAt: '2026/12/11 02:43:30',
    content: '在汽车VOC数据集中，「长安引力」是 brand_name（品牌）字段的一个取值，不是车系；其下含 CS75 PLUS、UNI-V、UNI-Z、逸动、CS55 PLUS 等车系。',
  }];
  return { domains, datasets, memories };
}

export function loadCatalog(existing: SemanticDataset[]): Catalog {
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw) {
      const value = JSON.parse(raw) as Catalog | null;
      if (value && Array.isArray(value.domains) && Array.isArray(value.datasets) && Array.isArray(value.memories)) {
        const defaults = new Map(createCatalog(existing).datasets.map((item) => [item.id, item]));
        const datasets = value.datasets.map((item) => {
          const defaultItem = defaults.get(item?.id);
          if (!defaultItem) return item;
          const { name, source, businessTheme } = defaultItem;
          const legacyTheme = name === source ? source.replaceAll('_', ' ') : name;
          const hasLegacyTheme = item.id === `demo-${source}` && item.businessTheme === legacyTheme;
          const sameSource = item.source === source && item.schema === defaultItem.schema && item.queryType === defaultItem.queryType;
          const defaultFields = new Map(defaultItem.fields.map((field) => [field.name, field]));
          return {
            ...item,
            businessTheme: hasLegacyTheme ? businessTheme : item.businessTheme,
            fields: sameSource ? item.fields.map((field) => {
              const original = defaultFields.get(field.name);
              if (!original) return field;
              return {
                ...field,
                dataType: field.dataType ?? original.dataType,
                description: field.description ?? original.description,
                defaultAggregation: field.defaultAggregation ?? (field.role === original.role ? original.defaultAggregation : undefined),
              };
            }) : item.fields,
          };
        });
        return { ...value, datasets };
      }
    }
  } catch { /* Fall back to demo data when storage is unavailable. */ }
  return createCatalog(existing);
}

export function saveCatalog(catalog: Catalog) {
  localStorage.setItem(storageKey, JSON.stringify(catalog));
}

export function upsert<T extends RecordBase>(records: T[], record: T): T[] {
  return records.some(({ id }) => id === record.id) ? records.map((item) => item.id === record.id ? record : item) : [record, ...records];
}

export function removeAsset(catalog: Catalog, tab: AssetTab, id: string): Catalog {
  switch (tab) {
    case 'domains': return { ...catalog, domains: catalog.domains.filter((item) => item.id !== id), datasets: catalog.datasets.map((item) => item.domainId === id ? { ...item, domainId: '' } : item), memories: catalog.memories.filter((item) => item.scope !== '数据域' || item.targetId !== id) };
    case 'datasets': return { ...catalog, datasets: catalog.datasets.filter((item) => item.id !== id), memories: catalog.memories.filter((item) => item.scope !== '数据集' || item.targetId !== id) };
    case 'memories': return { ...catalog, memories: catalog.memories.filter((item) => item.id !== id) };
  }
}
