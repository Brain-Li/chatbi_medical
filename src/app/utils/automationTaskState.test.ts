import { describe, expect, it } from 'vitest';
import { getTaskCategory, readTaskState } from './automationTaskState';

const task = { date: '2026-12-11', time: '09:00', repeat: '仅一次', ended: false };
const due = Date.parse('2026-12-11T01:00:00Z'); // 09:00 in Shanghai

describe('automation task filters', () => {
  it.each([true, false])('classifies due one-time tasks as ended regardless of enabled=%s', (enabled) => {
    const once = { ...task, enabled };
    expect(getTaskCategory(once, due - 1)).toBe(enabled ? 'active' : 'paused');
    expect(getTaskCategory(once, due)).toBe('ended');
    expect(getTaskCategory({ ...once, time: '09:00:00' }, due + 1)).toBe('ended');
  });

  it.each([true, false])('keeps recurring schedules in their switch filter when enabled=%s', (enabled) => {
    expect(getTaskCategory({ ...task, repeat: '每周', enabled }, due + 1)).toBe(enabled ? 'active' : 'paused');
  });

  it('preserves explicit end state across switch changes and reloads', () => {
    const original = readTaskState({ status: 'ended' });
    expect(original).toEqual({ ended: true, enabled: false });
    for (const enabled of [true, false]) {
      const toggled = readTaskState({ ...original, enabled });
      expect(toggled.enabled).toBe(enabled);
      expect(getTaskCategory({ ...task, ...toggled, repeat: '每天' }, due - 1)).toBe('ended');
    }
  });

  it.each(['active', 'paused'] as const)('classifies an expired legacy %s task without changing the switch', (status) => {
    const state = readTaskState({ status });
    expect(state.enabled).toBe(status === 'active');
    expect(getTaskCategory({ ...task, ...state }, due + 1)).toBe('ended');
  });
});
