export type TaskState = { enabled: boolean; ended: boolean };
export type TaskCategory = 'active' | 'paused' | 'ended';
type Schedule = { date: string; time: string; repeat: string };

// Older tasks stored both the switch and the end state in a single status field.
export function readTaskState(task: Partial<TaskState> & { status?: TaskCategory }): TaskState {
  return {
    enabled: task.enabled ?? task.status === 'active',
    ended: task.ended ?? task.status === 'ended',
  };
}

export function getScheduleTime({ date, time }: Pick<Schedule, 'date' | 'time'>): number {
  return Date.parse(`${date}T${time}+08:00`);
}

export function getTaskCategory(task: Schedule & TaskState, now: number): TaskCategory {
  if (task.ended || (task.repeat === '仅一次' && getScheduleTime(task) <= now)) return 'ended';
  return task.enabled ? 'active' : 'paused';
}
