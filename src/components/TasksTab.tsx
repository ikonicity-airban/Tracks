import React, { useState, useEffect, useRef } from 'react';
import { 
  collection, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc, 
  onSnapshot, 
  query, 
  where, 
  orderBy 
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Task, GoogleTask } from '../types';
import ActivityChart from './ActivityChart';
import PresetHub from './tasks/PresetHub';
import TaskInput from './tasks/TaskInput';
import TaskItem from './tasks/TaskItem';
import GoogleTasksSync from './tasks/GoogleTasksSync';

import { 
  CheckSquare, 
  TrendingUp, 
  CircleAlert,
  BookOpen,
  Rocket,
  MessageSquareMore,
  Tag,
  LucideIcon
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend
} from 'recharts';

interface TasksTabProps {
  userId: string | null;
  accessToken: string | null;
  darkMode: boolean;
}

interface TaskListOption {
  id: string;
  title: string;
}

export default function TasksTab({ userId, accessToken, darkMode }: TasksTabProps) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newDueDate, setNewDueDate] = useState('');
  const [newTaskCategory, setNewTaskCategory] = useState('Spiritual / Study');
  const [selectedFilterCategory, setSelectedFilterCategory] = useState('All');
  
  // Google Tasks API state
  const [googleTaskLists, setGoogleTaskLists] = useState<TaskListOption[]>([]);
  const [selectedGoogleListId, setSelectedGoogleListId] = useState<string>('');
  const [googleTasks, setGoogleTasks] = useState<GoogleTask[]>([]);
  const [isFetchingGoogleTasks, setIsFetchingGoogleTasks] = useState(false);
  const [isSyncing, setIsSyncing] = useState<string | null>(null);

  // Audio Recording State
  const [isRecording, setIsRecording] = useState(false);
  const [recordDuration, setRecordDuration] = useState(0);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [transcriptionError, setTranscriptionError] = useState('');

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const seedInitialTasks = async (isGuest: boolean) => {
    const today = new Date().toISOString().split('T')[0];
    const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
    const twoDaysAgo = new Date(Date.now() - 86400000 * 2).toISOString().split('T')[0];
    const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];

    const starterTasks = [
      {
        title: "📖 Devotional study: Romans Chapter 12 on renewing our mind",
        completed: true,
        dueDate: today,
        createdAt: Date.now() - 100000,
        category: "Spiritual / Study"
      },
      {
        title: "🚀 Post visual updates of the glassmorphic design in #buildinpublic",
        completed: true,
        dueDate: yesterday,
        createdAt: Date.now() - 200000,
        category: "Build in Public"
      },
      {
        title: "💬 Answer community questions & comments on the design post",
        completed: false,
        dueDate: today,
        createdAt: Date.now() - 300000,
        category: "Follow-ups"
      },
      {
        title: "📖 Read chapter 4 of the spiritual study book & list reflection notes",
        completed: false,
        dueDate: tomorrow,
        createdAt: Date.now() - 400000,
        category: "Spiritual / Study"
      },
      {
        title: "🚀 Optimize app responsiveness for perfect mobile friendliness",
        completed: true,
        dueDate: twoDaysAgo,
        createdAt: Date.now() - 500000,
        category: "Build in Public"
      }
    ];

    if (!isGuest && userId) {
      try {
        for (const t of starterTasks) {
          await addDoc(collection(db, 'tasks'), {
            userId,
            ...t
          });
        }
      } catch (err) {
        console.error("Failed to seed firestore tasks, using local", err);
      }
    } else {
      const formatted = starterTasks.map((t, index) => ({
        id: 'seeded_' + index + '_' + Date.now(),
        userId: 'guest',
        ...t
      }));
      setTasks(formatted);
      localStorage.setItem('daymanager_local_tasks', JSON.stringify(formatted));
    }
    localStorage.setItem('daymanager_seeded_tasks_v2', 'true');
  };

  // Load tasks
  useEffect(() => {
    if (userId) {
      // Load cached tasks first so user can view information even when offline
      const cached = localStorage.getItem(`daymanager_cached_tasks_${userId}`);
      if (cached) {
        try {
          setTasks(JSON.parse(cached));
        } catch (e) {
          console.error('Failed to parse cached tasks', e);
        }
      }

      const q = query(
        collection(db, 'tasks'),
        where('userId', '==', userId),
        orderBy('createdAt', 'desc')
      );
      const unsubscribe = onSnapshot(q, (snapshot) => {
        const loaded: Task[] = [];
        snapshot.forEach((doc) => {
          loaded.push({ id: doc.id, ...doc.data() } as Task);
        });
        
        if (loaded.length === 0 && !localStorage.getItem('daymanager_seeded_tasks_v2')) {
          seedInitialTasks(false);
        } else {
          setTasks(loaded);
          // Cache the live/offline-ready tasks to localStorage
          localStorage.setItem(`daymanager_cached_tasks_${userId}`, JSON.stringify(loaded));
        }
      });
      return () => unsubscribe();
    } else {
      const local = localStorage.getItem('daymanager_local_tasks');
      if (local && JSON.parse(local).length > 0) {
        setTasks(JSON.parse(local));
      } else if (!localStorage.getItem('daymanager_seeded_tasks_v2')) {
        seedInitialTasks(true);
      } else if (local) {
        setTasks(JSON.parse(local));
      }
    }
  }, [userId]);

  // Load Google Task Lists if authenticated
  useEffect(() => {
    if (accessToken) {
      fetchGoogleTaskLists();
    }
  }, [accessToken]);

  // Load Google Tasks from selected list
  useEffect(() => {
    if (accessToken && selectedGoogleListId) {
      fetchGoogleTasks(selectedGoogleListId);
    }
  }, [accessToken, selectedGoogleListId]);

  const saveLocalTasks = (updated: Task[]) => {
    setTasks(updated);
    localStorage.setItem('daymanager_local_tasks', JSON.stringify(updated));
  };

  const handleAddTask = async (titleStr = newTaskTitle, categoryStr = newTaskCategory) => {
    if (!titleStr.trim()) return;

    const taskData = {
      userId: userId || 'guest',
      title: titleStr.trim(),
      completed: false,
      dueDate: newDueDate || new Date().toISOString().split('T')[0],
      createdAt: Date.now(),
      category: categoryStr,
    };

    if (userId) {
      await addDoc(collection(db, 'tasks'), taskData);
    } else {
      const newT: Task = { id: 'local_' + Date.now(), ...taskData };
      saveLocalTasks([newT, ...tasks]);
    }

    setNewTaskTitle('');
    setNewDueDate('');
  };

  const handleToggleComplete = async (task: Task) => {
    const updatedStatus = !task.completed;

    if (userId) {
      await updateDoc(doc(db, 'tasks', task.id), { completed: updatedStatus });
    } else {
      const updated = tasks.map(t => t.id === task.id ? { ...t, completed: updatedStatus } : t);
      saveLocalTasks(updated);
    }

    // Optional: If synced with Google Tasks, update there as well
    if (task.googleTaskId && accessToken && selectedGoogleListId) {
      updateGoogleTaskStatus(selectedGoogleListId, task.googleTaskId, updatedStatus);
    }
  };

  const handleDeleteTask = async (taskId: string, googleTaskId?: string) => {
    if (!window.confirm('Delete this task?')) return;

    if (userId) {
      await deleteDoc(doc(db, 'tasks', taskId));
    } else {
      const updated = tasks.filter(t => t.id !== taskId);
      saveLocalTasks(updated);
    }

    // Delete from Google Tasks if connected
    if (googleTaskId && accessToken && selectedGoogleListId) {
      const confirmed = window.confirm(
        'This task was synced with Google Tasks. Would you like to delete it from your Google account too?'
      );
      if (confirmed) {
        deleteGoogleTask(selectedGoogleListId, googleTaskId);
      }
    }
  };

  // Google Tasks API calls
  const fetchGoogleTaskLists = async () => {
    try {
      const res = await fetch('https://tasks.googleapis.com/tasks/v1/users/@me/lists', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (res.ok) {
        const data = await res.json();
        if (data.items && data.items.length > 0) {
          setGoogleTaskLists(data.items.map((i: any) => ({ id: i.id, title: i.title })));
          setSelectedGoogleListId(data.items[0].id); // default to first list
        }
      }
    } catch (err) {
      console.error('Failed to fetch Google task lists:', err);
    }
  };

  const fetchGoogleTasks = async (listId: string) => {
    setIsFetchingGoogleTasks(true);
    try {
      const res = await fetch(`https://tasks.googleapis.com/tasks/v1/lists/${listId}/tasks`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (res.ok) {
        const data = await res.json();
        setGoogleTasks(data.items || []);
      }
    } catch (err) {
      console.error('Failed to fetch Google tasks:', err);
    } finally {
      setIsFetchingGoogleTasks(false);
    }
  };

  // Export local task to Google Tasks with permission dialog
  const handleExportToGoogleTasks = async (task: Task) => {
    if (!accessToken || !selectedGoogleListId) {
      alert('Please connect Google Tasks first.');
      return;
    }

    // Require authorization/consent
    const confirmed = window.confirm(
      `Do you grant permission to export task "${task.title}" directly to your Google Tasks account under "${googleTaskLists.find(l => l.id === selectedGoogleListId)?.title || 'My Tasks'}"?`
    );
    if (!confirmed) return;

    setIsSyncing(task.id);
    try {
      const res = await fetch(`https://tasks.googleapis.com/tasks/v1/lists/${selectedGoogleListId}/tasks`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: task.title,
          status: task.completed ? 'completed' : 'needsAction',
          due: task.dueDate ? `${task.dueDate}T00:00:00.000Z` : undefined,
        }),
      });

      if (!res.ok) throw new Error('Failed to create task in Google Tasks');
      const data = await res.json();

      // Update local task reference
      if (userId) {
        await updateDoc(doc(db, 'tasks', task.id), { googleTaskId: data.id });
      } else {
        saveLocalTasks(tasks.map(t => t.id === task.id ? { ...t, googleTaskId: data.id } : t));
      }

      // Refresh Google Task View
      fetchGoogleTasks(selectedGoogleListId);
    } catch (err: any) {
      console.error(err);
      alert('Sync failed: ' + err.message);
    } finally {
      setIsSyncing(null);
    }
  };

  // Update Google Task Completion Status
  const updateGoogleTaskStatus = async (listId: string, googleTaskId: string, completed: boolean) => {
    try {
      await fetch(`https://tasks.googleapis.com/tasks/v1/lists/${listId}/tasks/${googleTaskId}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          status: completed ? 'completed' : 'needsAction',
          completed: completed ? new Date().toISOString() : null
        }),
      });
      fetchGoogleTasks(listId);
    } catch (err) {
      console.error('Failed to sync check status to Google Tasks:', err);
    }
  };

  // Delete Google Task
  const deleteGoogleTask = async (listId: string, googleTaskId: string) => {
    try {
      await fetch(`https://tasks.googleapis.com/tasks/v1/lists/${listId}/tasks/${googleTaskId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      fetchGoogleTasks(listId);
    } catch (err) {
      console.error('Failed to delete Google task:', err);
    }
  };

  // Voice recording logic for Tasks input
  const startRecording = async () => {
    setTranscriptionError('');
    audioChunksRef.current = [];
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        stream.getTracks().forEach(track => track.stop());

        setIsTranscribing(true);
        const reader = new FileReader();
        reader.readAsDataURL(audioBlob);
        reader.onloadend = async () => {
          const base64data = reader.result as string;
          const base64Audio = base64data.split(',')[1];
          
          try {
            const response = await fetch('/api/transcribe', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ audio: base64Audio, mimeType: 'audio/webm' })
            });
            if (response.ok) {
              const data = await response.json();
              if (data.text) {
                setNewTaskTitle(data.text);
              } else {
                setTranscriptionError('Could not understand speech.');
              }
            }
          } catch (err) {
            console.error(err);
            setTranscriptionError('Voice transcription failed.');
          } finally {
            setIsTranscribing(false);
          }
        };
      };

      mediaRecorder.start();
      setIsRecording(true);
      setRecordDuration(0);

      timerRef.current = setInterval(() => {
        setRecordDuration(prev => prev + 1);
      }, 1000);
    } catch (err: any) {
      console.error(err);
      setTranscriptionError('Mic permission required.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }
  };

  const formatDuration = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const getCategoryDecorator = (cat: string) => {
    const c = (cat || 'General').toLowerCase().trim();
    if (c.includes('spiritual') || c.includes('bible') || c.includes('study')) {
      return {
        label: 'Spiritual / Study',
        bgColor: 'bg-amber-50 dark:bg-amber-950/35 text-amber-600 dark:text-amber-400 border-amber-150 dark:border-amber-900/60',
        icon: BookOpen
      };
    }
    if (c.includes('build') || c.includes('public') || c.includes('post') || c.includes('platform')) {
      return {
        label: 'Build in Public',
        bgColor: 'bg-emerald-50 dark:bg-emerald-950/35 text-emerald-600 dark:text-emerald-400 border-emerald-150 dark:border-emerald-900/60',
        icon: Rocket
      };
    }
    if (c.includes('follow') || c.includes('reply') || c.includes('comment') || c.includes('feedback')) {
      return {
        label: 'Follow-ups',
        bgColor: 'bg-indigo-50 dark:bg-indigo-950/35 text-indigo-600 dark:text-indigo-400 border-indigo-150 dark:border-indigo-900/60',
        icon: MessageSquareMore
      };
    }
    return {
      label: cat || 'General',
      bgColor: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700',
      icon: Tag
    };
  };

  const defaultTracks = ['All', 'Spiritual / Study', 'Build in Public', 'Follow-ups', 'General'];
  
  // Collect all unique categories in tasks
  const taskCategoriesSet = new Set(defaultTracks);
  tasks.forEach(t => {
    if (t.category) {
      const dec = getCategoryDecorator(t.category);
      taskCategoriesSet.add(dec.label);
    }
  });
  const allFilterTracks = Array.from(taskCategoriesSet);

  // Filter tasks based on selected track
  const filteredTasks = tasks.filter(task => {
    if (selectedFilterCategory === 'All') return true;
    const dec = getCategoryDecorator(task.category || 'General');
    return dec.label.toLowerCase().trim() === selectedFilterCategory.toLowerCase().trim();
  });

  const generateChartData = () => {
    const dataList = [];
    const now = new Date();
    
    // Check if the user actually has any completed tasks to see if we should show purely live or overlay baseline trends
    const totalCompleted = tasks.filter(t => t.completed).length;
    const isLiveOnly = totalCompleted > 0;
    
    for (let i = 29; i >= 0; i--) {
      const d = new Date();
      d.setDate(now.getDate() - i);
      const dateString = d.toISOString().split('T')[0];
      const label = d.toLocaleDateString([], { month: 'short', day: 'numeric' });
      
      let spiritualCount = 0;
      let buildCount = 0;
      let followupsCount = 0;
      
      tasks.forEach(task => {
        const taskDate = task.dueDate || new Date(task.createdAt).toISOString().split('T')[0];
        if (taskDate === dateString && task.completed) {
          const dec = getCategoryDecorator(task.category || 'General');
          if (dec.label === 'Spiritual / Study') {
            spiritualCount++;
          } else if (dec.label === 'Build in Public') {
            buildCount++;
          } else if (dec.label === 'Follow-ups') {
            followupsCount++;
          }
        }
      });

      // Deterministic onboarding curve so the chart is lively and inspiring if no live tasks exist
      const baseSpiritual = isLiveOnly ? 0 : Math.round((Math.sin((30 - i) / 2) + 1.1) * 1.5);
      const baseBuild = isLiveOnly ? 0 : Math.round((Math.cos((30 - i) / 3) + 1.2) * 2);
      const baseFollow = isLiveOnly ? 0 : Math.round((Math.sin((30 - i) / 4) + 1.0) * 0.8);

      dataList.push({
        date: dateString,
        displayDate: label,
        'Spiritual / Study': spiritualCount + baseSpiritual,
        'Build in Public': buildCount + baseBuild,
        'Follow-ups': followupsCount + baseFollow,
      });
    }
    return dataList;
  };

  const handleImportGoogleTask = async (gt: GoogleTask) => {
    const confirmImport = window.confirm(
      `Do you want to import "${gt.title}" from Google Tasks into your local day manager tasks?`
    );
    if (!confirmImport) return;
    const taskData = {
      userId: userId || 'guest',
      title: gt.title,
      completed: gt.status === 'completed',
      dueDate: gt.due ? gt.due.split('T')[0] : new Date().toISOString().split('T')[0],
      createdAt: Date.now(),
      googleTaskId: gt.id,
      category: 'General'
    };
    if (userId) {
      await addDoc(collection(db, 'tasks'), taskData);
    } else {
      saveLocalTasks([{ id: 'local_' + Date.now(), ...taskData }, ...tasks]);
    }
  };

  return (
    <div className="flex flex-col lg:flex-row h-full gap-5 p-3 md:p-5 overflow-hidden relative z-10 animate-fadeIn">
      {/* Task Creation & List */}
      <div className="flex-1 flex flex-col gap-5 bg-transparent overflow-y-auto pr-1">
        <div className="flex flex-col gap-1 border-b border-slate-200/40 dark:border-slate-800/45 pb-3">
          <h2 className="text-base md:text-lg font-black text-slate-800 dark:text-slate-100 flex items-center gap-2 tracking-tight uppercase">
            <CheckSquare className="w-5 h-5 text-indigo-500 animate-pulse" />
            My Activity Trackers
          </h2>
          <p className="text-xs text-slate-400 font-medium">Track and follow up on spiritual growth and building in public.</p>
        </div>

        {/* 30-Day Activity Progress Chart (D3.js) */}
        <ActivityChart tasks={tasks} />

        {/* Rapid Tracking Presets Hub (Composed) */}
        <PresetHub 
          onAddPreset={(title, category) => handleAddTask(title, category)} 
          getCategoryDecorator={getCategoryDecorator} 
        />

        {/* Filter bar */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Filter Activities</span>
            <span className="text-[10px] bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 font-bold px-2 py-0.5 rounded-full font-mono">
              {filteredTasks.length} {filteredTasks.length === 1 ? 'Task' : 'Tasks'}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5 border-b border-slate-100 dark:border-slate-900 pb-2">
            {allFilterTracks.map((track) => {
              const isActive = selectedFilterCategory.toLowerCase() === track.toLowerCase();
              const dec = getCategoryDecorator(track);
              const Icon = dec.icon;
              return (
                <button
                  key={track}
                  onClick={() => setSelectedFilterCategory(track)}
                  className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all border cursor-pointer ${
                    isActive
                      ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm font-bold'
                      : 'bg-slate-50 dark:bg-slate-900 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 border-slate-200/60 dark:border-slate-800/80'
                  }`}
                >
                  {track !== 'All' && <Icon className="w-3 h-3 shrink-0" />}
                  <span>{track}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Custom Activity Input (Composed) */}
        <TaskInput 
          newTaskTitle={newTaskTitle}
          setNewTaskTitle={setNewTaskTitle}
          newDueDate={newDueDate}
          setNewDueDate={setNewDueDate}
          newTaskCategory={newTaskCategory}
          setNewTaskCategory={setNewTaskCategory}
          onAddTask={() => handleAddTask()}
          isRecording={isRecording}
          startRecording={startRecording}
          stopRecording={stopRecording}
          recordDuration={recordDuration}
          isTranscribing={isTranscribing}
          transcriptionError={transcriptionError}
          formatDuration={formatDuration}
        />

        {/* Task listings */}
        <div className="flex flex-col gap-2">
          {filteredTasks.length === 0 ? (
            <div className="text-center py-12 text-slate-400 dark:text-slate-500 text-sm bg-slate-50/40 dark:bg-slate-900/10 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800">
              No tasks found for this track. Use the presets above to instantly create some!
            </div>
          ) : (
            filteredTasks.map((task) => (
              <TaskItem
                key={task.id}
                task={task}
                onToggleComplete={handleToggleComplete}
                onDeleteTask={handleDeleteTask}
                onExportToGoogleTasks={handleExportToGoogleTasks}
                accessToken={accessToken}
                isSyncing={isSyncing === task.id}
                getCategoryDecorator={getCategoryDecorator}
              />
            ))
          )}
        </div>
      </div>

      {/* Right Column - Analytics and Cloud Integration */}
      <div className="w-full lg:w-96 shrink-0 flex flex-col gap-4 overflow-y-auto pb-4">
        {/* 30-Day Progress Visualization */}
        <div className="bg-white/50 dark:bg-slate-900/30 backdrop-blur-xl border border-slate-200/40 dark:border-slate-800/40 rounded-3xl p-5 flex flex-col gap-4 shadow-xl shadow-slate-100/5 dark:shadow-black/20">
          <div className="flex items-center justify-between border-b border-slate-200/30 dark:border-slate-800/30 pb-3">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-indigo-500 animate-pulse" />
              <h3 className="text-xs font-black text-slate-800 dark:text-slate-100 uppercase tracking-widest">30-Day Trends</h3>
            </div>
            <span className="text-[9px] bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider font-mono">
              {tasks.filter(t => t.completed).length > 0 ? 'Live Tracks' : 'Onboarding Trend'}
            </span>
          </div>

          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed font-sans font-medium">
            Visualizes daily completions for your <strong>Spiritual / Study</strong> and <strong>Build in Public</strong> habits over the last 30 days.
          </p>

          <div className="h-44 w-full text-xs">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={generateChartData()} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorSpiritual" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.35}/>
                    <stop offset="95%" stopColor="#f59e0b" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="colorBuild" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.35}/>
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={darkMode ? '#1e293b' : '#f1f5f9'} />
                <XAxis dataKey="displayDate" stroke="#94a3b8" fontSize={9} tickLine={false} />
                <YAxis stroke="#94a3b8" fontSize={9} tickLine={false} allowDecimals={false} />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: darkMode ? '#0f172a' : '#ffffff', 
                    borderColor: darkMode ? '#1e293b' : '#e2e8f0',
                    borderRadius: '12px',
                    fontSize: '11px',
                    color: darkMode ? '#f8fafc' : '#0f172a'
                  }} 
                />
                <Legend iconSize={8} wrapperStyle={{ fontSize: '10px', paddingTop: '10px' }} />
                <Area 
                  type="monotone" 
                  dataKey="Spiritual / Study" 
                  stroke="#f59e0b" 
                  fillOpacity={1} 
                  fill="url(#colorSpiritual)" 
                  strokeWidth={2}
                />
                <Area 
                  type="monotone" 
                  dataKey="Build in Public" 
                  stroke="#10b981" 
                  fillOpacity={1} 
                  fill="url(#colorBuild)" 
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {tasks.filter(t => t.completed).length === 0 && (
            <div className="bg-amber-50/50 dark:bg-amber-950/20 border border-amber-100 dark:border-amber-900 p-2.5 rounded-xl text-[10px] text-amber-700 dark:text-amber-400 flex items-start gap-2 leading-relaxed">
              <CircleAlert className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
              <span>We are showing pre-populated trendlines. Start adding and completing tasks under different tracks to chart your live progress in real-time!</span>
            </div>
          )}
        </div>

        {/* Google Tasks Connection (Composed) */}
        <GoogleTasksSync 
          accessToken={accessToken}
          selectedGoogleListId={selectedGoogleListId}
          setSelectedGoogleListId={setSelectedGoogleListId}
          googleTaskLists={googleTaskLists}
          googleTasks={googleTasks}
          isFetchingGoogleTasks={isFetchingGoogleTasks}
          localTasks={tasks}
          onImportTask={handleImportGoogleTask}
        />
      </div>
    </div>
  );
}
