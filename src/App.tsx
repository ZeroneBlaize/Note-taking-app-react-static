import { useCallback, useEffect, useMemo, useState } from 'react';
import { AuthGate } from './components/AuthGate';
import { CommandPalette } from './components/CommandPalette';
import { NoteEditor } from './components/NoteEditor';
import { SettingsView } from './components/SettingsView';
import { Sidebar } from './components/Sidebar';
import { SyncDialog } from './components/SyncDialog';
import { TaskInbox } from './components/TaskInbox';
import { TrashView } from './components/TrashView';
import { mergeNotes } from './lib/gistSync';
import {
  clearActiveSession,
  loadActiveSession,
  type AuthSession,
} from './lib/localAuth';
import {
  DEFAULT_NOTES,
  FOLDERS,
  MAX_IMPORT_BYTES,
  collectAllTags,
  computeBacklinks,
  computeNoteStats,
  exportNotesAsMarkdown,
  exportSingleNoteMarkdown,
  extractTasks,
  filterAndSortNotes,
  findNoteByTitle,
  formatDailyTemplate,
  formatRelativeTime,
  getDailyNoteDate,
  parseImportedNotes,
  parseMarkdownImport,
  slugify,
  toggleTaskLine,
} from './lib/notesUtils';
import {
  getSavedFolderHandle,
  loadNotesFromStorage,
  pickLocalFolder,
  readNotesFromFolder,
  saveFolderHandle,
  saveNotesToStorage,
  writeNotesToFolder,
  type LocalFolderHandle,
} from './lib/storage';
import type { EditorMode, NavView, NoteFolder, NoteItem, NoteTemplate, ThemeMode } from './types';

import {
  PALETTE_KEY,
  THEME_KEY,
  isPaletteId,
  loadPalette,
  loadTheme,
  saveAndApplyPalette,
  saveAndApplyTheme,
  type PaletteId,
} from './lib/theme';

const STORAGE_KEY = 'folio.notes.v2';
const EDITOR_MODE_KEY = 'folio.editorMode.v1';

function loadInitialNotes(): NoteItem[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_NOTES;
    return parseImportedNotes(raw);
  } catch {
    return DEFAULT_NOTES;
  }
}

function loadEditorMode(): EditorMode {
  try {
    const val = window.localStorage.getItem(EDITOR_MODE_KEY);
    return val === 'write' || val === 'split' || val === 'preview' ? val : 'split';
  } catch {
    return 'split';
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

function snippetOf(body: string): string {
  const plain = body
    .replace(/```[\s\S]*?```/g, ' [code] ')
    .replace(/\[\[([^\]|\n]+)\|([^\]\n]+)\]\]/g, '$2')
    .replace(/\[\[([^\]\n]+)\]\]/g, '$1')
    .replace(/^#+\s*/gm, '')
    .replace(/^[-*]\s+\[[ xX]\]\s*/gm, '')
    .replace(/[#>*_`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return plain.slice(0, 96) || 'Empty note';
}

export default function App() {
  const [session, setSession] = useState<AuthSession | null>(loadActiveSession);
  const [notes, setNotes] = useState<NoteItem[]>(loadInitialNotes);
  const [hydrated, setHydrated] = useState(false);
  const [storageEngine, setStorageEngine] = useState<'indexeddb' | 'localstorage'>('localstorage');
  const [folderHandle, setFolderHandle] = useState<LocalFolderHandle | null>(null);
  const [syncOpen, setSyncOpen] = useState(false);
  const [activeView, setActiveView] = useState<NavView>('all');
  const [activeTag, setActiveTag] = useState('');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(() => {
    const initial = loadInitialNotes();
    return initial.find((n) => !n.trashedAt)?.id ?? null;
  });
  const [editorMode, setEditorMode] = useState<EditorMode>(loadEditorMode);
  const [theme, setTheme] = useState<ThemeMode>(loadTheme);
  const [palette, setPalette] = useState<PaletteId>(loadPalette);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [mobileEditorOpen, setMobileEditorOpen] = useState(false);
  const [toast, setToast] = useState<{ text: string; undoId?: string } | null>(null);
  const [error, setError] = useState('');

  // Hydrate from IndexedDB (migrating legacy localStorage automatically) + restore saved folder handle
  useEffect(() => {
    let active = true;
    void (async () => {
      const [{ notes: loaded, engine }, savedHandle] = await Promise.all([
        loadNotesFromStorage(),
        getSavedFolderHandle(),
      ]);
      if (!active) return;
      setNotes(loaded);
      setStorageEngine(engine);
      setFolderHandle(savedHandle);
      setSelectedId((prev) =>
        prev && loaded.some((n) => !n.trashedAt && n.id === prev)
          ? prev
          : (loaded.find((n) => !n.trashedAt)?.id ?? null),
      );
      setHydrated(true);
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const timer = window.setTimeout(() => {
      void saveNotesToStorage(notes)
        .then((eng) => setStorageEngine(eng))
        .catch(() => {
          setError('Could not save notes locally (storage full). Export a backup.');
        });
    }, 180);
    return () => window.clearTimeout(timer);
  }, [notes, hydrated]);

  useEffect(() => {
    saveAndApplyTheme(theme);
  }, [theme]);

  useEffect(() => {
    saveAndApplyPalette(palette);
  }, [palette]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === THEME_KEY) {
        const next = e.newValue === 'light' || e.newValue === 'dark' ? e.newValue : 'system';
        setTheme(next);
      } else if (e.key === PALETTE_KEY && isPaletteId(e.newValue)) {
        setPalette(e.newValue);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(EDITOR_MODE_KEY, editorMode);
    } catch {
      // Ignore storage error
    }
  }, [editorMode]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if ((e.ctrlKey || e.metaKey) && e.altKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        createNote();
      } else if (e.key === 'Escape' && focusMode && !paletteOpen && !syncOpen) {
        setFocusMode(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const activeNotes = useMemo(() => notes.filter((n) => !n.trashedAt), [notes]);
  const trashedNotes = useMemo(
    () => filterAndSortNotes(notes, '', 'All', '', true),
    [notes],
  );
  const allTasks = useMemo(() => extractTasks(notes), [notes]);
  const openTaskCount = useMemo(() => allTasks.filter((t) => !t.done).length, [allTasks]);
  const allTags = useMemo(() => collectAllTags(notes), [notes]);

  const folderCounts = useMemo(() => {
    const counts: Record<NoteFolder, number> = { Work: 0, Research: 0, Ideas: 0, Personal: 0 };
    for (const n of activeNotes) counts[n.folder] += 1;
    return counts;
  }, [activeNotes]);

  const resolvedTitles = useMemo(
    () => new Set(activeNotes.map((n) => n.title.trim().toLowerCase()).filter(Boolean)),
    [activeNotes],
  );
  const allTitleNames = useMemo(
    () => [...new Set(activeNotes.map((n) => n.title.trim()).filter(Boolean))],
    [activeNotes],
  );
  const allTagNames = useMemo(() => allTags.map((t) => t.tag), [allTags]);
  const storageLabel = folderHandle
    ? `Folder: ${folderHandle.name}`
    : storageEngine === 'indexeddb'
      ? 'IndexedDB'
      : 'localStorage';

  const activeFolderFilter: NoteFolder | 'All' = FOLDERS.includes(activeView as NoteFolder)
    ? (activeView as NoteFolder)
    : 'All';

  const visibleNotes = useMemo(
    () => filterAndSortNotes(notes, query, activeFolderFilter, activeTag, false),
    [notes, query, activeFolderFilter, activeTag],
  );

  const selectedNote = useMemo(
    () => activeNotes.find((n) => n.id === selectedId) ?? visibleNotes[0] ?? null,
    [activeNotes, selectedId, visibleNotes],
  );

  const backlinks = useMemo(
    () => (selectedNote ? computeBacklinks(notes, selectedNote.title, selectedNote.id) : []),
    [notes, selectedNote],
  );

  const showToast = useCallback((text: string, undoId?: string) => {
    setToast({ text, undoId });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const createNote = useCallback(
    (overrides?: Partial<Pick<NoteItem, 'title' | 'body' | 'folder' | 'kind'>>) => {
      const now = Date.now();
      const targetFolder: NoteFolder =
        overrides?.folder ?? (FOLDERS.includes(activeView as NoteFolder) ? (activeView as NoteFolder) : 'Ideas');
      const next: NoteItem = {
        id: `note-${now}-${Math.random().toString(36).slice(2, 7)}`,
        title: overrides?.title ?? '',
        body: overrides?.body ?? '',
        folder: targetFolder,
        pinned: false,
        createdAt: now,
        updatedAt: now,
        trashedAt: null,
        kind: overrides?.kind ?? 'note',
      };
      setNotes((prev) => [next, ...prev]);
      if (activeView === 'tasks' || activeView === 'trash' || activeView === 'settings') setActiveView('all');
      setActiveTag('');
      setSelectedId(next.id);
      setMobileEditorOpen(true);
      setError('');
    },
    [activeView],
  );

  const openOrCreateDaily = useCallback(() => {
    const today = getDailyNoteDate();
    const existing = notes.find(
      (n) => !n.trashedAt && n.title.trim().toLowerCase() === today.toLowerCase(),
    );
    if (existing) {
      setActiveView('all');
      setActiveTag('');
      setSelectedId(existing.id);
      setMobileEditorOpen(true);
      showToast(`Opened today’s log (${today})`);
      return;
    }
    createNote({
      title: today,
      body: formatDailyTemplate(today),
      folder: 'Personal',
      kind: 'daily',
    });
    showToast(`Created daily note for ${today}`);
  }, [notes, createNote, showToast]);

  const createFromTemplate = useCallback(
    (tpl: NoteTemplate) => {
      createNote({
        title: tpl.title,
        body: tpl.body,
        folder: tpl.folder,
        kind: tpl.id === 'daily' ? 'daily' : 'note',
      });
      showToast(`Created new ${tpl.label} note`);
    },
    [createNote, showToast],
  );

  const updateNote = useCallback(
    (id: string, patch: Partial<Pick<NoteItem, 'title' | 'body' | 'folder' | 'pinned'>>) => {
      setNotes((prev) =>
        prev.map((n) => (n.id === id ? { ...n, ...patch, updatedAt: Date.now() } : n)),
      );
    },
    [],
  );

  const toggleTask = useCallback((id: string, lineIndex: number) => {
    setNotes((prev) =>
      prev.map((n) =>
        n.id === id
          ? { ...n, body: toggleTaskLine(n.body, lineIndex), updatedAt: Date.now() }
          : n,
      ),
    );
  }, []);

  const trashNote = useCallback(
    (id: string) => {
      const target = notes.find((n) => n.id === id);
      if (!target) return;
      setNotes((prev) =>
        prev.map((n) => (n.id === id ? { ...n, trashedAt: Date.now(), pinned: false } : n)),
      );
      if (selectedId === id) {
        const fallback = activeNotes.find((n) => n.id !== id);
        setSelectedId(fallback?.id ?? null);
        setMobileEditorOpen(false);
      }
      showToast(`Moved "${target.title || 'Untitled'}" to Trash`, id);
    },
    [notes, selectedId, activeNotes, showToast],
  );

  const restoreNote = useCallback(
    (id: string) => {
      setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, trashedAt: null } : n)));
      setToast(null);
      setSelectedId(id);
      showToast('Note restored from Trash');
    },
    [showToast],
  );

  const deleteForever = useCallback((id: string) => {
    setNotes((prev) => prev.filter((n) => n.id !== id));
  }, []);

  const emptyTrash = useCallback(() => {
    setNotes((prev) => prev.filter((n) => !n.trashedAt));
    showToast('Trash emptied');
  }, [showToast]);

  const openWikiLink = useCallback(
    (target: string) => {
      const existing = findNoteByTitle(notes, target);
      if (existing) {
        setActiveView('all');
        setActiveTag('');
        setSelectedId(existing.id);
        setMobileEditorOpen(true);
        return;
      }
      createNote({
        title: target,
        body: `Created from a link.\n\n- `,
      });
      showToast(`Created linked note "${target}"`);
    },
    [notes, createNote, showToast],
  );

  const selectView = useCallback((view: NavView) => {
    setActiveView(view);
    if (view !== 'tasks' && view !== 'trash' && view !== 'settings') {
      setActiveTag('');
    }
    setFocusMode(false);
    setMobileEditorOpen(false);
  }, []);

  const selectTag = useCallback((tag: string) => {
    setActiveTag(tag);
    if (tag) {
      setActiveView('all');
      setMobileEditorOpen(false);
    }
  }, []);

  const selectNote = useCallback((id: string) => {
    setSelectedId(id);
    if (activeView === 'tasks' || activeView === 'trash' || activeView === 'settings') {
      setActiveView('all');
    }
    setMobileEditorOpen(true);
  }, [activeView]);

  const cycleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'system' ? 'light' : prev === 'light' ? 'dark' : 'system'));
  }, []);

  const handleImportFiles = useCallback(
    async (files: FileList | null) => {
      if (!files || files.length === 0) return;
      const imported: NoteItem[] = [];
      try {
        for (const file of Array.from(files)) {
          if (file.size > MAX_IMPORT_BYTES) {
            throw new Error(`"${file.name}" exceeds the 2 MB import limit.`);
          }
          const text = await file.text();
          if (/\.json$/i.test(file.name)) {
            imported.push(...parseImportedNotes(text));
          } else {
            imported.push(parseMarkdownImport(file.name, text));
          }
        }
        if (imported.length === 0) {
          setError('No valid notes found in selected file(s).');
          return;
        }
        setNotes((prev) => {
          const existingIds = new Set(prev.map((n) => n.id));
          return [...imported.filter((n) => !existingIds.has(n.id)), ...prev];
        });
        setSelectedId(imported[0].id);
        setActiveView('all');
        setError('');
        showToast(`Imported ${imported.length} note${imported.length === 1 ? '' : 's'}`);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to import file.');
      }
    },
    [showToast],
  );

  const exportAllMd = useCallback(() => {
    downloadFile('folio-notes.md', exportNotesAsMarkdown(activeNotes), 'text/markdown');
  }, [activeNotes]);

  const exportAllJson = useCallback(() => {
    downloadFile('folio-notes.json', JSON.stringify(activeNotes, null, 2), 'application/json');
  }, [activeNotes]);

  const downloadSingleMd = useCallback((note: NoteItem) => {
    downloadFile(`${slugify(note.title)}.md`, exportSingleNoteMarkdown(note), 'text/markdown');
  }, []);

  const handleLock = useCallback(() => {
    clearActiveSession();
    setSession(null);
    setSyncOpen(false);
    setPaletteOpen(false);
    setSidebarOpen(false);
  }, []);

  const replaceNotes = useCallback((next: NoteItem[], toastText: string) => {
    setNotes(next);
    setSelectedId((prev) =>
      prev && next.some((n) => !n.trashedAt && n.id === prev)
        ? prev
        : (next.find((n) => !n.trashedAt)?.id ?? null),
    );
    showToast(toastText);
  }, [showToast]);

  const handleConnectFolder = useCallback(async () => {
    const handle = await pickLocalFolder();
    setFolderHandle(handle);
    const written = await writeNotesToFolder(handle, notes);
    showToast(`Linked folder "${handle.name}" (${written} .md written)`);
  }, [notes, showToast]);

  const handleSyncToFolder = useCallback(async () => {
    if (!folderHandle) return;
    const written = await writeNotesToFolder(folderHandle, notes);
    showToast(`Wrote ${written} .md file${written === 1 ? '' : 's'} to ${folderHandle.name}`);
  }, [folderHandle, notes, showToast]);

  const handleLoadFromFolder = useCallback(async () => {
    if (!folderHandle) return;
    const fromDisk = await readNotesFromFolder(folderHandle);
    if (fromDisk.length === 0) {
      showToast('No .md files found in selected folder');
      return;
    }
    const merged = mergeNotes(notes, fromDisk);
    replaceNotes(merged, `Loaded ${fromDisk.length} .md file${fromDisk.length === 1 ? '' : 's'} from ${folderHandle.name}`);
  }, [folderHandle, notes, replaceNotes, showToast]);

  const handleDisconnectFolder = useCallback(async () => {
    await saveFolderHandle(null);
    setFolderHandle(null);
    showToast('Disconnected local folder (notes remain in IndexedDB)');
  }, [showToast]);

  const isSpecialView = activeView === 'tasks' || activeView === 'trash' || activeView === 'settings';

  if (!session) {
    return (
      <AuthGate
        theme={theme}
        palette={palette}
        onChangeTheme={setTheme}
        onChangePalette={setPalette}
        onAuthenticated={setSession}
      />
    );
  }

  return (
    <div className={`workspace${mobileEditorOpen ? ' mobile-editing' : ''}${focusMode ? ' focus-mode' : ''}`}>
      {sidebarOpen && (
        <div className="sidebar-backdrop mobile-only" onClick={() => setSidebarOpen(false)} />
      )}

      <Sidebar
        open={sidebarOpen}
        activeView={activeView}
        activeTag={activeTag}
        folderCounts={folderCounts}
        totalActiveCount={activeNotes.length}
        openTaskCount={openTaskCount}
        trashCount={trashedNotes.length}
        tags={allTags}
        palette={palette}
        onSelectView={selectView}
        onSelectTag={selectTag}
        onNewNote={() => createNote()}
        onOpenDaily={openOrCreateDaily}
        onOpenPalette={() => setPaletteOpen(true)}
        onCloseMobile={() => setSidebarOpen(false)}
      />

      {isSpecialView ? (
        <main className="main-special">
          <div className="mobile-bar mobile-only">
            <button type="button" className="btn" onClick={() => setSidebarOpen(true)}>
              Menu
            </button>
            <span className="mobile-bar-title">
              {activeView === 'tasks' ? 'Tasks' : activeView === 'trash' ? 'Trash' : 'Settings'}
            </span>
            <button type="button" className="btn" onClick={() => setPaletteOpen(true)}>
              Jump
            </button>
          </div>
          {error && <p className="error" role="alert">{error}</p>}
          {activeView === 'tasks' ? (
            <TaskInbox
              tasks={allTasks}
              onToggleTask={toggleTask}
              onOpenNote={selectNote}
            />
          ) : activeView === 'trash' ? (
            <TrashView
              notes={trashedNotes}
              onRestore={restoreNote}
              onDeleteForever={deleteForever}
              onEmptyTrash={emptyTrash}
            />
          ) : (
            <SettingsView
              theme={theme}
              palette={palette}
              storageLabel={storageLabel}
              sessionLabel={session.mode === 'guest' ? 'Guest' : session.email}
              sessionActionLabel={session.mode === 'guest' ? 'Sign In' : 'Lock / Sign Out'}
              noteCount={activeNotes.length}
              onChangeTheme={setTheme}
              onChangePalette={setPalette}
              onOpenSync={() => setSyncOpen(true)}
              onImportFiles={handleImportFiles}
              onExportAllMd={exportAllMd}
              onExportAllJson={exportAllJson}
              onLock={handleLock}
            />
          )}
        </main>
      ) : (
        <main className="main-split">
          <section className="list-pane" aria-label="Notes list">
            <div className="list-header">
              <div className="list-header-top">
                <button
                  type="button"
                  className="icon-btn mobile-only"
                  aria-label="Open menu"
                  onClick={() => setSidebarOpen(true)}
                >
                  ☰
                </button>
                <h2>
                  {activeTag ? `#${activeTag}` : activeView === 'all' ? 'All Notes' : activeView}
                </h2>
                <button type="button" className="btn-ghost tiny" onClick={() => createNote()}>
                  + New
                </button>
              </div>
              <input
                type="search"
                className="search-input"
                aria-label="Filter notes"
                placeholder="Filter notes…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>

            {error && <p className="error" role="alert">{error}</p>}

            <div className="note-list">
              {visibleNotes.length === 0 ? (
                <div className="empty-list">
                  <p>No matching notes.</p>
                  <button type="button" className="btn" onClick={() => createNote()}>
                    Create Note
                  </button>
                </div>
              ) : (
                visibleNotes.map((n) => {
                  const st = computeNoteStats(n.body);
                  const isSelected = selectedNote?.id === n.id;
                  return (
                    <button
                      key={n.id}
                      type="button"
                      className={`note-list-item${isSelected ? ' selected' : ''}${n.pinned ? ' pinned' : ''}`}
                      onClick={() => selectNote(n.id)}
                    >
                      <div className="note-list-meta">
                        <span className="folder-tag">{n.folder}</span>
                        {n.pinned && <span className="pin-dot" title="Pinned">★</span>}
                        <span className="time-label">{formatRelativeTime(n.updatedAt)}</span>
                      </div>
                      <h3>{n.title || 'Untitled'}</h3>
                      <p>{snippetOf(n.body)}</p>
                      {st.openTasks > 0 && (
                        <span className="task-badge">{st.openTasks} open task{st.openTasks === 1 ? '' : 's'}</span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </section>

          {selectedNote ? (
            <NoteEditor
              note={selectedNote}
              mode={editorMode}
              backlinks={backlinks}
              resolvedTitles={resolvedTitles}
              allTitles={allTitleNames}
              allTags={allTagNames}
              storageLabel={storageLabel}
              focusMode={focusMode}
              onToggleFocus={() => setFocusMode((v) => !v)}
              onChangeMode={setEditorMode}
              onUpdate={updateNote}
              onToggleTask={toggleTask}
              onTrash={trashNote}
              onDownloadMd={downloadSingleMd}
              onOpenWikiLink={openWikiLink}
              onSelectNote={selectNote}
              onSelectTag={selectTag}
              onCreateFromTemplate={createFromTemplate}
              onBackMobile={() => setMobileEditorOpen(false)}
            />
          ) : (
            <section className="editor-empty">
              <h2>Select a note or start fresh</h2>
              <p>Everything saves instantly in your browser with plain `.md` ownership.</p>
              <div className="empty-actions">
                <button type="button" className="btn btn-primary" onClick={() => createNote()}>
                  + New Note
                </button>
                <button type="button" className="btn" onClick={openOrCreateDaily}>
                  Open Today’s Log
                </button>
              </div>
            </section>
          )}
        </main>
      )}

      {toast && (
        <div className="toast" role="status">
          <span>{toast.text}</span>
          {toast.undoId && (
            <button type="button" className="btn-link" onClick={() => restoreNote(toast.undoId!)}>
              Undo
            </button>
          )}
        </div>
      )}

      <CommandPalette
        open={paletteOpen}
        notes={notes}
        theme={theme}
        onClose={() => setPaletteOpen(false)}
        onSelectNote={selectNote}
        onNewNote={() => createNote()}
        onCreateFromTemplate={createFromTemplate}
        onOpenDaily={openOrCreateDaily}
        onOpenSync={() => setSyncOpen(true)}
        onLock={handleLock}
        onSelectView={selectView}
        onCycleTheme={cycleTheme}
        onExportAllMd={exportAllMd}
        onExportAllJson={exportAllJson}
      />

      <SyncDialog
        open={syncOpen}
        storageEngine={storageEngine}
        folderName={folderHandle?.name ?? null}
        notes={notes}
        selectedNote={selectedNote}
        initialFirebaseSession={session.firebase ?? null}
        onClose={() => setSyncOpen(false)}
        onReplaceNotes={replaceNotes}
        onConnectFolder={handleConnectFolder}
        onSyncToFolder={handleSyncToFolder}
        onLoadFromFolder={handleLoadFromFolder}
        onDisconnectFolder={handleDisconnectFolder}
        onExportAllMd={exportAllMd}
        onExportAllJson={exportAllJson}
      />

      {!mobileEditorOpen && (
        <nav className="mobile-bottom-nav mobile-only" aria-label="Primary mobile navigation">
          <button
            type="button"
            className={`mob-nav-btn${activeView !== 'tasks' && activeView !== 'trash' && activeView !== 'settings' ? ' active' : ''}`}
            aria-current={activeView !== 'tasks' && activeView !== 'trash' && activeView !== 'settings' ? 'page' : undefined}
            onClick={() => selectView('all')}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
              <path d="M14 2v6h6M8 13h8M8 17h5" />
            </svg>
            <span>Notes</span>
          </button>
          <button type="button" className="mob-nav-btn" onClick={openOrCreateDaily}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="4" width="18" height="18" rx="2" />
              <path d="M16 2v4M8 2v4M3 10h18" />
            </svg>
            <span>Today</span>
          </button>
          <button
            type="button"
            className={`mob-nav-btn${activeView === 'tasks' ? ' active' : ''}`}
            aria-current={activeView === 'tasks' ? 'page' : undefined}
            onClick={() => selectView('tasks')}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m9 11 3 3L22 4" />
              <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
            </svg>
            <span>Tasks{openTaskCount > 0 ? ` (${openTaskCount})` : ''}</span>
          </button>
          <button type="button" className="mob-nav-btn" onClick={() => setPaletteOpen(true)}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="m21 21-4.35-4.35" />
            </svg>
            <span>Jump</span>
          </button>
        </nav>
      )}
    </div>
  );
}
