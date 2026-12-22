export type NoteFolder = 'Work' | 'Research' | 'Ideas' | 'Personal';

export type NavView = 'all' | 'tasks' | 'trash' | 'settings' | NoteFolder;

export type EditorMode = 'write' | 'split' | 'preview';

export type ThemeMode = 'system' | 'light' | 'dark';

export interface NoteItem {
  id: string;
  title: string;
  body: string;
  folder: NoteFolder;
  pinned: boolean;
  updatedAt: number;
  createdAt?: number;
  trashedAt?: number | null;
  kind?: 'note' | 'daily';
}

export interface TaskEntry {
  noteId: string;
  noteTitle: string;
  folder: NoteFolder;
  lineIndex: number;
  done: boolean;
  text: string;
}

export interface NoteStats {
  words: number;
  chars: number;
  readMinutes: number;
  openTasks: number;
  doneTasks: number;
}

export interface NoteTemplate {
  id: string;
  category: 'General' | 'Specific';
  label: string;
  folder: NoteFolder;
  title: string;
  body: string;
}
