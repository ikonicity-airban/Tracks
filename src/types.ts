export interface Note {
  id: string;
  userId: string;
  title: string;
  content: string;
  category: string;
  createdAt: number;
  updatedAt: number;
}

export interface Task {
  id: string;
  userId: string;
  title: string;
  completed: boolean;
  dueDate: string;
  createdAt: number;
  googleTaskId?: string; // Reference to Google Task ID if synced
  category?: string;     // Category for tracking activities (e.g. Spiritual, Build in Public, Follow-ups)
}

export interface LocationReminder {
  id: string;
  userId: string;
  title: string;
  latitude: number;
  longitude: number;
  radius: number; // in meters
  address?: string;
  createdAt: number;
  triggered: boolean;
}

export interface ProjectCategory {
  name: string;
  count: number;
  color: string;
}

export interface GoogleCalendarEvent {
  id: string;
  summary: string;
  description?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
  location?: string;
}

export interface GoogleTask {
  id: string;
  title: string;
  notes?: string;
  status: 'needsAction' | 'completed';
  due?: string;
}

export interface GoogleContact {
  resourceName: string;
  name?: string;
  email?: string;
  phone?: string;
}

export interface GmailMessage {
  id: string;
  threadId: string;
  snippet?: string;
  subject?: string;
  from?: string;
  date?: string;
}
