import { describe, it, expect } from 'vitest';
import { buildDaySummary, greetingFor, firstName } from './HomeHeader.jsx';

const day = (offset) => {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + offset);
  return d.toISOString();
};

describe('HomeHeader helpers', () => {
  it('summarises overdue, today, reviews and events with links', () => {
    const tasks = [
      { _id: 1, dueDate: day(-2), status: 'todo' },
      { _id: 2, dueDate: day(0), status: 'todo' },
      { _id: 3, dueDate: day(0), status: 'todo' },
    ];
    const items = buildDaySummary({ tasks, reviewCount: 1, eventsToday: 2 });
    expect(items.map((i) => i.key)).toEqual(['overdue', 'today', 'review', 'events']);
    expect(items[0]).toMatchObject({ label: '1 task overdue', tone: 'danger', to: '/todo' });
    expect(items[1].label).toBe('2 tasks due today');
    expect(items[2].label).toBe('1 task waiting for your review');
    expect(items[3]).toMatchObject({ label: '2 events today', to: '/calendar' });
  });

  it('is empty on a clear day', () => {
    expect(buildDaySummary({ tasks: [], reviewCount: 0, eventsToday: 0 })).toEqual([]);
  });

  it('greets by time of day and first name', () => {
    expect(greetingFor(new Date(2026, 0, 1, 9))).toBe('Good morning');
    expect(greetingFor(new Date(2026, 0, 1, 14))).toBe('Good afternoon');
    expect(greetingFor(new Date(2026, 0, 1, 20))).toBe('Good evening');
    expect(greetingFor(new Date(2026, 0, 1, 2))).toBe('Working late');
    expect(firstName('Aarav Mehta')).toBe('Aarav');
    expect(firstName('')).toBe('there');
  });
});
