import { useMemo, useRef, useState, type RefObject } from 'react';
import { ArrowLeft, DatabaseZap, FileText, Paperclip, Plus, Search, X } from 'lucide-react';
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from './ui/popover';
import type { ReportTemplate } from '../types';

export type ComposerAction = 'file' | 'model';

const groups = [
  { label: '添加', items: [
    { id: 'file', label: '文件', icon: Paperclip, description: '' },
  ] },
  { label: '指令', items: [
    { id: 'model', label: '模型', icon: DatabaseZap, description: '查看和管理可用模型' },
  ] },
] as const;

export function ComposerActionsMenu({ anchorRef, onAction, templates = [], selectedTemplateId, onSelectTemplate, onClearTemplate }: {
  anchorRef: RefObject<HTMLDivElement | null>;
  onAction: (action: ComposerAction) => void;
  templates?: ReportTemplate[];
  selectedTemplateId?: string | null;
  onSelectTemplate?: (templateId: string) => void;
  onClearTemplate?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const [templateQuery, setTemplateQuery] = useState('');
  const menuRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const selectedTemplate = templates.find((template) => template.id === selectedTemplateId && template.status === 'published');
  const filteredTemplates = useMemo(() => templates
    .filter((template) => template.status === 'published')
    .filter((template) => template.name.toLocaleLowerCase('zh-CN').includes(templateQuery.trim().toLocaleLowerCase('zh-CN'))), [templateQuery, templates]);
  const closeMenu = () => {
    setOpen(false);
    setShowTemplates(false);
    setTemplateQuery('');
  };
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
    <Popover open={open} onOpenChange={(nextOpen) => { setOpen(nextOpen); if (!nextOpen) { setShowTemplates(false); setTemplateQuery(''); } }}>
      <PopoverAnchor virtualRef={anchorRef as RefObject<HTMLDivElement>} />
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="更多功能"
          title="更多功能"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#f5f6f8] text-[#1d2129] transition-colors hover:bg-[#e8eaed] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165dff]/25"
        >
          <Plus aria-hidden="true" className="h-5 w-5" strokeWidth={1.8} />
        </button>
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="start"
        sideOffset={8}
        collisionPadding={16}
        aria-label="添加与指令"
        className="w-[var(--radix-popover-trigger-width)] max-w-[calc(100vw-2rem)] overflow-hidden rounded-[16px] border-[#e5e6eb] bg-[#fcfdfe] p-1.5 text-[#1d2129] shadow-[0_8px_28px_rgba(29,33,41,0.10)]"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          menuRef.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({ preventScroll: true });
        }}
      >
        <div
          ref={menuRef}
          role="menu"
          aria-label="添加与指令"
          className="history-scrollbar max-h-[min(340px,calc(var(--radix-popover-content-available-height)-14px))] overflow-y-auto overscroll-contain"
          onKeyDown={(event) => {
            if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
            event.preventDefault();
            const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
            const current = buttons.indexOf(document.activeElement as HTMLButtonElement);
            const index = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : (current + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length;
            buttons[index]?.focus();
          }}
        >
          {showTemplates ? (
            <div role="group" aria-label="选择报告模板" className="p-1">
              <div className="mb-1 flex items-center gap-2 px-1 py-1">
                <button type="button" aria-label="返回更多功能" onClick={() => { setShowTemplates(false); setTemplateQuery(''); }} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#4e5969] hover:bg-[#eceeef] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165dff]/25">
                  <ArrowLeft aria-hidden="true" className="h-4 w-4" />
                </button>
                <label className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-lg bg-[#f2f3f5] px-2.5 text-[#86909c] focus-within:ring-2 focus-within:ring-[#165dff]/20">
                  <Search aria-hidden="true" className="h-4 w-4 shrink-0" />
                  <input ref={searchRef} value={templateQuery} onChange={(event) => setTemplateQuery(event.target.value)} placeholder="搜索报告模板" aria-label="搜索报告模板" className="min-w-0 flex-1 bg-transparent text-sm text-[#1d2129] outline-none placeholder:text-[#86909c]" />
                </label>
              </div>
              <div className="max-h-64 overflow-y-auto">
                {filteredTemplates.map((template) => (
                  <button key={template.id} type="button" role="menuitemradio" aria-checked={template.id === selectedTemplate?.id} onClick={() => { onSelectTemplate?.(template.id); closeMenu(); }} className="flex min-h-10 w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-[#1d2129] hover:bg-[#eceeef] focus-visible:bg-[#eceeef] focus-visible:outline-none">
                    <FileText aria-hidden="true" className="h-[18px] w-[18px] shrink-0 text-[#4e5969]" strokeWidth={1.6} />
                    <span className="min-w-0 flex-1 truncate">{template.name}</span>
                    {template.id === selectedTemplate?.id && <span aria-label="已选择" className="text-[#165dff]">✓</span>}
                  </button>
                ))}
                {filteredTemplates.length === 0 && <p className="px-3 py-6 text-center text-xs text-[#86909c]">未找到已发布的报告模板</p>}
              </div>
            </div>
          ) : groups.map((group) => (
            <div key={group.label} role="group" aria-label={group.label}>
              <p className="px-3 pb-1.5 pt-2 text-xs font-normal leading-5 text-[#86909c]">{group.label}</p>
              {group.items.map(({ id, label, icon: Icon, description }) => {
                return (
                  <button
                    key={id}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOpen(false);
                      onAction(id);
                    }}
                    className="flex min-h-10 w-full items-center gap-2 rounded-[10px] px-3 py-2 text-left text-sm text-[#1d2129] transition-colors hover:bg-[#eceeef] focus-visible:bg-[#eceeef] focus-visible:outline-none"
                  >
                    <Icon aria-hidden="true" className="h-[18px] w-[18px] shrink-0" strokeWidth={1.6} />
                    <span className="shrink-0">{label}</span>
                    {description && <span className="ml-auto min-w-0 pl-3 text-right text-[13px] leading-5 text-[#6b7280] max-sm:text-xs">{description}</span>}
                  </button>
                );
              })}
              {group.label === '添加' && onSelectTemplate && (
                <button type="button" role="menuitem" onClick={() => { setShowTemplates(true); window.setTimeout(() => searchRef.current?.focus(), 0); }} className="flex min-h-10 w-full items-center gap-2 rounded-[10px] px-3 py-2 text-left text-sm text-[#1d2129] transition-colors hover:bg-[#eceeef] focus-visible:bg-[#eceeef] focus-visible:outline-none">
                  <FileText aria-hidden="true" className="h-[18px] w-[18px] shrink-0" strokeWidth={1.6} />
                  <span>报告模板</span>
                  {selectedTemplate && <span className="ml-auto max-w-[55%] truncate text-xs text-[#6b7280]">{selectedTemplate.name}</span>}
                </button>
              )}
            </div>
          ))}
        </div>
      </PopoverContent>
    </Popover>
    {selectedTemplate && (
      <span className="inline-flex h-8 max-w-[240px] min-w-0 items-center gap-1 rounded-lg border border-[#d9e5ff] bg-[#f2f6ff] pl-2.5 pr-1 text-xs text-[#365f9d]" title={selectedTemplate.name}>
        <FileText aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate">{selectedTemplate.name}</span>
        <button type="button" aria-label={`移除模板：${selectedTemplate.name}`} onClick={onClearTemplate} className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[#6b7280] hover:bg-white hover:text-[#1d2129] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165dff]/25">
          <X aria-hidden="true" className="h-3.5 w-3.5" />
        </button>
      </span>
    )}
    </div>
  );
}
