import React from 'react';
import { 
  CheckSquare, 
  Square, 
  Calendar, 
  Trash2, 
  Check, 
  ArrowUpRight, 
  Loader2, 
  LucideIcon 
} from 'lucide-react';
import { Task } from '../../types';

interface TaskItemProps {
  key?: string;
  task: Task;
  onToggleComplete: (task: Task) => void;
  onDeleteTask: (taskId: string, googleTaskId?: string) => void;
  onExportToGoogleTasks: (task: Task) => void;
  accessToken: string | null;
  isSyncing: boolean;
  getCategoryDecorator: (category: string) => {
    label: string;
    bgColor: string;
    icon: LucideIcon;
  };
}

export default function TaskItem({
  task,
  onToggleComplete,
  onDeleteTask,
  onExportToGoogleTasks,
  accessToken,
  isSyncing,
  getCategoryDecorator
}: TaskItemProps) {
  const dec = getCategoryDecorator(task.category || 'General');
  const CategoryIcon = dec.icon;

  return (
    <div
      className={`flex items-center justify-between p-3.5 rounded-xl border transition-all ${
        task.completed 
          ? 'bg-slate-50/50 dark:bg-slate-900/40 border-slate-100 dark:border-slate-900/60 opacity-65' 
          : 'bg-white dark:bg-slate-950 border-slate-150 dark:border-slate-900 hover:border-slate-200 dark:hover:border-slate-800 shadow-sm'
      }`}
    >
      <div className="flex items-center gap-3.5 flex-1 min-w-0">
        <button
          onClick={() => onToggleComplete(task)}
          className="p-0.5 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors shrink-0 cursor-pointer"
        >
          {task.completed ? (
            <CheckSquare className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
          ) : (
            <Square className="w-5 h-5 text-slate-300 dark:text-slate-700" />
          )}
        </button>
        <div className="flex flex-col min-w-0">
          <span className={`text-sm text-slate-800 dark:text-slate-100 font-bold truncate ${task.completed ? 'line-through text-slate-400 dark:text-slate-600 font-medium' : ''}`}>
            {task.title}
          </span>
          <div className="flex flex-wrap items-center gap-2 mt-1">
            {/* Category Badge */}
            <span className={`text-[9px] font-bold px-2 py-0.5 rounded border flex items-center gap-1 uppercase tracking-wider ${dec.bgColor}`}>
              <CategoryIcon className="w-2.5 h-2.5" />
              {dec.label}
            </span>

            <span className="text-[10px] text-slate-400 flex items-center gap-1 font-medium font-mono">
              <Calendar className="w-3 h-3" />
              Due: {task.dueDate || 'Today'}
            </span>
            
            {task.googleTaskId && (
              <span className="text-[9px] bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 px-1.5 py-0.2 rounded border border-emerald-100 dark:border-emerald-900 flex items-center gap-0.5 font-bold uppercase tracking-wider">
                <Check className="w-2.5 h-2.5" /> Synced
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1">
        {/* Google tasks sync trigger */}
        {accessToken && !task.googleTaskId && (
          <button
            onClick={() => onExportToGoogleTasks(task)}
            disabled={isSyncing}
            className="p-1.5 text-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-950/30 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
            title="Sync with Google Tasks"
          >
            {isSyncing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <ArrowUpRight className="w-4 h-4" />
            )}
          </button>
        )}

        <button
          onClick={() => onDeleteTask(task.id, task.googleTaskId)}
          className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-slate-50 dark:hover:bg-slate-900 rounded-lg transition-colors cursor-pointer"
          title="Delete Activity"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
