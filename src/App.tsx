import React, { useEffect, useMemo, useRef, useState } from 'react';
import { NoteCard } from './components/NoteCard';
import {
  DEFAULT_NOTES,
  FOLDERS,
  exportNotesAsMarkdown,
  filterAndSortNotes,
  parseImportedNotes,
} from './lib/notesUtils';
import type { NoteFolder, NoteItem } from './types';

const STORAGE_KEY = 'folio.notes.v2';
const MAX_IMPORT_BYTES = 2 * 1024 * 1024;

function loadInitialNotes(): NoteItem[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_NOTES;
    return parseImportedNotes(raw);
  } catch {
    return DEFAULT_NOTES;
  }
}

function downloadFile(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function App() {
  const [notes, setNotes] = useState<NoteItem[]>(loadInitialNotes);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [folder, setFolder] = useState<NoteFolder>('Ideas');
  const [activeFolder, setActiveFolder] = useState<NoteFolder | 'All'>('All');
  const [query, setQuery] = useState('');
  const [preview, setPreview] = useState(true);
  const [deletedNote, setDeletedNote] = useState<NoteItem | null>(null);
  const [error, setError] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
    } catch {
      // Ignore quota errors cleanly
    }
  }, [notes]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const visibleNotes = useMemo(
    () => filterAndSortNotes(notes, query, activeFolder),
    [notes, query, activeFolder],
  );

  function addNote(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() && !body.trim()) return;
    const next: NoteItem = {
      id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title: title.trim() || 'Untitled',
      body,
      folder,
      pinned: false,
      updatedAt: Date.now(),
    };
    setNotes((prev) => [next, ...prev]);
    setTitle('');
    setBody('');
    setError('');
  }

  function deleteNote(id: string) {
    const target = notes.find((n) => n.id === id) ?? null;
    setDeletedNote(target);
    setNotes((prev) => prev.filter((n) => n.id !== id));
  }

  function undoDelete() {
    if (!deletedNote) return;
    setNotes((prev) => [deletedNote, ...prev]);
    setDeletedNote(null);
  }

  function togglePin(id: string) {
    setNotes((prev) =>
      prev.map((n) => (n.id === id ? { ...n, pinned: !n.pinned, updatedAt: Date.now() } : n)),
    );
  }

  function updateNote(id: string, patch: Pick<NoteItem, 'title' | 'body' | 'folder'>) {
    setNotes((prev) =>
      prev.map((n) => (n.id === id ? { ...n, ...patch, updatedAt: Date.now() } : n)),
    );
  }

  async function handleImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) {
      setError('Import file must be 2 MB or smaller.');
      return;
    }
    try {
      const imported = parseImportedNotes(await file.text());
      setNotes((prev) => {
        const ids = new Set(prev.map((n) => n.id));
        return [...imported.filter((n) => !ids.has(n.id)), ...prev];
      });
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid JSON file.');
    }
  }

  return (
    <div className="shell">
      <header className="header">
        <div>
          <p className="eyebrow">LOCAL-FIRST WORKSPACE</p>
          <h1>Folio Notes</h1>
        </div>
        <div className="header-actions">
          <button type="button" className="btn" onClick={() => setPreview((v) => !v)}>
            {preview ? 'Raw Text' : 'Markdown View'}
          </button>
          <label className="btn">
            Import JSON
            <input type="file" accept="application/json" hidden onChange={handleImport} />
          </label>
          <button
            type="button"
            className="btn"
            onClick={() => downloadFile('folio-notes.md', exportNotesAsMarkdown(visibleNotes), 'text/markdown')}
          >
            Export MD
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => downloadFile('folio-notes.json', JSON.stringify(visibleNotes, null, 2), 'application/json')}
          >
            Export JSON
          </button>
        </div>
      </header>

      <div className="toolbar">
        <div className="folders">
          {(['All', ...FOLDERS] as const).map((f) => (
            <button
              key={f}
              type="button"
              className={`pill${activeFolder === f ? ' active' : ''}`}
              onClick={() => setActiveFolder(f)}
            >
              {f}
            </button>
          ))}
        </div>
        <input
          ref={searchRef}
          type="search"
          className="search"
          placeholder="Search notes (Ctrl+K)..."
          aria-label="Search notes"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {deletedNote && (
        <div className="undo-bar" role="status">
          <span>Removed "{deletedNote.title}".</span>
          <button type="button" className="btn-link" onClick={undoDelete}>Undo</button>
        </div>
      )}

      {error && <p className="error" role="alert">{error}</p>}

      <form onSubmit={addNote} className="composer">
        <div className="composer-top">
          <input
            type="text"
            placeholder="Note title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <select value={folder} onChange={(e) => setFolder(e.target.value as NoteFolder)}>
            {FOLDERS.map((f) => (
              <option key={f} value={f}>{f}</option>
            ))}
          </select>
        </div>
        <textarea
          rows={3}
          placeholder="Write using plain text, ## headings, - bullets, **bold**, or `code`..."
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
        <button type="submit" className="btn btn-primary">Add Note</button>
      </form>

      {visibleNotes.length === 0 ? (
        <p className="empty">No matching notes in this folder.</p>
      ) : (
        <section className="notes-grid" aria-label="Notes list">
          {visibleNotes.map((note) => (
            <NoteCard
              key={note.id}
              note={note}
              preview={preview}
              onTogglePin={togglePin}
              onDelete={deleteNote}
              onUpdate={updateNote}
            />
          ))}
        </section>
      )}

      <footer className="footer">
        <p>Copyright © {new Date().getFullYear()} · Stored locally in your browser</p>
      </footer>
    </div>
  );
}
