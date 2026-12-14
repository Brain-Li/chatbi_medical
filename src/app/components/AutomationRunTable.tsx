import { useState } from 'react';
import { ChevronDown, Download, FileText, LoaderCircle } from 'lucide-react';
import { toast } from 'sonner';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { TaskText } from './AutomationTaskText';
import { getAutomationRunDownloadUrl, type AutomationRunEmailPush, type AutomationRunFile, type AutomationRunRecord } from '../utils/automationRunRecords';

const emailStatuses = {
  disabled: ['未启用', 'bg-[#f2f3f5] text-[#4e5969]'],
  sent: ['已发送', 'bg-[#e7f8ef] text-[#008454]'],
  failed: ['发送失败', 'bg-[#fff0f0] text-[#b4233c]'],
  'not-sent': ['未发送', 'bg-[#f2f3f5] text-[#4e5969]'],
} satisfies Record<AutomationRunEmailPush['status'], [string, string]>;
const badge = 'inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-xs font-medium';
const focusRing = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165dff]/40';
const timeFormat = new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });

function RunStatus({ record, now }: { record: AutomationRunRecord; now: number }) {
  if (record.status === 'success') return <span className={`${badge} bg-[#e7f8ef] text-[#008454]`}>成功</span>;
  if (record.status === 'failure') return <span className={`${badge} bg-[#fff0f0] text-[#b4233c]`}>失败</span>;
  const label = record.simulatedFinishAt === undefined ? '已触发' : record.simulatedFinishAt > now ? '执行中' : '模拟完成';
  return <span className={`${badge} bg-[#f2f3f5] text-[#4e5969]`}>{label}</span>;
}

function EmailStatus({ push }: { push?: AutomationRunEmailPush }) {
  if (!push) return <span title="历史记录未保存邮件推送状态" className="text-[#86909c]">—</span>;
  const [label, color] = emailStatuses[push.status];
  return <span className={`${badge} ${color}`} title={push.status === 'sent' ? '邮件服务已受理' : undefined}>{label}</span>;
}

function FileDownload({ file, showFileIcon = false }: { file: AutomationRunFile; showFileIcon?: boolean }) {
  const [downloading, setDownloading] = useState(false);
  async function download() {
    setDownloading(true);
    try {
      const url = getAutomationRunDownloadUrl(file.url, window.location.origin);
      const response = await fetch(url);
      if (!response.ok) throw new Error('File download failed');
      const objectUrl = URL.createObjectURL(await response.blob());
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = file.name;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 30_000);
    } catch {
      toast.error('文件下载失败，请稍后重试');
    } finally {
      setDownloading(false);
    }
  }
  return <button type="button" onClick={download} disabled={downloading} aria-label={`下载：${file.name}`} title={file.name}
    className={`inline-flex max-w-full min-w-0 items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] text-[#165dff] hover:bg-[#e8f3ff] disabled:opacity-60 ${focusRing} ${showFileIcon ? '' : '-ml-2'}`}>
    {showFileIcon && <FileText size={15} className="shrink-0 text-[#687383]" aria-hidden="true" />}
    <span className="min-w-0 truncate">{file.name}</span>
    {downloading ? <LoaderCircle size={15} className="shrink-0 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Download size={15} className="shrink-0" aria-hidden="true" />}
  </button>;
}

function RunFiles({ files = [] }: { files?: AutomationRunFile[] }) {
  if (!files.length) return <span className="text-[#86909c]" aria-label="无生成文件">—</span>;
  if (files.length === 1) return <FileDownload file={files[0]} />;
  return <Popover>
    <PopoverTrigger asChild>
      <button type="button" className={`-ml-2 inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-[13px] font-medium text-[#165dff] hover:bg-[#e8f3ff] ${focusRing}`}>
        {files.length} 个文件<ChevronDown size={15} aria-hidden="true" />
      </button>
    </PopoverTrigger>
    <PopoverContent align="end" sideOffset={6} aria-label="生成文件列表" className="w-max max-w-[min(18rem,calc(100vw-2rem))] rounded-xl border-[#e5e6eb] bg-white p-1.5">
      <ul className="max-h-64 space-y-0.5 overflow-y-auto">
        {files.map((file, index) => <li key={`${index}-${file.name}`}><FileDownload file={file} showFileIcon /></li>)}
      </ul>
    </PopoverContent>
  </Popover>;
}

type AutomationRunTableProps = {
  records: AutomationRunRecord[];
  now: number;
  canOpenConversation: (record: AutomationRunRecord) => boolean;
  onOpenConversation: (record: AutomationRunRecord) => void;
};

export function AutomationRunTable({ records, now, canOpenConversation, onOpenConversation }: AutomationRunTableProps) {
  return <table aria-label="运行记录" className="w-full min-w-[760px] table-fixed border-separate border-spacing-x-0 border-spacing-y-2 text-left text-[14px] leading-[22px] text-[#1d2129]">
    <thead className="sticky top-0 z-10 bg-[#f7f8fa] leading-6 text-[#4e5969] [&_th]:border-b [&_th]:border-[#e5e6eb] [&_th]:px-4 [&_th]:py-3 [&_th]:font-medium">
      <tr>
        <th scope="col">任务名称</th>
        <th scope="col" className="w-[166px]">运行时间</th>
        <th scope="col" className="w-[98px]">状态</th>
        <th scope="col" className="w-[108px]">邮件推送</th>
        <th scope="col" className="w-[23%]">生成文件</th>
        <th scope="col" className="w-[116px]">操作</th>
      </tr>
    </thead>
    <tbody className="[&_tr>*]:border-b [&_tr>*]:border-[#e5e6eb] [&_tr>*]:px-4 [&_tr>*]:py-3">
      {records.map((record) => <tr key={record.id} className="h-[72px] bg-white align-middle transition-colors hover:bg-[#f7f8fa]">
        <th scope="row">
          <TaskText text={record.taskName} className="w-fit max-w-full text-[16px] font-medium leading-6" />
        </th>
        <td className="whitespace-nowrap tabular-nums text-[#4e5969]"><time dateTime={record.triggeredAt}>{timeFormat.format(new Date(record.triggeredAt))}</time></td>
        <td><RunStatus record={record} now={now} /></td>
        <td><EmailStatus push={record.emailPush} /></td>
        <td><RunFiles files={record.files} /></td>
        <td>
          {canOpenConversation(record) ? <button type="button" onClick={() => onOpenConversation(record)}
            aria-label={`查看完整对话：${record.taskName}，${timeFormat.format(new Date(record.triggeredAt))}`}
            className={`-ml-2 inline-flex items-center whitespace-nowrap rounded-md px-2 py-1.5 text-[13px] font-medium text-[#165dff] hover:bg-[#e8f3ff] ${focusRing}`}>
            查看完整对话
          </button> : <span className="text-[#86909c]" aria-label="无关联对话">—</span>}
        </td>
      </tr>)}
    </tbody>
  </table>;
}
