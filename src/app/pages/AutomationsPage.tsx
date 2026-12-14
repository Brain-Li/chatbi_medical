import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'sonner';
import { useNavigate, useOutletContext, useSearchParams } from 'react-router';
import { AlarmClock, CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, Clock3, FileText, History, LoaderCircle, Paperclip, Pause, Pencil, Play, Plus, Search, SendHorizontal, Trash2, X, type LucideIcon } from 'lucide-react';
import { createUuid } from '../utils/createUuid';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '../components/ui/alert-dialog';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '../components/ui/command';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../components/ui/dialog';
import { Popover, PopoverContent, PopoverTrigger } from '../components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Tooltip, TooltipContent, TooltipTrigger } from '../components/ui/tooltip';
import { HistorySidebarToggle } from '../components/HistorySidebarToggle';
import { AutomationRunTable } from '../components/AutomationRunTable';
import { TaskText } from '../components/AutomationTaskText';
import { Switch } from '../components/ui/switch';
import { useWorkspace } from '../context/WorkspaceContext';
import { readAutomationRunRecords, writeAutomationRunRecords, type AutomationRunRecord } from '../utils/automationRunRecords';
import { automationRunExamples } from '../utils/automationRunExamples';
import { getConversationWorkspaceName } from '../utils/conversationHistoryStorage';
import { getWorkspaceDisplayName, readWorkspaceNames } from '../utils/workspaceStorage';

import { getScheduleTime, getTaskCategory, readTaskState, type TaskState, type TaskCategory } from '../utils/automationTaskState';
type Repeat = '每周' | '周一至周五' | '每天' | '每 N 小时' | '每 N 分钟' | '每月' | '仅一次' | '自定义';
type AutomationAttachment = { name: string; size: number; type: string };
type Automation = TaskState & { id: string; name: string; content: string; execution: string; workspace: string; repeat: Repeat; date: string; time: string; emailNotification?: boolean; reportTemplateId?: string; reportTemplateName?: string; attachments?: AutomationAttachment[]; lastRun?: string };
type Filter = TaskCategory | 'all';
const runStatusOptions = [
  { id: 'all', label: '全部状态' },
  { id: 'success', label: '成功' },
  { id: 'failure', label: '失败' },
] as const;
type RunStatusFilter = (typeof runStatusOptions)[number]['id'];
type PageTab = 'tasks' | 'runs';
type AppShellOutletContext = { sidebarOpen?: boolean; openSidebar?: () => void };
const STORAGE_KEY = 'chatbi-medical-automations-v1';
const filters: { id: Filter; label: string }[] = [{ id: 'all', label: '全部' }, { id: 'active', label: '已开启' }, { id: 'paused', label: '已暂停' }, { id: 'ended', label: '已结束' }];
const runFilterTriggerClass = 'min-w-0 rounded-full border border-[#e5e6eb] bg-white px-3 text-[13px] text-[#4e5969] shadow-none transition-colors hover:bg-[#f7f8fa] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165dff]/30 data-[state=open]:bg-[#f7f8fa]';
const pageTabs: { id: PageTab; label: string }[] = [{ id: 'tasks', label: '我的任务' }, { id: 'runs', label: '运行记录' }];
const repeats: Repeat[] = ['每周', '周一至周五', '每天', '每 N 小时', '每 N 分钟', '每月', '仅一次', '自定义'];
const pageSizeOptions = [10, 20, 50] as const;
const simulatedRunDurationMs = 5_000;
const exampleRunIds = new Set(automationRunExamples.map(({ id }) => id));
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai' }).format(new Date());
const executionReuse = '新建对话并复用';
const executionNew = '每次新建对话';
const normalizeExecution = (execution: string) => execution === '每次新建会话' || execution === executionNew ? executionNew : executionReuse;
const normalizeTime = (time: string) => /^\d{2}:\d{2}$/.test(time) ? `${time}:00` : time;
const emptyDraft = (workspace: string): Omit<Automation, 'id' | keyof TaskState> => ({ name: '', content: '', attachments: [], execution: executionReuse, workspace, repeat: '仅一次', date: today, time: '09:00:00', emailNotification: false });
function readTasks(): Automation[] {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(value) ? value.map(({ status, ...task }) => ({
      ...task,
      ...readTaskState({ ...task, status }),
      execution: normalizeExecution(task.execution),
      time: normalizeTime(task.time),
    })) : [];
  } catch { return []; }
}
function formatRunTime(value: string) { return new Date(value).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }); }
function formatTaskTime(time: string) { return normalizeTime(time).replace(/:00$/, ''); }
function getRepeatLabel(task: Automation) {
  let repeat = task.repeat;
  if (task.repeat === '每周') {
    const weekday = new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', weekday: 'short' }).format(new Date(`${task.date}T00:00:00+08:00`));
    repeat = `每周${weekday.replace('星期', '').replace('周', '')}`;
  } else if (task.repeat === '每月') {
    repeat = `每月${Number(task.date.slice(-2))}日`;
  }
  return `${repeat} ${formatTaskTime(task.time)}`;
}
const switchTooltip: Record<TaskCategory, string> = { active: '任务已开启', paused: '任务已暂停', ended: '任务已结束' };

function getNextExecutionLabel(task: Automation, now: number, category: TaskCategory) {
  if (category === 'ended') return '已结束';
  if (category === 'paused') return '已暂停';
  if (task.repeat === '每 N 小时' || task.repeat === '每 N 分钟' || task.repeat === '自定义') return '待配置间隔';

  const scheduled = new Date(getScheduleTime(task));
  if (!Number.isFinite(scheduled.getTime())) return '—';
  if (task.repeat === '仅一次') return formatRunTime(scheduled.toISOString());

  let next = scheduled;
  while (next.getTime() <= now) {
    if (task.repeat === '每天') {
      next = new Date(next.getTime() + 24 * 60 * 60 * 1000);
    } else if (task.repeat === '每周') {
      next = new Date(next.getTime() + 7 * 24 * 60 * 60 * 1000);
    } else if (task.repeat === '周一至周五') {
      do { next = new Date(next.getTime() + 24 * 60 * 60 * 1000); }
      while ([0, 6].includes(new Date(next.getTime() + 8 * 60 * 60 * 1000).getUTCDay()));
    } else if (task.repeat === '每月') {
      const shanghai = new Date(next.getTime() + 8 * 60 * 60 * 1000);
      const targetDay = shanghai.getUTCDate();
      const nextMonth = new Date(Date.UTC(shanghai.getUTCFullYear(), shanghai.getUTCMonth() + 1, 1, shanghai.getUTCHours(), shanghai.getUTCMinutes(), shanghai.getUTCSeconds()));
      const lastDay = new Date(Date.UTC(nextMonth.getUTCFullYear(), nextMonth.getUTCMonth() + 1, 0)).getUTCDate();
      nextMonth.setUTCDate(Math.min(targetDay, lastDay));
      next = new Date(nextMonth.getTime() - 8 * 60 * 60 * 1000);
    } else {
      break;
    }
  }
  return formatRunTime(next.toISOString());
}

type TaskActionProps = { label: string; name: string; icon: LucideIcon; onClick: () => void; running?: boolean; danger?: boolean };

function TaskAction({ label, name, icon: Icon, onClick, running, danger }: TaskActionProps) {
  return <Tooltip delayDuration={160}>
    <TooltipTrigger asChild>
      <span className="inline-flex rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165dff]/30" tabIndex={running ? 0 : undefined}>
        <button type="button" onClick={onClick} disabled={running} aria-label={`${label}：${name}`}
          className={`inline-flex size-8 items-center justify-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 disabled:pointer-events-none disabled:bg-[#f2f3f5] disabled:text-[#86909c] ${danger ? 'text-[#86909c] hover:bg-[#fff0f0] hover:text-[#d03050] active:bg-[#ffe1e1] focus-visible:ring-[#d03050]/30' : 'text-[#4e5969] hover:bg-[#eaf2ff] hover:text-[#165dff] active:bg-[#d9e8ff] focus-visible:ring-[#165dff]/30'}`}>
          {running ? <LoaderCircle size={15} className="motion-safe:animate-spin" /> : <Icon size={15} />}
        </button>
      </span>
    </TooltipTrigger>
    <TooltipContent side="top" sideOffset={6} showArrow={false} className="rounded-md bg-[#1d2129] px-2 py-1 text-[11px] font-normal text-white shadow-md">{running ? '任务正在执行' : label}</TooltipContent>
  </Tooltip>;
}

function RunTaskFilter({ options, value, onChange }: { options: Map<string, string>; value: string | null; onChange: (id: string | null) => void }) {
  const [open, setOpen] = useState(false);
  const label = (value && options.get(value)) || '全部任务';
  const selectTask = (id: string | null) => { onChange(id); setOpen(false); };

  return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger className={`inline-flex h-8 w-fit max-w-[min(12rem,100%)] items-center gap-2 ${runFilterTriggerClass}`} aria-label={`任务筛选：${label}`} title={label}>
      <span className="truncate">{label}</span><ChevronDown size={14} className="shrink-0 text-[#86909c]" aria-hidden="true" />
    </PopoverTrigger>
    <PopoverContent align="end" sideOffset={6} collisionPadding={12} aria-label="任务筛选" className="w-64 max-w-[calc(100vw-24px)] rounded-xl border-[#e5e6eb] bg-white p-0">
      <Command label="筛选运行记录的任务" className="rounded-xl bg-white">
        <CommandInput aria-label="搜索任务" placeholder="搜索任务…" />
        <CommandList className="max-h-[min(16rem,max(3rem,calc(var(--radix-popover-content-available-height)-2.25rem)))]">
          <CommandEmpty>没有找到匹配的任务</CommandEmpty>
          <CommandGroup>
            {[[null, '全部任务'] as const, ...options].map(([id, name]) => <CommandItem key={id ?? 'all'} value={id === null ? 'all' : `task:${id}`} keywords={[name]} onSelect={() => selectTask(id)} className="cursor-pointer rounded-md px-2.5 text-[13px]">
              <span className="min-w-0 flex-1 truncate" title={name}>{name}</span>
              {value === id && <><span className="sr-only">当前筛选</span><Check size={15} className="shrink-0 text-[#20a461]" aria-hidden="true" /></>}
            </CommandItem>)}
          </CommandGroup>
        </CommandList>
      </Command>
    </PopoverContent>
  </Popover>;
}

type ListPaginationProps = {
  label: string;
  count: number;
  page: number;
  pageSize: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
};

function ListPagination({ label, count, page, pageSize, totalPages, onPageChange, onPageSizeChange }: ListPaginationProps) {
  const pageItems = useMemo<Array<number | string>>(() => {
    if (totalPages <= 5) return Array.from({ length: totalPages }, (_, index) => index + 1);
    if (page <= 3) return [1, 2, 3, 'ellipsis-right', totalPages];
    if (page >= totalPages - 2) return [1, 'ellipsis-left', totalPages - 2, totalPages - 1, totalPages];
    return [1, 'ellipsis-left', page - 1, page, page + 1, 'ellipsis-right', totalPages];
  }, [page, totalPages]);

  const arrowClass = 'inline-flex size-8 shrink-0 items-center justify-center rounded-[8px] border border-[#f2f3f5] text-[#4e5969] transition-colors enabled:hover:bg-[#f2f3f5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165dff]/20 disabled:opacity-40';

  return <nav aria-label={label} className="flex min-h-14 shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-[#e5e6eb] bg-[#f7f8fa] px-4 py-3 text-[14px] leading-5 text-[#4e5969]">
    <div className="flex items-center gap-4">
      <span className="whitespace-nowrap text-[#1d2129]">共 {count} 条</span>
      <Select value={String(pageSize)} onValueChange={(value) => onPageSizeChange(Number(value))}>
        <SelectTrigger aria-label="每页条数" size="sm" className="w-auto gap-2.5 rounded-[8px] border-[#e5e6eb] bg-transparent p-2 text-[14px] font-normal leading-5 text-[#4e5969] shadow-none hover:bg-[#f2f3f5] focus-visible:border-[#165dff] focus-visible:ring-2 focus-visible:ring-[#165dff]/20" icon={<ChevronDown className="size-4 text-[#4e5969]" aria-hidden="true" />}><SelectValue>{pageSize} 条/页</SelectValue></SelectTrigger>
        <SelectContent position="popper" sideOffset={4} className="min-w-[100px] rounded-[8px] border-[#e5e6eb] bg-white p-1 text-[#1d2129] shadow-[0_4px_12px_rgba(29,33,41,0.08)]">
          {pageSizeOptions.map((size) => <SelectItem key={size} value={String(size)} className="h-8 whitespace-nowrap rounded-[6px] py-0 text-[14px] text-[#4e5969] focus:bg-[#f7f8fa]">{size} 条/页</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
    <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-1 sm:gap-2">
      <button type="button" onClick={() => onPageChange(page - 1)} disabled={page === 1} aria-label="上一页" className={arrowClass}><ChevronLeft aria-hidden="true" size={20} /></button>
      {pageItems.map((item) => typeof item === 'number' ? <button key={item} type="button" onClick={() => onPageChange(item)} aria-current={page === item ? 'page' : undefined} className={`h-8 min-w-8 rounded-[8px] border px-2 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165dff]/20 ${page === item ? 'border-[#1d2129] bg-[#1d2129] font-medium text-white' : 'border-[#f2f3f5] hover:bg-[#f2f3f5]'}`}>{item}</button> : <span key={item} aria-hidden="true" className="w-5 text-center sm:w-8">…</span>)}
      <button type="button" onClick={() => onPageChange(page + 1)} disabled={page === totalPages} aria-label="下一页" className={arrowClass}><ChevronRight aria-hidden="true" size={20} /></button>
    </div>
  </nav>;
}

export default function AutomationsPage() {
  const { sidebarOpen = true, openSidebar } = useOutletContext<AppShellOutletContext>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const pageTab: PageTab = searchParams.get('tab') === 'runs' || searchParams.get('demo') === 'runs' ? 'runs' : 'tasks';
  const { activeWorkspaceName, reportTemplates, conversations, createConversation, appendMessages, setActiveWorkspaceName, setActiveConversationForWorkspace } = useWorkspace();
  const workspaceNames = readWorkspaceNames();
  const [tasks, setTasks] = useState<Automation[]>(readTasks);
  const [runRecords, setRunRecords] = useState<AutomationRunRecord[]>(readAutomationRunRecords);
  const [now, setNow] = useState(Date.now);
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [runPage, setRunPage] = useState(1);
  const [runPageSize, setRunPageSize] = useState<number>(pageSizeOptions[0]);
  const [runTaskFilterId, setRunTaskFilterId] = useState<string | null>(null);
  const [runStatusFilter, setRunStatusFilter] = useState<RunStatusFilter>('all');
  const [draft, setDraft] = useState<Automation | null>(null);
  const [pendingDeleteTask, setPendingDeleteTask] = useState<Automation | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [contentMenuOpen, setContentMenuOpen] = useState(false);
  const [templateSubmenuOpen, setTemplateSubmenuOpen] = useState(false);
  const [templateQuery, setTemplateQuery] = useState('');
  const [menuPosition, setMenuPosition] = useState({ left: 0, top: 0, maxHeight: 320 });
  const fileInputRef = useRef<HTMLInputElement>(null);
  const plusButtonRef = useRef<HTMLButtonElement>(null);
  const contentMenuRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState('');
  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks)); }, [tasks]);
  useEffect(() => { writeAutomationRunRecords(runRecords); }, [runRecords]);
  const runningTaskIds = useMemo(() => new Set(runRecords
    .filter((record) => (record.simulatedFinishAt ?? 0) > now)
    .map((record) => record.taskId)), [runRecords, now]);
  useEffect(() => {
    const nextExpiry = tasks.reduce((next, task) => {
      if (task.ended || task.repeat !== '仅一次') return next;
      const expiry = getScheduleTime(task);
      return expiry > now ? Math.min(next, expiry) : next;
    }, Infinity);
    const nextFinishAt = runRecords.reduce((next, { simulatedFinishAt }) => (
      simulatedFinishAt !== undefined && simulatedFinishAt > now ? Math.min(next, simulatedFinishAt) : next
    ), nextExpiry);
    if (!Number.isFinite(nextFinishAt)) return;
    const timer = window.setTimeout(() => setNow(Date.now()), Math.min(2_147_483_647, Math.max(0, nextFinishAt - Date.now())));
    return () => window.clearTimeout(timer);
  }, [tasks, runRecords, now]);
  const normalizedQuery = query.trim().toLocaleLowerCase('zh-CN');
  const visibleTasks = useMemo(() => tasks.filter((task) => (filter === 'all' || getTaskCategory(task, now) === filter) && task.name.toLocaleLowerCase('zh-CN').includes(normalizedQuery)), [tasks, filter, normalizedQuery, now]);
  const tasksById = useMemo(() => new Map(tasks.map((task) => [task.id, task])), [tasks]);
  const conversationsById = useMemo(() => new Map(conversations.map((conversation) => [conversation.id, conversation])), [conversations]);
  const displayedRunRecords = useMemo(() => {
    const savedExamples = new Map(runRecords.filter(({ id }) => exampleRunIds.has(id)).map((record) => [record.id, record.conversationId]));
    return [
      ...runRecords.filter(({ id }) => !exampleRunIds.has(id)),
      ...automationRunExamples.map((record) => ({ ...record, conversationId: savedExamples.get(record.id) })),
    ];
  }, [runRecords]);
  const runTaskOptions = useMemo(() => {
    const options = new Map<string, string>(tasks.map((task) => [task.id, task.name]));
    for (const record of displayedRunRecords) if (!options.has(record.taskId)) options.set(record.taskId, record.taskName);
    return options;
  }, [tasks, displayedRunRecords]);
  const visibleRunRecords = useMemo(() => displayedRunRecords.filter((record) => {
    if (runTaskFilterId !== null && record.taskId !== runTaskFilterId) return false;
    if (runStatusFilter !== 'all' && record.status !== runStatusFilter) return false;
    const task = tasksById.get(record.taskId);
    return record.taskName.toLocaleLowerCase('zh-CN').includes(normalizedQuery)
      || task?.name.toLocaleLowerCase('zh-CN').includes(normalizedQuery);
  }), [displayedRunRecords, runTaskFilterId, runStatusFilter, tasksById, normalizedQuery]);
  useEffect(() => { setRunPage(1); }, [runTaskFilterId, runStatusFilter, normalizedQuery]);
  const runTotalPages = Math.max(1, Math.ceil(visibleRunRecords.length / runPageSize));
  const currentRunPage = Math.min(runPage, runTotalPages);
  const paginatedRuns = visibleRunRecords.slice((currentRunPage - 1) * runPageSize, currentRunPage * runPageSize);
  useEffect(() => { setRunPage((current) => Math.min(current, runTotalPages)); }, [runTotalPages]);
  const matchingTemplates = reportTemplates.filter((template) => template.status === 'published' && template.name.toLocaleLowerCase('zh-CN').includes(templateQuery.trim().toLocaleLowerCase('zh-CN')));
  const openContentMenu = () => {
    const rect = plusButtonRef.current?.getBoundingClientRect();
    const dialogRect = document.getElementById('automation-task-dialog')?.getBoundingClientRect();
    if (rect && dialogRect) {
      const panelWidth = 144 + 4 + 256;
      const left = Math.max(8, Math.min(rect.left - dialogRect.left, dialogRect.width - panelWidth - 8));
      const top = Math.max(8, Math.min(rect.top - dialogRect.top - 94, dialogRect.height - 120));
      setMenuPosition({ left, top, maxHeight: Math.max(160, dialogRect.height - top - 12) });
    }
    setTemplateSubmenuOpen(false);
    setContentMenuOpen(true);
  };
  useEffect(() => {
    if (!contentMenuOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!contentMenuRef.current?.contains(target) && !plusButtonRef.current?.contains(target)) setContentMenuOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') setContentMenuOpen(false); };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => { document.removeEventListener('pointerdown', onPointerDown); document.removeEventListener('keydown', onKeyDown); };
  }, [contentMenuOpen]);
  const openCreate = () => { setDraft({ ...emptyDraft(activeWorkspaceName), id: '', enabled: true, ended: false }); setError(''); setMenuOpen(false); setContentMenuOpen(false); setTemplateSubmenuOpen(false); };
  const canSave = Boolean(draft?.name.trim() && draft?.content.trim());
  const save = () => {
    if (!draft?.name.trim()) { setError('请输入自动化任务名称'); return; }
    if (!draft.content.trim()) { setError('请输入自动化任务内容'); return; }
    const saved = { ...draft, id: draft.id || createUuid(), name: draft.name.trim() };
    setTasks((current) => draft.id ? current.map((task) => task.id === draft.id ? saved : task) : [saved, ...current]);
    setDraft(null); setError('');
  };
  const patchTask = (task: Automation, updates: Partial<Automation>) => { setTasks((current) => current.map((item) => item.id === task.id ? { ...item, ...updates } : item)); };
  const setTaskEnabled = (task: Automation, enabled: boolean) => {
    if (getTaskCategory(task, Date.now()) === 'ended') return;
    patchTask(task, { enabled });
    toast.success(enabled ? '任务已开启' : '任务已暂停', {
      id: `automation-switch-${task.id}`,
      className: 'automation-status-toast',
      unstyled: true,
      richColors: false,
      icon: (
        <span aria-hidden="true" className={`grid size-5 shrink-0 place-items-center rounded-full ${enabled ? 'bg-[#e7f8ef] text-[#008454]' : 'bg-[#f2f3f5] text-[#4e5969]'}`}>
          {enabled ? <Check size={12} strokeWidth={2.5} /> : <Pause size={11} strokeWidth={2.5} />}
        </span>
      ),
    });
  };
  const setPageTab = (tab: PageTab) => {
    const params = new URLSearchParams(searchParams);
    params.delete('demo');
    if (tab === 'runs') params.set('tab', 'runs');
    else params.delete('tab');
    if (params.toString() !== searchParams.toString()) setSearchParams(params, { replace: true });
  };
  const openTasks = () => { setQuery(''); setPageTab('tasks'); };
  const openTaskRuns = (task: Automation) => { setRunTaskFilterId(task.id); setRunStatusFilter('all'); setRunPage(1); setQuery(''); setPageTab('runs'); };
  const openAllRuns = () => { if (pageTab !== 'runs') { setRunTaskFilterId(null); setRunStatusFilter('all'); setRunPage(1); setQuery(''); setPageTab('runs'); } };
  const canOpenRunConversation = (record: AutomationRunRecord) => (
    exampleRunIds.has(record.id) || Boolean(record.conversationId && conversationsById.has(record.conversationId))
  );
  const openRunConversation = (record: AutomationRunRecord) => {
    let conversation = record.conversationId ? conversationsById.get(record.conversationId) : undefined;
    if (!conversation) {
      if (!exampleRunIds.has(record.id)) return;
      conversation = createConversation('ask', record.taskName);
      const timestamp = new Date(record.triggeredAt);
      const files = record.files?.map(({ name }) => name).join('、');
      appendMessages(conversation.id, [
        { id: `${record.id}-request`, role: 'user', kind: 'text', content: `执行「${record.taskName}」\n\n运行时间：${formatRunTime(record.triggeredAt)}`, timestamp },
        { id: `${record.id}-result`, role: 'assistant', kind: 'text', content: record.status === 'failure' ? '任务运行失败，未生成文件。（示例）' : `任务运行成功。（示例）${files ? `\n\n生成文件：${files}` : ''}`, timestamp },
      ]);
      // Persist before leaving this page so the same sample opens the same conversation on return.
      writeAutomationRunRecords([...runRecords.filter(({ id }) => id !== record.id), { ...record, conversationId: conversation.id }]);
    }
    setActiveWorkspaceName(getConversationWorkspaceName(conversation));
    setActiveConversationForWorkspace('ask', conversation.id);
    navigate('/ask');
  };
  const recordTaskRun = (task: Automation) => {
    if (runningTaskIds.has(task.id)) return;
    const startedAt = Date.now();
    const triggeredAt = new Date(startedAt).toISOString();
    const reusableConversation = task.execution === executionReuse
      ? runRecords.find((record) => {
        if (record.taskId !== task.id || !record.conversationId) return false;
        const conversation = conversationsById.get(record.conversationId);
        return conversation && !conversation.isArchived;
      })
      : undefined;
    const conversationId = reusableConversation?.conversationId ?? createConversation('ask', task.name, undefined, task.workspace).id;
    const runId = createUuid();
    const timestamp = new Date(startedAt);
    appendMessages(conversationId, [
      { id: `${runId}-request`, role: 'user', kind: 'text', content: task.content || `执行「${task.name}」`, timestamp },
      { id: `${runId}-result`, role: 'assistant', kind: 'text', content: '已触发模拟运行，未实际生成文件或发送邮件。', timestamp },
    ]);
    // The automation page stores runs locally until an execution API is available.
    const record: AutomationRunRecord = {
      id: runId,
      taskId: task.id,
      taskName: task.name,
      conversationId,
      triggeredAt,
      triggerType: 'manual',
      status: 'triggered',
      simulatedFinishAt: startedAt + simulatedRunDurationMs,
      emailPush: { status: task.emailNotification ? 'not-sent' : 'disabled' },
    };
    setNow(startedAt);
    setRunRecords((current) => [record, ...current]);
    patchTask(task, { lastRun: triggeredAt });
    toast.success('任务已开始执行', {
      id: `automation-run-${task.id}`,
      className: 'automation-status-toast',
      unstyled: true,
      richColors: false,
      icon: <span aria-hidden="true" className="grid size-5 shrink-0 place-items-center rounded-full bg-[#e7f8ef] text-[#008454]"><Check size={12} strokeWidth={2.5} /></span>,
    });
  };

  function renderTask(task: Automation) {
    const category = getTaskCategory(task, now);
    const isEnded = category === 'ended';
    const schedule = task.repeat === '仅一次' ? `${task.date} ${formatTaskTime(task.time)}` : getRepeatLabel(task);
    const nextRun = getNextExecutionLabel(task, now, category);
    const name = <TaskText text={task.name} className="text-base font-semibold leading-6" />;
    const content = <TaskText text={task.content || '—'} className="text-sm leading-5 text-[#4e5969]" />;
    const toggle = <Tooltip delayDuration={160}>
      <TooltipTrigger asChild>
        <span tabIndex={isEnded ? 0 : undefined} className={`inline-flex shrink-0 rounded-full align-middle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165dff]/30 ${isEnded ? 'cursor-not-allowed' : ''}`}>
          <Switch checked={category === 'active'} disabled={isEnded} className="disabled:pointer-events-none data-[state=checked]:bg-[#20bf6b]" onCheckedChange={(checked) => setTaskEnabled(task, checked)} aria-label={`是否开启任务：${task.name}`} />
        </span>
      </TooltipTrigger>
      <TooltipContent side="top" sideOffset={6} showArrow={false} className="rounded-md bg-[#1d2129] px-2 py-1 text-[11px] font-normal text-white shadow-md">{switchTooltip[category]}</TooltipContent>
    </Tooltip>;
    const runHistory = <TaskAction label="运行记录" name={task.name} icon={History} onClick={() => openTaskRuns(task)} />;
    const run = <TaskAction label="立即执行" name={task.name} icon={Play} running={runningTaskIds.has(task.id)} onClick={() => recordTaskRun(task)} />;
    const edit = <TaskAction label="编辑" name={task.name} icon={Pencil} onClick={() => { setDraft(task); setError(''); }} />;
    const remove = <TaskAction label="删除" name={task.name} icon={Trash2} danger onClick={() => setPendingDeleteTask(task)} />;

    return <li key={task.id} className="group/card @container/card min-w-0 rounded-xl transition-colors hover:bg-[#f5f6f7] focus-within:bg-[#f5f6f7]">
      <div className="flex gap-3 px-2 py-4 @[360px]/card:px-4">
        <span aria-hidden="true" className="hidden size-[38px] shrink-0 place-items-center rounded-[10px] bg-[#edf3ff] text-[#346dea] @[320px]/card:grid">
          <AlarmClock size={24} strokeWidth={1.9} className="[&_circle]:fill-white" />
        </span>
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex items-center justify-between gap-3">
            {name}
            {toggle}
          </div>
          {content}
          <p className="flex items-center gap-1.5 text-sm leading-5 text-[#687383]"><Clock3 size={15} aria-hidden="true" />{schedule}</p>
          <div className="flex flex-wrap items-center justify-between gap-x-2 text-sm leading-5 text-[#687383]">
            <p className="flex min-h-8 items-center gap-1.5"><SendHorizontal size={15} aria-hidden="true" className="shrink-0" />{category === 'active' ? `下次执行 ${nextRun}` : nextRun}</p>
            <div className="ml-auto flex items-center gap-1 transition-opacity [@media(hover:hover)_and_(pointer:fine)]:opacity-0 group-hover/card:opacity-100 group-focus-within/card:opacity-100">
              {runHistory}{run}{edit}{remove}
            </div>
          </div>
        </div>
      </div>
    </li>;
  }

  const hasRunTable = pageTab === 'runs' && visibleRunRecords.length > 0;

  return <section className="relative flex h-full min-h-0 bg-white pt-5 text-[#1d2129] sm:pt-6" style={{ fontFamily: '"PingFang SC", "Microsoft YaHei", Arial, sans-serif' }}>
    {!sidebarOpen && openSidebar && <div className="z-20 ml-4 flex h-9 shrink-0 items-center self-start">
      <HistorySidebarToggle expanded={false} onClick={openSidebar} className="h-9 w-9 bg-white" />
    </div>}
    <div className={`flex min-w-0 flex-1 flex-col ${hasRunTable ? '' : 'pb-5 sm:pb-7'} ${sidebarOpen || !openSidebar ? 'px-4 sm:px-8 lg:px-10' : 'pl-1 pr-4 sm:pl-3 sm:pr-8 lg:pl-5 lg:pr-10'}`}>
      <header className="mb-5 flex shrink-0 flex-col gap-4">
        <h1 className="sr-only">自动化任务</h1>
        <div className="flex min-w-0 flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-h-9 w-fit shrink-0 items-center gap-6" role="tablist" aria-label="自动化任务视图">
            {pageTabs.map((item) => <button key={item.id} id={`automation-tab-${item.id}`} type="button" role="tab" aria-selected={pageTab === item.id} onClick={item.id === 'runs' ? openAllRuns : openTasks} className={`whitespace-nowrap text-[20px] leading-7 transition-colors focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165dff]/30 ${pageTab === item.id ? 'font-semibold text-[#1d2129]' : 'font-medium text-[#86909c] hover:text-[#4e5969]'}`}>{item.label}</button>)}
          </div>
          <div className="flex min-w-0 flex-wrap items-center gap-2 lg:justify-end">
            <label className="flex h-9 min-w-[160px] basis-[200px] flex-1 items-center gap-2 rounded-[9px] border border-[#e5e6eb] px-3 text-[#86909c] focus-within:border-[#8ab4ff] lg:w-[280px] lg:flex-none">
              <Search size={16} className="shrink-0" />
              <input value={query} onChange={(event) => setQuery(event.target.value)} aria-label={pageTab === 'tasks' ? '搜索自动化任务' : '搜索运行记录'} placeholder={pageTab === 'tasks' ? '搜索自动化任务' : '搜索运行记录'} className="min-w-0 flex-1 bg-transparent text-[13px] text-[#1d2129] outline-none placeholder:text-[#aeb4bc]" />
            </label>
            <div className="relative flex h-9 shrink-0 overflow-visible rounded-[9px] bg-[#1d2129] text-white">
              <button type="button" onClick={openCreate} className="flex items-center gap-1.5 px-3.5 text-[13px] hover:bg-black/10"><Plus size={16} />新建</button>
              <button type="button" aria-label="新建方式" aria-expanded={menuOpen} onClick={() => setMenuOpen((value) => !value)} className="border-l border-white/20 px-2.5 hover:bg-black/10"><ChevronDown size={15} /></button>
              {menuOpen && <div className="absolute right-0 top-11 z-20 w-48 rounded-[10px] border border-[#e5e6eb] bg-white p-1.5 text-[#1d2129] shadow-lg">
                <button onClick={() => { setMenuOpen(false); navigate('/home'); }} className="w-full rounded-md px-3 py-2.5 text-left text-sm hover:bg-[#f5f6f7]">在对话中创建</button>
                <button onClick={openCreate} className="w-full rounded-md px-3 py-2.5 text-left text-sm hover:bg-[#f5f6f7]">手动创建</button>
              </div>}
            </div>
          </div>
        </div>
        {pageTab === 'runs' && <div role="group" aria-label="运行记录筛选" className="flex min-w-0 flex-wrap items-center justify-end gap-2">
          <RunTaskFilter options={runTaskOptions} value={runTaskFilterId} onChange={setRunTaskFilterId} />
          <Select value={runStatusFilter} onValueChange={(value) => setRunStatusFilter(runStatusOptions.find(({ id }) => id === value)?.id ?? 'all')}>
            <SelectTrigger size="sm" aria-label="运行状态筛选" className={`w-auto ${runFilterTriggerClass}`}><SelectValue /></SelectTrigger>
            <SelectContent align="end" sideOffset={3} className="min-w-[9rem] rounded-xl border-[#e5e6eb] bg-white">
              {runStatusOptions.map(({ id, label }) => <SelectItem key={id} value={id} className="rounded-md text-[13px] [&_svg]:text-[#20a461]">{label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>}
      </header>
      {pageTab === 'tasks' && <div className="mb-3 flex shrink-0 flex-wrap gap-1" role="group" aria-label="任务状态筛选">
        {filters.map((item) => <button key={item.id} type="button" aria-pressed={filter === item.id} onClick={() => setFilter(item.id)} className={`h-8 whitespace-nowrap rounded-[8px] px-2 text-[14px] transition-colors sm:px-3.5 ${filter === item.id ? 'bg-[#f2f3f5] font-medium text-[#1d2129]' : 'text-[#86909c] hover:bg-[#f7f8fa] hover:text-[#4e5969]'}`}>{item.label}</button>)}
      </div>}
      {pageTab === 'tasks' ? <div id="automation-panel-tasks" role="tabpanel" aria-labelledby="automation-tab-tasks" className="@container min-h-0 flex-1 overflow-y-auto pb-4">
        {visibleTasks.length > 0 && <ul className="grid grid-cols-1 gap-x-4 gap-y-1 @[680px]:grid-cols-2">
          {visibleTasks.map(renderTask)}
        </ul>}
        {!visibleTasks.length && <div className="flex h-full min-h-[300px] flex-col items-center justify-center text-center">
          <div className="relative mb-5 flex h-[88px] w-[104px] items-center justify-center rounded-[32px] bg-[#f5f7fa] text-[#b9c3cf]"><CalendarDays size={42} strokeWidth={1.5} /><Clock3 className="absolute bottom-2 right-2 bg-white" size={24} /></div>
          <p className="mb-5 text-[15px] text-[#86909c]">{query ? '没有找到匹配的自动化任务' : filter === 'active' ? '没有已开启的自动化任务' : '暂无自动化任务'}</p>
          {!query && filter === 'active' && <button onClick={openCreate} className="h-9 rounded-[9px] border border-[#e5e6eb] px-3.5 text-[13px] hover:bg-[#f7f8fa]">新建自动化任务</button>}
        </div>}
      </div> : <div id="automation-panel-runs" role="tabpanel" aria-labelledby="automation-tab-runs" className={`min-h-0 flex-1 ${hasRunTable ? 'flex flex-col' : 'overflow-y-auto pb-4'}`}>
        {hasRunTable ? <>
          <div className="min-h-0 flex-1 overflow-auto">
            <AutomationRunTable records={paginatedRuns} now={now} canOpenConversation={canOpenRunConversation} onOpenConversation={openRunConversation} />
          </div>
          <ListPagination label="运行记录分页" count={visibleRunRecords.length} page={currentRunPage} pageSize={runPageSize} totalPages={runTotalPages} onPageChange={setRunPage} onPageSizeChange={(size) => { setRunPageSize(size); setRunPage(1); }} />
        </> : <div className="flex h-full min-h-[300px] flex-col items-center justify-center text-center">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[#f5f7fa] text-[#aeb4bc]"><Clock3 size={30} strokeWidth={1.6} /></div>
          <p className="text-[15px] text-[#86909c]">暂无运行记录</p>
        </div>}
      </div>}
    </div>
    <Dialog open={Boolean(draft)} onOpenChange={(open) => { if (!open) setDraft(null); }}>
      {draft && <DialogContent id="automation-task-dialog" showCloseButton={false} overlayClassName="bg-black/25" className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden rounded-xl border-[#e5e6eb] p-0 sm:max-w-3xl" style={{ fontFamily: '"PingFang SC", "Microsoft YaHei", Arial, sans-serif' }}><header className="flex h-[60px] shrink-0 items-center justify-between border-b border-[#f0f1f3] px-5"><DialogHeader><DialogTitle className="text-base font-semibold">{draft.id ? '编辑自动化任务' : '创建自动化任务'}</DialogTitle><DialogDescription className="sr-only">配置自动化任务名称、内容、运行规则和通知</DialogDescription></DialogHeader><button aria-label="关闭弹窗" title="关闭" onClick={() => setDraft(null)} className="flex h-8 w-8 items-center justify-center rounded-md text-[#86909c] hover:bg-[#f2f3f5]"><X size={18} /></button></header>
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
        <label className="block text-sm font-medium">
          任务名称
          <input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} placeholder="例如：每日阅读摘要" className="mt-2 h-11 w-full rounded-[9px] border border-[#e5e6eb] px-3 font-normal outline-none focus:border-[#8ab4ff]" />
        </label>
        <div>
          <label htmlFor="automation-content" className="block text-sm font-medium">任务内容</label>
          <div className="mt-2 overflow-hidden rounded-[12px] border border-[#e5e6eb] transition-colors focus-within:border-[#8ab4ff]">
            <input ref={fileInputRef} type="file" multiple className="hidden" onChange={(event) => {
              const picked = Array.from(event.currentTarget.files ?? []).map((file) => ({ name: file.name, size: file.size, type: file.type }));
              if (picked.length) setDraft({ ...draft, attachments: [...(draft.attachments ?? []), ...picked.filter((file) => !(draft.attachments ?? []).some((item) => item.name === file.name && item.size === file.size))] });
              event.currentTarget.value = '';
            }} />
            <textarea id="automation-content" value={draft.content} onChange={(event) => setDraft({ ...draft, content: event.target.value })} placeholder={'说明任务内容和预期结果\n例如：汇总阅读清单中的新文章，并附原文链接'} className="block h-36 w-full resize-none border-0 bg-transparent p-3 text-sm font-normal leading-6 text-[#1d2129] outline-none placeholder:text-[#86909c]" />
            <div className="flex min-h-12 min-w-0 items-center gap-2 px-3 py-2">
              <button ref={plusButtonRef} type="button" aria-label="添加任务内容" aria-haspopup="menu" aria-expanded={contentMenuOpen} onClick={() => contentMenuOpen ? setContentMenuOpen(false) : openContentMenu()} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#4e5969] transition-colors hover:bg-[#f2f3f5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165dff]/25"><Plus className="h-5 w-5" strokeWidth={1.8} /></button>
              {(draft.attachments ?? []).map((file) => <span key={file.name + file.size} title={file.name} className="inline-flex max-w-[180px] shrink-0 items-center gap-1 rounded-[7px] bg-[#f2f3f5] py-1 pl-2 pr-1 text-xs text-[#4e5969]"><Paperclip className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{file.name}</span><button type="button" aria-label={`移除文件：${file.name}`} onClick={() => setDraft({ ...draft, attachments: (draft.attachments ?? []).filter((item) => item.name !== file.name || item.size !== file.size) })} className="flex h-5 w-5 shrink-0 items-center justify-center rounded hover:bg-white"><X className="h-3 w-3" /></button></span>)}
              {draft.reportTemplateName && <span className="inline-flex max-w-[200px] shrink-0 items-center gap-1 rounded-[7px] bg-[#f2f3f5] py-1 pl-2 pr-1 text-xs text-[#4e5969]" title={draft.reportTemplateName}><FileText className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{draft.reportTemplateName}</span><button type="button" aria-label="移除报告模板" onClick={() => setDraft({ ...draft, reportTemplateId: undefined, reportTemplateName: undefined })} className="flex h-5 w-5 shrink-0 items-center justify-center rounded hover:bg-white"><X className="h-3 w-3" /></button></span>}
              {contentMenuOpen && createPortal(<div ref={contentMenuRef} style={{ left: menuPosition.left, top: menuPosition.top }} onMouseLeave={() => setTemplateSubmenuOpen(false)} className="fixed z-[80] flex items-start gap-1"><div role="menu" aria-label="添加任务内容" className="w-36 shrink-0 rounded-[10px] border border-[#e5e6eb] bg-white p-1.5 shadow-[0_8px_24px_rgba(29,33,41,0.14)]"><button type="button" role="menuitem" onClick={() => { setContentMenuOpen(false); fileInputRef.current?.click(); }} className="flex h-9 w-full items-center gap-2 rounded-[7px] px-2 text-left text-[13px] text-[#4e5969] hover:bg-[#f5f6f7]"><Paperclip className="h-4 w-4 shrink-0" strokeWidth={1.8} />选择文件</button><button type="button" role="menuitem" aria-haspopup="listbox" aria-expanded={templateSubmenuOpen} onMouseEnter={() => setTemplateSubmenuOpen(true)} onFocus={() => setTemplateSubmenuOpen(true)} onClick={() => setTemplateSubmenuOpen(true)} className={`flex h-9 w-full items-center gap-2 rounded-[7px] px-2 text-left text-[13px] text-[#4e5969] hover:bg-[#f5f6f7] ${templateSubmenuOpen ? 'bg-[#f5f6f7]' : ''}`}><FileText className="h-4 w-4 shrink-0" strokeWidth={1.8} /><span className="truncate">报告模板</span><ChevronDown className="ml-auto h-3.5 w-3.5 -rotate-90 shrink-0" /></button></div>{templateSubmenuOpen && <div role="listbox" aria-label="报告模板" style={{ maxHeight: menuPosition.maxHeight }} className="flex w-64 shrink-0 flex-col overflow-hidden rounded-[10px] border border-[#e5e6eb] bg-white p-2 shadow-[0_8px_24px_rgba(29,33,41,0.14)]"><label className="flex h-9 shrink-0 items-center gap-2 rounded-[7px] bg-[#f5f6f7] px-2.5 text-[#86909c]"><Search className="h-4 w-4 shrink-0" /><input value={templateQuery} onChange={(event) => setTemplateQuery(event.target.value)} placeholder="搜索报告模板" aria-label="搜索报告模板" className="min-w-0 flex-1 bg-transparent text-[13px] text-[#1d2129] outline-none placeholder:text-[#86909c]" /></label><div className="mt-1 min-h-0 flex-1 overflow-y-auto">{matchingTemplates.map((template) => <button key={template.id} type="button" role="option" aria-selected={draft.reportTemplateId === template.id} onClick={() => { setDraft({ ...draft, reportTemplateId: template.id, reportTemplateName: template.name }); setContentMenuOpen(false); setTemplateSubmenuOpen(false); setTemplateQuery(''); }} className="flex w-full items-center gap-2 rounded-[7px] px-2.5 py-2 text-left hover:bg-[#f5f6f7]"><span className="min-w-0 flex-1 truncate text-[13px] font-medium text-[#1d2129]">{template.name}</span>{draft.reportTemplateId === template.id && <Check className="h-3.5 w-3.5 shrink-0 text-[#165dff]" />}</button>)}{matchingTemplates.length === 0 && <p className="px-2 py-6 text-center text-xs text-[#86909c]">没有找到相关模板</p>}</div></div>}</div>, document.getElementById('automation-task-dialog')!)}
            </div>
          </div>
        </div>
        <div className="divide-y divide-[#e5e6eb] rounded-[12px] border border-[#e5e6eb] px-3">
          <div className="flex min-h-12 items-center justify-between gap-3 py-2 text-sm">
            <span>执行位置</span>
            <Select value={normalizeExecution(draft.execution)} onValueChange={(execution) => setDraft({ ...draft, execution })}>
              <SelectTrigger aria-label="执行位置" className="h-9 w-auto min-w-0 max-w-[210px] justify-end border-0 bg-transparent px-0 py-0 shadow-none focus-visible:ring-0">
                <SelectValue className="max-w-[190px] truncate text-right" />
              </SelectTrigger>
              <SelectContent align="end" className="w-56 rounded-[8px] border-[#e5e6eb] bg-white text-[#1d2129]">
                <SelectItem value={executionReuse} className="whitespace-normal">新建对话并复用</SelectItem>
                <SelectItem value={executionNew} className="whitespace-normal">每次新建对话</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex min-h-12 items-center justify-between gap-3 py-2 text-sm">
            <span>关联分组</span>
            <Select value={draft.workspace} onValueChange={(workspace) => setDraft({ ...draft, workspace })}>
              <SelectTrigger aria-label="关联分组" className="h-9 w-auto min-w-0 max-w-[210px] justify-end border-0 bg-transparent px-0 py-0 shadow-none focus-visible:ring-0">
                <SelectValue className="max-w-[190px] truncate text-right" />
              </SelectTrigger>
              <SelectContent align="end" className="w-72 max-w-[calc(100vw-2rem)] rounded-[8px] border-[#e5e6eb] bg-white text-[#1d2129]">
                {workspaceNames.map((name) => <SelectItem key={name} value={name} className="whitespace-normal break-words">{getWorkspaceDisplayName(name)}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
      <div><p className="mb-2 text-sm font-medium">运行时间</p><div className="divide-y divide-[#e5e6eb] rounded-[12px] border border-[#e5e6eb] px-3"><div className="flex min-h-12 items-center justify-between text-sm"><span>重复</span><Select value={draft.repeat} onValueChange={(repeat) => setDraft({ ...draft, repeat: repeat as Repeat })}><SelectTrigger aria-label="重复" className="h-9 w-auto min-w-0 justify-end border-0 bg-transparent px-0 py-0 shadow-none focus-visible:ring-0"><SelectValue className="text-right" /></SelectTrigger><SelectContent align="end" className="w-48 rounded-[8px] border-[#e5e6eb] bg-white text-[#1d2129]">{repeats.map((repeat) => <SelectItem key={repeat} value={repeat}>{repeat}</SelectItem>)}</SelectContent></Select></div><label className="flex min-h-12 items-center justify-between text-sm"><span>日期</span><input type="date" value={draft.date} onChange={(event) => setDraft({ ...draft, date: event.target.value })} className="bg-transparent text-right outline-none" /></label><label className="flex min-h-12 items-center justify-between text-sm"><span>时间</span><input type="time" step="1" value={draft.time} onChange={(event) => setDraft({ ...draft, time: event.target.value })} className="bg-transparent text-right outline-none" /></label><label className="flex min-h-12 items-center justify-between text-sm"><span>时区</span><span className="text-[#4e5969]">UTC+08:00 · 中国标准时间</span></label></div><div><p className="mb-2 mt-4 text-sm font-medium">通知方式</p><div className="flex min-h-12 items-center justify-between rounded-[12px] border border-[#e5e6eb] px-3 text-sm"><span>邮件通知</span><button type="button" role="switch" aria-checked={Boolean(draft.emailNotification)} aria-label="邮件通知" onClick={() => setDraft({ ...draft, emailNotification: !draft.emailNotification })} className={`relative h-5 w-10 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#86909c] focus-visible:ring-offset-2 ${draft.emailNotification ? 'bg-[#165dff]' : 'bg-[#c9cdd4]'}`}><span className={`absolute top-0.5 size-4 rounded-full bg-white transition-[left] ${draft.emailNotification ? 'left-[22px]' : 'left-0.5'}`} /></button></div></div></div>{error && <p role="alert" className="text-sm text-[#d03050]">{error}</p>}</div>
      <footer className="flex shrink-0 items-center justify-end gap-2 border-t border-[#e5e6eb] p-4"><button onClick={() => setDraft(null)} className="h-9 rounded-[8px] px-3 text-sm text-[#4e5969] hover:bg-[#f5f6f7]">放弃</button><button onClick={save} disabled={!canSave} className="flex h-9 items-center gap-1.5 rounded-[8px] bg-[#165dff] px-4 text-sm text-white hover:bg-[#0e63e5] disabled:cursor-not-allowed disabled:bg-[#c9cdd4] disabled:hover:bg-[#c9cdd4]">{draft.id ? '保存修改' : '创建'}</button></footer>
      </DialogContent>}
    </Dialog>
    <AlertDialog open={Boolean(pendingDeleteTask)} onOpenChange={(open) => { if (!open) setPendingDeleteTask(null); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>删除自动化任务？</AlertDialogTitle>
          <AlertDialogDescription>确认删除“{pendingDeleteTask?.name}”？此操作无法撤销。</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction onClick={() => {
            if (pendingDeleteTask) setTasks((current) => current.filter((task) => task.id !== pendingDeleteTask.id));
            setPendingDeleteTask(null);
          }} className="bg-[#d03050] hover:bg-[#b32340]">删除</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </section>;
}
