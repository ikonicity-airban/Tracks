import React from 'react';
import { Sparkles, BookOpen, Rocket, MessageSquareMore, LucideIcon } from 'lucide-react';

interface PresetHubProps {
  onAddPreset: (title: string, category: string) => void;
  getCategoryDecorator: (category: string) => {
    label: string;
    bgColor: string;
    icon: LucideIcon;
  };
}

export default function PresetHub({ onAddPreset, getCategoryDecorator }: PresetHubProps) {
  const presetTemplates = [
    { title: "📖 Daily Bible Reading & journaling reflection", category: "Spiritual / Study" },
    { title: "✍️ Prepare Spiritual lesson & study notes", category: "Spiritual / Study" },
    { title: "🚀 Draft and post build-in-public progress update", category: "Build in Public" },
    { title: "📸 Capture & share public demo video or screenshot", category: "Build in Public" },
    { title: "💬 Respond to platform comments & community feedback", category: "Follow-ups" },
    { title: "👥 Follow up with study group & check outstanding items", category: "Follow-ups" },
  ];

  return (
    <div className="bg-slate-50/70 dark:bg-slate-900/40 border border-slate-150 dark:border-slate-850 rounded-2xl p-3.5 flex flex-col gap-3">
      <div className="flex items-center gap-1.5">
        <Sparkles className="w-3.5 h-3.5 text-amber-500 animate-pulse" />
        <h3 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">Rapid Activity Presets</h3>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
        {presetTemplates.map((tpl, i) => {
          const dec = getCategoryDecorator(tpl.category);
          const Icon = dec.icon;
          return (
            <button
              key={i}
              onClick={() => onAddPreset(tpl.title.substring(2), tpl.category)}
              className="flex items-center gap-2 text-left p-2.5 bg-white dark:bg-slate-950 border border-slate-150 dark:border-slate-850 hover:border-indigo-300 dark:hover:border-indigo-900 rounded-xl hover:shadow-sm active:scale-[0.98] transition-all group cursor-pointer"
            >
              <span className={`p-1.5 rounded-lg border ${dec.bgColor} shrink-0`}>
                <Icon className="w-3.5 h-3.5" />
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-[11px] font-bold text-slate-800 dark:text-slate-200 line-clamp-1 group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                  {tpl.title}
                </p>
                <p className="text-[9px] text-slate-400 font-medium font-mono">Add to {dec.label}</p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
