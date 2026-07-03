import React from 'react';
import { Calendar, Tag, Plus, Mic } from 'lucide-react';

interface TaskInputProps {
  newTaskTitle: string;
  setNewTaskTitle: (val: string) => void;
  newDueDate: string;
  setNewDueDate: (val: string) => void;
  newTaskCategory: string;
  setNewTaskCategory: (val: string) => void;
  onAddTask: () => void;
  
  // Voice transcription props
  isRecording: boolean;
  startRecording: () => void;
  stopRecording: () => void;
  recordDuration: number;
  isTranscribing: boolean;
  transcriptionError: string;
  formatDuration: (sec: number) => string;
}

export default function TaskInput({
  newTaskTitle,
  setNewTaskTitle,
  newDueDate,
  setNewDueDate,
  newTaskCategory,
  setNewTaskCategory,
  onAddTask,
  isRecording,
  startRecording,
  stopRecording,
  recordDuration,
  isTranscribing,
  transcriptionError,
  formatDuration
}: TaskInputProps) {
  return (
    <div className="flex flex-col gap-2.5 bg-slate-50 dark:bg-slate-900/60 p-3.5 rounded-2xl border border-slate-150 dark:border-slate-850">
      <div className="flex items-center gap-2">
        <input
          type="text"
          value={newTaskTitle}
          onChange={(e) => setNewTaskTitle(e.target.value)}
          placeholder={isTranscribing ? "Gemini is transcribing..." : "Enter custom activity title..."}
          className="flex-1 bg-transparent border-none text-sm outline-none text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:ring-0 font-medium"
          disabled={isTranscribing}
        />
        
        {/* Quick Dictate */}
        {!isRecording ? (
          <button
            onClick={startRecording}
            className="p-1.5 bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-lg text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
            title="Dictate task title"
          >
            <Mic className="w-4 h-4" />
          </button>
        ) : (
          <button
            onClick={stopRecording}
            className="px-2 py-1 bg-red-500 text-white rounded-lg text-[10px] font-bold animate-pulse cursor-pointer"
            title="Stop recording"
          >
            Stop ({formatDuration(recordDuration)})
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between border-t border-slate-200/50 dark:border-slate-800/50 pt-2.5 mt-1 gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Calendar className="w-3.5 h-3.5 text-indigo-400" />
            <input
              type="date"
              value={newDueDate}
              onChange={(e) => setNewDueDate(e.target.value)}
              className="bg-transparent border-none outline-none text-slate-600 dark:text-slate-300 text-xs focus:ring-0 w-28 cursor-pointer"
            />
          </div>

          {/* Task Category Selection */}
          <div className="flex items-center gap-1.5 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-2 py-1 text-xs text-slate-600 dark:text-slate-300">
            <Tag className="w-3.5 h-3.5 text-indigo-500" />
            <select
              value={newTaskCategory}
              onChange={(e) => setNewTaskCategory(e.target.value)}
              className="bg-transparent border-none outline-none text-[11px] font-bold text-slate-700 dark:text-slate-200 pr-4 focus:ring-0 cursor-pointer"
            >
              <option value="Spiritual / Study">📖 Spiritual / Study</option>
              <option value="Build in Public">🚀 Build in Public</option>
              <option value="Follow-ups">💬 Follow-ups</option>
              <option value="General">🏷️ General</option>
            </select>
          </div>
        </div>
        
        <button
          onClick={onAddTask}
          disabled={!newTaskTitle.trim() || isTranscribing}
          className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white text-xs font-semibold px-4 py-2 rounded-xl shadow-sm transition-transform cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Activity
        </button>
      </div>
      {transcriptionError && (
        <p className="text-[10px] text-red-500 font-medium">{transcriptionError}</p>
      )}
    </div>
  );
}
