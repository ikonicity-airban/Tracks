import React, { useState, useEffect } from 'react';
import { User } from 'firebase/auth';
import { initAuth, logout } from './lib/firebase';
import NotesTab from './components/NotesTab';
import TasksTab from './components/TasksTab';
import RemindersTab from './components/RemindersTab';
import WorkspaceTab from './components/WorkspaceTab';
import AssistantTab from './components/AssistantTab';
import { 
  FileText, 
  CheckSquare, 
  MapPin, 
  Chrome, 
  Bot, 
  Moon, 
  Sun, 
  LogOut,
  Sparkles
} from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState<'notes' | 'tasks' | 'reminders' | 'workspace' | 'assistant'>('notes');
  const [darkMode, setDarkMode] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);

  // Initialize Auth listener on Mount
  useEffect(() => {
    const unsubscribe = initAuth(
      (currentUser, accessToken) => {
        setUser(currentUser);
        setToken(accessToken);
      },
      () => {
        setUser(null);
        setToken(null);
      }
    );
    return () => unsubscribe();
  }, []);

  // Apply dark mode CSS classes
  useEffect(() => {
    const root = window.document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [darkMode]);

  const handleAuthChange = (newUser: User | null, newToken: string | null) => {
    setUser(newUser);
    setToken(newToken);
  };

  const handleSignOut = async () => {
    if (window.confirm('Sign out of your session?')) {
      await logout();
      setUser(null);
      setToken(null);
    }
  };

  const navigationItems = [
    { id: 'notes', label: 'Notes', icon: FileText },
    { id: 'tasks', label: 'Tasks', icon: CheckSquare },
    { id: 'reminders', label: 'Reminders', icon: MapPin },
    { id: 'workspace', label: 'Google Sync', icon: Chrome },
    { id: 'assistant', label: 'AI Assistant', icon: Bot },
  ] as const;

  return (
    <div className="h-screen h-[100dvh] w-screen overflow-hidden relative bg-slate-50 dark:bg-[#090b11] text-slate-800 dark:text-slate-100 flex flex-col md:flex-row transition-colors duration-300">
      
      {/* Decorative Blur Blobs for Backlight Glassmorphism */}
      <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] rounded-full bg-indigo-400/10 dark:bg-indigo-600/10 blur-[120px] pointer-events-none z-0"></div>
      <div className="absolute bottom-[-20%] right-[-10%] w-[50%] h-[50%] rounded-full bg-emerald-400/5 dark:bg-emerald-600/5 blur-[120px] pointer-events-none z-0"></div>

      {/* Sidebar Navigation - Visible on Desktop/Tablet (md and up) */}
      <aside className="hidden md:flex md:w-64 shrink-0 flex-col bg-white/70 dark:bg-slate-900/60 backdrop-blur-xl border-r border-slate-200/40 dark:border-slate-800/40 relative z-10">
        {/* Brand / Logo */}
        <div className="p-6 border-b border-slate-200/40 dark:border-slate-800/40 flex items-center gap-3">
          <div className="p-2 bg-gradient-to-br from-indigo-500 to-purple-600 text-white rounded-xl shadow-lg shadow-indigo-500/25">
            <Sparkles className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <h1 className="text-sm font-black tracking-wider text-slate-800 dark:text-slate-100 uppercase bg-clip-text">DAY MANAGER</h1>
            <span className="text-[10px] text-indigo-600/80 dark:text-indigo-400 font-bold uppercase tracking-widest block">Workspace & Sync</span>
          </div>
        </div>

        {/* Desktop Navigation Links */}
        <nav className="flex-1 p-4 space-y-1.5">
          {navigationItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs uppercase tracking-wider font-bold transition-all duration-200 ${
                  isActive
                    ? 'bg-gradient-to-r from-indigo-50/80 to-indigo-100/50 dark:from-indigo-950/40 dark:to-indigo-900/10 text-indigo-600 dark:text-indigo-400 shadow-sm border border-indigo-200/30 dark:border-indigo-800/30 font-extrabold'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-50/80 dark:hover:bg-slate-800/30 border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Desktop Footer Profile / Theme Toggle */}
        <div className="p-4 border-t border-slate-200/40 dark:border-slate-800/40 flex flex-col gap-3">
          {user && (
            <div className="flex items-center gap-3 bg-white/50 dark:bg-slate-900/40 border border-slate-200/30 dark:border-slate-800/30 p-2.5 rounded-2xl text-xs backdrop-blur-md">
              <img 
                src={user.photoURL || 'https://www.gravatar.com/avatar/?d=mp'} 
                alt={user.displayName || 'Profile'} 
                className="w-8 h-8 rounded-full border border-slate-200 dark:border-slate-800"
                referrerPolicy="no-referrer"
              />
              <div className="flex-1 min-w-0">
                <p className="font-extrabold truncate text-slate-700 dark:text-slate-200">{user.displayName || 'User'}</p>
                <p className="text-[10px] text-slate-400 truncate">{user.email}</p>
              </div>
              <button 
                onClick={handleSignOut} 
                className="text-slate-400 hover:text-red-500 transition-colors p-1 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/20"
                title="Sign Out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}

          <div className="flex items-center justify-between px-2">
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Appearance</span>
            <button
              onClick={() => setDarkMode(!darkMode)}
              className="p-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-xl transition-all shadow-sm"
            >
              {darkMode ? <Sun className="w-4 h-4 text-amber-500" /> : <Moon className="w-4 h-4 text-indigo-500" />}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        
        {/* Mobile Header (Sleek, slim top bar for mobile screen sizes) */}
        <header className="md:hidden bg-white/70 dark:bg-[#0f121d]/75 backdrop-blur-xl border-b border-slate-200/40 dark:border-slate-800/40 px-4 py-3 flex items-center justify-between shrink-0 shadow-sm z-10">
          <div className="flex items-center gap-2">
            <div className="p-1.5 bg-gradient-to-br from-indigo-500 to-purple-600 text-white rounded-lg shadow-sm">
              <Sparkles className="w-4 h-4 animate-pulse" />
            </div>
            <h1 className="text-xs font-black tracking-widest text-slate-800 dark:text-slate-100 uppercase">DAY MANAGER</h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setDarkMode(!darkMode)}
              className="p-1.5 bg-slate-50/50 hover:bg-slate-100/50 dark:bg-slate-800/50 dark:hover:bg-slate-700/50 text-slate-600 dark:text-slate-300 rounded-lg transition-all"
            >
              {darkMode ? <Sun className="w-3.5 h-3.5 text-amber-500" /> : <Moon className="w-3.5 h-3.5 text-indigo-500" />}
            </button>

            {user && (
              <button 
                onClick={handleSignOut} 
                className="p-1.5 bg-slate-50/50 dark:bg-slate-800/50 text-red-500 rounded-lg"
                title="Sign Out"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </header>

        {/* Active Content Container - takes full space with nice responsive boundaries */}
        <main className="flex-1 overflow-hidden relative bg-transparent flex flex-col">
          <div className="flex-1 overflow-hidden relative md:m-5 bg-white/80 dark:bg-[#0f121d]/60 backdrop-blur-2xl md:border md:border-slate-200/35 md:dark:border-slate-800/35 md:rounded-3xl md:shadow-2xl md:shadow-slate-100/10 md:dark:shadow-black/20">
            {activeTab === 'notes' && <NotesTab userId={user?.uid || null} accessToken={token} darkMode={darkMode} />}
            {activeTab === 'tasks' && <TasksTab userId={user?.uid || null} accessToken={token} darkMode={darkMode} />}
            {activeTab === 'reminders' && <RemindersTab userId={user?.uid || null} accessToken={token} darkMode={darkMode} />}
            {activeTab === 'workspace' && (
              <WorkspaceTab 
                user={user} 
                token={token} 
                onAuthChange={handleAuthChange} 
              />
            )}
            {activeTab === 'assistant' && <AssistantTab darkMode={darkMode} user={user} />}
          </div>
        </main>

        {/* Mobile Tab Bar Bottom Navigation - Visible on screen sizes < md */}
        <nav className="md:hidden bg-white/80 dark:bg-[#0f121d]/85 backdrop-blur-xl border-t border-slate-200/40 dark:border-slate-800/40 px-2 py-2 flex justify-around items-center shrink-0 z-20 pb-safe shadow-lg">
          {navigationItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center gap-1 p-1 px-3.5 rounded-xl transition-all ${
                  isActive 
                    ? 'text-indigo-600 dark:text-indigo-400 bg-indigo-50/80 dark:bg-indigo-950/40 font-black scale-105 shadow-sm' 
                    : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="text-[9px] font-bold uppercase tracking-wider">{item.label.split(' ')[0]}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
