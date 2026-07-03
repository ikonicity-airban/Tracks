import React from 'react';
import { ArrowRightLeft, Loader2 } from 'lucide-react';
import { GoogleTask, Task } from '../../types';

interface TaskListOption {
  id: string;
  title: string;
}

interface GoogleTasksSyncProps {
  accessToken: string | null;
  selectedGoogleListId: string;
  setSelectedGoogleListId: (val: string) => void;
  googleTaskLists: TaskListOption[];
  googleTasks: GoogleTask[];
  isFetchingGoogleTasks: boolean;
  localTasks: Task[];
  onImportTask: (gt: GoogleTask) => void;
}

export default function GoogleTasksSync({
  accessToken,
  selectedGoogleListId,
  setSelectedGoogleListId,
  googleTaskLists,
  googleTasks,
  isFetchingGoogleTasks,
  localTasks,
  onImportTask
}: GoogleTasksSyncProps) {
  if (!accessToken) return null;

  return (
    <div className="flex flex-col gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shrink-0">
      <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5 border-b border-slate-200 dark:border-slate-800 pb-2">
        <ArrowRightLeft className="w-4 h-4 text-indigo-500" />
        Google Tasks Connection
      </h3>

      <div className="flex flex-col gap-1">
        <label className="text-[10px] text-slate-400 uppercase font-bold">Select Google Task List</label>
        <select
          value={selectedGoogleListId}
          onChange={(e) => setSelectedGoogleListId(e.target.value)}
          className="text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-700 dark:text-slate-300 outline-none cursor-pointer"
        >
          {googleTaskLists.map(list => (
            <option key={list.id} value={list.id}>{list.title}</option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-1.5 mt-2">
        <div className="flex items-center justify-between">
          <span className="text-[10px] text-slate-400 uppercase font-bold">Cloud tasks list</span>
          {isFetchingGoogleTasks && <Loader2 className="w-3 h-3 animate-spin text-slate-400" />}
        </div>

        {googleTasks.length === 0 ? (
          <p className="text-xs text-slate-400 py-4 text-center">No tasks found on this Google list.</p>
        ) : (
          googleTasks.map(gt => (
            <div key={gt.id} className="bg-white dark:bg-slate-950 p-2.5 rounded-lg border border-slate-150 dark:border-slate-850 text-xs flex flex-col gap-1 shadow-sm">
              <span className={`font-semibold ${gt.status === 'completed' ? 'line-through text-slate-400' : 'text-slate-700 dark:text-slate-300'}`}>
                {gt.title}
              </span>
              {gt.due && (
                <span className="text-[9px] text-slate-400 font-mono">Due: {new Date(gt.due).toLocaleDateString()}</span>
              )}
              {/* Option to import to local tasks */}
              {!localTasks.some(t => t.googleTaskId === gt.id) && (
                <button
                  onClick={() => onImportTask(gt)}
                  className="text-[9px] self-end text-indigo-500 font-bold hover:underline cursor-pointer"
                >
                  Import to App
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
