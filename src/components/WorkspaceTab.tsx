import React, { useState, useEffect } from 'react';
import { 
  googleSignIn, 
  logout, 
  getAccessToken,
  db
} from '../lib/firebase';
import { 
  collection, 
  query, 
  where, 
  orderBy, 
  onSnapshot,
  addDoc
} from 'firebase/firestore';
import { 
  GmailMessage, 
  GoogleContact 
} from '../types';
import { 
  Chrome, 
  Mail, 
  HardDrive, 
  Users, 
  Send, 
  LogOut, 
  Loader2, 
  Check, 
  FileText, 
  Briefcase, 
  Sparkles,
  RefreshCw,
  ArrowLeft,
  Plus,
  Calendar,
  ChevronRight,
  Info,
  MessageSquare
} from 'lucide-react';
import { User } from 'firebase/auth';

interface WorkspaceTabProps {
  user: User | null;
  token: string | null;
  onAuthChange: (newUser: User | null, newToken: string | null) => void;
}

export default function WorkspaceTab({ 
  user, 
  token, 
  onAuthChange
}: WorkspaceTabProps) {
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [activeSubTab, setActiveSubTab] = useState<'gmail' | 'drive' | 'contacts' | 'summary'>('gmail');
  
  // Mobile responsive layout view state ('hub' launches a dedicated launchpad grid, 'panel' opens a tool)
  const [mobileView, setMobileView] = useState<'hub' | 'panel'>('hub');

  // Load Real Tasks & Notes dynamically for Daily Report
  const [tasks, setTasks] = useState<any[]>([]);
  const [notes, setNotes] = useState<any[]>([]);

  // API Data States
  const [emails, setEmails] = useState<GmailMessage[]>([]);
  const [isFetchingEmails, setIsFetchingEmails] = useState(false);
  const [driveFiles, setDriveFiles] = useState<any[]>([]);
  const [isFetchingDrive, setIsFetchingDrive] = useState(false);
  const [contacts, setContacts] = useState<GoogleContact[]>([]);
  const [isFetchingContacts, setIsFetchingContacts] = useState(false);

  // Email Composer State
  const [composerTo, setComposerTo] = useState('');
  const [composerSubject, setComposerSubject] = useState('');
  const [composerBody, setComposerBody] = useState('');
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [emailSendSuccess, setEmailSendSuccess] = useState(false);
  const [composerStep, setComposerStep] = useState<1 | 2 | 3>(1); // 3-step wizard on mobile for Day Report

  // Selected Email Details & AI States
  const [selectedEmail, setSelectedEmail] = useState<GmailMessage | null>(null);
  const [selectedEmailBody, setSelectedEmailBody] = useState<string>('');
  const [isFetchingEmailBody, setIsFetchingEmailBody] = useState(false);

  // AI Active Action Tab inside Selected Email Details
  const [aiActionTab, setAiActionTab] = useState<'reply' | 'tasks' | 'diary'>('reply');

  // AI Reply Drafter State
  const [replyTone, setReplyTone] = useState<'professional' | 'friendly' | 'spiritual' | 'quick'>('professional');
  const [isDraftingReply, setIsDraftingReply] = useState(false);
  const [draftReplyText, setDraftReplyText] = useState('');
  const [isSendingReply, setIsSendingReply] = useState(false);
  const [replySendSuccess, setReplySendSuccess] = useState(false);

  // AI Task Extractor State
  const [isExtractingTasks, setIsExtractingTasks] = useState(false);
  const [extractedTasks, setExtractedTasks] = useState<any[]>([]);
  const [savingTaskIndices, setSavingTaskIndices] = useState<number[]>([]);

  // AI Diary/Growth Logger State
  const [isLoggingDiary, setIsLoggingDiary] = useState(false);
  const [diaryTitle, setDiaryTitle] = useState('');
  const [diaryCategory, setDiaryCategory] = useState('Personal');
  const [diaryContent, setDiaryContent] = useState('');
  const [diarySaveSuccess, setDiarySaveSuccess] = useState(false);

  // Google Drive File Inspector (Multipage Detail) States
  const [selectedDriveFile, setSelectedDriveFile] = useState<any | null>(null);
  const [isAnalyzingDriveFile, setIsAnalyzingDriveFile] = useState(false);
  const [driveFileSummary, setDriveFileSummary] = useState('');
  const [driveFileTasks, setDriveFileTasks] = useState<any[]>([]);
  const [driveFileReflection, setDriveFileReflection] = useState<{ title: string, category: string, content: string } | null>(null);
  const [driveFileSavedTasksIndices, setDriveFileSavedTasksIndices] = useState<number[]>([]);
  const [driveFileSaveDiarySuccess, setDriveFileSaveDiarySuccess] = useState(false);

  // Google Contacts Connection Inspector (Multipage Detail) States
  const [selectedContact, setSelectedContact] = useState<GoogleContact | null>(null);
  const [isGeneratingContactDraft, setIsGeneratingContactDraft] = useState(false);
  const [contactDraftMessage, setContactDraftMessage] = useState('');
  const [contactDraftSendSuccess, setContactDraftSendSuccess] = useState(false);

  // Load tasks and notes from Firestore or localStorage inside WorkspaceTab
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

  // Load active subtab data whenever token is available
  useEffect(() => {
    if (token) {
      if (activeSubTab === 'gmail') fetchGmailMessages();
      if (activeSubTab === 'drive') fetchDriveFiles();
      if (activeSubTab === 'contacts') fetchGoogleContacts();
      if (activeSubTab === 'summary') {
        // Pre-fill composer body with daily summary
        generateDailySummary();
      }
    }
  }, [token, activeSubTab, tasks, notes]); // Keep tasks and notes as dependencies so summary updates when they load

  const handleLogin = async () => {
    setIsLoggingIn(true);
    try {
      const result = await googleSignIn();
      if (result) {
        onAuthChange(result.user, result.accessToken);
      }
    } catch (err) {
      console.error('Google Sign-in failed:', err);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    const confirmed = window.confirm('Are you sure you want to log out and disconnect your Google session?');
    if (!confirmed) return;
    await logout();
    onAuthChange(null, null);
    setEmails([]);
    setDriveFiles([]);
    setContacts([]);
  };

  // 1. GMAIL API: List messages and resolve headers
  const fetchGmailMessages = async () => {
    if (!token) return;
    setIsFetchingEmails(true);
    try {
      const listRes = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=5', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!listRes.ok) throw new Error('Failed to list Gmail messages');
      const listData = await listRes.json();
      
      if (!listData.messages || listData.messages.length === 0) {
        setEmails([]);
        setIsFetchingEmails(false);
        return;
      }

      // Fetch details for each message
      const resolvedEmails: GmailMessage[] = [];
      for (const msgSummary of listData.messages) {
        const detailRes = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${msgSummary.id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (detailRes.ok) {
          const detailData = await detailRes.json();
          const headers = detailData.payload?.headers || [];
          const subjectHeader = headers.find((h: any) => h.name.toLowerCase() === 'subject');
          const fromHeader = headers.find((h: any) => h.name.toLowerCase() === 'from');
          const dateHeader = headers.find((h: any) => h.name.toLowerCase() === 'date');

          resolvedEmails.push({
            id: detailData.id,
            threadId: detailData.threadId,
            snippet: detailData.snippet,
            subject: subjectHeader?.value || '(No Subject)',
            from: fromHeader?.value || 'Unknown Sender',
            date: dateHeader?.value ? new Date(dateHeader.value).toLocaleDateString() : 'Unknown Date',
          });
        }
      }
      setEmails(resolvedEmails);
    } catch (err) {
      console.error('Gmail API Error:', err);
    } finally {
      setIsFetchingEmails(false);
    }
  };

  // 2. GOOGLE DRIVE API: List recent files
  const fetchDriveFiles = async () => {
    if (!token) return;
    setIsFetchingDrive(true);
    try {
      const res = await fetch('https://www.googleapis.com/drive/v3/files?pageSize=6&fields=files(id,name,mimeType,modifiedTime)', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Failed to fetch Drive files');
      const data = await res.json();
      setDriveFiles(data.files || []);
    } catch (err) {
      console.error('Drive API Error:', err);
    } finally {
      setIsFetchingDrive(false);
    }
  };

  // 3. PEOPLE API: Fetch Google Contacts connections
  const fetchGoogleContacts = async () => {
    if (!token) return;
    setIsFetchingContacts(true);
    try {
      const res = await fetch('https://people.googleapis.com/v1/people/me/connections?pageSize=10&personFields=names,emailAddresses,phoneNumbers', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Failed to fetch contacts');
      const data = await res.json();
      
      const loadedContacts: GoogleContact[] = (data.connections || []).map((conn: any) => {
        const nameObj = conn.names?.[0];
        const emailObj = conn.emailAddresses?.[0];
        const phoneObj = conn.phoneNumbers?.[0];

        return {
          resourceName: conn.resourceName,
          name: nameObj?.displayName || 'Unnamed Contact',
          email: emailObj?.value || 'No Email',
          phone: phoneObj?.value || 'No Phone',
        };
      });

      setContacts(loadedContacts);
    } catch (err) {
      console.error('People API Error:', err);
    } finally {
      setIsFetchingContacts(false);
    }
  };

  // 4. GMAIL API: Send email
  const handleSendEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    if (!composerTo.trim() || !composerSubject.trim() || !composerBody.trim()) {
      alert('Please fill out all email fields.');
      return;
    }

    // Explicit confirmation dialog before sending emails (required Workspace mutation rule)
    const confirmed = window.confirm(
      `Do you grant permission to send this email to "${composerTo}" on your behalf using your Gmail account?`
    );
    if (!confirmed) return;

    setIsSendingEmail(true);
    setEmailSendSuccess(false);

    try {
      // Construct a RFC 822 format raw email message
      const utf8Subject = `=?utf-8?B?${btoa(unescape(encodeURIComponent(composerSubject)))}?=`;
      const emailContent = [
        `To: ${composerTo}`,
        'Content-Type: text/plain; charset=utf-8',
        'MIME-Version: 1.0',
        `Subject: ${utf8Subject}`,
        '',
        composerBody
      ].join('\r\n');

      // Base64Url encode
      const encodedRaw = btoa(unescape(encodeURIComponent(emailContent)))
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');

      const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ raw: encodedRaw }),
      });

      if (!res.ok) throw new Error('Gmail send API failed');

      setEmailSendSuccess(true);
      setComposerSubject('');
      setComposerBody('');
      setTimeout(() => setEmailSendSuccess(false), 4000);
    } catch (err: any) {
      console.error('Email send failed:', err);
      alert('Could not send email: ' + err.message);
    } finally {
      setIsSendingEmail(false);
    }
  };

  // EMAIL INTEGRATION & AI ACTIONS HANDLERS
  const handleSelectEmail = async (email: GmailMessage) => {
    setSelectedEmail(email);
    setSelectedEmailBody('');
    setIsFetchingEmailBody(true);
    setDraftReplyText('');
    setReplySendSuccess(false);
    setExtractedTasks([]);
    setSavingTaskIndices([]);
    setDiarySaveSuccess(false);
    setDiaryTitle('');
    setDiaryContent('');

    if (!token) {
      setSelectedEmailBody(email.snippet || '(No content preview)');
      setIsFetchingEmailBody(false);
      return;
    }

    try {
      const res = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${email.id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to fetch full message body');
      const data = await res.json();
      
      let parsedBody = '';
      const payload = data.payload;
      
      const decodeBase64 = (str: string) => {
        try {
          return decodeURIComponent(
            atob(str.replace(/-/g, '+').replace(/_/g, '/'))
              .split('')
              .map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
              .join('')
          );
        } catch (e) {
          return atob(str.replace(/-/g, '+').replace(/_/g, '/'));
        }
      };

      if (payload?.parts) {
        const bodyPart = payload.parts.find((p: any) => p.mimeType === 'text/plain') || 
                         payload.parts.find((p: any) => p.mimeType === 'text/html') ||
                         payload.parts[0];
        if (bodyPart?.body?.data) {
          parsedBody = decodeBase64(bodyPart.body.data);
        }
      } else if (payload?.body?.data) {
        parsedBody = decodeBase64(payload.body.data);
      }

      setSelectedEmailBody(parsedBody || data.snippet || '(No email content text found)');
    } catch (err) {
      console.error('Error fetching email body:', err);
      setSelectedEmailBody(email.snippet || '(Could not fetch full email body)');
    } finally {
      setIsFetchingEmailBody(false);
    }
  };

  const handleGenerateReply = async () => {
    if (!selectedEmail) return;
    setIsDraftingReply(true);
    setReplySendSuccess(false);
    try {
      const res = await fetch('/api/email/draft-reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: selectedEmail.subject,
          body: selectedEmailBody || selectedEmail.snippet,
          sender: selectedEmail.from,
          tone: replyTone
        })
      });
      if (!res.ok) throw new Error('AI draft reply API failed');
      const data = await res.json();
      setDraftReplyText(data.draftReplyText || '');
    } catch (err) {
      console.error('Error generating AI reply:', err);
      alert('AI could not generate draft: ' + (err as any).message);
    } finally {
      setIsDraftingReply(false);
    }
  };

  const handleSendReply = async () => {
    if (!selectedEmail || !token || !draftReplyText.trim()) return;

    const emailRegex = /<([^>]+)>/;
    const match = selectedEmail.from.match(emailRegex);
    const recipient = match ? match[1] : selectedEmail.from;

    const confirmed = window.confirm(
      `Do you grant permission to send this reply to "${recipient}"?`
    );
    if (!confirmed) return;

    setIsSendingReply(true);
    setReplySendSuccess(false);

    try {
      const emailContent = [
        `To: ${recipient}`,
        'Content-Type: text/plain; charset=utf-8',
        'MIME-Version: 1.0',
        `Subject: Re: ${selectedEmail.subject}`,
        '',
        draftReplyText
      ].join('\r\n');

      const encodedRaw = btoa(unescape(encodeURIComponent(emailContent)))
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');

      const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ raw: encodedRaw, threadId: selectedEmail.threadId }),
      });

      if (!res.ok) throw new Error('Gmail reply failed to send');

      setReplySendSuccess(true);
      setDraftReplyText('');
    } catch (err: any) {
      console.error('Reply send error:', err);
      alert('Failed to send reply: ' + err.message);
    } finally {
      setIsSendingReply(false);
    }
  };

  const handleExtractTasks = async () => {
    if (!selectedEmail) return;
    setIsExtractingTasks(true);
    try {
      const res = await fetch('/api/email/extract-tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: selectedEmail.subject,
          body: selectedEmailBody || selectedEmail.snippet,
          sender: selectedEmail.from
        })
      });
      if (!res.ok) throw new Error('AI task extraction API failed');
      const data = await res.json();
      setExtractedTasks(data.tasks || []);
    } catch (err) {
      console.error('Error extracting tasks:', err);
      alert('AI failed to extract tasks: ' + (err as any).message);
    } finally {
      setIsExtractingTasks(false);
    }
  };

  const handleSaveTask = async (index: number) => {
    const task = extractedTasks[index];
    if (!task) return;

    setSavingTaskIndices(prev => [...prev, index]);
    try {
      const newTaskObj = {
        title: task.title,
        category: task.category || 'General',
        description: task.description || '',
        dueDate: task.dueDate || new Date().toISOString().split('T')[0],
        completed: false,
        createdAt: new Date().toISOString(),
        source: 'Email Integration'
      };

      if (user) {
        await addDoc(collection(db, 'tasks'), {
          ...newTaskObj,
          userId: user.uid
        });
      } else {
        const existing = localStorage.getItem('daymanager_local_tasks');
        const localList = existing ? JSON.parse(existing) : [];
        localList.push({ id: 'task_' + Date.now(), ...newTaskObj });
        localStorage.setItem('daymanager_local_tasks', JSON.stringify(localList));
        
        window.dispatchEvent(new Event('storage'));
        setTasks(localList);
      }

      alert(`"${task.title}" saved successfully to your Task Dashboard!`);
      setExtractedTasks(prev => prev.filter((_, i) => i !== index));
    } catch (err: any) {
      console.error('Error saving task:', err);
      alert('Failed to save task: ' + err.message);
    } finally {
      setSavingTaskIndices(prev => prev.filter(i => i !== index));
    }
  };

  const handleGenerateDiaryLog = async () => {
    if (!selectedEmail) return;
    setIsLoggingDiary(true);
    setDiarySaveSuccess(false);
    try {
      const res = await fetch('/api/email/log-reflection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: selectedEmail.subject,
          body: selectedEmailBody || selectedEmail.snippet,
          sender: selectedEmail.from
        })
      });
      if (!res.ok) throw new Error('AI reflection API failed');
      const data = await res.json();
      setDiaryTitle(data.title || '');
      setDiaryCategory(data.category || 'Personal');
      setDiaryContent(data.content || '');
    } catch (err) {
      console.error('Error logging diary reflection:', err);
      alert('AI failed to generate reflection: ' + (err as any).message);
    } finally {
      setIsLoggingDiary(false);
    }
  };

  const handleSaveDiaryLog = async () => {
    if (!diaryTitle.trim() || !diaryContent.trim()) {
      alert('Please provide a valid title and reflection content.');
      return;
    }

    setIsLoggingDiary(true);
    setDiarySaveSuccess(false);

    try {
      const newNoteObj = {
        title: diaryTitle,
        category: diaryCategory || 'Personal',
        content: diaryContent,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        source: 'Email Reflection'
      };

      if (user) {
        await addDoc(collection(db, 'notes'), {
          ...newNoteObj,
          userId: user.uid
        });
      } else {
        const existing = localStorage.getItem('daymanager_local_notes');
        const localList = existing ? JSON.parse(existing) : [];
        localList.push({ id: 'note_' + Date.now(), ...newNoteObj });
        localStorage.setItem('daymanager_local_notes', JSON.stringify(localList));
        
        window.dispatchEvent(new Event('storage'));
        setNotes(localList);
      }

      setDiarySaveSuccess(true);
      alert('Reflection logged successfully as a new Diary entry!');
    } catch (err: any) {
      console.error('Error saving reflection note:', err);
      alert('Failed to save reflection: ' + err.message);
    } finally {
      setIsLoggingDiary(false);
    }
  };

  // Google Drive File Inspector (Multipage Detail) Action Handlers
  const handleSelectDriveFile = async (file: any) => {
    setSelectedDriveFile(file);
    setIsAnalyzingDriveFile(true);
    setDriveFileSummary('');
    setDriveFileTasks([]);
    setDriveFileReflection(null);
    setDriveFileSavedTasksIndices([]);
    setDriveFileSaveDiarySuccess(false);

    try {
      const res = await fetch('/api/drive/analyze-file', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: file.name,
          mimeType: file.mimeType,
          modifiedTime: file.modifiedTime
        })
      });
      if (!res.ok) throw new Error('API failed to analyze Drive file');
      const data = await res.json();
      setDriveFileSummary(data.fileSummary || 'No summary generated.');
      setDriveFileTasks(data.extractedTasks || []);
      setDriveFileReflection(data.driveFileReflection || data.diaryReflection || null);
    } catch (err: any) {
      console.error('Error analyzing Drive file:', err);
      setDriveFileSummary('Failed to analyze this file: ' + err.message);
    } finally {
      setIsAnalyzingDriveFile(false);
    }
  };

  const handleSaveDriveFileTask = async (index: number) => {
    const task = driveFileTasks[index];
    if (!task) return;

    setDriveFileSavedTasksIndices(prev => [...prev, index]);
    try {
      const newTaskObj = {
        title: task.title,
        category: task.category || 'General',
        description: task.description || '',
        dueDate: task.dueDate || new Date().toISOString().split('T')[0],
        completed: false,
        createdAt: new Date().toISOString(),
        source: `Drive File: ${selectedDriveFile?.name || 'File'}`
      };

      if (user) {
        await addDoc(collection(db, 'tasks'), {
          ...newTaskObj,
          userId: user.uid
        });
      } else {
        const existing = localStorage.getItem('daymanager_local_tasks');
        const localList = existing ? JSON.parse(existing) : [];
        localList.push({ id: 'task_' + Date.now(), ...newTaskObj });
        localStorage.setItem('daymanager_local_tasks', JSON.stringify(localList));
        
        window.dispatchEvent(new Event('storage'));
        setTasks(localList);
      }

      alert(`"${task.title}" saved successfully to your Task Dashboard!`);
      setDriveFileTasks(prev => prev.filter((_, i) => i !== index));
    } catch (err: any) {
      console.error('Error saving Drive file task:', err);
      alert('Failed to save task: ' + err.message);
    } finally {
      setDriveFileSavedTasksIndices(prev => prev.filter(i => i !== index));
    }
  };

  const handleSaveDriveFileDiary = async () => {
    if (!driveFileReflection) return;

    setIsAnalyzingDriveFile(true);
    setDriveFileSaveDiarySuccess(false);

    try {
      const newNoteObj = {
        title: driveFileReflection.title,
        category: driveFileReflection.category || 'Personal',
        content: driveFileReflection.content,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        source: `Drive File Reflection: ${selectedDriveFile?.name || 'File'}`
      };

      if (user) {
        await addDoc(collection(db, 'notes'), {
          ...newNoteObj,
          userId: user.uid
        });
      } else {
        const existing = localStorage.getItem('daymanager_local_notes');
        const localList = existing ? JSON.parse(existing) : [];
        localList.push({ id: 'note_' + Date.now(), ...newNoteObj });
        localStorage.setItem('daymanager_local_notes', JSON.stringify(localList));
        
        window.dispatchEvent(new Event('storage'));
        setNotes(localList);
      }

      setDriveFileSaveDiarySuccess(true);
      alert('Reflection logged successfully as a new Diary entry!');
    } catch (err: any) {
      console.error('Error saving Drive file reflection note:', err);
      alert('Failed to save reflection: ' + err.message);
    } finally {
      setIsAnalyzingDriveFile(false);
    }
  };

  // Google Contacts Inspector (Multipage Detail) Action Handlers
  const handleSelectContact = async (contact: GoogleContact) => {
    setSelectedContact(contact);
    setIsGeneratingContactDraft(true);
    setContactDraftMessage('');
    setContactDraftSendSuccess(false);

    try {
      const res = await fetch('/api/contacts/generate-draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: contact.name,
          email: contact.email,
          tasks: tasks,
          notes: notes
        })
      });
      if (!res.ok) throw new Error('API failed to generate contact message draft');
      const data = await res.json();
      setContactDraftMessage(data.messageText || '');
    } catch (err: any) {
      console.error('Error generating contact message draft:', err);
      setContactDraftMessage('Failed to draft encouraging message: ' + err.message);
    } finally {
      setIsGeneratingContactDraft(false);
    }
  };

  const handleSendContactDraft = async () => {
    if (!selectedContact || !token || !contactDraftMessage.trim()) return;

    const confirmed = window.confirm(
      `Do you grant permission to draft and dispatch this email message to "${selectedContact.name}" (${selectedContact.email})?`
    );
    if (!confirmed) return;

    setIsGeneratingContactDraft(true);
    setContactDraftSendSuccess(false);

    try {
      const emailContent = [
        `To: ${selectedContact.email}`,
        'Content-Type: text/plain; charset=utf-8',
        'MIME-Version: 1.0',
        `Subject: Connecting on our focus today`,
        '',
        contactDraftMessage
      ].join('\r\n');

      const encodedRaw = btoa(unescape(encodeURIComponent(emailContent)))
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');

      const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ raw: encodedRaw }),
      });

      if (!res.ok) throw new Error('Failed to send contact email');

      setContactDraftSendSuccess(true);
      setContactDraftMessage('');
    } catch (err: any) {
      console.error('Contact email send error:', err);
      alert('Failed to send: ' + err.message);
    } finally {
      setIsGeneratingContactDraft(false);
    }
  };

  const generateDailySummary = () => {
    const pTasks = tasks.filter(t => !t.completed);
    const cTasks = tasks.filter(t => t.completed);

    let summary = `DAILY WORKSPACE SUMMARY\nDate: ${new Date().toLocaleDateString()}\n\n`;
    
    summary += `📝 SAVED NOTES AND CATEGORIES:\n`;
    if (notes.length === 0) {
      summary += ` - No notes recorded today.\n`;
    } else {
      notes.forEach(n => {
        summary += ` - [${n.category || 'General'}] ${n.title}\n`;
      });
    }

    summary += `\n🎯 COMPLETED TASKS (${cTasks.length}):\n`;
    if (cTasks.length === 0) {
      summary += ` - No tasks completed today yet.\n`;
    } else {
      cTasks.forEach(t => {
        summary += ` - [✓] ${t.title}\n`;
      });
    }

    summary += `\n⏳ PENDING TASKS (${pTasks.length}):\n`;
    if (pTasks.length === 0) {
      summary += ` - All daily tasks completed!\n`;
    } else {
      pTasks.forEach(t => {
        summary += ` - [ ] ${t.title} (Due: ${t.dueDate || 'Today'})\n`;
      });
    }

    summary += `\n\nSent from my Day Manager Workspace app.`;
    setComposerSubject(`My Daily Productivity Summary - ${new Date().toLocaleDateString()}`);
    setComposerBody(summary);
  };

  // Render Login state
  if (!token || !user) {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-center h-full max-w-md mx-auto relative z-10 animate-fadeIn">
        <div className="w-full bg-white/40 dark:bg-slate-900/30 backdrop-blur-xl border border-slate-200/40 dark:border-slate-800/40 p-8 rounded-3xl shadow-xl shadow-slate-100/5 dark:shadow-black/25">
          <Chrome className="w-12 h-12 text-indigo-500 animate-pulse mb-4 mx-auto" />
          <h2 className="text-xl font-black text-slate-800 dark:text-slate-100 uppercase tracking-wide">Connect Google Workspace</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-3 mb-6 leading-relaxed font-medium">
            Unlock seamless device synchronization and direct connections with your Google Drive, Gmail inbox, calendar planner, task lists, and personal contacts!
          </p>

          <button 
            onClick={handleLogin}
            disabled={isLoggingIn}
            className="gsi-material-button w-full shadow-md active:scale-95 transition-transform cursor-pointer"
          >
            <div className="gsi-material-button-state"></div>
            <div className="gsi-material-button-content-wrapper">
              <div className="gsi-material-button-icon">
                <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" style={{ display: 'block' }}>
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"></path>
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
                  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"></path>
                  <path fill="none" d="M0 0h48v48H0z"></path>
                </svg>
              </div>
              <span className="gsi-material-button-contents font-semibold text-slate-700">
                {isLoggingIn ? 'Connecting...' : 'Sign in with Google'}
              </span>
            </div>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full overflow-hidden p-3 md:p-5 relative z-10 animate-fadeIn">
      {/* Account Header */}
      <div className="flex items-center justify-between bg-white/40 dark:bg-slate-900/30 backdrop-blur-xl border border-slate-200/40 dark:border-slate-800/40 p-4 rounded-3xl mb-3.5 shadow-xl shadow-slate-100/5 dark:shadow-black/20">
        <div className="flex items-center gap-3">
          <img 
            src={user.photoURL || 'https://www.gravatar.com/avatar/?d=mp'} 
            alt={user.displayName || 'Google Account'} 
            className="w-10 h-10 rounded-full border border-slate-200"
            referrerPolicy="no-referrer"
          />
          <div className="flex flex-col">
            <span className="font-extrabold text-sm text-slate-800 dark:text-slate-100">{user.displayName}</span>
            <span className="text-xs text-slate-400 font-medium">{user.email}</span>
          </div>
        </div>

        <button
          onClick={handleLogout}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-red-50 hover:bg-red-100 text-red-600 border border-red-100 rounded-lg transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Disconnect
        </button>
      </div>

      {/* Subtab Buttons - Desktop Only */}
      <div className="hidden md:flex bg-slate-100 dark:bg-slate-900 p-1 rounded-xl gap-1 shrink-0 mb-3.5">
        <button
          onClick={() => setActiveSubTab('gmail')}
          className={`flex-1 py-1.5 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
            activeSubTab === 'gmail' 
              ? 'bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 shadow-sm' 
              : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
          }`}
        >
          <Mail className="w-3.5 h-3.5 text-red-500" />
          Gmail Inbox
        </button>
        <button
          onClick={() => setActiveSubTab('drive')}
          className={`flex-1 py-1.5 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
            activeSubTab === 'drive' 
              ? 'bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 shadow-sm' 
              : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
          }`}
        >
          <HardDrive className="w-3.5 h-3.5 text-blue-500" />
          My Drive
        </button>
        <button
          onClick={() => setActiveSubTab('contacts')}
          className={`flex-1 py-1.5 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
            activeSubTab === 'contacts' 
              ? 'bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 shadow-sm' 
              : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
          }`}
        >
          <Users className="w-3.5 h-3.5 text-indigo-500" />
          Contacts
        </button>
        <button
          onClick={() => setActiveSubTab('summary')}
          className={`flex-1 py-1.5 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
            activeSubTab === 'summary' 
              ? 'bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 shadow-sm' 
              : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 text-amber-500" />
          Day Report
        </button>
      </div>

      {/* Mobile Workspace Hub Launcher Grid - visible only on mobile when mobileView === 'hub' */}
      {mobileView === 'hub' && (
        <div className="md:hidden flex-1 flex flex-col gap-4 animate-fadeIn">
          <div className="flex flex-col gap-1 border-b border-slate-100 dark:border-slate-800/40 pb-3">
            <h3 className="text-xs font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-widest flex items-center gap-1.5">
              <Chrome className="w-4 h-4 animate-pulse" />
              Google Workspace Hub
            </h3>
            <p className="text-[11px] text-slate-400 font-semibold leading-relaxed">
              Tap a workspace integration below to open its tools in a mobile-optimized view.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3.5 my-1.5">
            {/* Gmail Card */}
            <div 
              onClick={() => {
                setActiveSubTab('gmail');
                setMobileView('panel');
              }}
              className="p-4 bg-white dark:bg-slate-950 border border-slate-150 dark:border-slate-900 rounded-2xl cursor-pointer hover:border-slate-300 dark:hover:border-slate-700 transition-all flex items-center justify-between shadow-sm active:scale-[0.98]"
            >
              <div className="flex items-center gap-3">
                <span className="p-3 bg-red-500/10 text-red-500 rounded-xl">
                  <Mail className="w-5 h-5" />
                </span>
                <div className="flex flex-col">
                  <span className="text-xs font-black text-slate-800 dark:text-slate-100 uppercase tracking-wider">Gmail Inbox</span>
                  <span className="text-[10px] text-slate-400 font-semibold">Read emails & draft AI replies</span>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[9px] bg-red-500 text-white font-black px-2 py-0.5 rounded-full uppercase tracking-wider">Unread</span>
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </div>
            </div>

            {/* My Drive Card */}
            <div 
              onClick={() => {
                setActiveSubTab('drive');
                setMobileView('panel');
              }}
              className="p-4 bg-white dark:bg-slate-950 border border-slate-150 dark:border-slate-900 rounded-2xl cursor-pointer hover:border-slate-300 dark:hover:border-slate-700 transition-all flex items-center justify-between shadow-sm active:scale-[0.98]"
            >
              <div className="flex items-center gap-3">
                <span className="p-3 bg-blue-500/10 text-blue-500 rounded-xl">
                  <HardDrive className="w-5 h-5" />
                </span>
                <div className="flex flex-col">
                  <span className="text-xs font-black text-slate-800 dark:text-slate-100 uppercase tracking-wider">My Drive Browser</span>
                  <span className="text-[10px] text-slate-400 font-semibold">Inspect files & extract tasks</span>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[9px] bg-blue-500 text-white font-black px-2 py-0.5 rounded-full uppercase tracking-wider">Files</span>
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </div>
            </div>

            {/* Contacts Card */}
            <div 
              onClick={() => {
                setActiveSubTab('contacts');
                setMobileView('panel');
              }}
              className="p-4 bg-white dark:bg-slate-950 border border-slate-150 dark:border-slate-900 rounded-2xl cursor-pointer hover:border-slate-300 dark:hover:border-slate-700 transition-all flex items-center justify-between shadow-sm active:scale-[0.98]"
            >
              <div className="flex items-center gap-3">
                <span className="p-3 bg-indigo-500/10 text-indigo-500 rounded-xl">
                  <Users className="w-5 h-5" />
                </span>
                <div className="flex flex-col">
                  <span className="text-xs font-black text-slate-800 dark:text-slate-100 uppercase tracking-wider">Contacts Directory</span>
                  <span className="text-[10px] text-slate-400 font-semibold">Generate drafts & connect</span>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[9px] bg-indigo-500 text-white font-black px-2 py-0.5 rounded-full uppercase tracking-wider">People</span>
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </div>
            </div>

            {/* Day Report Card */}
            <div 
              onClick={() => {
                setActiveSubTab('summary');
                setMobileView('panel');
                setComposerStep(1); // Default to first step
              }}
              className="p-4 bg-white dark:bg-slate-950 border border-slate-150 dark:border-slate-900 rounded-2xl cursor-pointer hover:border-slate-300 dark:hover:border-slate-700 transition-all flex items-center justify-between shadow-sm active:scale-[0.98]"
            >
              <div className="flex items-center gap-3">
                <span className="p-3 bg-amber-500/10 text-amber-500 rounded-xl">
                  <Sparkles className="w-5 h-5" />
                </span>
                <div className="flex flex-col">
                  <span className="text-xs font-black text-slate-800 dark:text-slate-100 uppercase tracking-wider">Executive Daily Report</span>
                  <span className="text-[10px] text-slate-400 font-semibold">Format & send your daily digest</span>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[9px] bg-amber-500 text-white font-black px-2 py-0.5 rounded-full uppercase tracking-wider">Digest</span>
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Panels content area - visible on desktop, or on mobile when a panel is chosen */}
      <div className={`flex-1 overflow-y-auto bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col ${
        mobileView === 'hub' ? 'hidden md:flex' : 'flex'
      }`}>
        
        {/* Mobile Subtab Header (only visible when a panel is open in mobile view) */}
        {mobileView === 'panel' && (
          <div className="md:hidden flex items-center justify-between border-b border-slate-100 dark:border-slate-900 pb-2.5 mb-3.5 shrink-0">
            <button
              onClick={() => {
                setMobileView('hub');
                setSelectedEmail(null);
                setSelectedDriveFile(null);
                setSelectedContact(null);
              }}
              className="px-3 py-1.5 bg-slate-50 hover:bg-slate-100 dark:bg-slate-900/60 dark:hover:bg-slate-900 rounded-xl transition-colors text-slate-600 dark:text-slate-300 flex items-center gap-1 text-xs font-bold border border-slate-200 dark:border-slate-800 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-slate-500" />
              Back to Hub
            </button>
            <span className="text-[10px] uppercase font-black tracking-widest text-indigo-500">
              {activeSubTab === 'gmail' && 'Gmail Inbox'}
              {activeSubTab === 'drive' && 'My Google Drive'}
              {activeSubTab === 'contacts' && 'People & Contacts'}
              {activeSubTab === 'summary' && 'Daily Reporter'}
            </span>
          </div>
        )}

        {/* Gmail Panel */}
        {activeSubTab === 'gmail' && (
          selectedEmail ? (
            <div className="flex flex-col gap-4 h-full animate-fadeIn">
              {/* Header with back button */}
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-900 pb-3">
                <button
                  onClick={() => setSelectedEmail(null)}
                  className="px-3 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-900 rounded-xl transition-colors text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 flex items-center gap-1 text-xs font-semibold border border-slate-200 dark:border-slate-800 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back to Inbox
                </button>
                <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 bg-slate-50 dark:bg-slate-900 px-2 py-1 rounded-md">
                  Active Interaction
                </span>
              </div>

              {/* Email Summary */}
              <div className="bg-slate-50/50 dark:bg-slate-900/10 border border-slate-150 dark:border-slate-900 p-4 rounded-2xl flex flex-col gap-1.5">
                <div className="flex justify-between items-start text-xs text-slate-400">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">From: {selectedEmail.from}</span>
                  <span>{selectedEmail.date}</span>
                </div>
                <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100 leading-tight">
                  {selectedEmail.subject}
                </h2>
              </div>

              {/* Email Content Body */}
              <div className="flex flex-col gap-1 border border-slate-150 dark:border-slate-900 p-4 rounded-2xl bg-white dark:bg-slate-950 max-h-[180px] overflow-y-auto">
                <h4 className="text-[10px] uppercase tracking-wider font-bold text-slate-400">Email Message Content</h4>
                {isFetchingEmailBody ? (
                  <div className="flex items-center justify-center py-6">
                    <Loader2 className="w-5 h-5 animate-spin text-indigo-500" />
                    <span className="text-xs text-slate-400 ml-2">Loading content via Gmail API...</span>
                  </div>
                ) : (
                  <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-line leading-relaxed font-sans">
                    {selectedEmailBody}
                  </p>
                )}
              </div>

              {/* AI INTEGRATION WORKSPACE */}
              <div className="border border-indigo-100 dark:border-indigo-950/50 bg-indigo-50/10 dark:bg-indigo-950/5 rounded-3xl p-4 flex flex-col gap-4">
                <div className="flex items-center justify-between border-b border-indigo-100/50 dark:border-indigo-950/30 pb-2.5">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-indigo-500" />
                    <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">AI Action Center</span>
                  </div>
                  
                  {/* Action switcher */}
                  <div className="flex bg-slate-150/80 dark:bg-slate-900 p-0.5 rounded-lg gap-0.5">
                    <button
                      onClick={() => setAiActionTab('reply')}
                      className={`px-2.5 py-1 text-[10px] font-bold rounded-md transition-all cursor-pointer ${
                        aiActionTab === 'reply'
                          ? 'bg-indigo-500 text-white shadow-sm'
                          : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                      }`}
                    >
                      Draft Reply
                    </button>
                    <button
                      onClick={() => setAiActionTab('tasks')}
                      className={`px-2.5 py-1 text-[10px] font-bold rounded-md transition-all cursor-pointer ${
                        aiActionTab === 'tasks'
                          ? 'bg-indigo-500 text-white shadow-sm'
                          : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                      }`}
                    >
                      Extract Tasks
                    </button>
                    <button
                      onClick={() => setAiActionTab('diary')}
                      className={`px-2.5 py-1 text-[10px] font-bold rounded-md transition-all cursor-pointer ${
                        aiActionTab === 'diary'
                          ? 'bg-indigo-500 text-white shadow-sm'
                          : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                      }`}
                    >
                      Diary Reflection
                    </button>
                  </div>
                </div>

                {/* Tab Content: Reply */}
                {aiActionTab === 'reply' && (
                  <div className="flex flex-col gap-3 animate-fadeIn">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs text-slate-500">Choose response tone:</span>
                      <div className="flex gap-1">
                        {(['professional', 'friendly', 'spiritual', 'quick'] as const).map((t) => (
                          <button
                            key={t}
                            onClick={() => setReplyTone(t)}
                            className={`px-2.5 py-1 text-[10px] font-semibold rounded-md capitalize transition-all border cursor-pointer ${
                              replyTone === t
                                ? 'bg-indigo-50 dark:bg-indigo-950/30 text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-900'
                                : 'bg-white dark:bg-slate-950 text-slate-500 border-slate-200 dark:border-slate-800 hover:text-slate-700'
                            }`}
                          >
                            {t === 'spiritual' ? '🙏 spiritual' : t === 'quick' ? '⚡ quick' : t === 'friendly' ? '😊 friendly' : '👔 professional'}
                          </button>
                        ))}
                      </div>
                    </div>

                    <button
                      onClick={handleGenerateReply}
                      disabled={isDraftingReply || isFetchingEmailBody}
                      className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 text-white text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {isDraftingReply ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          Consulting Gemini AI to draft reply...
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-3.5 h-3.5" />
                          Generate Reply with Gemini AI
                        </>
                      )}
                    </button>

                    {draftReplyText && (
                      <div className="flex flex-col gap-2 mt-2">
                        <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Draft Reply Content (Editable)</label>
                        <textarea
                          value={draftReplyText}
                          onChange={(e) => setDraftReplyText(e.target.value)}
                          className="w-full p-3 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-950 text-xs text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-1 focus:ring-indigo-500 leading-relaxed font-sans"
                          rows={6}
                        />

                        {token ? (
                          <button
                            onClick={handleSendReply}
                            disabled={isSendingReply}
                            className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-300 text-white text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            {isSendingReply ? (
                              <>
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                Sending response via Gmail...
                              </>
                            ) : replySendSuccess ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                Response Sent Successfully!
                              </>
                            ) : (
                              <>
                                <Send className="w-3.5 h-3.5" />
                                Approve and Send Reply via Gmail
                              </>
                            )}
                          </button>
                        ) : (
                          <div className="text-[11px] text-amber-600 bg-amber-50 dark:bg-amber-950/20 p-2.5 rounded-xl border border-amber-100 dark:border-amber-900/40 text-center font-medium">
                            Please sign in with Google Workspace to send emails directly from the platform.
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Tab Content: Tasks */}
                {aiActionTab === 'tasks' && (
                  <div className="flex flex-col gap-3 animate-fadeIn">
                    <p className="text-xs text-slate-500 leading-relaxed">
                      AI will analyze the email details to extract spiritual tasks, public sharing ideas, or general day duties.
                    </p>

                    <button
                      onClick={handleExtractTasks}
                      disabled={isExtractingTasks || isFetchingEmailBody}
                      className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 text-white text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {isExtractingTasks ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          Extracting actionable items with Gemini...
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-3.5 h-3.5" />
                          Extract Actions & Scheduled Tasks
                        </>
                      )}
                    </button>

                    {extractedTasks.length > 0 && (
                      <div className="flex flex-col gap-2 mt-2 max-h-[250px] overflow-y-auto pr-1">
                        <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Extracted Tasks ({extractedTasks.length})</label>
                        
                        <div className="flex flex-col gap-2.5">
                          {extractedTasks.map((task, idx) => (
                            <div key={idx} className="bg-white dark:bg-slate-950 border border-slate-150 dark:border-slate-900 rounded-xl p-3 flex flex-col gap-2 shadow-sm relative group">
                              <div className="flex justify-between items-start gap-1">
                                <div className="flex flex-col gap-0.5 min-w-0">
                                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200">{task.title}</span>
                                  <span className="text-[10px] text-slate-400 leading-relaxed">{task.description}</span>
                                </div>
                                <span className="px-2 py-0.5 text-[9px] font-bold bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 rounded-md uppercase tracking-wider shrink-0 font-mono">
                                  {task.category}
                                </span>
                              </div>

                              <div className="flex items-center justify-between border-t border-slate-100 dark:border-slate-900 pt-2 gap-2 mt-1">
                                <span className="text-[10px] text-slate-500 font-medium flex items-center gap-1">
                                  <Calendar className="w-3 h-3 text-slate-400" />
                                  Due: {task.dueDate}
                                </span>
                                <button
                                  onClick={() => handleSaveTask(idx)}
                                  disabled={savingTaskIndices.includes(idx)}
                                  className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-bold rounded-lg flex items-center gap-1 shadow-sm transition-all cursor-pointer"
                                >
                                  {savingTaskIndices.includes(idx) ? (
                                    <Loader2 className="w-2.5 h-2.5 animate-spin" />
                                  ) : (
                                    <Plus className="w-2.5 h-2.5" />
                                  )}
                                  Save to Tasks
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Tab Content: Diary Reflection */}
                {aiActionTab === 'diary' && (
                  <div className="flex flex-col gap-3 animate-fadeIn">
                    <p className="text-xs text-slate-500 leading-relaxed">
                      AI will reflect on this conversation, extracting growth lessons, prayers, or lessons to save into your diary record.
                    </p>

                    <button
                      onClick={handleGenerateDiaryLog}
                      disabled={isLoggingDiary || isFetchingEmailBody}
                      className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 text-white text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {isLoggingDiary ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          Composing spiritual / personal reflection...
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-3.5 h-3.5" />
                          Compose AI Diary Reflection Log
                        </>
                      )}
                    </button>

                    {diaryTitle && (
                      <div className="flex flex-col gap-2.5 mt-2">
                        <div className="flex flex-col gap-1">
                          <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Diary Title</label>
                          <input
                            type="text"
                            value={diaryTitle}
                            onChange={(e) => setDiaryTitle(e.target.value)}
                            className="w-full p-2 border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-950 text-xs font-bold text-slate-700 dark:text-slate-300 outline-none"
                          />
                        </div>

                        <div className="flex flex-col gap-1">
                          <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Diary Category</label>
                          <select
                            value={diaryCategory}
                            onChange={(e) => setDiaryCategory(e.target.value)}
                            className="w-full p-2 border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-950 text-xs text-slate-700 dark:text-slate-300 outline-none"
                          >
                            <option value="Spiritual / Study">Spiritual / Study</option>
                            <option value="Build in Public">Build in Public</option>
                            <option value="Personal">Personal</option>
                            <option value="Work">Work</option>
                          </select>
                        </div>

                        <div className="flex flex-col gap-1">
                          <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Reflection Content (Markdown)</label>
                          <textarea
                            value={diaryContent}
                            onChange={(e) => setDiaryContent(e.target.value)}
                            className="w-full p-3 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-950 text-xs text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-1 focus:ring-indigo-500 font-sans leading-relaxed"
                            rows={6}
                          />
                        </div>

                        <button
                          onClick={handleSaveDiaryLog}
                          disabled={diarySaveSuccess}
                          className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-300 text-white text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          {diarySaveSuccess ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              Saved to Diary!
                            </>
                          ) : (
                            <>
                              <Plus className="w-3.5 h-3.5" />
                              Save Reflection to Diary Logs
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-3.5 h-full animate-fadeIn">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-900 pb-2">
                <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                  <Mail className="w-4 h-4 text-red-500" />
                  Recent Unread Email Messages
                </h3>
                <button 
                  onClick={fetchGmailMessages}
                  disabled={isFetchingEmails}
                  className="p-1 hover:bg-slate-100 dark:hover:bg-slate-900 rounded-md cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 text-slate-400 ${isFetchingEmails ? 'animate-spin' : ''}`} />
                </button>
              </div>

              {isFetchingEmails ? (
                <div className="flex-1 flex items-center justify-center py-10">
                  <Loader2 className="w-6 h-6 animate-spin text-indigo-500" />
                </div>
              ) : emails.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-10">No recent email messages found in inbox.</p>
              ) : (
                <div className="flex flex-col gap-2">
                  {emails.map(email => (
                    <div 
                      key={email.id} 
                      onClick={() => handleSelectEmail(email)}
                      className="p-3 border border-slate-150 dark:border-slate-900 rounded-xl bg-slate-50/50 dark:bg-slate-900/20 text-xs flex flex-col gap-1 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-900/40 hover:border-slate-300 dark:hover:border-slate-700 transition-all shadow-sm"
                    >
                      <div className="flex justify-between font-bold text-slate-700 dark:text-slate-200">
                        <span className="truncate max-w-[150px]">{email.from}</span>
                        <span className="text-slate-400 font-normal">{email.date}</span>
                      </div>
                      <span className="font-semibold text-slate-800 dark:text-slate-100 text-[13px] truncate">{email.subject}</span>
                      <p className="text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5 leading-relaxed">{email.snippet}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )
        )}

        {/* Drive Panel */}
        {activeSubTab === 'drive' && (
          selectedDriveFile ? (
            /* Multi-page Drive File Inspector screen! */
            <div className="flex flex-col gap-4 h-full animate-fadeIn">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-900 pb-3">
                <button
                  onClick={() => setSelectedDriveFile(null)}
                  className="px-3 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-900 rounded-xl transition-colors text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 flex items-center gap-1 text-xs font-semibold border border-slate-200 dark:border-slate-800 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back to Files
                </button>
                <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 bg-slate-50 dark:bg-slate-900 px-2 py-1 rounded-md">
                  File Inspector
                </span>
              </div>

              {/* File Info Header */}
              <div className="p-4 border border-slate-150 dark:border-slate-900 bg-slate-50/50 dark:bg-slate-900/10 rounded-2xl flex items-start gap-3">
                <span className="p-3 bg-blue-500/10 text-blue-500 rounded-xl">
                  <FileText className="w-5 h-5" />
                </span>
                <div className="flex flex-col min-w-0">
                  <span className="text-xs text-slate-400 font-bold uppercase tracking-wider">File Metadata</span>
                  <h3 className="text-sm font-black text-slate-800 dark:text-slate-100 truncate">{selectedDriveFile.name}</h3>
                  <div className="flex flex-wrap gap-x-3 gap-y-1 mt-1 text-[10px] text-slate-400 font-semibold">
                    <span>MimeType: <span className="font-mono text-indigo-500">{selectedDriveFile.mimeType.split('.').pop()}</span></span>
                    <span>Modified: <span className="font-mono">{new Date(selectedDriveFile.modifiedTime).toLocaleString()}</span></span>
                  </div>
                </div>
              </div>

              {/* Gemini Meta-Analysis Segment */}
              <div className="border border-blue-100 dark:border-blue-950/40 bg-blue-50/10 dark:bg-blue-950/5 rounded-3xl p-4 flex flex-col gap-3.5">
                <div className="flex items-center gap-2 border-b border-blue-100/50 dark:border-blue-950/20 pb-2.5">
                  <Sparkles className="w-4 h-4 text-blue-500" />
                  <span className="text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">Gemini File Intelligence</span>
                </div>

                {isAnalyzingDriveFile ? (
                  <div className="flex flex-col items-center justify-center py-10 gap-3">
                    <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
                    <span className="text-xs text-slate-400 font-bold animate-pulse">Gemini is performing meta-analysis on file contents...</span>
                  </div>
                ) : (
                  <div className="flex flex-col gap-4 animate-fadeIn">
                    {/* Summary Block */}
                    <div className="flex flex-col gap-1 bg-white dark:bg-slate-950 border border-slate-150 dark:border-slate-900 p-3 rounded-xl shadow-sm">
                      <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Inferred Relevance & Summary</span>
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed font-sans">{driveFileSummary}</p>
                    </div>

                    {/* Extracted Tasks Block */}
                    {driveFileTasks.length > 0 && (
                      <div className="flex flex-col gap-2">
                        <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Inferred Day Tasks ({driveFileTasks.length})</span>
                        <div className="flex flex-col gap-2">
                          {driveFileTasks.map((t, idx) => (
                            <div key={idx} className="bg-white dark:bg-slate-950 border border-slate-150 dark:border-slate-900 rounded-xl p-3 flex flex-col gap-2 shadow-sm">
                              <div className="flex justify-between items-start gap-2">
                                <div className="flex flex-col gap-0.5 min-w-0">
                                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200">{t.title}</span>
                                  <p className="text-[10px] text-slate-400 leading-relaxed">{t.description}</p>
                                </div>
                                <span className="px-2 py-0.5 text-[9px] font-bold bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 rounded-md uppercase tracking-wider font-mono">
                                  {t.category}
                                </span>
                              </div>
                              <div className="flex justify-between items-center border-t border-slate-100 dark:border-slate-900 pt-2 mt-0.5">
                                <span className="text-[10px] text-slate-400 font-semibold font-mono flex items-center gap-1">
                                  <Calendar className="w-3 h-3 text-slate-400" />
                                  Due: {t.dueDate}
                                </span>
                                <button
                                  onClick={() => handleSaveDriveFileTask(idx)}
                                  disabled={driveFileSavedTasksIndices.includes(idx)}
                                  className="px-2 py-1 bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-bold rounded-lg flex items-center gap-1 cursor-pointer"
                                >
                                  {driveFileSavedTasksIndices.includes(idx) ? (
                                    <Loader2 className="w-2.5 h-2.5 animate-spin" />
                                  ) : (
                                    <Plus className="w-2.5 h-2.5" />
                                  )}
                                  Save to Tasks
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Reflection Block */}
                    {driveFileReflection && (
                      <div className="flex flex-col gap-2 bg-white dark:bg-slate-950 border border-slate-150 dark:border-slate-900 p-3 rounded-xl shadow-sm">
                        <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-900 pb-2 mb-2">
                          <div className="flex flex-col gap-0.5">
                            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">AI Growth Reflection Entry</span>
                            <span className="text-xs font-bold text-slate-800 dark:text-slate-200">{driveFileReflection.title}</span>
                          </div>
                          <span className="px-2 py-0.5 text-[9px] font-bold bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 rounded-md uppercase tracking-wider">
                            {driveFileReflection.category}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 font-sans whitespace-pre-wrap leading-relaxed max-h-[150px] overflow-y-auto pr-1">
                          {driveFileReflection.content}
                        </p>
                        <button
                          onClick={handleSaveDriveFileDiary}
                          disabled={driveFileSaveDiarySuccess}
                          className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg mt-2 flex items-center justify-center gap-1 cursor-pointer"
                        >
                          {driveFileSaveDiarySuccess ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              Reflection Saved successfully!
                            </>
                          ) : (
                            <>
                              <Plus className="w-3.5 h-3.5" />
                              Log Reflection to Diary Journal Notes
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-3.5 h-full animate-fadeIn">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-900 pb-2">
                <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                  <HardDrive className="w-4 h-4 text-blue-500" />
                  Google Drive Storage Browser
                </h3>
                <button 
                  onClick={fetchDriveFiles}
                  disabled={isFetchingDrive}
                  className="p-1 hover:bg-slate-100 dark:hover:bg-slate-900 rounded-md cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 text-slate-400 ${isFetchingDrive ? 'animate-spin' : ''}`} />
                </button>
              </div>

              <p className="text-[11px] text-slate-400">
                Click any file row below to inspect meta-details, query with Gemini AI, and convert documents into day actions!
              </p>

              {isFetchingDrive ? (
                <div className="flex-1 flex items-center justify-center py-10">
                  <Loader2 className="w-6 h-6 animate-spin text-indigo-500" />
                </div>
              ) : driveFiles.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-10">No files found on Google Drive folder.</p>
              ) : (
                <div className="flex flex-col gap-2">
                  {driveFiles.map(file => (
                    <div 
                      key={file.id} 
                      onClick={() => handleSelectDriveFile(file)}
                      className="p-3 border border-slate-150 dark:border-slate-900 rounded-xl flex items-center justify-between text-xs hover:bg-slate-50 dark:hover:bg-slate-900/40 cursor-pointer hover:border-slate-300 dark:hover:border-slate-700 shadow-sm transition-all"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <FileText className="w-4 h-4 text-blue-500 shrink-0" />
                        <div className="flex flex-col min-w-0">
                          <span className="font-bold text-slate-700 dark:text-slate-300 truncate">{file.name}</span>
                          <span className="text-[10px] text-slate-400 uppercase font-mono">{file.mimeType.split('.').pop()}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[10px] text-slate-400 font-mono">{new Date(file.modifiedTime).toLocaleDateString()}</span>
                        <ChevronRight className="w-3.5 h-3.5 text-slate-300" />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )
        )}

        {/* Contacts Panel */}
        {activeSubTab === 'contacts' && (
          selectedContact ? (
            /* Multi-page Contact Connection Inspector page! */
            <div className="flex flex-col gap-4 h-full animate-fadeIn">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-900 pb-3">
                <button
                  onClick={() => setSelectedContact(null)}
                  className="px-3 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-900 rounded-xl transition-colors text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 flex items-center gap-1 text-xs font-semibold border border-slate-200 dark:border-slate-800 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back to Directory
                </button>
                <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 bg-slate-50 dark:bg-slate-900 px-2 py-1 rounded-md">
                  Contact Inspector
                </span>
              </div>

              {/* Contact Information Card */}
              <div className="p-4 border border-slate-150 dark:border-slate-900 bg-slate-50/50 dark:bg-slate-900/10 rounded-2xl flex items-center gap-3">
                <span className="w-12 h-12 bg-indigo-500/10 text-indigo-500 rounded-full flex items-center justify-center font-extrabold text-lg border border-indigo-200 dark:border-indigo-900/50">
                  {selectedContact.name.substring(0, 2).toUpperCase()}
                </span>
                <div className="flex flex-col min-w-0">
                  <span className="text-[9px] bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 font-bold uppercase tracking-wider px-2 py-0.5 rounded-md self-start mb-0.5">Contact Card</span>
                  <h3 className="text-sm font-black text-slate-800 dark:text-slate-100">{selectedContact.name}</h3>
                  <div className="flex flex-col gap-0.5 text-[11px] text-slate-400 font-semibold mt-0.5">
                    <span>Email: <span className="text-slate-600 dark:text-slate-300 font-mono">{selectedContact.email}</span></span>
                    <span>Phone: <span className="text-slate-500 font-mono">{selectedContact.phone}</span></span>
                  </div>
                </div>
              </div>

              {/* Contact Actions Area */}
              <div className="flex flex-col gap-3">
                {selectedContact.email !== 'No Email' ? (
                  <div className="border border-indigo-100 dark:border-indigo-950/40 bg-indigo-50/10 dark:bg-indigo-950/5 rounded-3xl p-4 flex flex-col gap-3">
                    <div className="flex items-center gap-2 border-b border-indigo-100/50 dark:border-indigo-950/30 pb-2 mb-1">
                      <MessageSquare className="w-4 h-4 text-indigo-500" />
                      <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">AI Connection Drafter</span>
                    </div>

                    <p className="text-xs text-slate-500 leading-relaxed font-sans">
                      Gemini will craft a highly personalized greeting or encouragement draft directed to {selectedContact.name}, contextualized by your active tasks and note reflections.
                    </p>

                    <button
                      onClick={() => handleSelectContact(selectedContact)}
                      disabled={isGeneratingContactDraft}
                      className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1 cursor-pointer"
                    >
                      {isGeneratingContactDraft ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          Drafting personalized touch via Gemini...
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-3.5 h-3.5" />
                          Generate Custom Encouragement Draft
                        </>
                      )}
                    </button>

                    {contactDraftMessage && (
                      <div className="flex flex-col gap-2 mt-2 animate-fadeIn">
                        <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Drafted Message (Editable)</label>
                        <textarea
                          value={contactDraftMessage}
                          onChange={(e) => setContactDraftMessage(e.target.value)}
                          className="w-full p-3 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-950 text-xs text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-1 focus:ring-indigo-500 leading-relaxed font-sans"
                          rows={5}
                        />

                        {token ? (
                          <button
                            onClick={handleSendContactDraft}
                            disabled={isGeneratingContactDraft}
                            className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-300 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1 cursor-pointer"
                          >
                            {contactDraftSendSuccess ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                Greeting dispatched successfully!
                              </>
                            ) : (
                              <>
                                <Send className="w-3.5 h-3.5" />
                                Approve and Send via Gmail Account
                              </>
                            )}
                          </button>
                        ) : (
                          <div className="text-[10px] text-amber-600 text-center bg-amber-50 dark:bg-amber-950/25 p-2 rounded-lg font-bold border border-amber-100">
                            Please login with Google Workspace to dispatch emails.
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-xs text-amber-600 bg-amber-50 dark:bg-amber-950/20 p-3 rounded-xl border border-amber-100 text-center font-bold">
                    This contact has no email address. Direct AI correspondence draft is unavailable.
                  </div>
                )}

                {/* Direct report composer anchor shortcut */}
                {selectedContact.email !== 'No Email' && (
                  <button
                    onClick={() => {
                      setComposerTo(selectedContact.email || '');
                      setActiveSubTab('summary');
                      // If on mobile, open panel view and step 1
                      setMobileView('panel');
                      setComposerStep(1);
                      setSelectedContact(null);
                    }}
                    className="w-full py-2.5 bg-slate-50 hover:bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold rounded-xl flex items-center justify-center gap-1 cursor-pointer transition-colors"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                    Target Executive Daily Report to {selectedContact.name}
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-3.5 h-full animate-fadeIn">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-900 pb-2">
                <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                  <Users className="w-4 h-4 text-indigo-500" />
                  Google Contacts Connections
                </h3>
                <button 
                  onClick={fetchGoogleContacts}
                  disabled={isFetchingContacts}
                  className="p-1 hover:bg-slate-100 dark:hover:bg-slate-900 rounded-md cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 text-slate-400 ${isFetchingContacts ? 'animate-spin' : ''}`} />
                </button>
              </div>

              <p className="text-[11px] text-slate-400 font-semibold leading-relaxed">
                Click on any synced Google contact to open their multi-page connection details screen. Draft custom touchpoints or address reports instantly!
              </p>

              {isFetchingContacts ? (
                <div className="flex-1 flex items-center justify-center py-10">
                  <Loader2 className="w-6 h-6 animate-spin text-indigo-500" />
                </div>
              ) : contacts.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-10">No contacts synced from your Google account.</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {contacts.map(c => (
                    <div 
                      key={c.resourceName}
                      onClick={() => handleSelectContact(c)}
                      className="p-3 border border-slate-150 dark:border-slate-900 rounded-xl text-xs hover:bg-slate-50 dark:hover:bg-slate-900/40 cursor-pointer flex items-center justify-between shadow-sm hover:border-slate-300 dark:hover:border-slate-700 transition-all"
                    >
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <span className="font-bold text-slate-800 dark:text-slate-200 truncate">{c.name}</span>
                        <span className="text-[10px] text-slate-500 truncate">{c.email}</span>
                      </div>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )
        )}

        {/* Day Report / Email Summary Panel (Fully optimized multipage wizard for mobile, standard form for desktop) */}
        {activeSubTab === 'summary' && (
          <form onSubmit={handleSendEmail} className="flex flex-col gap-3 h-full animate-fadeIn">
            {/* Header Area */}
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-900 pb-2">
              <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-500" />
                Executive Daily Summary Composer
              </h3>
              
              <button
                type="button"
                onClick={generateDailySummary}
                className="text-[10px] text-indigo-600 hover:underline font-bold cursor-pointer"
              >
                Regenerate Report
              </button>
            </div>

            <p className="text-[10px] text-slate-400">
              Compose and send a formatted markdown productivity digest of your active tasks and note records to yourself or any stakeholder via Gmail!
            </p>

            {/* RESPONSIVE LAYOUT FOR MOBILE (MULTISTEP WIZARD) */}
            <div className="block md:hidden flex-1 flex flex-col gap-3">
              {/* Wizard Progress Steps Indicator */}
              <div className="flex items-center justify-between bg-slate-50 dark:bg-slate-900/40 p-2.5 rounded-xl border border-slate-100 dark:border-slate-900 text-[10px] font-bold text-slate-500">
                <span className={composerStep === 1 ? 'text-indigo-600' : ''}>1. Recipient</span>
                <ChevronRight className="w-3 h-3 text-slate-300" />
                <span className={composerStep === 2 ? 'text-indigo-600' : ''}>2. Report Body</span>
                <ChevronRight className="w-3 h-3 text-slate-300" />
                <span className={composerStep === 3 ? 'text-indigo-600' : ''}>3. Dispatch</span>
              </div>

              {/* Step 1: Destination Detail Page */}
              {composerStep === 1 && (
                <div className="flex flex-col gap-2.5 animate-fadeIn flex-1">
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] text-slate-400 font-bold uppercase">To (Recipient Email Address)</label>
                    <input
                      type="email"
                      value={composerTo}
                      onChange={(e) => setComposerTo(e.target.value)}
                      placeholder="name@example.com"
                      className="bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 text-xs rounded-lg p-2.5 text-slate-800 dark:text-slate-100 placeholder-slate-400 outline-none"
                      required
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] text-slate-400 font-bold uppercase">Subject Line</label>
                    <input
                      type="text"
                      value={composerSubject}
                      onChange={(e) => setComposerSubject(e.target.value)}
                      className="bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 text-xs rounded-lg p-2.5 text-slate-800 dark:text-slate-100 placeholder-slate-400 outline-none"
                      required
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => setComposerStep(2)}
                    className="w-full mt-3 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg flex items-center justify-center gap-1 cursor-pointer"
                  >
                    Continue to Preview Body
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Step 2: Content Body Detail Page */}
              {composerStep === 2 && (
                <div className="flex flex-col gap-2 animate-fadeIn flex-1">
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] text-slate-400 font-bold uppercase">Summary Message Body (Editable)</label>
                    <textarea
                      value={composerBody}
                      onChange={(e) => setComposerBody(e.target.value)}
                      className="bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 text-xs rounded-lg p-2.5 text-slate-700 dark:text-slate-300 placeholder-slate-400 outline-none font-sans h-60 resize-none leading-relaxed"
                      required
                    />
                  </div>

                  <div className="flex gap-2 mt-2">
                    <button
                      type="button"
                      onClick={() => setComposerStep(1)}
                      className="flex-1 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg text-center cursor-pointer"
                    >
                      Back to Recipient
                    </button>
                    <button
                      type="button"
                      onClick={() => setComposerStep(3)}
                      className="flex-1 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg text-center flex items-center justify-center gap-1 cursor-pointer"
                    >
                      Confirm Details
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {/* Step 3: Confirmation and Dispatch Detail Page */}
              {composerStep === 3 && (
                <div className="flex flex-col gap-3 animate-fadeIn flex-1 justify-center py-4">
                  <div className="p-4 bg-slate-50/50 dark:bg-slate-900/20 border border-slate-200 dark:border-slate-800 rounded-2xl flex flex-col gap-2.5 text-xs text-slate-600 dark:text-slate-300">
                    <span className="text-[10px] uppercase tracking-wider font-bold text-slate-400 text-center border-b border-slate-100 dark:border-slate-900 pb-2 mb-1">Dispatch Summary Details</span>
                    <p><strong className="text-slate-800 dark:text-slate-100">Recipient:</strong> {composerTo || '(Not Specified)'}</p>
                    <p><strong className="text-slate-800 dark:text-slate-100">Subject:</strong> {composerSubject}</p>
                    <p><strong className="text-slate-800 dark:text-slate-100">Character count:</strong> {composerBody.length} characters</p>
                  </div>

                  <div className="flex gap-2 mt-4">
                    <button
                      type="button"
                      onClick={() => setComposerStep(2)}
                      className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg text-center cursor-pointer"
                    >
                      Edit Content
                    </button>
                    <button
                      type="submit"
                      disabled={isSendingEmail}
                      className="flex-1 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold py-2.5 rounded-lg shadow flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {isSendingEmail ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : emailSendSuccess ? (
                        <Check className="w-4 h-4" />
                      ) : (
                        <Send className="w-3.5 h-3.5" />
                      )}
                      {emailSendSuccess ? 'Dispatched!' : 'Send via Gmail'}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* RESPONSIVE LAYOUT FOR DESKTOP (STANDARD ONE-PAGE VIEW) */}
            <div className="hidden md:flex flex-col gap-2 mt-1">
              <div className="flex flex-col gap-1">
                <label className="text-[10px] text-slate-400 font-bold uppercase">To (Recipient Email Address)</label>
                <input
                  type="email"
                  value={composerTo}
                  onChange={(e) => setComposerTo(e.target.value)}
                  placeholder="name@example.com"
                  className="bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 text-xs rounded-lg p-2 text-slate-800 dark:text-slate-100 placeholder-slate-400 outline-none"
                  required
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[10px] text-slate-400 font-bold uppercase">Subject Line</label>
                <input
                  type="text"
                  value={composerSubject}
                  onChange={(e) => setComposerSubject(e.target.value)}
                  className="bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 text-xs rounded-lg p-2 text-slate-800 dark:text-slate-100 placeholder-slate-400 outline-none"
                  required
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[10px] text-slate-400 font-bold uppercase">Summary Message Body</label>
                <textarea
                  value={composerBody}
                  onChange={(e) => setComposerBody(e.target.value)}
                  className="bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 text-xs rounded-lg p-2.5 text-slate-700 dark:text-slate-300 placeholder-slate-400 outline-none font-sans h-48 resize-none leading-relaxed"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={isSendingEmail}
                className="w-full bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white text-xs font-semibold py-2.5 rounded-lg shadow transition-transform flex items-center justify-center gap-1.5 disabled:opacity-50 mt-1 cursor-pointer"
              >
                {isSendingEmail ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : emailSendSuccess ? (
                  <Check className="w-4 h-4" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                {emailSendSuccess ? 'Email Dispatched successfully!' : 'Email Summary via Gmail'}
              </button>
            </div>
          </form>
        )}

      </div>
    </div>
  );
}
