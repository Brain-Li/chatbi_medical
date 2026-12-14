import { cloneElement, useEffect, useId, useRef, useState, type FormEvent, type ReactElement, type ReactNode } from 'react';
import { Check, Eye, Info, Plus, Search, Trash2 } from 'lucide-react';
import { createUuid } from '../utils/createUuid';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { cn } from '../components/ui/utils';
import { getDemoAuthUsername } from '../utils/demoAuth';
import {
  buildDatasetAtomicMetrics, categoryOptions, fieldAggregations, fieldExtensions, fieldRoles, legacyAdminVisibility, matchesSearch,
  rowFilterOperators, rowFilterSources, scopeOptions, timeStamp, visibilityOptions,
  type AssetField, type Catalog, type Dataset, type Domain, type Memory, type RowFilterRule,
} from './catalog';

export const outlineButton = 'inline-flex h-9 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-[10px] border border-[#e5e6eb] bg-white px-3 text-sm text-[#4e5969] transition-colors hover:bg-[#f7f8fa] focus-visible:outline-2 focus-visible:outline-[#4e5969] disabled:opacity-40';
const primaryButton = 'inline-flex h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-[9px] bg-[#1d2129] px-5 text-sm text-white hover:bg-[#343842] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1d2129]';
export const control = 'h-9 w-full min-w-0 rounded-[8px] border border-[#e5e6eb] bg-white px-3 text-sm font-normal text-[#1d2129] outline-none placeholder:text-[#86909c] focus:border-[#4e5969] focus:ring-2 focus:ring-[#1d2129]/10 disabled:bg-[#f2f3f5] disabled:text-[#4e5969]';
const textArea = `${control} h-auto resize-y py-2 leading-6`;
const panel = 'rounded-[16px] border border-[#f0f1f3] p-4 sm:p-5';
const domainNameLimit = 10;
const domainDescriptionLimit = 200;
const datasetDescriptionLimit = 500;
const unassignedDomain = '__unassigned__';
const characterSegmenter = new Intl.Segmenter('zh-CN', { granularity: 'grapheme' });
const characters = (value: string) => Array.from(characterSegmenter.segment(value), ({ segment }) => segment);

export function AssetDialog({ title, description, wide, compact, contained, onClose, children }: { title: string; description?: string; wide?: boolean; compact?: boolean; contained?: boolean; onClose: () => void; children: ReactNode }) {
  const width = compact ? 'w-[calc(100%-2rem)] max-w-[440px] sm:max-w-[440px]' : wide ? 'sm:max-w-[1060px]' : 'sm:max-w-[708px]';
  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent className={cn('max-h-[calc(100dvh-2rem)] rounded-[16px] bg-white p-5 text-[#1d2129] sm:p-6', contained ? 'flex flex-col gap-3 overflow-clip' : 'overflow-y-auto', width)} overlayClassName="bg-[#1d293f]/50" {...(!description && { 'aria-describedby': undefined })}>
      <div className="shrink-0 space-y-2 pr-6">
        <DialogTitle className="text-xl leading-7">{title}</DialogTitle>
        {description && <DialogDescription className="text-sm leading-5 text-[#646a73]">{description}</DialogDescription>}
      </div>
      {children}
    </DialogContent>
  </Dialog>;
}

function Field({ label, children }: { label: string; children: ReactElement<{ id?: string }> }) {
  const id = useId();
  return <div className="grid min-w-0 gap-1.5 text-sm font-medium text-[#4e5969]"><label htmlFor={id} className="text-sm">{label}</label>{cloneElement(children, { id })}</div>;
}

function Options({ items }: { items: readonly string[] }) {
  return <>{items.map((item) => <option key={item}>{item}</option>)}</>;
}

function Footer({ onCancel, action = '保存', back = '取消' }: { onCancel: () => void; action?: string; back?: string }) {
  return <div className="flex justify-end gap-2 pt-2">
    <button type="button" onClick={onCancel} className={`${outlineButton} min-w-[76px]`}>{back}</button>
    <button type="submit" className={`${primaryButton} min-w-[76px]`}>{action}</button>
  </div>;
}

function ErrorText({ text }: { text: string }) {
  return text ? <p role="alert" className="text-sm text-[#c42828]">{text}</p> : null;
}

function AssetSelect<T extends string>({ id, label, options, optionLabel, placeholder, compact, fullWidth, value, onChange }: {
  id?: string;
  label?: string;
  options: readonly T[];
  optionLabel?: (option: T) => string;
  placeholder?: string;
  compact?: boolean;
  fullWidth?: boolean;
  value: NoInfer<T> | '';
  onChange: (value: T) => void;
}) {
  return <Select value={value} onValueChange={(next) => { const option = options.find((entry) => entry === next); if (option !== undefined) onChange(option); }}>
    <SelectTrigger id={id} aria-label={label} className={cn(
      'min-w-0 rounded-[8px] border-[#e5e6eb] bg-white text-[#1d2129] transition-colors hover:border-[#c9cdd4] hover:bg-[#f7f8fa] focus-visible:border-[#165dff] focus-visible:ring-2 focus-visible:ring-[#165dff]/20 data-[state=open]:border-[#165dff]',
      (fullWidth || compact) && 'w-full',
      compact && 'gap-1 px-2.5 data-[size=default]:h-8',
    )}>
      <SelectValue placeholder={placeholder} />
    </SelectTrigger>
    <SelectContent align="start" className={cn('z-[60] rounded-[8px] border-[#e5e6eb] bg-white text-[#1d2129] shadow-lg', fullWidth && 'w-[var(--radix-select-trigger-width)] min-w-0')} viewportClassName={cn('h-auto', fullWidth && 'min-w-0')}>
      {options.map((option) => <SelectItem key={option} value={option} className="min-h-8 rounded-[5px] focus:bg-[#f2f3f5] focus:text-[#1d2129] data-[state=checked]:font-medium data-[state=checked]:text-[#165dff]">{optionLabel?.(option) ?? option}</SelectItem>)}
    </SelectContent>
  </Select>;
}

function DomainNameInput({ id, value, onChange }: { id?: string; value: string; onChange: (value: string) => void }) {
  const limitId = useId();
  const composing = useRef(false);
  const length = characters(value).length;
  function limitName(next: string) { onChange(characters(next).slice(0, domainNameLimit).join('')); }

  return <div className="relative min-w-0">
    <input id={id} required aria-describedby={limitId} className={`${control} pr-16`} value={value}
      onChange={(event) => { if (composing.current) onChange(event.target.value); else limitName(event.target.value); }}
      onCompositionStart={() => { composing.current = true; }}
      onCompositionEnd={(event) => { composing.current = false; limitName(event.currentTarget.value); }} />
    <span id={limitId} className="sr-only">最多 {domainNameLimit} 个字符</span>
    <span aria-hidden="true" className={`pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs font-normal tabular-nums ${length > domainNameLimit ? 'text-[#c42828]' : 'text-[#646a73]'}`}>
      {length}/{domainNameLimit}
    </span>
  </div>;
}

function DescriptionInput({ id, value, limit, className, onChange }: { id?: string; value: string; limit: number; className?: string; onChange: (value: string) => void }) {
  const limitId = useId();
  const [composition, setComposition] = useState<string | null>(null);
  const displayed = composition ?? value;
  const length = characters(displayed).length;
  function limitDescription(input: HTMLTextAreaElement) {
    const next = input.value;
    const parts = characters(next);
    if (parts.length <= limit || parts.length < characters(value).length) {
      onChange(next);
      return;
    }

    // Trim overflowing input before the caret without deleting the existing text after it.
    if (characters(value).length <= limit) {
      const tail = next.slice(input.selectionEnd);
      const head = characters(next.slice(0, input.selectionEnd));
      const available = limit - characters(tail).length;
      if (available >= 0) {
        const prefix = head.slice(0, available).join('');
        input.value = prefix + tail;
        input.setSelectionRange(prefix.length, prefix.length);
        onChange(input.value);
      }
    }
  }

  return <div className={cn('grid h-28 min-h-20 min-w-0 resize-y grid-rows-[minmax(0,1fr)_auto] overflow-hidden rounded-[8px] border border-[#e5e6eb] bg-white focus-within:border-[#4e5969] focus-within:ring-2 focus-within:ring-[#1d2129]/10', className)}>
    <textarea id={id} rows={3} aria-describedby={limitId} className="w-full min-w-0 resize-none bg-transparent px-3 pt-2 text-sm font-normal leading-6 text-[#1d2129] outline-none" value={displayed}
      onChange={(event) => { if (composition !== null) setComposition(event.target.value); else limitDescription(event.currentTarget); }}
      onCompositionStart={(event) => setComposition(event.currentTarget.value)}
      onCompositionEnd={(event) => { setComposition(null); limitDescription(event.currentTarget); }} />
    <span id={limitId} className="sr-only">最多 {limit} 个字符</span>
    <span aria-hidden="true" className={`pointer-events-none justify-self-end pb-1.5 pr-5 text-xs font-normal tabular-nums ${length > limit ? 'text-[#c42828]' : 'text-[#646a73]'}`}>
      {length}/{limit}
    </span>
  </div>;
}

const ruleSourceOptions = ['department', 'user'] as const;
const settingTitle = 'text-sm font-medium leading-5 text-[#1d2129]';
const settingDescription = 'text-sm leading-5 text-[#646a73]';

function RowFilterEditor({ rules, onChange }: { rules: RowFilterRule[]; onChange: (rules: RowFilterRule[]) => void }) {
  function updateRule(id: string, patch: Partial<RowFilterRule>) {
    onChange(rules.map((rule) => rule.id === id ? { ...rule, ...patch } : rule));
  }

  return <div className="mt-2.5 grid gap-2">
    {rules.map((rule, index) => <div key={rule.id} role="group" aria-label={`规则 ${index + 1}`} className="grid grid-cols-[minmax(0,1fr)_90px_32px] items-center gap-2 border-t border-[#e5e6eb] pt-2.5 sm:grid-cols-[minmax(0,1fr)_90px_minmax(0,1fr)_32px]">
      <input aria-label="列名" placeholder="列名，如 org_code" className={`${control} h-8 px-2.5`} value={rule.column} onChange={(event) => updateRule(rule.id, { column: event.target.value })} />
      <AssetSelect compact label="运算符" options={rowFilterOperators} value={rule.operator} onChange={(operator) => updateRule(rule.id, { operator })} />
      <div className="col-span-2 col-start-1 row-start-2 min-w-0 sm:col-span-1 sm:col-start-3 sm:row-start-1">
        <AssetSelect compact label="编码字段" placeholder="选择编码字段" options={ruleSourceOptions} optionLabel={(source) => rowFilterSources[source]} value={rule.source} onChange={(source) => updateRule(rule.id, { source })} />
      </div>
      <button type="button" title="删除规则" aria-label={`删除规则 ${index + 1}`} onClick={() => onChange(rules.filter(({ id }) => id !== rule.id))} className={cn(outlineButton, 'col-start-3 row-start-1 size-8 rounded-[8px] p-0 hover:border-[#f4cccc] hover:bg-[#fff1f0] hover:text-[#b32323] sm:col-start-4')}>
        <Trash2 aria-hidden="true" className="size-[18px] shrink-0" />
      </button>
      {rule.source && <p className={`${settingDescription} col-span-2 col-start-1 row-start-3 break-all sm:col-span-1 sm:col-start-3 sm:row-start-2`}>{rule.source === 'department' ? '当前用户暂无部门编码' : `当前登录账号：${getDemoAuthUsername()}`}</p>}
    </div>)}
    <button type="button" className={`${outlineButton} h-8 w-full rounded-[8px] border-dashed bg-transparent hover:bg-white`} onClick={() => onChange([...rules, { id: createUuid(), column: '', operator: '=', source: '' }])}>
      <Plus aria-hidden="true" className="size-3.5" />添加规则
    </button>
  </div>;
}

export function DomainEditor({ item, onClose, onSave }: { item?: Domain; onClose: () => void; onSave: (value: Domain) => boolean }) {
  const [draft, setDraft] = useState<Domain>(() => item ?? { id: createUuid(), name: '', description: '', enabled: true, rowFilter: false, visibility: visibilityOptions[0], updatedAt: '' });
  const [error, setError] = useState('');
  const rulePanelId = useId();
  const usesLegacyVisibility = draft.visibility === legacyAdminVisibility;
  function update(patch: Partial<Domain>) { setDraft((current) => ({ ...current, ...patch })); setError(''); }
  function submit(event: FormEvent) {
    event.preventDefault();
    const name = draft.name.trim();
    if (!name) return setError('请输入数据域名称。');
    if (characters(name).length > domainNameLimit) return setError(`数据域名称最多 ${domainNameLimit} 个字符。`);
    if (characters(draft.description).length > domainDescriptionLimit) return setError(`数据域描述最多 ${domainDescriptionLimit} 个字符。`);
    const rowFilterRules = (draft.rowFilterRules ?? []).map((rule) => ({ ...rule, column: rule.column.trim() }));
    const incompleteRule = rowFilterRules.findIndex(({ column, source }) => !column || !source);
    if (draft.rowFilter && incompleteRule >= 0) return setError(`请填写第 ${incompleteRule + 1} 条规则的列名并选择编码字段。`);
    if (onSave({ ...draft, name, rowFilterRules, description: draft.description.trim(), updatedAt: timeStamp() })) onClose();
    else setError('未能保存更改，请检查浏览器存储空间后重试。');
  }
  return <AssetDialog title={`${item ? '编辑' : '新建'}数据域`} onClose={onClose}>
    <form className="space-y-4" onSubmit={submit}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="名称 *"><DomainNameInput value={draft.name} onChange={(name) => update({ name })} /></Field>
        <Field label="状态"><AssetSelect options={['启用', '停用']} value={draft.enabled ? '启用' : '停用'} onChange={(status) => update({ enabled: status === '启用' })} /></Field>
      </div>
      <div className="divide-y divide-[#e5e6eb] rounded-[8px] border border-[#e5e6eb] bg-[#f7f8fa] px-3 sm:px-4">
        <div className="py-2.5">
          <div className="flex items-center justify-between gap-3">
            <h3 className={settingTitle}>行权限过滤</h3>
            <label className="flex min-h-8 shrink-0 cursor-pointer items-center gap-1.5 text-sm text-[#4e5969]"><input type="checkbox" className="size-3.5 accent-[#1d2129]" aria-controls={rulePanelId} checked={draft.rowFilter} onChange={(event) => update({ rowFilter: event.target.checked })} />启用</label>
          </div>
          <div id={rulePanelId} hidden={!draft.rowFilter}>
            {draft.rowFilter && <RowFilterEditor rules={draft.rowFilterRules ?? []} onChange={(rowFilterRules) => update({ rowFilterRules })} />}
          </div>
        </div>
        <div className="grid items-center gap-2 py-2.5 sm:grid-cols-[minmax(0,1fr)_200px] sm:gap-4">
          <h3 className={`flex items-center gap-1.5 ${settingTitle}`}><Eye aria-hidden="true" className="size-3.5" />可见范围</h3>
          <AssetSelect compact label="可见范围" options={visibilityOptions}
            value={usesLegacyVisibility ? '' : draft.visibility}
            placeholder={usesLegacyVisibility ? `${legacyAdminVisibility}（旧设置）` : undefined}
            onChange={(visibility) => update({ visibility })} />
        </div>
      </div>
      <Field label="描述"><DescriptionInput limit={domainDescriptionLimit} value={draft.description} onChange={(description) => update({ description })} /></Field>
      <ErrorText text={error} /><Footer onCancel={onClose} />
    </form>
  </AssetDialog>;
}

export function MemoryEditor({ item, catalog, onClose, onSave }: { item?: Memory; catalog: Catalog; onClose: () => void; onSave: (value: Memory) => boolean }) {
  const [draft, setDraft] = useState<Memory>(() => item ?? { id: createUuid(), name: '', content: '', scope: '数据集', category: '术语定义', targetId: '', uses: 0, updatedAt: '' });
  const [error, setError] = useState('');
  const targets = draft.scope === '数据域' ? catalog.domains : catalog.datasets;
  function update(patch: Partial<Memory>) { setDraft({ ...draft, ...patch }); setError(''); }
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!draft.name.trim() || !draft.content.trim()) return setError('请输入名称和内容。');
    if (draft.scope !== '全局' && !targets.some(({ id }) => id === draft.targetId)) return setError(`请选择${draft.scope}。`);
    if (onSave({ ...draft, name: draft.name.trim(), content: draft.content.trim(), updatedAt: timeStamp() })) onClose();
    else setError('未能保存更改，请检查浏览器存储空间后重试。');
  }
  return <AssetDialog title={`${item ? '编辑' : '新建'}记忆`} onClose={onClose}>
    <form className="space-y-4" onSubmit={submit}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="范围 *"><select className={control} value={draft.scope} onChange={(event) => update({ scope: event.target.value as Memory['scope'], targetId: '' })}><Options items={scopeOptions} /></select></Field>
        <Field label="类别 *"><select className={control} value={draft.category} onChange={(event) => update({ category: event.target.value as Memory['category'] })}><Options items={categoryOptions} /></select></Field>
      </div>
      {draft.scope !== '全局' && <Field label={`${draft.scope} *`}><select required className={control} value={draft.targetId} onChange={(event) => update({ targetId: event.target.value })}>
        <option value="">请选择{draft.scope}</option>{targets.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
      </select></Field>}
      <Field label="名称 *"><input className={control} required value={draft.name} onChange={(event) => update({ name: event.target.value })} /></Field>
      <Field label="内容 *"><textarea className={textArea} required rows={5} value={draft.content} onChange={(event) => update({ content: event.target.value })} /></Field>
      <ErrorText text={error} /><Footer onCancel={onClose} />
    </form>
  </AssetDialog>;
}

const fieldTypeLabels = { string: '字符串', number: '数值', date: '日期', boolean: '布尔值' };
const fieldEditorHeaders = ['字段名称', '语义名称', '字段类型', '分类', '扩展配置', '说明', '原子指标', '操作'];
const fieldRoleLabel = (role: AssetField['role']) => role.replace(/字段$/, '');
const fieldTypeLabel = (field: AssetField) => field.sourceType ?? (field.dataType ? fieldTypeLabels[field.dataType] : '');
type DraftField = AssetField & { draftId: string };
type DatasetDraft = Omit<Dataset, 'fields'> & { fields: DraftField[] };

function FieldExtensionInput({ field, label, onChange }: { field: AssetField; label: string; onChange: (patch: Partial<AssetField>) => void }) {
  if (field.role === '度量字段') {
    return <AssetSelect fullWidth label={label} options={['NONE', ...fieldAggregations]} value={field.defaultAggregation ?? 'NONE'}
      optionLabel={(option) => option === 'NONE' ? '未设置' : option} onChange={(defaultAggregation) => onChange({ defaultAggregation })} />;
  }
  if (field.role === '隐藏字段') return <span className="px-3 text-[#86909c]">—</span>;
  const options = fieldExtensions[field.role];
  return <AssetSelect fullWidth label={label} options={['none', ...options]} value={field.extension ?? 'none'}
    optionLabel={(option) => option === 'none' ? '未设置' : option}
    onChange={(extension) => onChange({ extension: extension === 'none' ? undefined : extension })} />;
}

const datasetEditorSteps = ['基本信息', '字段配置'] as const;

export function DatasetEditor({ item, catalog, connections, onClose, onSave, creating = false }: { item?: Dataset; catalog: Catalog; connections: string[]; onClose: () => void; onSave: (value: Dataset) => boolean; creating?: boolean }) {
  const [draft, setDraft] = useState<DatasetDraft>(() => {
    const dataset: Dataset = item ?? {
      id: createUuid(), name: '', key: '', domainId: '', connection: connections[0] ?? '', schema: '', source: '', queryType: 'table_query',
      businessTheme: '', description: '', enabled: true, fields: [], updatedAt: '',
    };
    return { ...dataset, fields: dataset.fields.map((field) => ({ ...field, draftId: createUuid() })) };
  });
  const [step, setStep] = useState<1 | 2>(1);
  const formId = useId();
  const currentStepLabel = useRef<HTMLSpanElement>(null);
  const previousStep = useRef(step);
  const [error, setError] = useState('');
  const [fieldQuery, setFieldQuery] = useState('');
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const pendingFieldFocus = useRef<string | null>(null);
  const domain = catalog.domains.find(({ id }) => id === draft.domainId);
  const domainNames = new Map(catalog.domains.map(({ id, name }) => [id, name]));
  const domainOptions = [unassignedDomain, ...domainNames.keys()];
  const visibleFields = draft.fields.filter((field) => field.draftId === focusedField || matchesSearch(fieldQuery, field.name, field.label));

  useEffect(() => {
    if (previousStep.current === step) return;
    previousStep.current = step;
    currentStepLabel.current?.focus({ preventScroll: true });
  }, [step]);

  function update(patch: Partial<DatasetDraft>) { setDraft((current) => ({ ...current, ...patch })); setError(''); }
  function updateField(draftId: string, patch: Partial<AssetField>) {
    update({ fields: draft.fields.map((field) => field.draftId === draftId ? { ...field, ...patch } : field) });
  }
  function addField() {
    const draftId = createUuid();
    pendingFieldFocus.current = draftId;
    setFieldQuery('');
    update({ fields: [...draft.fields, { draftId, name: '', label: '', role: '普通字段' }] });
  }
  function setFieldRole(field: DraftField, role: AssetField['role']) {
    updateField(field.draftId, {
      role,
      extension: undefined,
      defaultAggregation: role === '度量字段' ? 'SUM' : undefined,
      atomicMetric: role !== '隐藏字段' && field.atomicMetric,
    });
  }

  function goToBasicInfo() {
    setError('');
    setStep(1);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (step === 1) {
      if (!draft.name.trim() || !draft.key.trim() || (!item && (!draft.schema.trim() || !draft.source.trim()))) return setError('请填写所有必填项。');
      if (!/^[a-zA-Z_][a-zA-Z0-9_-]*$/.test(draft.key.trim())) return setError('英文标识须以字母或下划线开头，仅可包含字母、数字、下划线或连字符。');
      if (catalog.datasets.some((other) => other.id !== draft.id && other.key.toLowerCase() === draft.key.trim().toLowerCase())) return setError('英文标识已存在。');
      if (characters(draft.description).length > datasetDescriptionLimit) return setError(`数据集描述最多 ${datasetDescriptionLimit} 个字符。`);
      setError('');
      setFieldQuery('');
      setFocusedField(null);
      setStep(2);
      return;
    }
    const fields = draft.fields.map(({ draftId, ...field }) => ({
      ...field, name: field.name.trim(), label: field.label.trim(), sourceType: field.sourceType?.trim(), description: field.description?.trim(),
    }));
    if (!fields.length || fields.some(({ name, label }) => !name || !label)) {
      setFieldQuery('');
      return setError('至少配置一个字段，并填写字段名称和语义名称。');
    }
    if (new Set(fields.map(({ name }) => name.toLowerCase())).size !== fields.length) {
      setFieldQuery('');
      return setError('字段名称不能重复。');
    }
    const value = {
      ...draft, fields, name: draft.name.trim(), key: draft.key.trim(), schema: draft.schema.trim(), source: draft.source.trim(),
      businessTheme: draft.businessTheme.trim(), description: draft.description.trim(), filterSql: draft.filterSql?.trim(),
      atomicMetrics: buildDatasetAtomicMetrics(fields), updatedAt: timeStamp(),
    };
    if (onSave(value)) onClose();
    else setError('未能保存更改，请检查浏览器存储空间后重试。');
  }
  return <AssetDialog title={item && !creating ? '编辑数据集' : '新建数据集'} wide contained={step === 2} onClose={onClose}>
    <ol aria-label="配置步骤" className="flex shrink-0 flex-wrap items-center gap-x-1.5 gap-y-1">
      {datasetEditorSteps.map((label, index) => {
        const number = index + 1;
        const current = number === step;
        const completed = number < step;
        const stepClass = 'inline-flex min-h-9 items-center gap-2 whitespace-nowrap rounded-lg px-2 text-sm leading-5';
        const content = <>
          <span aria-hidden="true" className={cn('inline-flex size-6 shrink-0 items-center justify-center rounded-full border text-sm font-semibold tabular-nums',
            current ? 'border-[#165dff] bg-[#165dff] text-white' : completed ? 'border-[#dbe8ff] bg-[#e8f3ff] text-[#165dff]' : 'border-[#c9cdd4] text-[#4e5969]')}>
            {completed ? <Check className="size-3.5" /> : number}
          </span>
          {label}
        </>;
        return <li key={label} className={cn('flex items-center gap-1.5', index > 0 && "before:h-px before:w-5 before:bg-[#c9cdd4] before:content-[''] sm:before:w-7")}>
          {current ? <span ref={currentStepLabel} aria-current="step" tabIndex={-1}
            className={cn(stepClass, 'bg-[#f0f6ff] font-semibold text-[#165dff] outline-none')}>{content}</span>
            : <button type={completed ? 'button' : 'submit'} form={formId} onClick={completed ? goToBasicInfo : undefined}
              className={cn(stepClass, 'cursor-pointer font-medium text-[#4e5969] transition-colors hover:bg-[#f0f6ff] hover:text-[#165dff] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#165dff]')}>{content}</button>}
        </li>;
      })}
    </ol>
    <form id={formId} className={step === 1 ? 'space-y-4' : 'flex min-h-0 flex-col gap-3'} onSubmit={submit}>
      {step === 1 ? <>
        <section className={cn(panel, 'space-y-3 bg-[#f7f8fa] sm:p-4')}>
          <h3 className="font-semibold">来源配置</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="数据库连接"><select required disabled={!!item} className={control} value={draft.connection} onChange={(event) => update({ connection: event.target.value })}><option value="">请选择数据库连接</option><Options items={[...new Set([...connections, ...(draft.connection ? [draft.connection] : [])])]} /></select></Field>
            <Field label={item ? '库 / Schema' : '库 / Schema *'}><input required={!item} disabled={!!item} className={control} value={draft.schema} onChange={(event) => update({ schema: event.target.value })} /></Field>
          </div>
          <Field label={item ? '来源数据表' : '来源数据表 *'}><input required={!item} disabled={!!item} className={`${control} font-mono`} value={item ? [draft.schema, draft.source].filter(Boolean).join('.') : draft.source} onChange={(event) => update({ source: event.target.value })} placeholder="请输入来源数据表" /></Field>
        </section>
        <section className={cn(panel, 'space-y-3 sm:p-4')}>
          <h3 className="font-semibold">数据集信息</h3>
          <div className="grid gap-x-4 gap-y-3 sm:grid-cols-3">
            <Field label="数据集名称 *"><input required className={control} value={draft.name} onChange={(event) => update({ name: event.target.value })} /></Field>
            <Field label="英文标识 *"><input required className={control} value={draft.key} onChange={(event) => update({ key: event.target.value })} /></Field>
            <Field label="数据域">
              <AssetSelect fullWidth options={domainOptions} value={domain?.id ?? unassignedDomain}
                optionLabel={(id) => domainNames.get(id) ?? '未分配数据域'}
                onChange={(id) => update({ domainId: id === unassignedDomain ? '' : id })} />
            </Field>
            <Field label="业务主题"><input className={control} value={draft.businessTheme} onChange={(event) => update({ businessTheme: event.target.value })} /></Field>
            <Field label="状态">
              <AssetSelect fullWidth options={['启用', '停用']} value={draft.enabled ? '启用' : '停用'}
                onChange={(status) => update({ enabled: status === '启用' })} />
            </Field>
            <Field label="可见范围"><input disabled className={control} value={domain?.visibility ?? visibilityOptions[0]} /></Field>
          </div>
          <Field label="描述">
            <DescriptionInput limit={datasetDescriptionLimit} className="h-24" value={draft.description}
              onChange={(description) => update({ description })} />
          </Field>
        </section>
      </> : <>
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
          <div className="relative w-full min-w-0 sm:w-96">
            <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#86909c]" />
            <input type="search" aria-label="搜索字段" placeholder="搜索字段名称或语义名称"
              className={cn(control, 'pl-9')} value={fieldQuery} onChange={(event) => setFieldQuery(event.target.value)}
              onKeyDown={(event) => { if (event.key === 'Enter') event.preventDefault(); }} />
          </div>
          <button type="button" className={cn(outlineButton, 'ml-auto font-medium text-[#1d2129]')} onClick={addField}>
            <Plus aria-hidden="true" className="size-4" />添加字段
          </button>
        </div>
        <div className="min-h-0 space-y-4 overflow-y-auto p-0.5" role="region" aria-label="字段配置滚动区" tabIndex={0}>
          <div className="overflow-x-auto rounded-[12px] border border-[#e5e6eb]" role="region" aria-label="字段配置表格滚动区" tabIndex={0}>
            <table aria-label="字段配置" className="w-full min-w-[950px] table-fixed border-separate border-spacing-0 text-left text-sm">
              <colgroup><col className="w-[16%]" /><col className="w-[15%]" /><col className="w-[13%]" /><col className="w-[12%]" /><col className="w-[14%]" /><col /><col className="w-[76px]" /><col className="w-[52px]" /></colgroup>
              <thead className="bg-[#f7f8fa] text-[#4e5969]"><tr>
                {fieldEditorHeaders.map((label, index) => <th key={label} scope="col" className={cn('border-b border-[#e5e6eb] px-2.5 py-3 font-semibold', index >= 6 && 'px-1 text-center')}>{label}</th>)}
              </tr></thead>
              <tbody>
                {visibleFields.map((field) => {
                  const label = field.name.trim() || `第 ${draft.fields.indexOf(field) + 1} 行`;
                  const change = (patch: Partial<AssetField>) => updateField(field.draftId, patch);
                  return <tr key={field.draftId} className="[&:not(:last-child)>td]:border-b [&>td]:border-[#f0f1f3] [&>td]:px-2.5 [&>td]:py-2"
                    onFocus={() => setFocusedField(field.draftId)}
                    onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setFocusedField(null); }}>
                    <td><input aria-label={`字段名称：${label}`} aria-required="true" className={cn(control, 'px-2.5')}
                      ref={(input) => { if (input && pendingFieldFocus.current === field.draftId) { pendingFieldFocus.current = null; input.focus(); } }}
                      value={field.name} onChange={(event) => change({ name: event.target.value })} /></td>
                    <td><input aria-label={`语义名称：${label}`} aria-required="true" className={cn(control, 'px-2.5')}
                      value={field.label} onChange={(event) => change({ label: event.target.value })} /></td>
                    <td><input aria-label={`字段类型：${label}`} className={cn(control, 'px-2.5')}
                      value={fieldTypeLabel(field)} onChange={(event) => change({ sourceType: event.target.value })} /></td>
                    <td><AssetSelect fullWidth label={`分类：${label}`} options={fieldRoles} value={field.role}
                      optionLabel={fieldRoleLabel} onChange={(role) => setFieldRole(field, role)} /></td>
                    <td><FieldExtensionInput field={field} label={`扩展配置：${label}`} onChange={change} /></td>
                    <td><input aria-label={`说明：${label}`} className={cn(control, 'px-2.5')} title={field.description}
                      value={field.description ?? ''} onChange={(event) => change({ description: event.target.value })} /></td>
                    <td className="text-center"><input type="checkbox" aria-label={`原子指标：${label}`}
                      className="size-4 align-middle accent-[#165dff] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#165dff] disabled:opacity-45"
                      disabled={field.role === '隐藏字段'} checked={!!field.atomicMetric && field.role !== '隐藏字段'}
                      onChange={(event) => change({ atomicMetric: event.target.checked })} /></td>
                    <td className="text-center"><button type="button" aria-label={`移除字段：${label}`} title="移除字段"
                      className="inline-flex size-8 items-center justify-center rounded-md text-[#646a73] hover:bg-[#fff1f0] hover:text-[#c42828] focus-visible:outline-2 focus-visible:outline-[#165dff]"
                      onClick={() => update({ fields: draft.fields.filter(({ draftId }) => draftId !== field.draftId) })}>
                      <Trash2 aria-hidden="true" className="size-4" />
                    </button></td>
                  </tr>;
                })}
                {!visibleFields.length && <tr><td colSpan={fieldEditorHeaders.length} className="px-3 py-8 text-center text-[#646a73]">
                  {draft.fields.length ? '未找到匹配字段' : '暂无字段，请添加字段'}
                </td></tr>}
              </tbody>
            </table>
          </div>
          <p role="note" className="flex items-start gap-2 rounded-lg bg-[#f0f6ff] px-3 py-2.5 text-sm leading-5 text-[#4e5969]">
            <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-[#165dff]" />
            <span>勾选「原子指标」后，语义名称和字段名称将分别用作指标名称和英文标识，计算公式按聚合方式生成。</span>
          </p>
          <Field label="过滤 SQL">
            <textarea className={cn(control, 'h-auto min-h-20 resize-y py-2 font-mono leading-6')}
              rows={2} placeholder="示例：field1 = 'xxx' AND field2 = 'yyy'" value={draft.filterSql ?? ''}
              onChange={(event) => update({ filterSql: event.target.value })} />
          </Field>
        </div>
      </>}
      <ErrorText text={error} />
      {step === 1 ? <Footer onCancel={onClose} action="下一步" /> : <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-[#f0f1f3] pt-3">
        <button type="button" className={cn(outlineButton, 'border-transparent bg-transparent')} onClick={onClose}>取消</button>
        <button type="button" className={outlineButton} onClick={goToBasicInfo}>上一步</button>
        <button type="submit" className={cn(primaryButton, 'min-w-[76px]')}>保存</button>
      </div>}
    </form>
  </AssetDialog>;
}

const fieldPreviewHeaders = ['字段名称', '语义名称', '字段类型', '分类', '聚合方式', '说明'];

export function DatasetFieldPreview({ item, onClose }: { item: Dataset; onClose: () => void }) {
  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent
      className="flex max-h-[calc(100dvh-2rem)] flex-col gap-4 overflow-hidden rounded-[16px] border-[#e5e6eb] bg-white p-4 text-[#1d2129] motion-reduce:animate-none sm:max-w-[min(1024px,calc(100%-3rem))] sm:p-6"
      overlayClassName="bg-[#1d293f]/50 motion-reduce:animate-none"
      aria-describedby={undefined}
    >
      <DialogTitle className="shrink-0 pr-8 text-xl leading-7 tracking-normal [overflow-wrap:anywhere]">字段预览 · {item.name}</DialogTitle>
      <div role="region" aria-label="字段表格滚动区" tabIndex={item.fields.length ? 0 : undefined} className="min-h-0 overflow-auto rounded-[12px] border border-[#f0f1f3] focus-visible:outline-2 focus-visible:outline-[#165dff]">
        <table aria-label="字段预览" className="w-full min-w-[680px] table-fixed border-separate border-spacing-0 text-left text-sm">
          <colgroup><col className="w-[17%]" /><col className="w-[14%]" /><col className="w-[12%]" /><col className="w-[10%]" /><col className="w-[12%]" /><col /></colgroup>
          <thead className="sticky top-0 bg-[#f7f8fa] text-[#4e5969]"><tr>
            {fieldPreviewHeaders.map((label) => <th key={label} scope="col" className="border-b border-[#f0f1f3] px-3 py-2 font-semibold">{label}</th>)}
          </tr></thead>
          <tbody>
            {item.fields.map((field, index) => <tr key={`${field.name}-${index}`} className="[&:not(:last-child)>td]:border-b [&>td]:border-[#f0f1f3] [&>td]:px-3 [&>td]:py-2">
              <td className="font-mono [overflow-wrap:anywhere]">{field.name}</td>
              <td className="[overflow-wrap:anywhere]">{field.label || '—'}</td>
              <td className="[overflow-wrap:anywhere]">{fieldTypeLabel(field) || '—'}</td>
              <td>{fieldRoleLabel(field.role) || '—'}</td>
              <td>{field.defaultAggregation && field.defaultAggregation !== 'NONE' ? field.defaultAggregation : '—'}</td>
              <td className="whitespace-pre-wrap [overflow-wrap:anywhere]">{field.description?.trim() || '—'}</td>
            </tr>)}
            {!item.fields.length && <tr><td colSpan={fieldPreviewHeaders.length} className="px-3 py-8 text-[#646a73]">暂无字段</td></tr>}
          </tbody>
        </table>
      </div>
    </DialogContent>
  </Dialog>;
}
