import { cloneElement, useId, useState, type ReactElement, type ReactNode } from 'react';
import { Eye, EyeOff, FlaskConical } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../components/ui/dialog';
import { control, outlineButton } from '../semanticAssets/AssetEditors';
import { apiProtocols, databaseTypes, jdbcUrl, modelSlots, modelTypes, tabs, validateRecord, visibilityOptions, type Model, type PlatformRecord } from './config';

export const primaryButton = 'inline-flex h-9 min-w-[76px] items-center justify-center rounded-[9px] bg-[#1d2129] px-4 text-sm text-white hover:bg-[#343842] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1d2129]';
const iconButton = 'inline-flex size-8 shrink-0 items-center justify-center rounded-md text-[#4e5969] hover:bg-[#f2f3f5] focus-visible:outline-2 focus-visible:outline-[#4e5969]';

function Field({ label, required, hint, children }: { label: string; required?: boolean; hint?: string; children: ReactElement<{ id?: string; 'aria-describedby'?: string }> }) {
  const id = useId();
  return <div className="grid min-w-0 content-start gap-1.5 text-sm text-[#4e5969]">
    <label htmlFor={id} className="font-medium">{label}{required && <span aria-hidden="true"> *</span>}</label>
    {cloneElement(children, { id, 'aria-describedby': hint ? `${id}-hint` : undefined })}
    {hint && <p id={`${id}-hint`} className="text-xs leading-5 text-[#646a73]">{hint}</p>}
  </div>;
}

type TextProps = { label: string; value: string; change: (value: string) => void; required?: boolean; placeholder?: string; hint?: string; number?: boolean; max?: number };
function Text({ label, value, change, required, placeholder, hint, number, max }: TextProps) {
  return <Field label={label} required={required} hint={hint}><input className={control} value={value} onChange={(event) => change(event.target.value)} required={required} placeholder={placeholder} type={number ? 'number' : 'text'} min={number ? 1 : undefined} max={max} /></Field>;
}

function Select<T extends string>({ label, value, change, options, required }: { label: string; value: T; change: (value: T) => void; options: readonly T[]; required?: boolean }) {
  return <Field label={label} required={required}><select className={control} value={value} onChange={(event) => change(event.target.value as T)} required={required}>{options.map((option) => <option key={option}>{option}</option>)}</select></Field>;
}

export function Switch({ checked, label, onToggle }: { checked: boolean; label: string; onToggle: () => void }) {
  return <button type="button" role="switch" aria-checked={checked} aria-label={label} title={label} onClick={onToggle} className={`relative block h-5 w-10 shrink-0 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4e5969] ${checked ? 'bg-[#1d2129]' : 'bg-[#9da4ae]'}`}><span className={`absolute top-0.5 left-0.5 size-4 rounded-full bg-white shadow-sm transition-transform ${checked ? 'translate-x-5' : ''}`} /></button>;
}

function ToggleField({ label, value, change }: { label: string; value: boolean; change: (value: boolean) => void }) {
  return <div className="space-y-1.5 text-sm text-[#4e5969]"><span className="font-medium">{label}</span><div className="flex h-9 items-center gap-2"><Switch checked={value} label={label} onToggle={() => change(!value)} /><span className="text-xs">{value ? '开启' : '关闭'}</span></div></div>;
}

type Props = {
  item: PlatformRecord;
  editing: boolean;
  models: Model[];
  savedSecret: string;
  onClose: () => void;
  onSave: (item: PlatformRecord, secret: string) => boolean;
  onRestoreFocus: () => void;
};

export function PlatformEditor({ item, editing, models, savedSecret, onClose, onSave, onRestoreFocus }: Props) {
  const [draft, setDraft] = useState(item);
  const [secret, setSecret] = useState(savedSecret);
  const [showSecret, setShowSecret] = useState(false);
  const [feedback, setFeedback] = useState<{ message: string; error?: boolean }>();
  function change(next: PlatformRecord) { setDraft(next); setFeedback(undefined); }
  const fields = <T extends PlatformRecord>(record: T) => <K extends keyof T,>(key: K) => (value: T[K]) => change({ ...record, [key]: value });
  const put = fields(draft);
  const secretLabel = draft.kind === 'sources' ? '密码' : 'API Key';
  const secretField = <div className="relative min-w-0"><Field label={secretLabel} hint="仅保留在当前页面，离开或刷新后清除。"><input className={`${control} pr-10`} type={showSecret ? 'text' : 'password'} autoComplete="off" spellCheck={false} value={secret} onChange={(event) => setSecret(event.target.value)} /></Field><button type="button" className={`${iconButton} absolute top-[28px] right-1`} aria-label={`${showSecret ? '隐藏' : '显示'}${secretLabel}`} onClick={() => setShowSecret(!showSecret)}>{showSecret ? <EyeOff aria-hidden="true" className="size-4" /> : <Eye aria-hidden="true" className="size-4" />}</button></div>;
  const description = (record: Extract<PlatformRecord, { description: string }>) => <div className="sm:col-span-2"><Field label={record.kind === 'sources' ? '描述' : '说明'}><textarea className={`${control} h-auto resize-y py-2`} rows={3} value={record.description} onChange={(event) => change({ ...record, description: event.target.value })} /></Field></div>;
  const visibility: ReactNode = <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#f7f8fa] px-4 py-3 sm:col-span-2">
    <div><p className="flex items-center gap-1.5 text-sm font-semibold"><Eye aria-hidden="true" className="size-4" />可见范围</p><p className="mt-1 text-xs text-[#646a73]">此设置仅记录配置，不执行访问控制。</p></div>
    <select aria-label="可见范围" className={`${control} w-auto max-w-full`} value={draft.visibility} onChange={(event) => put('visibility')(event.target.value as PlatformRecord['visibility'])}>{visibilityOptions.map((option) => <option key={option}>{option}</option>)}</select>
  </div>;

  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden rounded-[16px] bg-white p-0 text-[#1d2129] sm:max-w-[708px]" overlayClassName="bg-[#1d293f]/50" {...(draft.kind !== 'sources' && { 'aria-describedby': undefined })} onCloseAutoFocus={(event) => { event.preventDefault(); onRestoreFocus(); }}>
      <div className="shrink-0 px-5 pt-5 pr-10 sm:px-6 sm:pt-6 sm:pr-12">
        <DialogTitle className="text-xl leading-7">{editing ? '编辑' : draft.kind === 'sources' ? '新建' : '新增'}{tabs[draft.kind]}{draft.kind === 'knowledge' ? '接口' : ''}</DialogTitle>
        {draft.kind === 'sources' && <DialogDescription className="mt-1 text-xs text-[#646a73]">支持 MySQL、PostgreSQL、ClickHouse、SelectDB、Oracle。</DialogDescription>}
      </div>
      <form className="flex min-h-0 flex-1 flex-col" onSubmit={(event) => {
        event.preventDefault();
        const normalized = Object.fromEntries(Object.entries(draft).map(([key, value]) => [key, typeof value === 'string' ? value.trim() : value])) as PlatformRecord;
        const error = validateRecord(normalized);
        if (error) { setFeedback({ message: error, error: true }); return; }
        if (!onSave(normalized.kind === 'sources' ? { ...normalized, updatedAt: new Date().toLocaleString('zh-CN', { hour12: false, timeZone: 'Asia/Shanghai' }) } : normalized, secret)) setFeedback({ message: '未能保存配置，请检查浏览器存储空间后重试。', error: true });
      }}>
        <div className="grid min-h-0 grid-cols-1 gap-x-4 gap-y-3 overflow-y-auto overscroll-contain px-5 py-4 sm:grid-cols-2 sm:px-6">
          <Text label={draft.kind === 'sources' ? '连接名称' : draft.kind === 'models' ? '配置名称' : '名称'} value={draft.name} change={put('name')} required />
          {draft.kind === 'sources' && <>
            <Select label="数据库类型" value={draft.type} change={(type) => change({ ...draft, type, port: !draft.port || draft.port === databaseTypes[draft.type] ? databaseTypes[type] : draft.port })} options={Object.keys(databaseTypes) as (keyof typeof databaseTypes)[]} required />
            <Text label="数据库主机" value={draft.host} change={fields(draft)('host')} required placeholder="db.example.com" />
            <Text label="端口" value={draft.port} change={fields(draft)('port')} required number max={65535} />
            <Text label={draft.type === 'Oracle' ? 'Service 名称' : '数据库名'} value={draft.database} change={fields(draft)('database')} required />
            <Text label="用户名" value={draft.username} change={fields(draft)('username')} />
            {secretField}
            <div className="text-sm text-[#4e5969]"><p className="font-medium">访问模式</p><label className="mt-1.5 flex items-center gap-2"><input type="checkbox" className="size-4 accent-[#165dff]" checked={draft.readOnly} onChange={(event) => fields(draft)('readOnly')(event.target.checked)} />只读（推荐）</label></div>
            <div className="sm:col-span-2"><Field label="自动生成的 JDBC URL"><input readOnly className={`${control} bg-[#f7f8fa] font-mono text-xs`} value={jdbcUrl(draft)} placeholder="填写主机、端口和数据库名称后生成" /></Field></div>
            {visibility}{description(draft)}
          </>}
          {draft.kind === 'models' && <>
            <Text label="供应商" value={draft.provider} change={fields(draft)('provider')} />
            <Select label="API 协议" value={draft.protocol} change={fields(draft)('protocol')} options={apiProtocols} />
            <Select label="模型类型" value={draft.type} change={(type) => {
              const defaults = { LLM: [apiProtocols[0], '/chat/completions'], Embedding: [apiProtocols[2], '/embeddings'], Rerank: [apiProtocols[3], '/rerank'] } as const;
              change({ ...draft, type, protocol: defaults[type][0], path: defaults[type][1] });
            }} options={modelTypes} required />
            {editing && item.kind === 'models' && item.type !== draft.type && <p className="text-xs text-[#8a4d00] sm:col-span-2">保存后将解除与新模型类型不匹配的知识库关联。</p>}
            <Text label="模型名" value={draft.model} change={fields(draft)('model')} required />
            <Text label="Base URL" value={draft.url} change={fields(draft)('url')} required placeholder="https://model.example.com/v1" />
            <Text label="接口路径" value={draft.path} change={fields(draft)('path')} placeholder="/chat/completions" />
            {secretField}
            <Text label="上下文窗口 Token" value={draft.context} change={fields(draft)('context')} number />
            <Text label="最大输出 Token" value={draft.output} change={fields(draft)('output')} number />
            <ToggleField label="支持图片输入" value={draft.images} change={fields(draft)('images')} />
            <ToggleField label="设为默认模型" value={draft.isDefault} change={fields(draft)('isDefault')} />
            <Text label="超时（秒）" value={draft.timeout} change={fields(draft)('timeout')} required number />
            {visibility}
          </>}
          {draft.kind === 'knowledge' && <>
            <Text label="API 地址" value={draft.url} change={fields(draft)('url')} required placeholder="https://knowledge.example.com" hint="知识库服务根地址，不含 /api/v1。" />
            {secretField}
            <Text label="请求超时（秒）" value={draft.timeout} change={fields(draft)('timeout')} required number />
            {modelSlots.map(({ key, label, type }) => {
              const options = models.filter((model) => model.type === type && (model.enabled || model.id === draft[key]));
              return <Field key={key} label={label} hint={options.length ? undefined : `暂无可选的 ${type} 模型。`}><select className={control} value={draft[key]} onChange={(event) => fields(draft)(key)(event.target.value)}><option value="">未设置</option>{options.map((model) => <option key={model.id} value={model.id} disabled={!model.enabled}>{model.name}{!model.enabled ? '（已停用）' : ''}</option>)}</select></Field>;
            })}
            {visibility}{description(draft)}
          </>}
        </div>
        <div className="shrink-0 space-y-2 border-t border-[#f2f3f5] px-5 py-3 sm:px-6">
          {feedback && <p role={feedback.error ? 'alert' : 'status'} className={`text-xs leading-5 ${feedback.error ? 'text-[#c42828]' : 'text-[#4e5969]'}`}>{feedback.message}</p>}
          <div className="flex flex-wrap items-center justify-end gap-2">
            {draft.kind !== 'knowledge' && <button type="button" className={`${outlineButton} mr-auto`} onClick={(event) => {
              if (!event.currentTarget.form?.reportValidity()) return;
              const error = validateRecord(draft);
              setFeedback({ message: error || '配置格式有效；尚未接入后端，未测试实际连通性。', error: !!error });
            }}><FlaskConical aria-hidden="true" className="size-4" />{draft.kind === 'sources' ? '测试连接' : '验证'}</button>}
            <button type="button" className={`${outlineButton} min-w-[76px]`} onClick={onClose}>取消</button>
            <button type="submit" className={primaryButton}>保存</button>
          </div>
        </div>
      </form>
    </DialogContent>
  </Dialog>;
}
