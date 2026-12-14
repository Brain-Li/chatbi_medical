export type AutomationRunFile = { name: string; url: string };

export type AutomationRunEmailPush = {
  status: 'disabled' | 'sent' | 'failed' | 'not-sent';
  recipients?: string[];
  attemptedAt?: string;
  failureReason?: string;
};

export type AutomationRunRecord = {
  id: string;
  taskId: string;
  taskName: string;
  conversationId?: string;
  triggeredAt: string;
  triggerType: 'manual';
  status: 'triggered' | 'success' | 'failure';
  simulatedFinishAt?: number;
  files?: AutomationRunFile[];
  emailPush?: AutomationRunEmailPush;
};

export const AUTOMATION_RUNS_STORAGE_KEY = 'chatbi-medical-automation-prototype-runs-v1';

function isAutomationRunRecord(value: unknown): value is AutomationRunRecord {
  if (!value || typeof value !== 'object') return false;
  const record = value as Partial<AutomationRunRecord>;
  return typeof record.id === 'string'
    && typeof record.taskId === 'string'
    && typeof record.taskName === 'string'
    && typeof record.triggeredAt === 'string'
    && !Number.isNaN(Date.parse(record.triggeredAt))
    && record.triggerType === 'manual'
    && (record.status === 'triggered' || record.status === 'success' || record.status === 'failure')
    && (record.simulatedFinishAt === undefined || Number.isFinite(record.simulatedFinishAt));
}

function isRunFile(value: unknown): value is AutomationRunFile {
  if (!value || typeof value !== 'object') return false;
  const file = value as Partial<AutomationRunFile>;
  return typeof file.name === 'string' && Boolean(file.name.trim())
    && typeof file.url === 'string' && Boolean(file.url.trim());
}

function readEmailPush(value: unknown): AutomationRunEmailPush | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const { status: storedStatus, recipients, attemptedAt, failureReason } = value as Partial<Omit<AutomationRunEmailPush, 'status'> & { status: unknown }>;
  const status = storedStatus === 'pending' ? 'not-sent' : storedStatus;
  if (status !== 'disabled' && status !== 'sent' && status !== 'failed' && status !== 'not-sent') return undefined;
  return {
    status,
    ...(Array.isArray(recipients) && { recipients: recipients.filter((recipient) => typeof recipient === 'string') }),
    ...(typeof attemptedAt === 'string' && !Number.isNaN(Date.parse(attemptedAt)) && { attemptedAt }),
    ...(typeof failureReason === 'string' && { failureReason }),
  };
}

export function readAutomationRunRecords(storage: Pick<Storage, 'getItem'> = window.localStorage): AutomationRunRecord[] {
  try {
    const value: unknown = JSON.parse(storage.getItem(AUTOMATION_RUNS_STORAGE_KEY) || '[]');
    return Array.isArray(value) ? value.filter(isAutomationRunRecord).map(({ files, emailPush, conversationId, ...record }) => {
      const push = readEmailPush(emailPush);
      return {
        ...record,
        ...(typeof conversationId === 'string' && conversationId.trim() && { conversationId }),
        ...(Array.isArray(files) && { files: files.filter(isRunFile) }),
        ...(push && { emailPush: push }),
      };
    }) : [];
  } catch {
    return [];
  }
}

export function getAutomationRunDownloadUrl(url: string, origin: string): URL {
  const resolved = new URL(url, origin);
  if (!['http:', 'https:'].includes(resolved.protocol) || resolved.username || resolved.password) {
    throw new Error('Invalid automation file URL');
  }
  return resolved;
}

export function writeAutomationRunRecords(
  records: AutomationRunRecord[],
  storage: Pick<Storage, 'setItem'> = window.localStorage,
) {
  storage.setItem(AUTOMATION_RUNS_STORAGE_KEY, JSON.stringify(records));
}
