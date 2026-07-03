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
import { Note } from '../types';
import { 
  FileText, 
  Mic, 
  Folder, 
  Sparkles, 
  Save, 
  Trash2, 
  Plus, 
  Loader2, 
  CloudLightning, 
  Check, 
  HelpCircle,
  Square,
  BookOpen,
  Rocket,
  Tag
} from 'lucide-react';

interface NotesTabProps {
  userId: string | null;
  accessToken: string | null;
  darkMode: boolean;
}

export default function NotesTab({ userId, accessToken, darkMode }: NotesTabProps) {
  const [notes, setNotes] = useState<Note[]>([]);
  const [selectedNote, setSelectedNote] = useState<Note | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState('');
  const [mobileView, setMobileView] = useState<'list' | 'editor'>('list');
  
  // Recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recordDuration, setRecordDuration] = useState(0);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [transcriptionError, setTranscriptionError] = useState('');
  
  // AI processing state
  const [isCategorizing, setIsCategorizing] = useState(false);
  const [isUploadingToDrive, setIsUploadingToDrive] = useState(false);
  const [driveSuccess, setDriveSuccess] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const seedInitialNotes = async (isGuest: boolean) => {
    const starterNotes = [
      {
        title: "📖 Study: Romans 12:1-2 Transformation",
        category: "Spiritual / Study",
        content: `### 📖 Scripture / Topic Reference\nRomans 12:1-2 - "Do not conform to the pattern of this world, but be transformed by the renewing of your mind."\n\n### 💡 Observations\n- Transformation isn't superficial; it starts from the mind's renewal.\n- Conforming is easy and passive; transforming requires intentional devotion and daily practice.\n\n### 🎯 Personal Application\nAvoid getting caught up in superficial stress. Renew my purpose every morning through mindful planning. Implement a glassmorphic aesthetic in my Day Manager space to foster calm and focus.\n\n### 🙏 Prayer / Reflection\nGuide me to live with clarity today, serving others with a renewed mind.`,
        createdAt: Date.now() - 100000,
        updatedAt: Date.now() - 100000
      },
      {
        title: "🚀 Build in Public: Elegant Glassmorphic UI refactor",
        category: "Build in Public",
        content: `### 🚀 What I Built/Posted Today\nRefactored the dashboard and widgets to feature beautiful semi-transparent twilight glassmorphic panels with subtle gradients and backdrop blurs.\n\n### 🔧 Tech Stack & Challenges\n- Used Tailwind CSS \`backdrop-blur-md\` paired with \`bg-white/70\` and \`dark:bg-slate-900/75\`.\n- Styled the borders with very soft borders (\`border-slate-200/50\` and \`dark:border-slate-800/40\`) instead of harsh solid lines.\n- Handled light and dark theme mode seamlessly.\n\n### 📣 Posting & Audience Takeaways\n- Shared a video showing the active transition states.\n- Shared code snippets for the custom D3.js timeline chart with glowing gradients.\n- Reached 150+ views on the design preview already!`,
        createdAt: Date.now() - 50000,
        updatedAt: Date.now() - 50000
      }
    ];

    if (!isGuest && userId) {
      try {
        for (const n of starterNotes) {
          await addDoc(collection(db, 'notes'), {
            userId,
            ...n
          });
        }
      } catch (err) {
        console.error("Failed to seed Firestore notes", err);
      }
    } else {
      const formatted = starterNotes.map((n, index) => ({
        id: 'seeded_' + index + '_' + Date.now(),
        userId: 'guest',
        ...n
      }));
      setNotes(formatted);
      localStorage.setItem('daymanager_local_notes', JSON.stringify(formatted));
    }
    localStorage.setItem('daymanager_seeded_notes_v2', 'true');
  };

  // Load notes (Firestore if logged in, local storage if guest)
  useEffect(() => {
    if (userId) {
      // Load cached notes first so user can view information even when offline
      const cached = localStorage.getItem(`daymanager_cached_notes_${userId}`);
      if (cached) {
        try {
          setNotes(JSON.parse(cached));
        } catch (e) {
          console.error('Failed to parse cached notes', e);
        }
      }

      const q = query(
        collection(db, 'notes'), 
        where('userId', '==', userId),
        orderBy('updatedAt', 'desc')
      );
      const unsubscribe = onSnapshot(q, (snapshot) => {
        const loadedNotes: Note[] = [];
        snapshot.forEach((doc) => {
          loadedNotes.push({ id: doc.id, ...doc.data() } as Note);
        });
        
        if (loadedNotes.length === 0 && !localStorage.getItem('daymanager_seeded_notes_v2')) {
          seedInitialNotes(false);
        } else {
          setNotes(loadedNotes);
          // Cache the live/offline-ready notes to localStorage
          localStorage.setItem(`daymanager_cached_notes_${userId}`, JSON.stringify(loadedNotes));
        }
      });
      return () => unsubscribe();
    } else {
      const localNotes = localStorage.getItem('daymanager_local_notes');
      if (localNotes && JSON.parse(localNotes).length > 0) {
        setNotes(JSON.parse(localNotes));
      } else if (!localStorage.getItem('daymanager_seeded_notes_v2')) {
        seedInitialNotes(true);
      } else if (localNotes) {
        setNotes(JSON.parse(localNotes));
      }
    }
  }, [userId]);

  // Update selected note values
  useEffect(() => {
    if (selectedNote) {
      setTitle(selectedNote.title);
      setContent(selectedNote.content);
      setCategory(selectedNote.category);
    } else {
      setTitle('');
      setContent('');
      setCategory('');
    }
  }, [selectedNote]);

  // Sync guest notes to localStorage when they change
  const saveLocalNotes = (updatedNotes: Note[]) => {
    setNotes(updatedNotes);
    localStorage.setItem('daymanager_local_notes', JSON.stringify(updatedNotes));
  };

  // Create or Update Note
  const handleSaveNote = async () => {
    if (!title.trim() && !content.trim()) return;

    const noteCategory = category.trim() || 'General';

    if (selectedNote) {
      // Update
      const updatedNote: Partial<Note> = {
        title: title || 'Untitled Note',
        content,
        category: noteCategory,
        updatedAt: Date.now(),
      };

      if (userId) {
        await updateDoc(doc(db, 'notes', selectedNote.id), updatedNote);
      } else {
        const updatedList = notes.map(n => 
          n.id === selectedNote.id ? { ...n, ...updatedNote } as Note : n
        );
        saveLocalNotes(updatedList);
      }
      setSelectedNote({ ...selectedNote, ...updatedNote } as Note);
    } else {
      // Create
      const newNoteData = {
        userId: userId || 'guest',
        title: title || 'Untitled Note',
        content,
        category: noteCategory,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      if (userId) {
        const docRef = await addDoc(collection(db, 'notes'), newNoteData);
        setSelectedNote({ id: docRef.id, ...newNoteData });
      } else {
        const newNote: Note = {
          id: 'local_' + Date.now(),
          ...newNoteData
        };
        const updatedList = [newNote, ...notes];
        saveLocalNotes(updatedList);
        setSelectedNote(newNote);
      }
    }
  };

  // Delete Note
  const handleDeleteNote = async (noteId: string) => {
    if (!window.confirm('Are you sure you want to delete this note?')) return;

    if (userId) {
      await deleteDoc(doc(db, 'notes', noteId));
    } else {
      const updatedList = notes.filter(n => n.id !== noteId);
      saveLocalNotes(updatedList);
    }

    if (selectedNote?.id === noteId) {
      setSelectedNote(null);
    }
  };

  // Create New Empty Note State
  const handleNewNote = () => {
    setSelectedNote(null);
    setTitle('');
    setContent('');
    setCategory('');
    setMobileView('editor');
  };

  const applyTemplate = (type: 'spiritual' | 'public') => {
    if (type === 'spiritual') {
      setTitle("Spiritual Study: [Scripture/Topic Reference]");
      setCategory("Spiritual / Study");
      setContent(`### 📖 Scripture / Topic Reference\n*Write the scripture verses or topic you are studying here.*\n\n### 💡 Observations\n*What stands out to you? What is the context and core message?*\n\n### 🎯 Personal Application\n*How does this scripture apply to your life right now? What action can you take?*\n\n### 🙏 Prayer / Reflection\n*Write your prayer or reflection of gratitude based on this study.*`);
    } else {
      setTitle("Build in Public: [Project Name] Progress Update");
      setCategory("Build in Public");
      setContent(`### 🚀 What I Built/Posted Today\n*Detail what you've created, designed, or shipped today.*\n\n### 🔧 Tech Stack & Challenges\n*What tools did you use, and what hurdles did you overcome?*\n\n### 📣 Posting & Audience Takeaways\n*What are the key lessons or talking points you want to share with your audience?*\n\n### 📈 Next Steps & Goals\n*What is your primary milestone for tomorrow?*`);
    }
  };

  // Auto Organize Category via Server-Side Gemini AI
  const handleAIOfficialOrganize = async () => {
    if (!title && !content) return;
    setIsCategorizing(true);
    try {
      const response = await fetch('/api/organize-note', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, content }),
      });
      if (!response.ok) throw new Error('AI failed to organize');
      const data = await response.json();
      setCategory(data.category);
      
      // Auto save if selectedNote is already active
      if (selectedNote) {
        const updated = { ...selectedNote, category: data.category, updatedAt: Date.now() };
        if (userId) {
          await updateDoc(doc(db, 'notes', selectedNote.id), { category: data.category, updatedAt: Date.now() });
        } else {
          saveLocalNotes(notes.map(n => n.id === selectedNote.id ? updated : n));
        }
        setSelectedNote(updated);
      }
    } catch (err: any) {
      console.error(err);
    } finally {
      setIsCategorizing(false);
    }
  };

  // Google Drive Integration: Export Note
  const handleExportToGoogleDrive = async () => {
    if (!accessToken) {
      alert('Please sign in with Google in the Workspace tab first.');
      return;
    }
    if (!title || !content) {
      alert('Cannot export an empty note.');
      return;
    }

    // Confirmation dialog required for Workspace mutations
    const confirmed = window.confirm(
      `Do you grant permission to save this note "${title}" as a file directly to your Google Drive account?`
    );
    if (!confirmed) return;

    setIsUploadingToDrive(true);
    setDriveSuccess(false);

    try {
      // Step 1: Create metadata
      const metadata = {
        name: `${title}.md`,
        mimeType: 'text/markdown',
      };

      // We'll upload a simple multipart/related body
      const boundary = '314159265358979323846';
      const delimiter = `\r\n--${boundary}\r\n`;
      const closeDelimiter = `\r\n--${boundary}--`;

      const multipartBody = 
        delimiter +
        'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
        JSON.stringify(metadata) +
        delimiter +
        'Content-Type: text/markdown\r\n\r\n' +
        `# ${title}\n\n**Category:** ${category || 'General'}\n**Date:** ${new Date().toLocaleDateString()}\n\n${content}` +
        closeDelimiter;

      const res = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': `multipart/related; boundary=${boundary}`,
        },
        body: multipartBody,
      });

      if (!res.ok) {
        throw new Error('Google Drive upload failed');
      }

      setDriveSuccess(true);
      setTimeout(() => setDriveSuccess(false), 3000);
    } catch (err: any) {
      console.error('Drive export error:', err);
      alert('Failed to upload note to Google Drive: ' + err.message);
    } finally {
      setIsUploadingToDrive(false);
    }
  };

  // Voice recording & transcription logic
  const startRecording = async () => {
    setTranscriptionError('');
    audioChunksRef.current = [];
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: 'audio/webm',
      });
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        
        // Stop all tracks to release the microphone
        stream.getTracks().forEach(track => track.stop());

        // Read blob as base64
        setIsTranscribing(true);
        const reader = new FileReader();
        reader.readAsDataURL(audioBlob);
        reader.onloadend = async () => {
          const base64data = reader.result as string;
          // Extract pure base64 from dataURL
          const base64Audio = base64data.split(',')[1];
          await sendAudioForTranscription(base64Audio);
        };
      };

      mediaRecorder.start();
      setIsRecording(true);
      setRecordDuration(0);
      
      timerRef.current = setInterval(() => {
        setRecordDuration(prev => prev + 1);
      }, 1000);
    } catch (err: any) {
      console.error('Microphone error:', err);
      setTranscriptionError('Could not access microphone. Ensure permission is granted.');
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

  const sendAudioForTranscription = async (base64Audio: string) => {
    try {
      const response = await fetch('/api/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audio: base64Audio,
          mimeType: 'audio/webm'
        })
      });

      if (!response.ok) {
        throw new Error('Transcription API failed');
      }

      const data = await response.json();
      if (data.text) {
        setContent(prev => prev ? prev + '\n' + data.text : data.text);
      } else {
        setTranscriptionError('No clear speech detected in the audio.');
      }
    } catch (err: any) {
      console.error(err);
      setTranscriptionError('Voice transcription failed. Try again.');
    } finally {
      setIsTranscribing(false);
    }
  };

  const formatDuration = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  // Group notes by category
  const categories: { [key: string]: number } = {};
  notes.forEach(note => {
    const cat = note.category || 'General';
    categories[cat] = (categories[cat] || 0) + 1;
  });

  return (
    <div className="flex flex-col md:flex-row h-full gap-5 p-3 md:p-5 overflow-hidden relative z-10 animate-fadeIn">
      {/* Sidebar - Note List */}
      <div className={`w-full md:w-80 flex flex-col gap-3.5 bg-white/40 dark:bg-slate-900/30 backdrop-blur-xl border border-slate-200/40 dark:border-slate-800/40 rounded-3xl p-4 md:p-5 overflow-y-auto shrink-0 shadow-xl shadow-slate-100/5 dark:shadow-black/20 ${mobileView === 'editor' ? 'hidden md:flex' : 'flex'}`}>
        <div className="flex items-center justify-between pb-1">
          <h2 className="text-base font-black text-slate-800 dark:text-slate-100 flex items-center gap-2 uppercase tracking-wider">
            <FileText className="w-5 h-5 text-indigo-500 animate-pulse" />
            Notes & Diary
          </h2>
          <button
            onClick={handleNewNote}
            className="p-2 bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white rounded-full shadow-md shadow-indigo-500/20 transition-all cursor-pointer"
            title="Create new note"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        {/* Categories count list */}
        {Object.keys(categories).length > 0 && (
          <div className="flex flex-wrap gap-1.5 py-1">
            {Object.entries(categories).map(([name, count]) => (
              <span 
                key={name}
                className="text-[10px] bg-slate-100/80 dark:bg-slate-850/50 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider px-2 py-0.5 rounded-lg border border-slate-200/10 dark:border-slate-800/10 flex items-center gap-1 shadow-sm"
              >
                <Folder className="w-3 h-3 text-amber-500" />
                {name} ({count})
              </span>
            ))}
          </div>
        )}

        <div className="flex flex-col gap-2.5 mt-1.5">
          {notes.length === 0 ? (
            <div className="text-center py-12 text-slate-400 dark:text-slate-500 text-xs font-semibold">
              No notes saved yet. Click the + button above to create one.
            </div>
          ) : (
            notes.map((note) => (
              <div
                key={note.id}
                onClick={() => {
                  setSelectedNote(note);
                  setMobileView('editor');
                }}
                className={`p-3.5 rounded-2xl border cursor-pointer transition-all duration-200 ${
                  selectedNote?.id === note.id
                    ? 'bg-gradient-to-br from-indigo-500/15 to-indigo-500/5 dark:from-indigo-950/40 dark:to-indigo-950/20 border-indigo-200/60 dark:border-indigo-900/60 shadow-md shadow-indigo-100/5 dark:shadow-black/25 font-bold'
                    : 'bg-white/60 dark:bg-[#0f121d]/40 border-slate-200/30 dark:border-slate-805/30 hover:border-slate-200/70 dark:hover:border-slate-800/80'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-extrabold text-slate-800 dark:text-slate-100 text-sm truncate max-w-[170px]">
                    {note.title || 'Untitled Note'}
                  </h3>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteNote(note.id);
                    }}
                    className="p-1 text-slate-400 hover:text-red-500 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-1.5 whitespace-pre-wrap font-medium">
                  {note.content || 'Empty note content'}
                </p>
                <div className="flex justify-between items-center mt-3">
                  <span className="text-[10px] bg-slate-100/80 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 px-2 py-0.5 rounded-lg font-bold uppercase tracking-wider">
                    {note.category || 'General'}
                  </span>
                  <span className="text-[10px] text-slate-400 font-semibold font-mono">
                    {new Date(note.updatedAt).toLocaleDateString()}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Main Workspace - Editor */}
      <div className={`flex-1 bg-white/50 dark:bg-[#0f121d]/30 backdrop-blur-xl border border-slate-200/40 dark:border-slate-800/40 rounded-3xl p-4 md:p-5 flex flex-col gap-4 overflow-hidden relative shadow-xl shadow-slate-100/5 dark:shadow-black/20 ${mobileView === 'list' ? 'hidden md:flex' : 'flex'}`}>
        {/* Mobile Back Button */}
        <div className="md:hidden flex items-center justify-between border-b border-slate-100 dark:border-slate-900 pb-2.5 mb-1.5">
          <button
            onClick={() => setMobileView('list')}
            className="flex items-center gap-1.5 text-xs text-indigo-600 dark:text-indigo-400 font-bold px-3 py-1.5 bg-indigo-50 dark:bg-indigo-950/40 rounded-xl active:scale-95 transition-transform"
          >
            ← Back to Notes List
          </button>
          <span className="text-[10px] bg-slate-100 dark:bg-slate-900 border border-slate-150 dark:border-slate-800 px-2.5 py-1 rounded-lg text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">
            {selectedNote ? 'Editing Note' : 'New Note'}
          </span>
        </div>

        <div className="flex flex-col gap-1.5">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title of your note..."
            className="w-full text-lg font-semibold bg-transparent border-none outline-none text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:ring-0"
          />
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-900 rounded-lg px-2.5 py-1 text-xs">
              <Folder className="w-3.5 h-3.5 text-amber-500" />
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Category (e.g. Work)"
                className="bg-transparent border-none outline-none text-slate-700 dark:text-slate-300 w-32 font-medium"
              />
            </div>
            
            {/* AI Auto Organizer Trigger */}
            <button
              onClick={handleAIOfficialOrganize}
              disabled={isCategorizing || (!title && !content)}
              className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-900 rounded-lg disabled:opacity-50 transition-colors"
              title="Organize category using Gemini"
            >
              {isCategorizing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              Auto-Organize
            </button>

            {/* Google Drive Export */}
            {accessToken && (
              <button
                onClick={handleExportToGoogleDrive}
                disabled={isUploadingToDrive || (!title && !content)}
                className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 text-emerald-600 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900 rounded-lg disabled:opacity-50 transition-colors"
                title="Export note directly to your Google Drive"
              >
                {isUploadingToDrive ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : driveSuccess ? (
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                {driveSuccess ? 'Saved to Drive' : 'Save to Drive'}
              </button>
            )}
          </div>
        </div>

        {!title.trim() && !content.trim() && (
          <div className="flex flex-col gap-2 p-3.5 bg-slate-50 dark:bg-slate-900/45 rounded-2xl border border-slate-150 dark:border-slate-850 my-1">
            <span className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-3 h-3 text-amber-500 animate-pulse" /> Use Structured Quick Templates
            </span>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => applyTemplate('spiritual')}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-amber-50 hover:bg-amber-100/70 dark:bg-amber-950/30 dark:hover:bg-amber-900/35 text-amber-600 dark:text-amber-400 border border-amber-150 dark:border-amber-900/60 rounded-xl transition-colors cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5" /> Bible Study / Spiritual
              </button>
              <button
                onClick={() => applyTemplate('public')}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-emerald-50 hover:bg-emerald-100/70 dark:bg-emerald-950/30 dark:hover:bg-emerald-900/35 text-emerald-600 dark:text-emerald-400 border border-emerald-150 dark:border-emerald-900/60 rounded-xl transition-colors cursor-pointer"
              >
                <Rocket className="w-3.5 h-3.5" /> Build in Public Log
              </button>
            </div>
          </div>
        )}

        {/* Text Area Content */}
        <div className="flex-1 overflow-y-auto border-t border-slate-100 dark:border-slate-900 pt-3 relative">
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Start typing your note here... or click the microphone button below to record and transcribe your voice instantly!"
            className="w-full h-full bg-transparent border-none resize-none outline-none text-slate-700 dark:text-slate-300 placeholder-slate-400 focus:ring-0 text-sm leading-relaxed"
          />

          {isTranscribing && (
            <div className="absolute inset-x-0 bottom-12 flex items-center justify-center p-3">
              <div className="flex items-center gap-2 bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xl px-4 py-2 rounded-full text-xs">
                <Loader2 className="w-4 h-4 animate-spin text-indigo-400" />
                <span>Gemini is transcribing your speech...</span>
              </div>
            </div>
          )}
        </div>

        {/* Bottom controls / Recording status */}
        <div className="flex items-center justify-between border-t border-slate-100 dark:border-slate-900 pt-3">
          <div className="flex items-center gap-2">
            {!isRecording ? (
              <button
                onClick={startRecording}
                className="flex items-center gap-1.5 bg-red-500 hover:bg-red-600 active:scale-95 text-white text-xs font-semibold px-3 py-2 rounded-full shadow-sm transition-transform"
                title="Dictate with voice-to-text"
              >
                <Mic className="w-3.5 h-3.5" />
                Record Voice Input
              </button>
            ) : (
              <button
                onClick={stopRecording}
                className="flex items-center gap-1.5 bg-slate-800 dark:bg-slate-100 hover:bg-slate-700 dark:hover:bg-slate-200 active:scale-95 text-white dark:text-slate-900 text-xs font-semibold px-3 py-2 rounded-full animate-pulse shadow-md transition-transform"
                title="Stop recording"
              >
                <Square className="w-3.5 h-3.5 text-red-500 fill-red-500" />
                Stop Recording ({formatDuration(recordDuration)})
              </button>
            )}

            {transcriptionError && (
              <span className="text-[11px] text-red-500 font-medium">
                {transcriptionError}
              </span>
            )}
          </div>

          <button
            onClick={handleSaveNote}
            disabled={!title.trim() && !content.trim()}
            className="flex items-center gap-1 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold px-4 py-2 rounded-full shadow-md disabled:opacity-50 active:scale-95 transition-transform"
          >
            <CloudLightning className="w-3.5 h-3.5" />
            Save Note
          </button>
        </div>
      </div>
    </div>
  );
}
