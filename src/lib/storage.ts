import type { NoteItem } from '../types';
import {
  DEFAULT_NOTES,
  exportSingleNoteMarkdown,
  parseImportedNotes,
  parseMarkdownImport,
  slugify,
} from './notesUtils';

const DB_NAME = 'folio-notes-db';
const DB_VERSION = 1;
const NOTES_STORE = 'notes';
const META_STORE = 'meta';
const FOLDER_KEY = 'localFolderHandle';
const LEGACY_STORAGE_KEY = 'folio.notes.v2';

type PermissionStateLike = 'granted' | 'denied' | 'prompt';

interface DirectoryHandleLike {
  name: string;
  queryPermission?: (opts: { mode: 'read' | 'readwrite' }) => Promise<PermissionStateLike>;
  requestPermission?: (opts: { mode: 'read' | 'readwrite' }) => Promise<PermissionStateLike>;
  entries: () => AsyncIterableIterator<[string, { kind: 'file' | 'directory'; getFile?: () => Promise<File> }]>;
  getFileHandle: (
    name: string,
    opts?: { create?: boolean },
  ) => Promise<{
    createWritable: () => Promise<{ write: (data: string) => Promise<void>; close: () => Promise<void> }>;
  }>;
}

export type LocalFolderHandle = DirectoryHandleLike;

export function isFileSystemAccessSupported(): boolean {
  return typeof window !== 'undefined' && 'showDirectoryPicker' in window;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(NOTES_STORE)) {
        db.createObjectStore(NOTES_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(META_STORE)) {
        db.createObjectStore(META_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Could not open IndexedDB.'));
  });
}

export async function loadNotesFromStorage(): Promise<{ notes: NoteItem[]; engine: 'indexeddb' | 'localstorage' }> {
  if (typeof indexedDB !== 'undefined') {
    try {
      const db = await openDatabase();
      const stored = await new Promise<NoteItem[]>((resolve, reject) => {
        const tx = db.transaction(NOTES_STORE, 'readonly');
        const req = tx.objectStore(NOTES_STORE).getAll();
        req.onsuccess = () => resolve((req.result as NoteItem[]) ?? []);
        req.onerror = () => reject(req.error);
      });
      if (stored.length > 0) {
        return { notes: stored, engine: 'indexeddb' };
      }

      // One-time seamless migration from legacy localStorage key
      let migrated: NoteItem[] | null = null;
      try {
        const raw = window.localStorage.getItem(LEGACY_STORAGE_KEY);
        if (raw) migrated = parseImportedNotes(raw);
      } catch {
        migrated = null;
      }
      const initial = migrated && migrated.length > 0 ? migrated : DEFAULT_NOTES;
      await saveNotesToStorage(initial);
      return { notes: initial, engine: 'indexeddb' };
    } catch {
      // Fall through cleanly to localStorage fallback
    }
  }

  try {
    const raw = window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (raw) return { notes: parseImportedNotes(raw), engine: 'localstorage' };
  } catch {
    // Ignore storage read failure
  }
  return { notes: DEFAULT_NOTES, engine: 'localstorage' };
}

export async function saveNotesToStorage(notes: readonly NoteItem[]): Promise<'indexeddb' | 'localstorage'> {
  if (typeof indexedDB !== 'undefined') {
    try {
      const db = await openDatabase();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(NOTES_STORE, 'readwrite');
        const store = tx.objectStore(NOTES_STORE);
        store.clear();
        for (const note of notes) store.put(note);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      return 'indexeddb';
    } catch {
      // Fall back to localStorage
    }
  }
  window.localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify(notes));
  return 'localstorage';
}

export async function getSavedFolderHandle(): Promise<LocalFolderHandle | null> {
  if (typeof indexedDB === 'undefined') return null;
  try {
    const db = await openDatabase();
    return await new Promise<LocalFolderHandle | null>((resolve) => {
      const tx = db.transaction(META_STORE, 'readonly');
      const req = tx.objectStore(META_STORE).get(FOLDER_KEY);
      req.onsuccess = () => resolve((req.result as LocalFolderHandle | undefined) ?? null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function saveFolderHandle(handle: LocalFolderHandle | null): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(META_STORE, 'readwrite');
      const store = tx.objectStore(META_STORE);
      if (handle) store.put(handle, FOLDER_KEY);
      else store.delete(FOLDER_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Non-fatal
  }
}

export async function pickLocalFolder(): Promise<LocalFolderHandle> {
  const picker = (window as unknown as {
    showDirectoryPicker?: (opts: { mode: 'readwrite' }) => Promise<DirectoryHandleLike>;
  }).showDirectoryPicker;
  if (!picker) {
    throw new Error('Your browser does not support direct folder access. Use Chrome or Edge, or use .md/.json import & export.');
  }
  const handle = await picker({ mode: 'readwrite' });
  await saveFolderHandle(handle);
  return handle;
}

export async function ensureFolderPermission(
  handle: LocalFolderHandle,
  interactive = true,
): Promise<boolean> {
  if (!handle.queryPermission) return true;
  const current = await handle.queryPermission({ mode: 'readwrite' });
  if (current === 'granted') return true;
  if (!interactive || !handle.requestPermission) return false;
  return (await handle.requestPermission({ mode: 'readwrite' })) === 'granted';
}

export async function writeNotesToFolder(
  handle: LocalFolderHandle,
  notes: readonly NoteItem[],
): Promise<number> {
  const ok = await ensureFolderPermission(handle, true);
  if (!ok) throw new Error('Folder write permission was denied.');

  const usedNames = new Set<string>();
  let written = 0;
  for (const note of notes) {
    if (note.trashedAt) continue;
    let filename = `${slugify(note.title)}.md`;
    let suffix = 2;
    while (usedNames.has(filename)) {
      filename = `${slugify(note.title)}-${suffix++}.md`;
    }
    usedNames.add(filename);

    const fileHandle = await handle.getFileHandle(filename, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(exportSingleNoteMarkdown(note));
    await writable.close();
    written += 1;
  }
  return written;
}

export async function readNotesFromFolder(handle: LocalFolderHandle): Promise<NoteItem[]> {
  const ok = await ensureFolderPermission(handle, true);
  if (!ok) throw new Error('Folder read permission was denied.');

  const loaded: NoteItem[] = [];
  for await (const [name, entry] of handle.entries()) {
    if (entry.kind !== 'file' || !/\.(md|markdown|txt)$/i.test(name) || !entry.getFile) continue;
    const file = await entry.getFile();
    if (file.size > 2 * 1024 * 1024) continue;
    const text = await file.text();
    const note = parseMarkdownImport(name, text);
    loaded.push({
      ...note,
      id: `disk-${slugify(name)}`,
      updatedAt: file.lastModified || Date.now(),
    });
  }
  return loaded;
}
