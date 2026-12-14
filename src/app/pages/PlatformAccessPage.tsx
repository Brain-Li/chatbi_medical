import { useRef, useState, type ReactNode } from 'react';
import * as Tabs from '@radix-ui/react-tabs';
import { FlaskConical, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../components/ui/dialog';
import { KnowledgeListPagination } from '../knowledge/KnowledgeListPagination';
import { control, outlineButton } from '../semanticAssets/AssetEditors';
import { getDemoAuthUsername } from '../utils/demoAuth';
import { PlatformEditor, Switch } from '../platformAccess/PlatformEditor';
import { loadRecords, modelSlots, modelTypes, newRecord, searchableValues, sourceAddress, storageKey, tabs, updateRecords, validateRecord, type Model, type PlatformRecord, type PlatformTab } from '../platformAccess/config';

const keys = Object.keys(tabs) as PlatformTab[];
const table = {
  sources: { action: '新建数据源', search: '搜索名称、地址或数据库…', width: 1080, headers: ['名称', '类型', '地址', '数据库 / Service', '租户', '创建者', '可见范围', '状态', '更新时间', '操作'], widths: ['9%', '12%', '', '12%', '7%', '6%', '12%', '6%', '150px', '116px'] },
  models: { action: '新增模型', search: '搜索当前页…', width: 1040, headers: ['名称', '类型', '模型', 'Base URL', '接口路径', '专属参数', '可见范围', '状态', '操作'], widths: ['8%', '9%', '', '16%', '11%', '16%', '12%', '6%', '116px'] },
  knowledge: { action: '新增知识库接口', search: '搜索当前页…', width: 950, headers: ['名称', 'API 地址', 'API Key', '模型', '可见范围', '说明', '状态', '操作'], widths: ['11%', '21%', '9%', '', '14%', '10%', '6%', '116px'] },
};
const iconButton = 'inline-flex size-8 shrink-0 items-center justify-center rounded-md text-[#4e5969] hover:bg-[#f2f3f5] hover:text-[#1d2129] focus-visible:outline-2 focus-visible:outline-[#4e5969]';

function CellText({ value, className = '' }: { value: string; className?: string }) {
  return <span className={`block truncate ${className}`} title={value || undefined}>{value || '—'}</span>;
}

function Tag({ children, tone = 'gray' }: { children: ReactNode; tone?: 'gray' | 'blue' | 'green' }) {
  return <span className={`inline-block max-w-full truncate rounded-md px-2 py-1 align-middle text-xs leading-4 ${tone === 'green' ? 'bg-[#e8f9eb] text-[#167a3b]' : tone === 'blue' ? 'bg-[#e8f3ff] text-[#165dff]' : 'bg-[#f2f3f5] text-[#4e5969]'}`}>{children}</span>;
}

function cells(item: PlatformRecord, models: Model[], hasKey: boolean): ReactNode[] {
  const name = <CellText value={item.name} className="font-medium text-[#1d2129]" />;
  const visibility = <Tag tone={item.visibility === '当前租户全员可见' ? 'green' : 'gray'}>{item.visibility}</Tag>;
  if (item.kind === 'sources') return [name, <Tag tone="blue">{item.type}</Tag>, <CellText value={sourceAddress(item)} className="font-mono text-xs" />, <CellText value={item.database} />, <CellText value={item.tenant} />, <CellText value={item.creator} />, visibility];
  if (item.kind === 'models') {
    const params = [item.context && `窗口 ${item.context}`, item.output && `输出 ${item.output}`].filter(Boolean).join(' / ');
    return [name, <Tag>{item.type}</Tag>, <CellText value={item.model} />, <CellText value={item.url} />, <CellText value={item.path} />, <CellText value={params} />, visibility];
  }
  const linked = modelSlots.flatMap(({ key, label }) => {
    const model = models.find(({ id }) => id === item[key]);
    return model ? [`${label}：${model.name}${model.enabled ? '' : '（已停用）'}`] : [];
  });
  return [name, <CellText value={item.url} />, <Tag tone={hasKey ? 'green' : 'gray'}>{hasKey ? '已配置' : '未配置'}</Tag>, <CellText value={linked.join(' / ') || '未设置'} />, visibility, <CellText value={item.description} />];
}

export default function PlatformAccessPage() {
  const [tab, setTab] = useState<PlatformTab>('sources');
  const [records, setRecords] = useState(() => loadRecords({ getItem: (key) => window.localStorage.getItem(key) }));
  const [secrets, setSecrets] = useState<Record<string, string>>({});

  function commit(item: PlatformRecord, remove = false, secret?: string) {
    const next = updateRecords(records, item, remove);
    try { window.localStorage.setItem(storageKey, JSON.stringify(next)); } catch { return false; }
    setRecords(next);
    if (remove || secret !== undefined) setSecrets((current) => {
      const nextSecrets = { ...current };
      if (remove || !secret) delete nextSecrets[item.id];
      else nextSecrets[item.id] = secret;
      return nextSecrets;
    });
    return true;
  }

  return <Tabs.Root value={tab} onValueChange={(value) => setTab(value as PlatformTab)} className="flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-white text-[#1d2129]">
    <div className="shrink-0 px-3 pt-4 sm:px-[22px] sm:pt-[22px]">
      <h1 className="text-xl font-semibold leading-7">平台接入</h1>
      <Tabs.List aria-label="平台接入分类" className="mt-2 flex gap-7 border-b border-[#e5e6eb] sm:gap-8">
        {keys.map((key) => <Tabs.Trigger key={key} value={key} className="relative h-10 whitespace-nowrap text-sm text-[#4e5969] outline-none hover:text-[#1d2129] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#165dff]/30 data-[state=active]:font-semibold data-[state=active]:text-[#1d2129] data-[state=active]:after:absolute data-[state=active]:after:inset-x-0 data-[state=active]:after:bottom-0 data-[state=active]:after:h-0.5 data-[state=active]:after:rounded-full data-[state=active]:after:bg-[#1d2129]">{tabs[key]}</Tabs.Trigger>)}
      </Tabs.List>
    </div>
    {keys.map((key) => <Tabs.Content key={key} value={key} className="flex min-h-0 min-w-0 flex-1 flex-col outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#165dff]/25 data-[state=inactive]:hidden">
      {key === tab && <PlatformList tab={key} records={records} secrets={secrets} commit={commit} />}
    </Tabs.Content>)}
  </Tabs.Root>;
}

type Overlay = { kind: 'edit'; item: PlatformRecord; editing: boolean } | { kind: 'delete' | 'test'; item: PlatformRecord };
function PlatformList({ tab, records, secrets, commit }: { tab: PlatformTab; records: PlatformRecord[]; secrets: Record<string, string>; commit: (item: PlatformRecord, remove?: boolean, secret?: string) => boolean }) {
  const [query, setQuery] = useState('');
  const [modelType, setModelType] = useState('');
  const [requestedPage, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [overlay, setOverlay] = useState<Overlay>();
  const [error, setError] = useState('');
  const scroll = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const create = useRef<HTMLButtonElement>(null);
  const config = table[tab];
  const models = records.filter((record): record is Model => record.kind === 'models');
  const filtered = records.filter((item) => item.kind === tab && (!modelType || (item.kind === 'models' && item.type === modelType)) && searchableValues(item).some((value) => value.toLowerCase().includes(query.trim().toLowerCase())));
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const page = Math.min(requestedPage, totalPages);
  const rows = filtered.slice((page - 1) * pageSize, page * pageSize);

  function changePage(next: number) { setPage(next); if (scroll.current) scroll.current.scrollTop = 0; }
  function open(next: Overlay, origin: HTMLButtonElement) { trigger.current = origin; setError(''); setOverlay(next); }
  function close() { setOverlay(undefined); setError(''); }
  function restoreFocus() { (trigger.current?.isConnected ? trigger.current : create.current)?.focus(); }
  function remove(item: PlatformRecord) {
    if (!commit(item, true)) { setError('未能删除配置，请稍后重试。'); return; }
    changePage(Math.min(page, Math.max(1, Math.ceil((filtered.length - 1) / pageSize))));
    close();
  }
  const validationError = overlay?.kind === 'test' ? validateRecord(overlay.item) : '';

  return <>
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 px-3 py-4 sm:px-[22px]">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
        <label className="relative w-64 max-w-full"><Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#646a73]" /><input type="search" aria-label={`搜索${tabs[tab]}`} className={`${control} rounded-[12px] pl-9`} value={query} placeholder={config.search} onChange={(event) => { setQuery(event.target.value); changePage(1); }} /></label>
        {tab === 'models' && <select aria-label="筛选模型类型" className={`${control} w-40 rounded-[12px]`} value={modelType} onChange={(event) => { setModelType(event.target.value); changePage(1); }}><option value="">模型类型</option>{modelTypes.map((type) => <option key={type}>{type}</option>)}</select>}
      </div>
      <button ref={create} type="button" className={`${outlineButton} ml-auto rounded-[12px]`} onClick={(event) => open({ kind: 'edit', item: newRecord(tab, getDemoAuthUsername()), editing: false }, event.currentTarget)}><Plus aria-hidden="true" className="size-4" />{config.action}</button>
    </div>
    {!overlay && error && <p role="alert" className="mx-3 mb-2 text-sm text-[#c42828] sm:mx-[22px]">{error}</p>}
    <div ref={scroll} className="mx-3 min-h-0 flex-1 overflow-auto sm:mx-[22px]" tabIndex={0} aria-label={`${tabs[tab]}列表滚动区`}>
      <table aria-label={`${tabs[tab]}列表`} className="w-full table-fixed border-separate border-spacing-0 whitespace-nowrap text-left text-sm" style={{ minWidth: config.width }}>
        <colgroup>{config.widths.map((width, index) => <col key={index} style={width ? { width } : undefined} />)}</colgroup>
        <thead className="sticky top-0 z-10 bg-[#f7f8fa] text-[#4e5969]"><tr>{config.headers.map((header, index) => <th key={header} scope="col" className={`h-11 border-b border-[#e5e6eb] px-3 font-medium ${index === config.headers.length - 1 ? 'text-right' : ''}`}>{header}</th>)}</tr></thead>
        <tbody>{rows.length ? rows.map((item) => <tr key={item.id} className="text-[#4e5969] hover:bg-[#fafbfc]">
          {[...cells(item, models, Boolean(secrets[item.id])), <Switch checked={item.enabled} label={`${item.name}的状态`} onToggle={() => {
            setError(commit(item.kind === 'sources' ? { ...item, enabled: !item.enabled, updatedAt: new Date().toLocaleString('zh-CN', { hour12: false, timeZone: 'Asia/Shanghai' }) } : { ...item, enabled: !item.enabled }) ? '' : '未能保存状态，请稍后重试。');
          }} />, ...(item.kind === 'sources' ? [<CellText value={item.updatedAt} className="tabular-nums" />] : [])].map((cell, index) => <td key={index} className="h-[58px] border-b border-[#e5e6eb] px-3 align-middle">{cell}</td>)}
          <td className="h-[58px] border-b border-[#e5e6eb] pr-2 align-middle"><div className="flex justify-end">
            <button type="button" className={iconButton} title={item.kind === 'sources' ? '测试连接' : '验证'} aria-label={`验证${item.name}`} onClick={(event) => open({ kind: 'test', item }, event.currentTarget)}><FlaskConical aria-hidden="true" className="size-4" /></button>
            <button type="button" className={iconButton} title="编辑" aria-label={`编辑${item.name}`} onClick={(event) => open({ kind: 'edit', item, editing: true }, event.currentTarget)}><Pencil aria-hidden="true" className="size-4" /></button>
            <button type="button" className={`${iconButton} hover:text-[#c42828]`} title="删除" aria-label={`删除${item.name}`} onClick={(event) => open({ kind: 'delete', item }, event.currentTarget)}><Trash2 aria-hidden="true" className="size-4" /></button>
          </div></td>
        </tr>) : <tr><td colSpan={config.headers.length} className="h-32 text-center text-[#646a73]">{query.trim() || modelType ? '未找到匹配的配置' : `暂无${tabs[tab]}配置`}</td></tr>}</tbody>
      </table>
    </div>
    <KnowledgeListPagination label="平台接入分页" count={filtered.length} pageSize={pageSize} page={page} totalPages={totalPages} onPageChange={changePage} onPageSizeChange={(size) => { setPageSize(size); changePage(1); }} showJump nativePageSize />
    {overlay?.kind === 'edit' && <PlatformEditor item={overlay.item} editing={overlay.editing} models={models} savedSecret={secrets[overlay.item.id] ?? ''} onClose={close} onRestoreFocus={restoreFocus} onSave={(item, secret) => {
      if (!commit(item, false, secret)) return false;
      if (!overlay.editing) changePage(1);
      close();
      return true;
    }} />}
    {overlay && overlay.kind !== 'edit' && <Dialog open onOpenChange={(value) => { if (!value) close(); }}>
      <DialogContent className="rounded-[16px] bg-white text-[#1d2129]" overlayClassName="bg-[#1d293f]/50" onCloseAutoFocus={(event) => { event.preventDefault(); restoreFocus(); }}>
        <DialogTitle className="pr-6 text-lg">{overlay.kind === 'delete' ? '删除配置' : '配置验证'}</DialogTitle>
        <DialogDescription className="break-words text-sm text-[#4e5969]">{overlay.kind === 'delete' ? `确定删除「${overlay.item.name}」？此操作无法撤销。${overlay.item.kind === 'models' ? '引用该模型的知识库配置将解除关联。' : ''}` : validationError || '配置格式有效；尚未接入后端，未测试实际连通性。'}</DialogDescription>
        {error && <p role="alert" className="text-sm text-[#c42828]">{error}</p>}
        <div className="flex justify-end gap-2"><button type="button" className={outlineButton} onClick={close}>{overlay.kind === 'delete' ? '取消' : '关闭'}</button>{overlay.kind === 'delete' && <button type="button" className="h-9 rounded-[8px] bg-[#c42828] px-4 text-sm text-white hover:bg-[#a71e1e] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c42828]" onClick={() => remove(overlay.item)}>删除</button>}</div>
      </DialogContent>
    </Dialog>}
  </>;
}
