import type { AutomationRunFile, AutomationRunRecord } from './automationRunRecords';

function file(name: string, path: string): AutomationRunFile {
  return { name, url: `${import.meta.env.BASE_URL}automation-demo/${path}` };
}

const pdf = file('门急诊量早报.pdf', 'outpatient-report.pdf');
const excel = file('门急诊量明细.xlsx', 'outpatient-detail.xlsx');
const word = file('指标口径说明.docx', 'metric-notes.docx');
const csv = file('门急诊量统计.csv', 'outpatient-counts.csv');

const examples: Omit<AutomationRunRecord, 'id' | 'taskId' | 'triggerType'>[] = [
  {
    taskName: '门急诊量早报', triggeredAt: '2026-12-13T08:00:00+08:00', status: 'success',
    files: [pdf, excel, word],
    emailPush: { status: 'failed' },
  },
  {
    taskName: '门急诊量早报', triggeredAt: '2026-12-12T08:00:00+08:00', status: 'success',
    files: [pdf], emailPush: { status: 'sent' },
  },
  {
    taskName: '门急诊量明细', triggeredAt: '2026-12-12T07:45:00+08:00', status: 'success',
    files: [excel], emailPush: { status: 'sent' },
  },
  {
    taskName: '指标口径说明', triggeredAt: '2026-12-12T07:30:00+08:00', status: 'success',
    files: [word], emailPush: { status: 'disabled' },
  },
  {
    taskName: '门急诊量统计', triggeredAt: '2026-12-12T07:00:00+08:00', status: 'success',
    files: [csv], emailPush: { status: 'disabled' },
  },
  {
    taskName: '住院床位使用简报', triggeredAt: '2026-12-12T06:30:00+08:00', status: 'failure',
    emailPush: { status: 'not-sent' },
  },
];

export const automationRunExamples: AutomationRunRecord[] = examples.map((record, index) => ({
  ...record, id: `example-run-${index + 1}`, taskId: `example-task-${record.taskName}`, triggerType: 'manual',
}));
