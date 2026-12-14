import { describe, expect, it } from 'vitest';
import {
  AUTOMATION_RUNS_STORAGE_KEY,
  getAutomationRunDownloadUrl,
  readAutomationRunRecords,
  writeAutomationRunRecords,
  type AutomationRunRecord,
} from './automationRunRecords';

function createMemoryStorage(initialValue?: string) {
  const values = new Map<string, string>();
  if (initialValue !== undefined) values.set(AUTOMATION_RUNS_STORAGE_KEY, initialValue);
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  };
}

describe('automation run record storage', () => {
  it('persists and restores triggered records', () => {
    const storage = createMemoryStorage();
    const record: AutomationRunRecord = {
      id: 'run-1',
      taskId: 'task-1',
      taskName: '每日摘要',
      conversationId: 'conv-run-1',
      triggeredAt: '2026-12-10T08:00:00.000Z',
      triggerType: 'manual',
      status: 'triggered',
    };

    writeAutomationRunRecords([record], storage);

    expect(readAutomationRunRecords(storage)).toEqual([record]);
  });

  it('preserves the finish time of a simulated run across reloads', () => {
    const storage = createMemoryStorage();
    const triggeredAt = '2026-12-10T08:00:00.000Z';
    const record: AutomationRunRecord = {
      id: 'run-1',
      taskId: 'task-1',
      taskName: '每日摘要',
      triggeredAt,
      triggerType: 'manual',
      status: 'triggered',
      simulatedFinishAt: Date.parse(triggeredAt) + 5000,
    };
    writeAutomationRunRecords([record], storage);
    expect(readAutomationRunRecords(storage)).toEqual([record]);
  });

  it('ignores malformed payloads and invalid records', () => {
    expect(readAutomationRunRecords(createMemoryStorage('{'))).toEqual([]);
    const storage = createMemoryStorage(JSON.stringify([
      { id: 'run-1', taskId: 'task-1', taskName: '每日摘要', triggeredAt: 'not-a-date', triggerType: 'manual', status: 'triggered' },
      { id: 'run-2', taskId: 'task-2', taskName: '周报', triggeredAt: '2026-12-10T08:00:00.000Z', triggerType: 'manual', status: 'triggered' },
    ]));

    expect(readAutomationRunRecords(storage)).toEqual([{
      id: 'run-2',
      taskId: 'task-2',
      taskName: '周报',
      triggeredAt: '2026-12-10T08:00:00.000Z',
      triggerType: 'manual',
      status: 'triggered',
    }]);
  });

  it('keeps a successful report and its files when email delivery fails', () => {
    const storage = createMemoryStorage();
    const record: AutomationRunRecord = {
      id: 'run-1', taskId: 'task-1', taskName: '每日摘要',
      triggeredAt: '2026-12-10T08:00:00.000Z', triggerType: 'manual', status: 'success',
      files: ['报告.pdf', '明细.xlsx', '说明.docx'].map((name, index) => ({ name, url: `/files/${index}` })),
      emailPush: {
        status: 'failed', attemptedAt: '2026-12-10T08:01:00.000Z',
        recipients: ['report@example.com'], failureReason: '发送服务不可用',
      },
    };
    const disabled: AutomationRunRecord = { ...record, id: 'run-2', emailPush: { status: 'disabled' } };
    const unsent: AutomationRunRecord = { ...record, id: 'run-3', status: 'failure', files: [], emailPush: { status: 'not-sent' } };
    writeAutomationRunRecords([record, disabled, unsent], storage);
    expect(readAutomationRunRecords(storage)).toEqual([record, disabled, unsent]);
  });

  it('keeps valid run data when optional fields are malformed', () => {
    const base = { id: 'run-1', taskId: 'task-1', taskName: '每日摘要', triggeredAt: '2026-12-10T08:00:00.000Z', triggerType: 'manual', status: 'success' };
    const file = { name: '报告.pdf', url: '/files/report.pdf' };
    const storage = createMemoryStorage(JSON.stringify([{ ...base, conversationId: 42, files: [null, file, { name: '缺少链接' }], emailPush: { status: 'unknown' } }]));
    expect(readAutomationRunRecords(storage)).toEqual([{ ...base, files: [file] }]);
  });

  it('maps a legacy pending email to not sent without changing the run status', () => {
    const run = { id: 'run-1', taskId: 'task-1', taskName: '每日摘要', triggeredAt: '2026-12-10T08:00:00.000Z', triggerType: 'manual', status: 'success' };
    const storage = createMemoryStorage(JSON.stringify([{ ...run, emailPush: { status: 'pending' } }]));

    expect(readAutomationRunRecords(storage)).toEqual([{ ...run, emailPush: { status: 'not-sent' } }]);
  });
});

describe('automation run file URLs', () => {
  it('resolves relative paths and accepts HTTP links but rejects non-download protocols', () => {
    const origin = 'https://reports.example.com';
    expect(getAutomationRunDownloadUrl('/files/report.pdf', origin).href).toBe(`${origin}/files/report.pdf`);
    expect(getAutomationRunDownloadUrl('https://files.example.com/report.xlsx', origin).hostname).toBe('files.example.com');
    expect(() => getAutomationRunDownloadUrl('javascript:alert(1)', origin)).toThrow();
    expect(() => getAutomationRunDownloadUrl('https://user:pass@files.example.com/report.pdf', origin)).toThrow();
  });
});
