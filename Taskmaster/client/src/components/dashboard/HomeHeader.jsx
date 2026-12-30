import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { SlidersHorizontal, AlertCircle, CalendarDays, ClipboardCheck, ListTodo, CheckCircle2 } from 'lucide-react';
import { Button } from '../ui/primitives';
import { formatDisplayDate } from '../../utils/dateDisplay';
import { filterOverdueTasks, filterTodayTasks } from '../../utils/dashboardTasks';
import { useOrgPath } from '../../hooks/useOrgPath';

/** Greeting by local time — plain words, no exclamation marks. */
export function greetingFor(date = new Date()) {
  const h = date.getHours();
  if (h < 5) return 'Working late';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

export function firstName(name) {
  return String(name || '').trim().split(/\s+/)[0] || 'there';
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/**
 * Today's state in one line: what's due, what's late, what's waiting on you.
 * Each item links to the place you act on it. Exported for tests.
 */
export function buildDaySummary({ tasks = [], reviewCount = 0, eventsToday = 0 }) {
  const overdue = filterOverdueTasks(tasks).length;
  const today = filterTodayTasks(tasks).length;
  const items = [];
  if (overdue) items.push({ key: 'overdue', tone: 'danger', icon: AlertCircle, label: `${plural(overdue, 'task', 'tasks')} overdue`, to: '/todo' });
  if (today) items.push({ key: 'today', tone: 'neutral', icon: ListTodo, label: `${plural(today, 'task', 'tasks')} due today`, to: '/todo' });
  if (reviewCount) items.push({ key: 'review', tone: 'neutral', icon: ClipboardCheck, label: `${plural(reviewCount, 'task', 'tasks')} waiting for your review`, to: '/inbox' });
  if (eventsToday) items.push({ key: 'events', tone: 'neutral', icon: CalendarDays, label: `${plural(eventsToday, 'event', 'events')} today`, to: '/calendar' });
  return items;
}

const TONE = {
  danger: 'text-[var(--color-semantic-danger)] border-[color-mix(in_srgb,var(--color-semantic-danger)_35%,transparent)]',
  neutral: 'text-[var(--color-text-secondary)] border-[var(--color-border)]',
};

export default function HomeHeader({ user, tasks, reviewCount, eventsToday, onCustomize }) {
  const reduce = useReducedMotion();
  const toOrg = useOrgPath();
  const now = new Date();
  const items = useMemo(
    () => buildDaySummary({ tasks, reviewCount, eventsToday }),
    [tasks, reviewCount, eventsToday]
  );
  const weekday = now.toLocaleDateString('en-IN', { weekday: 'long' });

  const rise = (i) => (reduce ? {} : {
    initial: { opacity: 0, y: 6 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.32, delay: 0.04 * i, ease: [0.22, 1, 0.36, 1] },
  });

  return (
    <header className="mb-5 flex flex-col gap-3 border-b border-[var(--color-border)] pb-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <motion.p {...rise(0)} className="tm-data-meta text-[var(--color-text-muted)]">
          {weekday}, {formatDisplayDate(now)}
        </motion.p>
        <motion.h1 {...rise(1)} className="mt-0.5 truncate text-2xl font-semibold tracking-tight text-[var(--color-text-primary)]">
          {greetingFor(now)}, {firstName(user?.name)}
        </motion.h1>
        <motion.ul {...rise(2)} className="mt-2.5 flex flex-wrap gap-1.5" aria-label="Today at a glance">
          {items.length === 0 ? (
            <li className="inline-flex items-center gap-1.5 text-sm text-[var(--color-text-secondary)]">
              <CheckCircle2 size={15} className="text-[var(--color-action-primary)]" aria-hidden />
              Nothing due today and nothing waiting on you.
            </li>
          ) : items.map(({ key, tone, icon: Icon, label, to }) => (
            <li key={key}>
              <Link
                to={toOrg(to)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors hover:border-[var(--color-action-primary)] hover:text-[var(--color-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-action-primary)] ${TONE[tone]}`}
              >
                <Icon size={13} aria-hidden />
                {label}
              </Link>
            </li>
          ))}
        </motion.ul>
      </div>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        onClick={onCustomize}
        className="gap-1.5 self-start sm:self-auto shrink-0"
        aria-label="Customize dashboard layout"
        data-tour="dashboard-customize"
      >
        <SlidersHorizontal size={14} aria-hidden />
        <span className="hidden sm:inline">Customize</span>
      </Button>
    </header>
  );
}
