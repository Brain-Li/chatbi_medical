import { useEffect, useRef, useState, type ReactNode } from 'react';
import * as Tabs from '@radix-ui/react-tabs';
import { ChevronDown, ChevronLeft, ChevronRight, Eye, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { createUuid } from '../utils/createUuid';
import { useWorkspace } from '../context/WorkspaceContext';
import { PageSizeSelect } from '../components/ui/page-size-select';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { cn } from '../components/ui/utils';
import { AssetDialog, DatasetFieldPreview, DatasetEditor, DomainEditor, MemoryEditor, control, outlineButton } from '../semanticAssets/AssetEditors';
import { NewDatasetMethodDialog, QuickDatasetSourceDialog } from '../semanticAssets/NewDatasetMethodDialog';
import { assetLabels, categoryOptions, loadCatalog, matchesSearch, removeAsset, saveCatalog, scopeOptions, timeStamp, upsert, visibilityOptions, type AssetTab, type Catalog, type Dataset, type Domain, type Memory } from '../semanticAssets/catalog';

const tabs = Object.keys(assetLabels) as AssetTab[];
const tableConfig = {
  domains: { width: 1050, headers: ['数据域名称', '描述', '租户', '关联数据集', '行权限', '可见范围', '状态', '更新时间', '操作'], widths: ['12%', '14%', '8%', '9%', '8%', '188px', '7%', '', '92px'] },
  datasets: { width: 1200, headers: ['', '数据集名称', '业务主题', '数据库连接', '字段', '维度', '度量', '可见范围', '状态', '更新时间', '操作'], widths: ['46px', '', '16%', '7%', '3.8%', '3.8%', '3.8%', '188px', '6%', '150px', '116px'] },
  memories: { width: 890, headers: ['名称', '类别', '范围', '内容', '使用次数', '更新时间', '操作'], widths: ['10%', '9%', '9%', '', '9%', '16%', '92px'] },
};
const placeholders = { domains: '输入数据域名称或描述', datasets: '输入数据集名称或业务主题', memories: '搜索名称或内容' };
const iconButton = 'inline-flex size-8 shrink-0 items-center justify-center rounded-md text-[#4e5969] hover:bg-[#f2f3f5] hover:text-[#1d2129] focus-visible:outline-2 focus-visible:outline-[#4e5969]';
const pageButton = 'inline-flex size-8 shrink-0 items-center justify-center rounded-[8px] border border-[#e5e6eb] text-sm hover:bg-[#f2f3f5] focus-visible:outline-2 focus-visible:outline-[#4e5969] disabled:pointer-events-none disabled:opacity-40';

type RecordItem = Domain | Dataset | Memory;
type Modal = { kind: 'editor'; item?: RecordItem; creating?: boolean } | { kind: 'new-dataset-method' } | { kind: 'quick-dataset-source' } | { kind: 'delete'; item: RecordItem } | { kind: 'details'; item: Dataset };

function Badge({ children, tone = 'gray', size = 'sm' }: { children: ReactNode; tone?: 'gray' | 'green' | 'blue'; size?: 'sm' | 'md' }) {
  return <span className={`inline-block rounded-md ${size === 'md' ? 'px-2.5 py-[3px] text-sm font-medium leading-5 ring-1 ring-black/5 ring-inset' : 'px-2 py-1 text-xs leading-4'} ${tone === 'green' ? 'bg-[#e8f9eb] text-[#167a3b]' : tone === 'blue' ? 'bg-[#e8f3ff] text-[#165dff]' : 'bg-[#f2f3f5] text-[#4e5969]'}`}>{children}</span>;
}

function StatusSwitch({ checked, name, inherited, onToggle }: { checked: boolean; name: string; inherited?: boolean; onToggle: () => void }) {
  return <button type="button" role="switch" aria-checked={checked} aria-label={`${name}的状态`} disabled={inherited} title={inherited ? '所属数据域已停用' : checked ? '停用' : '启用'} onClick={onToggle} className={`relative block h-5 w-10 shrink-0 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4e5969] disabled:cursor-not-allowed ${checked ? 'bg-[#1d2129]' : 'bg-[#c9cdd4]'}`}>
    <span className={`absolute top-0.5 left-0.5 size-4 rounded-full bg-white shadow-sm transition-transform ${checked ? 'translate-x-5' : ''}`} />
  </button>;
}

function Ellipsis({ text, className = '' }: { text: string; className?: string }) {
  return <span title={text || undefined} className={`block truncate ${className}`}>{text || '—'}</span>;
}

function DomainFilter({ domains, value, onChange }: { domains: Domain[]; value: string; onChange: (id: string) => void }) {
  const all = { id: '__all__', name: '全部数据域' };
  const label = domains.find(({ id }) => id === value)?.name ?? all.name;
  return (
    <Select value={value || all.id} onValueChange={(id) => onChange(id === all.id ? '' : id)}>
      <SelectTrigger
        aria-label="筛选数据域"
        title={label}
        className="group w-44 max-w-full cursor-pointer rounded-[12px] border-[#e5e6eb] bg-white py-0 text-[#1d2129] transition-colors hover:border-[#c9cdd4] focus-visible:border-[#165dff] focus-visible:ring-2 focus-visible:ring-[#165dff]/15 data-[state=open]:border-[#165dff] data-[state=open]:ring-2 data-[state=open]:ring-[#165dff]/10"
        icon={<ChevronDown aria-hidden="true" className="size-4 text-[#646a73] motion-safe:transition-transform group-data-[state=open]:rotate-180" />}
      >
        <SelectValue><span className="truncate">{label}</span></SelectValue>
      </SelectTrigger>
      <SelectContent
        align="start"
        sideOffset={4}
        collisionPadding={8}
        viewportClassName="h-auto min-h-0 min-w-0 p-1"
        className="w-[var(--radix-select-trigger-width)] min-w-0 rounded-[12px] border-[#e5e6eb] bg-white shadow-[0_4px_16px_rgba(29,33,41,0.12)] data-[side=bottom]:translate-y-0 data-[side=top]:translate-y-0 motion-reduce:animate-none"
      >
        {[all, ...domains].map(({ id, name }) => (
          <SelectItem key={id} value={id} textValue={name} className="min-h-9 cursor-pointer rounded-lg text-[#4e5969] data-[highlighted]:bg-[#f2f3f5] data-[state=checked]:bg-[#e8f3ff] data-[state=checked]:text-[#165dff] [&_svg]:text-[#165dff]">
            <span className="[overflow-wrap:anywhere]">{name}</span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function Pagination({ count, page, pageSize, onPage, onSize }: { count: number; page: number; pageSize: number; onPage: (page: number) => void; onSize: (size: number) => void }) {
  const [jump, setJump] = useState('');
  const last = Math.max(1, Math.ceil(count / pageSize));
  const middle = Math.min(last - 2, Math.max(2, page));
  const pages = last <= 5 ? Array.from({ length: last }, (_, i) => i + 1) : [...new Set([1, middle - 1, middle, middle + 1, last])];
  return <nav aria-label="语义资产分页" className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-[#e5e6eb] bg-[#f7f8fa] px-3 py-2.5 text-sm text-[#4e5969] sm:px-[22px]">
    <div className="flex items-center gap-3"><span aria-live="polite" className="whitespace-nowrap">共 {count} 条</span>
      <PageSizeSelect value={pageSize} onChange={(size) => { onSize(size); setJump(''); }} />
    </div>
    <div className="flex flex-wrap items-center gap-1.5">
      <button type="button" className={pageButton} aria-label="上一页" disabled={page <= 1} onClick={() => onPage(page - 1)}><ChevronLeft aria-hidden="true" className="size-4" /></button>
      {pages.map((number, i) => <span key={number} className="inline-flex items-center gap-1.5">{i > 0 && number - pages[i - 1] > 1 && <span aria-hidden="true">…</span>}<button type="button" aria-label={`第 ${number} 页`} aria-current={number === page ? 'page' : undefined} className={`${pageButton} ${number === page ? 'border-[#1d2129] bg-[#1d2129] text-white hover:bg-[#1d2129]' : ''}`} onClick={() => onPage(number)}>{number}</button></span>)}
      <button type="button" className={pageButton} aria-label="下一页" disabled={page >= last} onClick={() => onPage(page + 1)}><ChevronRight aria-hidden="true" className="size-4" /></button>
      <form className="ml-1 flex items-center gap-1.5" onSubmit={(event) => { event.preventDefault(); if (jump.trim() && Number.isInteger(Number(jump))) { onPage(Math.max(1, Math.min(last, Number(jump)))); setJump(''); } }}>
        <label className="flex items-center gap-1.5">跳至<input aria-label="跳至页码" inputMode="numeric" value={jump} onChange={(event) => setJump(event.target.value.replace(/\D/g, ''))} className="h-8 w-11 rounded-[8px] border border-[#e5e6eb] bg-transparent px-1 text-center focus-visible:outline-2 focus-visible:outline-[#4e5969]" />页</label>
      </form>
    </div>
  </nav>;
}

export default function SemanticAssetsPage() {
  const { semanticDatasets, databaseConnections } = useWorkspace();
  const [catalog, setCatalog] = useState(() => loadCatalog(semanticDatasets));
  const [storageError, setStorageError] = useState('');
  const [tab, setTab] = useState<AssetTab>('domains');
  function commit(next: Catalog) {
    try { saveCatalog(next); } catch {
      setStorageError('未能保存更改，请检查浏览器存储空间后重试。');
      return false;
    }
    setCatalog(next);
    setStorageError('');
    return true;
  }
  return <Tabs.Root value={tab} onValueChange={(value) => setTab(value as AssetTab)} className="flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-white text-[#1d2129]">
    <div className="shrink-0 px-3 pt-4 sm:px-[22px] sm:pt-[22px]">
      <h1 className="text-xl font-semibold leading-7">语义资产</h1>
      <Tabs.List aria-label="语义资产分类" className="mt-2 flex gap-7 border-b border-[#e5e6eb] sm:gap-8">
        {tabs.map((key) => <Tabs.Trigger key={key} value={key} className="relative h-10 whitespace-nowrap text-sm text-[#4e5969] outline-none hover:text-[#1d2129] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#165dff]/30 data-[state=active]:font-semibold data-[state=active]:text-[#1d2129] data-[state=active]:after:absolute data-[state=active]:after:inset-x-0 data-[state=active]:after:bottom-0 data-[state=active]:after:h-0.5 data-[state=active]:after:rounded-full data-[state=active]:after:bg-[#1d2129]">{assetLabels[key]}</Tabs.Trigger>)}
      </Tabs.List>
    </div>
    {tabs.map((key) => <Tabs.Content key={key} value={key} className="flex min-h-0 min-w-0 flex-1 flex-col outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#165dff]/25 data-[state=inactive]:hidden">
      {key === tab && <AssetList tab={key} catalog={catalog} connections={[...new Set(['演示数据', '汽车VOC', 'CMP数据', ...databaseConnections.map(({ name }) => name)])]} storageError={storageError} commit={commit} />}
    </Tabs.Content>)}
  </Tabs.Root>;
}

function AssetList({ tab, catalog, connections, storageError, commit }: { tab: AssetTab; catalog: Catalog; connections: string[]; storageError: string; commit: (next: Catalog) => boolean }) {
  const [query, setQuery] = useState('');
  const [domainFilter, setDomainFilter] = useState('');
  const [scope, setScope] = useState('');
  const [category, setCategory] = useState('');
  const [requestedPage, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [selected, setSelected] = useState<string[]>([]);
  const [modal, setModal] = useState<Modal | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const checkAll = useRef<HTMLInputElement>(null);
  const createButton = useRef<HTMLButtonElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const config = tableConfig[tab];
  const label = assetLabels[tab];
  const compactDelete = tab === 'domains' || tab === 'datasets';
  const domainsById = new Map(catalog.domains.map((domain) => [domain.id, domain]));
  const countsByDomain = new Map<string, number>();
  for (const { domainId } of catalog.datasets) countsByDomain.set(domainId, (countsByDomain.get(domainId) ?? 0) + 1);
  const filtered = tab === 'domains' ? catalog.domains.filter((item) => matchesSearch(query, item.name, item.description))
    : tab === 'datasets' ? catalog.datasets.filter((item) => matchesSearch(query, item.name, item.key, item.description, item.businessTheme) && (!domainFilter || item.domainId === domainFilter))
    : catalog.memories.filter((item) => matchesSearch(query, item.name, item.content) && (!scope || item.scope === scope) && (!category || item.category === category));
  const page = Math.min(requestedPage, Math.max(1, Math.ceil(filtered.length / pageSize)));
  const rows = filtered.slice((page - 1) * pageSize, page * pageSize);
  const visibleIds = rows.map(({ id }) => id);
  const selectedCount = visibleIds.filter((id) => selected.includes(id)).length;

  useEffect(() => { scrollRef.current?.scrollTo({ top: 0 }); }, [page, pageSize, query, domainFilter, scope, category]);
  useEffect(() => { if (checkAll.current) checkAll.current.indeterminate = selectedCount > 0 && selectedCount < rows.length; }, [selectedCount, rows.length]);
  function resetPage() { setPage(1); setSelected([]); }
  function openModal(value: Modal) { trigger.current = document.activeElement as HTMLElement; setModal(value); }
  function closeModal() { setModal(null); requestAnimationFrame(() => { (trigger.current?.isConnected ? trigger.current : createButton.current)?.focus(); }); }
  function confirmDelete(item: RecordItem) {
    if (commit(removeAsset(catalog, tab, item.id))) { setSelected((current) => current.filter((id) => id !== item.id)); closeModal(); }
  }

  function rowCells(record: RecordItem) {
    const actions = <div className="flex justify-end gap-1">
      {'key' in record && <button type="button" title="查看" aria-label={`查看${label}：${record.name}`} className={iconButton} onClick={() => openModal({ kind: 'details', item: record })}><Eye aria-hidden="true" className="size-4" /></button>}
      <button type="button" title="编辑" aria-label={`编辑${label}：${record.name}`} className={iconButton} onClick={() => openModal({ kind: 'editor', item: record })}><Pencil aria-hidden="true" className="size-4" /></button>
      <button type="button" title="删除" aria-label={`删除${label}：${record.name}`} className={`${iconButton} hover:text-[#c42828]`} onClick={() => openModal({ kind: 'delete', item: record })}><Trash2 aria-hidden="true" className="size-4" /></button>
    </div>;
    const stamp = <Ellipsis text={record.updatedAt} className="tabular-nums" />;
    if ('key' in record) {
      const domain = domainsById.get(record.domainId);
      const visibility = domain?.visibility ?? visibilityOptions[0];
      return [
        <input type="checkbox" aria-label={`选择${record.name}`} className="block accent-[#1d2129]" checked={selected.includes(record.id)} onChange={(event) => { const checked = event.target.checked; setSelected((current) => checked ? [...current, record.id] : current.filter((id) => id !== record.id)); }} />,
        <div><Ellipsis text={record.name} className="text-[#1d2129]" /><Ellipsis text={record.key} className="mt-1 font-mono text-xs text-[#646a73]" /></div>,
        <Ellipsis text={record.businessTheme} />, <Ellipsis text={record.connection} />, record.fields.length,
        record.fields.filter(({ role }) => role === '维度字段' || role === '时间字段').length, record.fields.filter(({ role }) => role === '度量字段').length,
        <Badge size="md" tone={visibility === visibilityOptions[0] ? 'green' : 'gray'}>{visibility}</Badge>,
        <StatusSwitch checked={record.enabled && domain?.enabled !== false} name={record.name} inherited={domain?.enabled === false} onToggle={() => commit({ ...catalog, datasets: upsert(catalog.datasets, { ...record, enabled: !record.enabled, updatedAt: timeStamp() }) })} />,
        stamp, actions,
      ];
    }
    if ('rowFilter' in record) return [
      <Ellipsis text={record.name} className="text-[#1d2129]" />, <Ellipsis text={record.description} />, '默认租户', countsByDomain.get(record.id) ?? 0,
      <Badge size="md" tone={record.rowFilter ? 'green' : 'gray'}>{record.rowFilter ? '已启用' : '未启用'}</Badge>,
      <Badge size="md" tone={record.visibility === visibilityOptions[0] ? 'green' : 'gray'}>{record.visibility}</Badge>,
      <StatusSwitch checked={record.enabled} name={record.name} onToggle={() => commit({ ...catalog, domains: upsert(catalog.domains, { ...record, enabled: !record.enabled, updatedAt: timeStamp() }) })} />,
      stamp, actions,
    ];
    return [<Ellipsis text={record.name} className="text-[#1d2129]" />, <Badge>{record.category}</Badge>, <Badge tone="blue">{record.scope}</Badge>, <Ellipsis text={record.content} />, record.uses, stamp, actions];
  }

  return <>
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 px-3 py-3 sm:gap-3 sm:px-[22px] sm:py-4">
      <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-3">
        <label className="flex h-9 w-60 max-w-full items-center gap-2 rounded-[12px] border border-[#e5e6eb] px-3 text-[#86909c] focus-within:border-[#4e5969] focus-within:ring-2 focus-within:ring-[#1d2129]/10"><Search aria-hidden="true" className="size-4 shrink-0" /><input type="search" aria-label={`搜索${label}`} placeholder={placeholders[tab]} value={query} onChange={(event) => { setQuery(event.target.value); resetPage(); }} className="min-w-0 flex-1 text-sm text-[#1d2129] outline-none placeholder:text-[#86909c]" /></label>
        {tab === 'datasets' && <DomainFilter domains={catalog.domains} value={domainFilter} onChange={(id) => { setDomainFilter(id); resetPage(); }} />}
        {tab === 'memories' && <>
          <select aria-label="筛选范围" className={cn(control, 'w-32 rounded-[12px]')} value={scope} onChange={(event) => { setScope(event.target.value); resetPage(); }}><option value="">全部范围</option>{scopeOptions.map((value) => <option key={value}>{value}</option>)}</select>
          <select aria-label="筛选类别" className={cn(control, 'w-32 rounded-[12px]')} value={category} onChange={(event) => { setCategory(event.target.value); resetPage(); }}><option value="">全部类别</option>{categoryOptions.map((value) => <option key={value}>{value}</option>)}</select>
        </>}
        {tab === 'datasets' && selected.length > 0 && <button type="button" className="rounded px-2 py-1 text-sm text-[#4e5969] hover:bg-[#f2f3f5]" onClick={() => setSelected([])}>清除选择（{selected.length}）</button>}
      </div>
      <button ref={createButton} type="button" className={`${outlineButton} ml-auto rounded-[12px]`} onClick={() => openModal(tab === 'datasets' ? { kind: 'new-dataset-method' } : { kind: 'editor' })}><Plus aria-hidden="true" className="size-4" />新建{label}</button>
    </div>
    {storageError && <p role="alert" className="mx-3 mb-2 text-sm text-[#c42828] sm:mx-[22px]">{storageError}</p>}
    <div className="mx-3 min-h-0 flex-1 overflow-auto sm:mx-[22px]" ref={scrollRef} tabIndex={0} aria-label={`${label}列表滚动区`}>
      <table aria-label={`${label}列表`} className="w-full table-fixed border-separate border-spacing-0 whitespace-nowrap text-left text-sm" style={{ minWidth: config.width }}>
        <colgroup>{config.widths.map((width, i) => <col key={i} style={width ? { width } : undefined} />)}</colgroup>
        <thead className="sticky top-0 z-10 bg-[#f7f8fa] text-[#4e5969]"><tr>
          {config.headers.map((heading, i) => <th key={heading} scope="col" className={`h-11 border-b border-[#e5e6eb] px-3 font-medium ${i === config.headers.length - 1 ? 'text-right' : ''}`}>
            {heading || <input type="checkbox" ref={checkAll} aria-label="选择本页全部数据集" className="block accent-[#1d2129]" disabled={!rows.length} checked={!!rows.length && selectedCount === rows.length} onChange={(event) => setSelected((current) => event.target.checked ? [...new Set([...current, ...visibleIds])] : current.filter((id) => !visibleIds.includes(id)))} />}
          </th>)}
        </tr></thead>
        <tbody>
          {rows.length ? rows.map((item) => <tr key={item.id} className="text-[#4e5969] hover:bg-[#fafbfc]">
            {rowCells(item).map((cell, i) => <td key={i} className={`${tab === 'datasets' ? 'h-[66px]' : 'h-[58px]'} border-b border-[#e5e6eb] px-3 align-middle`}>{cell}</td>)}
          </tr>) : <tr><td colSpan={config.headers.length} className="h-32 text-center text-[#646a73]">{query || domainFilter || scope || category ? `未找到匹配的${label}` : `暂无${label}`}</td></tr>}
        </tbody>
      </table>
    </div>
    <Pagination count={filtered.length} page={page} pageSize={pageSize} onPage={setPage} onSize={(size) => { setPageSize(size); resetPage(); }} />
    {modal?.kind === 'new-dataset-method' && <NewDatasetMethodDialog onClose={closeModal} onChoose={(method) => {
      if (method === 'file') {
        closeModal();
        const input = document.createElement('input');
        input.type = 'file'; input.accept = '.csv,text/csv';
        input.onchange = () => {
          const file = input.files?.[0]; if (!file) return;
          const reader = new FileReader();
          reader.onload = () => {
            const lines = String(reader.result ?? '').split(/\r?\n/).filter(Boolean);
            const headers = (lines[0] ?? '').split(',').map((value) => value.trim().replace(/^\"|\"$/g, '')).filter(Boolean);
            if (!headers.length) return;
            const fields = headers.map((name) => ({ name: name.replace(/[^\w\u4e00-\u9fff]/g, '_') || 'field', label: name, role: '普通字段' as const, dataType: 'string' as const }));
            openModal({ kind: 'editor', creating: true, item: { id: createUuid(), name: file.name.replace(/\.csv$/i, ''), key: '', domainId: '', connection: connections[0] ?? '', schema: '', source: file.name, queryType: 'table_query', businessTheme: '', description: '', enabled: true, fields, updatedAt: '' } });
          };
          reader.readAsText(file);
        };
        input.click();
      } else if (method === 'quick') openModal({ kind: 'quick-dataset-source' });
      else openModal({ kind: 'editor', creating: true });
    }} />}
    {modal?.kind === 'quick-dataset-source' && <QuickDatasetSourceDialog connections={connections} datasets={catalog.datasets} onClose={closeModal} onCreate={(item) => openModal({ kind: 'editor', item, creating: true })} />}
    {modal?.kind === 'editor' && (tab === 'domains' ? <DomainEditor item={modal.item as Domain | undefined} onClose={closeModal} onSave={(item) => commit({ ...catalog, domains: upsert(catalog.domains, item) })} />
      : tab === 'datasets' ? <DatasetEditor item={modal.item as Dataset | undefined} catalog={catalog} connections={connections} onClose={closeModal} onSave={(item) => commit({ ...catalog, datasets: upsert(catalog.datasets, item) })} creating={modal.creating} />
      : <MemoryEditor item={modal.item as Memory | undefined} catalog={catalog} onClose={closeModal} onSave={(item) => commit({ ...catalog, memories: upsert(catalog.memories, item) })} />)}
    {modal?.kind === 'details' && <DatasetFieldPreview item={modal.item} onClose={closeModal} />}
    {modal?.kind === 'delete' && <AssetDialog title={`删除${label}`} description={`确定删除「${modal.item.name}」？${compactDelete ? '此操作不可撤销。' : ''}`} compact={compactDelete} onClose={closeModal}>
      {storageError && <p role="alert" className="text-sm text-[#c42828]">{storageError}</p>}
      <div className="flex justify-end gap-2"><button type="button" className={outlineButton} onClick={closeModal}>取消</button><button type="button" className="h-9 rounded-[8px] bg-[#c42828] px-4 text-sm text-white hover:bg-[#a71e1e]" onClick={() => confirmDelete(modal.item)}>删除</button></div>
    </AssetDialog>}
  </>;
}
