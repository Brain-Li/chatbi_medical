import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate, useOutletContext } from 'react-router';
import { ArrowUp, ChevronDown, Folder, Maximize2, Menu, Minimize2, X } from 'lucide-react';
import { toast } from 'sonner';
import HomePage from './HomePage';
import AgentWorkspace from '../components/AgentWorkspace';
import { PromptComposerFrame } from '../components/PromptComposerFrame';
import { ComposerActionsMenu } from '../components/ComposerActionsMenu';
import { HomeModelSelector } from '../components/HomeModelSelector';
import { HistorySidebarToggle } from '../components/HistorySidebarToggle';
import { WorkspaceCreateDialog } from '../components/WorkspaceCreateDialog';
import { ConversationHistorySidebar } from '../components/ConversationHistorySidebar';
import { useWorkspace } from '../context/WorkspaceContext';
import { useSessionDraft } from '../license/hooks';
import { inferPromptMode } from '../utils/promptMode';
import type { AgentType, Conversation, WorkspaceAutoSubmitPayload } from '../types';
import { getWorkspaceDisplayName, readWorkspaceNames, saveWorkspaceNames, subscribeWorkspaceNames } from '../utils/workspaceStorage';
import assistantImage from '../../assets/figma-home/assistant.png';
import micLine from '../../assets/figma-home/mic-line.svg';

const suggestions = [
  '上月门诊总收入和药占比情况',
  '眼科近三个月门诊量是否异常？',
  '生成本周门急诊运营周报',
];

export default function EmbeddedAssistantPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { sidebarOpen, openSidebar, setEmbeddedAssistantExpanded, embeddedAssistantToolbarTarget } = useOutletContext<{
    sidebarOpen?: boolean;
    openSidebar?: () => void;
    setEmbeddedAssistantExpanded?: (expanded: boolean) => void;
    embeddedAssistantToolbarTarget?: HTMLDivElement | null;
  }>();
  const {
    getConversationsForWorkspace,
    createConversation,
    setActiveConversationForWorkspace,
    activeWorkspaceName,
    setActiveWorkspaceName,
    renameConversation,
    setConversationArchived,
    reportTemplates,
  } = useWorkspace();
  const [expanded, setExpanded] = useState(() => window.matchMedia('(max-width: 640px)').matches);
  const [isMobile, setIsMobile] = useState(() => window.matchMedia('(max-width: 640px)').matches);
  const [historyOpen, setHistoryOpen] = useState(false);
  const routeState = location.state as { conversationId?: string; autoSubmit?: WorkspaceAutoSubmitPayload } | null;
  const routeConversationId = routeState?.conversationId ?? routeState?.autoSubmit?.conversationId ?? null;
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(routeConversationId);
  const [workspaceNames, setWorkspaceNames] = useState(readWorkspaceNames);
  const [workspaceMenuOpen, setWorkspaceMenuOpen] = useState(false);
  const [workspaceDialogOpen, setWorkspaceDialogOpen] = useState(false);
  const composerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedReportTemplateId, setSelectedReportTemplateId] = useState<string | null>(null);
  const [draft, setDraft] = useSessionDraft('embedded-assistant.question', '');
  const historyConversations = useMemo(() => [
    ...getConversationsForWorkspace('ask'),
    ...getConversationsForWorkspace('report'),
  ], [getConversationsForWorkspace]);
  const conversations = useMemo(() => historyConversations.filter((conversation) => !conversation.isArchived && (
    conversation.messages.some((message) => message.role === 'user')
    || !['新会话', '新对话'].includes(conversation.title)
  )).sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime()), [historyConversations]);
  const currentConversationId = selectedConversationId;
  const selectedConversation = conversations.find((conversation) => conversation.id === currentConversationId) ?? null;
  const activeMode: AgentType = selectedConversation?.workspaceType === 'report' ? 'report' : 'ask';
  const selectedReportTemplate = reportTemplates.find((template) => template.id === selectedReportTemplateId && template.status === 'published');

  useEffect(() => subscribeWorkspaceNames(setWorkspaceNames), []);

  useEffect(() => {
    setSelectedConversationId(routeConversationId);
  }, [location.key, routeConversationId]);

  useEffect(() => {
    if (!workspaceNames.includes(activeWorkspaceName)) {
      setActiveWorkspaceName(workspaceNames[workspaceNames.length - 1] ?? '默认工作区');
    }
  }, [activeWorkspaceName, setActiveWorkspaceName, workspaceNames]);

  useEffect(() => {
    const media = window.matchMedia('(max-width: 640px)');
    const handleChange = (event: MediaQueryListEvent) => {
      setIsMobile(event.matches);
      if (event.matches) setExpanded(true);
    };
    media.addEventListener('change', handleChange);
    return () => media.removeEventListener('change', handleChange);
  }, []);

  useEffect(() => {
    setEmbeddedAssistantExpanded?.(expanded);
    return () => setEmbeddedAssistantExpanded?.(false);
  }, [expanded, setEmbeddedAssistantExpanded]);

  const submit = (question = draft) => {
    const text = question.trim();
    if (!text) return;

    const mode: AgentType = selectedReportTemplateId || inferPromptMode(text, null) === 'report' ? 'report' : 'ask';
    const title = text.length > 18 ? `${text.slice(0, 18)}...` : text;
    const conversation = createConversation(mode, title);
    setActiveConversationForWorkspace(mode, conversation.id);
    setSelectedConversationId(conversation.id);
    setSelectedReportTemplateId(null);
    setDraft('');

    const autoSubmit: WorkspaceAutoSubmitPayload = {
      mode,
      question: text,
      userMessageContent: text,
      conversationId: conversation.id,
      nonce: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      reportTemplateId: mode === 'report' ? selectedReportTemplateId ?? undefined : undefined,
      reportTemplateName: mode === 'report' ? selectedReportTemplate?.name : undefined,
      forceNewConversation: false,
    };
    navigate('.', { state: { conversationId: conversation.id, autoSubmit } });
  };

  const startNewConversation = (workspaceName?: string) => {
    const mode = workspaceName ? 'ask' : selectedConversation?.workspaceType ?? 'ask';
    if (workspaceName) setActiveWorkspaceName(workspaceName);
    const conversation = createConversation(mode, '新对话', undefined, workspaceName);
    setActiveConversationForWorkspace(mode, conversation.id);
    setSelectedConversationId(conversation.id);
    setSelectedReportTemplateId(null);
    setDraft('');
    setHistoryOpen(false);
    navigate('.', { replace: true, state: { conversationId: conversation.id } });
  };

  const selectConversation = (conversation: Conversation) => {
    setActiveConversationForWorkspace(conversation.workspaceType, conversation.id);
    setSelectedConversationId(conversation.id);
    setSelectedReportTemplateId(null);
    setHistoryOpen(false);
    navigate('.', { replace: true, state: { conversationId: conversation.id } });
  };

  const createWorkspace = (name: string) => {
    const nextWorkspaceNames = saveWorkspaceNames([name, ...workspaceNames]);
    setWorkspaceNames(nextWorkspaceNames);
    setActiveWorkspaceName(name);
  };

  const renderComposer = () => (
    <div className="flex min-h-0 w-full flex-col gap-4">
      <div ref={composerRef}>
        <PromptComposerFrame className="w-full" bodyClassName="items-end justify-end !py-3 !pl-4 !pr-3" overflowVisible={workspaceMenuOpen || Boolean(selectedReportTemplateId)}>
          <div className="flex min-h-[128px] w-full flex-col justify-between gap-3">
            <textarea
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault();
                  submit();
                }
              }}
              placeholder="描述你的问题，/ 调用指令，@ 文件或对话"
              aria-label="输入问数问题"
              rows={3}
              className="h-[76px] max-h-[176px] min-h-[76px] w-full resize-none bg-white pt-[3px] text-[14px] leading-[22px] text-[#1d2129] placeholder:text-[#86909c] outline-none"
            />
            <div className="flex min-h-10 min-w-0 flex-wrap items-center gap-2">
              <ComposerActionsMenu
                anchorRef={composerRef}
                onAction={(action) => {
                  if (action === 'file') fileInputRef.current?.click();
                  if (action === 'model') navigate('/settings?section=llm');
                }}
                templates={reportTemplates}
                selectedTemplateId={selectedReportTemplateId}
                onSelectTemplate={setSelectedReportTemplateId}
                onClearTemplate={() => setSelectedReportTemplateId(null)}
              />
              <div className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setWorkspaceMenuOpen((open) => !open)}
                  aria-haspopup="menu"
                  aria-expanded={workspaceMenuOpen}
                  aria-label={`选择分组，当前为${getWorkspaceDisplayName(activeWorkspaceName)}`}
                  className={`inline-flex h-9 max-w-[150px] items-center gap-1.5 rounded-[9px] px-2 text-[13px] leading-[22px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165dff]/25 ${workspaceMenuOpen ? 'bg-[#f2f3f5] text-[#1d2129]' : 'text-[#1d2129] hover:bg-[#f7f8fa]'}`}
                >
                  <Folder aria-hidden="true" className="h-[18px] w-[18px] shrink-0" strokeWidth={1.8} />
                  <span className="truncate">{getWorkspaceDisplayName(activeWorkspaceName)}</span>
                  <ChevronDown aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[#86909c]" strokeWidth={1.8} />
                </button>
                {workspaceMenuOpen && (
                  <div className="absolute bottom-11 left-0 z-30 flex max-h-[min(352px,calc(100dvh-160px))] w-[260px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-[10px] border border-[#e5e6eb] bg-white p-1 shadow-[0_10px_24px_rgba(29,33,41,0.12)]" role="menu" aria-label="选择分组">
                    <div className="min-h-0 flex-1 overflow-y-auto">
                      {workspaceNames.map((workspace) => (
                        <button
                          key={workspace}
                          type="button"
                          role="menuitemradio"
                          aria-checked={activeWorkspaceName === workspace}
                          onClick={() => {
                            setActiveWorkspaceName(workspace);
                            setWorkspaceMenuOpen(false);
                          }}
                          className={`flex h-9 w-full min-w-0 items-center gap-2 rounded-[7px] px-2.5 text-left text-sm transition-colors ${activeWorkspaceName === workspace ? 'bg-[#edf3ff] text-[#165dff]' : 'text-[#4e5969] hover:bg-[#f7f8fa]'}`}
                        >
                          <Folder aria-hidden="true" className="h-4 w-4 shrink-0" strokeWidth={1.8} />
                          <span className="min-w-0 flex-1 truncate">{getWorkspaceDisplayName(workspace)}</span>
                          {activeWorkspaceName === workspace && <span aria-label="已选择" className="shrink-0 text-xs">✓</span>}
                        </button>
                      ))}
                    </div>
                    <div className="my-1 shrink-0 border-t border-[#f0f1f3]" />
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setWorkspaceDialogOpen(true);
                        setWorkspaceMenuOpen(false);
                      }}
                      className="flex h-9 w-full shrink-0 items-center gap-2 rounded-[7px] px-2.5 text-left text-sm text-[#4e5969] transition-colors hover:bg-[#f7f8fa]"
                    >
                      <span aria-hidden="true" className="text-base leading-none">+</span>
                      添加分组...
                    </button>
                  </div>
                )}
              </div>
              <div className="ml-auto flex min-w-0 items-center justify-end gap-1">
                <HomeModelSelector compact={!expanded} />
                <button type="button" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors hover:bg-[#f2f3f5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165dff]/25" title="语音输入" aria-label="语音输入">
                  <img className="h-6 w-6" src={micLine} alt="" />
                </button>
                <button
                  type="button"
                  onClick={() => submit()}
                  disabled={!draft.trim()}
                  aria-label="发送问题"
                  title="发送问题"
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165dff]/30 focus-visible:ring-offset-2 ${draft.trim() ? 'bg-[#1677ff] hover:bg-[#0e6ee8]' : 'bg-[#94bfff]'}`}
                >
                  <ArrowUp aria-hidden="true" className="h-4 w-4 text-white" />
                </button>
              </div>
            </div>
          </div>
        </PromptComposerFrame>
      </div>
      {selectedReportTemplate && <p className="-mt-2 truncate px-1 text-xs text-[#6b7280]" title={selectedReportTemplate.name}>已选择报告模板：{selectedReportTemplate.name}</p>}
      <div className="flex w-full flex-wrap items-start justify-start gap-2" aria-label="推荐问题">
        {suggestions.map((suggestion) => (
          <button
            key={suggestion}
            type="button"
            onClick={() => submit(suggestion)}
            className="group inline-flex min-h-[38px] min-w-0 max-w-full items-center justify-between gap-2 rounded-[20px] border border-[#e5e6eb] bg-[#f7f8fa] px-3 py-[7px] text-left text-[13px] font-normal leading-[20px] text-[#1d2129] transition-colors hover:border-[#bcd4ff] hover:bg-white"
          >
            <span className="min-w-0">{suggestion}</span>
          </button>
        ))}
      </div>
    </div>
  );

  const close = () => navigate('/home');
  const currentConversationResolved = conversations.some((conversation) => conversation.id === currentConversationId);
  const assistantHeader = (
    <header className="flex h-14 w-full shrink-0 items-center justify-between border-b border-[#e5e6eb] bg-white px-4">
      <div className="flex min-w-0 items-center gap-2">
        <button type="button" onClick={() => expanded && !isMobile ? openSidebar?.() : setHistoryOpen(true)} aria-label="打开历史对话" title="历史对话" className={`h-8 w-8 shrink-0 items-center justify-center rounded-[8px] text-[#4e5969] hover:bg-[#f2f3f5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165dff]/25 ${expanded && !isMobile ? 'hidden' : 'flex'}`}><Menu aria-hidden="true" className="h-[18px] w-[18px]" /></button>
        <h1 className="truncate text-[16px] font-medium text-[#1d2129]">智能助手</h1>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <button type="button" onClick={() => { const next = !expanded; if (next && !isMobile) openSidebar?.(); setExpanded(next); }} aria-label={expanded ? '退出全屏' : '全屏显示'} title={expanded ? '退出全屏' : '全屏显示'} className="hidden h-8 w-8 items-center justify-center rounded-[8px] text-[#4e5969] hover:bg-[#f2f3f5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165dff]/25 sm:flex">
          {expanded ? <Minimize2 aria-hidden="true" className="h-4 w-4" /> : <Maximize2 aria-hidden="true" className="h-4 w-4" />}
        </button>
        <button type="button" onClick={close} aria-label="关闭智能助手" title="关闭" className="flex h-8 w-8 items-center justify-center rounded-[8px] text-[#4e5969] hover:bg-[#f2f3f5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165dff]/25"><X aria-hidden="true" className="h-[18px] w-[18px]" /></button>
      </div>
    </header>
  );
  const toolbarTarget = expanded ? embeddedAssistantToolbarTarget : null;

  return (
    <>
    {toolbarTarget ? createPortal(assistantHeader, toolbarTarget) : null}
    <div className="absolute inset-0 z-40 overflow-hidden">
      {!expanded && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden bg-white" aria-hidden="true">
          <HomePage />
        </div>
      )}
      <section className={`absolute flex min-h-0 flex-col overflow-hidden border border-[#e5e6eb] bg-white shadow-[0_12px_40px_rgba(29,33,41,0.2)] ${expanded ? 'inset-0 rounded-none' : 'inset-y-0 right-0 w-full rounded-none sm:w-[420px] sm:rounded-l-[10px]'}`} aria-label="智能助手">
        {expanded && !isMobile && !sidebarOpen && !currentConversationResolved && (
          <div className="absolute left-4 top-4 z-30">
            <HistorySidebarToggle expanded={false} onClick={() => openSidebar?.()} className="h-9 w-9 bg-white" />
          </div>
        )}
        {(!expanded || isMobile) && assistantHeader}

        <div className="flex min-h-0 flex-1">
          <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
            {currentConversationResolved ? (
              <AgentWorkspace
                key={currentConversationId}
                mode={activeMode}
                sidebarOpen={Boolean(sidebarOpen && expanded && !isMobile)}
                onSidebarOpen={() => expanded && !isMobile ? openSidebar?.() : setHistoryOpen(true)}
              />
            ) : (
              <main className={`flex min-h-0 flex-1 flex-col overflow-y-auto ${expanded ? 'px-6 pb-20 pt-16' : 'px-5 pb-20 pt-8'}`}>
                <div className={`my-auto w-full ${expanded ? 'mx-auto max-w-[1120px]' : ''}`}>
                  <div className={`mx-auto flex items-center ${expanded ? 'mb-6 max-w-[960px] gap-4' : 'mb-6 max-w-[800px] gap-3'}`}>
                    <img src={assistantImage} alt="" className={`${expanded ? 'h-[88px] w-[88px]' : 'h-16 w-16'} shrink-0 object-contain`} />
                    <div className="min-w-0">
                      <p className={`text-[#4e5969] ${expanded ? 'text-[16px] leading-6' : 'text-[14px] leading-5'}`}>Hi，我是您的专属智能助手</p>
                      <p className={`mt-1 text-[#1d2129] ${expanded ? 'text-[16px] leading-6' : 'whitespace-nowrap text-[13px] leading-5'}`}>擅长<span className="font-medium">数据分析</span>与<span className="font-medium">报告生成</span>，助你高效洞察数据价值</p>
                    </div>
                  </div>
                  <div className="mx-auto w-full max-w-[960px]">{renderComposer()}</div>
                </div>
              </main>
            )}
          </div>
        </div>

        {historyOpen && (!expanded || isMobile) && (
          <div className="absolute inset-0 z-20 flex bg-black/20" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setHistoryOpen(false); }}>
            <ConversationHistorySidebar
              conversations={historyConversations}
              selectedConversationId={selectedConversationId}
              newConversationLabel="新对话"
              onNewConversation={startNewConversation}
              onSelectConversation={(conversationId) => {
                const conversation = historyConversations.find((item) => item.id === conversationId);
                if (conversation) selectConversation(conversation);
              }}
              onRenameConversation={renameConversation}
              onArchiveConversation={setConversationArchived}
              onCollapse={() => setHistoryOpen(false)}
              embedded
            />
          </div>
        )}
      </section>
      <input
        ref={fileInputRef}
        type="file"
        accept=".txt,.md,.csv,.json,text/plain,text/csv,application/json"
        multiple
        hidden
        onChange={async (event) => {
          const files = Array.from(event.currentTarget.files ?? []);
          event.currentTarget.value = '';
          try {
            const contents = await Promise.all(files.map(async (file) => {
              if (file.size > 2 * 1024 * 1024) throw new Error(`“${file.name}”超过 2 MB，请选择较小的文本文件。`);
              return `【文件：${file.name}】\n${await file.text()}`;
            }));
            if (contents.length) setDraft((current) => [current, ...contents].filter(Boolean).join('\n\n'));
          } catch (error) {
            toast.error(error instanceof Error ? error.message : '文件读取失败，请重试');
          }
        }}
      />
      <WorkspaceCreateDialog
        open={workspaceDialogOpen}
        workspaceNames={workspaceNames}
        onOpenChange={setWorkspaceDialogOpen}
        onCreated={createWorkspace}
      />
    </div>
    </>
  );
}
