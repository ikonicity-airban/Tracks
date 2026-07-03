import React, { useState, useRef, useEffect } from 'react';
import { 
  Sparkles, 
  Send, 
  Loader2, 
  Compass, 
  ExternalLink, 
  Bot, 
  User as UserIcon,
  Search,
  MessageCircleQuestion,
  HelpCircle
} from 'lucide-react';
import { User as FirebaseUser } from 'firebase/auth';
import { db } from '../lib/firebase';
import { collection, query, where, orderBy, onSnapshot } from 'firebase/firestore';

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  sources?: { title: string; uri: string }[];
}

interface AssistantTabProps {
  darkMode: boolean;
  user: FirebaseUser | null;
}

const CONVERSATION_SUGGESTIONS = [
  { label: "Give me ideas for a Build in Public thread about my day manager app", icon: "🚀" },
  { label: "Suggest a Bible study reading reflection about persistence and service", icon: "📖" },
  { label: "Draft a follow-up response for my study group on our next chapter focus", icon: "💬" },
];

export default function AssistantTab({ darkMode, user }: AssistantTabProps) {
  const [tasks, setTasks] = useState<any[]>([]);
  const [notes, setNotes] = useState<any[]>([]);

  // Load tasks and notes from Firestore or localStorage inside AssistantTab
  useEffect(() => {
    if (user) {
      // Load from Firestore
      const qTasks = query(
        collection(db, 'tasks'),
        where('userId', '==', user.uid),
        orderBy('createdAt', 'desc')
      );
      const unsubTasks = onSnapshot(qTasks, (snapshot) => {
        const loadedTasks: any[] = [];
        snapshot.forEach((doc) => {
          loadedTasks.push({ id: doc.id, ...doc.data() });
        });
        setTasks(loadedTasks);
      });

      const qNotes = query(
        collection(db, 'notes'),
        where('userId', '==', user.uid),
        orderBy('updatedAt', 'desc')
      );
      const unsubNotes = onSnapshot(qNotes, (snapshot) => {
        const loadedNotes: any[] = [];
        snapshot.forEach((doc) => {
          loadedNotes.push({ id: doc.id, ...doc.data() });
        });
        setNotes(loadedNotes);
      });

      return () => {
        unsubTasks();
        unsubNotes();
      };
    } else {
      // Load from localStorage
      const localTasksData = localStorage.getItem('daymanager_local_tasks');
      if (localTasksData) {
        setTasks(JSON.parse(localTasksData));
      }
      const localNotesData = localStorage.getItem('daymanager_local_notes');
      if (localNotesData) {
        setNotes(JSON.parse(localNotesData));
      }
    }
  }, [user]);

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'model',
      text: "Hello! I am your AI Day Manager Companion. I am armed with real-time Google Search grounding AND complete visibility of your Spiritual and Social Tasks, Habits, and Diary notes.\n\nAsk me to 'strategize a weekly routine based on my diary' or 'plan my pending tasks' to experience deep, personalized planning!",
    }
  ]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const handleSendMessage = async (textToSend = inputText) => {
    if (!textToSend.trim() || isLoading) return;

    const userMsg: ChatMessage = {
      id: 'user_' + Date.now(),
      role: 'user',
      text: textToSend.trim()
    };

    setMessages(prev => [...prev, userMsg]);
    setInputText('');
    setIsLoading(true);

    try {
      // Package conversation history for context
      // Limit history to last 6 messages to keep tokens small and focused
      const contextHistory = messages
        .filter(m => m.id !== 'welcome')
        .slice(-6)
        .map(m => ({ role: m.role, text: m.text }));

      const response = await fetch('/api/assistant/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userMsg.text,
          history: contextHistory,
          tasks: tasks,
          notes: notes
        })
      });

      if (!response.ok) {
        throw new Error('Failed to communicate with AI server');
      }

      const data = await response.json();
      
      const assistantMsg: ChatMessage = {
        id: 'model_' + Date.now(),
        role: 'model',
        text: data.text,
        sources: data.sources && data.sources.length > 0 ? data.sources : undefined
      };

      setMessages(prev => [...prev, assistantMsg]);
    } catch (err: any) {
      console.error(err);
      setMessages(prev => [
        ...prev,
        {
          id: 'error_' + Date.now(),
          role: 'model',
          text: "I apologize, but I encountered an error searching the web or processing your query. Please check your network connection and try again."
        }
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full overflow-hidden p-3 md:p-5 relative z-10 animate-fadeIn">
      {/* Search Grounding Active Banner */}
      <div className="flex items-center justify-between bg-white/40 dark:bg-slate-900/30 backdrop-blur-xl border border-slate-200/40 dark:border-slate-800/40 p-3.5 rounded-3xl mb-3.5 shrink-0 shadow-lg shadow-slate-100/5 dark:shadow-black/20">
        <div className="flex items-center gap-2">
          <span className="p-2 bg-indigo-600 text-white rounded-2xl shadow-md shadow-indigo-500/20">
            <Search className="w-4 h-4 animate-pulse" />
          </span>
          <div className="flex flex-col">
            <span className="text-xs font-black text-slate-800 dark:text-slate-100 flex items-center gap-1.5 uppercase tracking-wider">
              Google Search Grounding
              <span className="text-[8px] bg-emerald-500 text-white px-2 py-0.5 rounded-full font-black tracking-widest">ACTIVE</span>
            </span>
            <span className="text-[10px] text-slate-400 font-medium">All queries leverage real-time Google search indices for accurate planning</span>
          </div>
        </div>
      </div>

      {/* Messages Window */}
      <div className="flex-1 overflow-y-auto bg-white/30 dark:bg-[#0f121d]/30 backdrop-blur-xl border border-slate-200/40 dark:border-slate-800/40 rounded-3xl p-4 md:p-5 mb-4 flex flex-col gap-4 shadow-xl shadow-slate-100/5 dark:shadow-black/20">
        {messages.map((msg) => {
          const isModel = msg.role === 'model';
          return (
            <div 
              key={msg.id}
              className={`flex gap-3 max-w-[85%] ${isModel ? 'self-start' : 'self-end flex-row-reverse'}`}
            >
              <div className={`p-2 rounded-xl shrink-0 h-9 w-9 flex items-center justify-center border ${
                isModel 
                  ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 border-indigo-100 dark:border-indigo-900' 
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 border-slate-200 dark:border-slate-700'
              }`}>
                {isModel ? <Bot className="w-5 h-5" /> : <UserIcon className="w-5 h-5" />}
              </div>

              <div className="flex flex-col gap-1.5">
                <div className={`p-3.5 rounded-2xl text-xs leading-relaxed whitespace-pre-wrap shadow-sm ${
                  isModel 
                    ? 'bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 border border-slate-150 dark:border-slate-850 rounded-tl-none' 
                    : 'bg-indigo-600 text-white rounded-tr-none font-medium'
                }`}>
                  {msg.text}
                </div>

                {/* Grounding Citations */}
                {isModel && msg.sources && (
                  <div className="flex flex-col gap-1 pl-1">
                    <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1">
                      <Compass className="w-3 h-3 text-indigo-500" />
                      Search Sources Cited:
                    </span>
                    <div className="flex flex-wrap gap-1.5 mt-0.5">
                      {msg.sources.map((src, idx) => (
                        <a
                          key={idx}
                          href={src.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[10px] bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 px-2.5 py-1 rounded-lg border border-indigo-100 dark:border-indigo-900 flex items-center gap-1 hover:underline truncate max-w-[180px]"
                        >
                          {src.title || 'Source'}
                          <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {isLoading && (
          <div className="flex gap-3 self-start max-w-[80%]">
            <div className="p-2 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 border border-indigo-100 dark:border-indigo-900 rounded-xl shrink-0 h-9 w-9 flex items-center justify-center">
              <Loader2 className="w-5 h-5 animate-spin" />
            </div>
            <div className="p-3 bg-white dark:bg-slate-950 text-slate-400 border border-slate-150 dark:border-slate-850 rounded-2xl rounded-tl-none text-xs flex items-center gap-1.5">
              <span>Grounding web insights</span>
              <span className="flex gap-0.5"><span className="animate-bounce">.</span><span className="animate-bounce delay-100">.</span><span className="animate-bounce delay-200">.</span></span>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Suggestion Chips */}
      {messages.length === 1 && (
        <div className="flex flex-wrap gap-1.5 px-1 mb-3 shrink-0">
          {CONVERSATION_SUGGESTIONS.map((item, idx) => (
            <button
              key={idx}
              onClick={() => handleSendMessage(item.label)}
              className="text-[10px] font-semibold bg-slate-100 hover:bg-indigo-50 dark:bg-slate-900 dark:hover:bg-indigo-950/40 text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 px-3 py-1.5 rounded-full transition-colors border border-transparent hover:border-indigo-100 dark:hover:border-indigo-900"
            >
              <span className="mr-1">{item.icon}</span> {item.label}
            </button>
          ))}
        </div>
      )}

      {/* Input controls */}
      <div className="flex items-center gap-2.5 bg-white/60 dark:bg-[#0f121d]/65 backdrop-blur-xl border border-slate-200/40 dark:border-slate-800/40 p-2.5 rounded-2xl shrink-0 shadow-lg shadow-slate-100/5 dark:shadow-black/25">
        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
          placeholder="Ask me anything..."
          className="flex-1 bg-transparent border-none outline-none text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:ring-0 px-2"
          disabled={isLoading}
        />
        <button
          onClick={() => handleSendMessage()}
          disabled={!inputText.trim() || isLoading}
          className="p-2.5 bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white rounded-xl disabled:opacity-50 transition-transform shadow-md shadow-indigo-500/20 cursor-pointer"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
