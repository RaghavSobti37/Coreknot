import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { DashboardWidgetShell, DataLoading, CountBadge } from '../ui';
import { LOADING_SHOW_PHRASE_DASHBOARD } from '../../lib/loadingDisplay';
import { useWorkspaces } from '../../hooks/useTaskmasterQueries';
import { resolveTaskWorkspaceColor } from '../../utils/workspaceColors';
import { filterOverdueTasks, sortTasksByPriority } from '../../utils/dashboardTasks';
import DashboardTaskRow from './DashboardTaskRow';
import WidgetEmpty from './WidgetEmpty';

const TodosOverdueCard = ({ tasks = [], projects = [], loading, onComplete, onOpenTodo, completingTaskId = null }) => {
  const navigate = useNavigate();
  const { data: workspaces = [] } = useWorkspaces();

  const overdueTasks = useMemo(
    () => sortTasksByPriority(filterOverdueTasks(tasks), 'desc'),
    [tasks]
  );

  const openTask = (task) => {
    if (onOpenTodo) onOpenTodo(task);
    else navigate('/todo');
  };

  return (
    <DashboardWidgetShell
      className="h-full overflow-hidden"
      bodyClassName="p-0 flex flex-col flex-1 min-h-0"
      headerClassName="hover:bg-[var(--color-bg-secondary)] transition-colors"
      title={
        <button
          type="button"
          onClick={() => navigate('/todo')}
          className={`flex items-center gap-2 text-left hover:opacity-80 transition-opacity ${
            overdueTasks.length ? 'text-[var(--color-semantic-danger)]' : ''
          }`}
        >
          Overdue tasks{overdueTasks.length ? ` (${overdueTasks.length})` : ''}
        </button>
      }
      icon={AlertCircle}
      actions={<CountBadge count={overdueTasks.length} size="sm" variant="overdue" pulse={overdueTasks.length > 0} />}
    >
      <div className="overflow-y-auto custom-scrollbar flex-1 min-h-0">
        {loading && <DataLoading className="!py-3" showPhrase={LOADING_SHOW_PHRASE_DASHBOARD} />}
        {!loading && overdueTasks.length === 0 && (
          <WidgetEmpty icon={CheckCircle2}>No overdue tasks.</WidgetEmpty>
        )}
        {!loading && overdueTasks.map((task) => (
          <DashboardTaskRow
            key={task._id}
            task={task}
            projects={projects}
            workspaceColor={resolveTaskWorkspaceColor(task, workspaces, projects)}
            onComplete={onComplete}
            onOpen={openTask}
            isCompleting={completingTaskId === task._id}
          />
        ))}
      </div>
    </DashboardWidgetShell>
  );
};

export default TodosOverdueCard;
