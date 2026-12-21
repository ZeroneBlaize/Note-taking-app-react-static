import { useRef } from 'react';
import { FOLDERS } from '../lib/notesUtils';
import type { NavView, NoteFolder, ThemeMode } from '../types';

interface SidebarProps {
  open: boolean;
  activeView: NavView;
  activeTag: string;
  folderCounts: Record<NoteFolder, number>;
  totalActiveCount: number;
  openTaskCount: number;
  trashCount: number;
  tags: Array<{ tag: string; count: number }>;
  theme: ThemeMode;
  storageLabel: string;
  onSelectView: (view: NavView) => void;
  onSelectTag: (tag: string) => void;
  onNewNote: () => void;
  onOpenDaily: () => void;
  onOpenPalette: () => void;
  onOpenSync: () => void;
  onImportFiles: (files: FileList | null) => void;
  onExportAllMd: () => void;
  onExportAllJson: () => void;
  onCycleTheme: () => void;
  onCloseMobile: () => void;
}

export function Sidebar({
  open,
  activeView,
  activeTag,
  folderCounts,
  totalActiveCount,
  openTaskCount,
  trashCount,
  tags,
  theme,
  storageLabel,
  onSelectView,
  onSelectTag,
  onNewNote,
  onOpenDaily,
  onOpenPalette,
  onOpenSync,
  onImportFiles,
  onExportAllMd,
  onExportAllJson,
  onCycleTheme,
  onCloseMobile,
}: SidebarProps) {
  const fileRef = useRef<HTMLInputElement>(null);

  const selectViewAndClose = (v: NavView) => {
    onSelectView(v);
    onCloseMobile();
  };

  return (
    <aside className={`sidebar${open ? ' open' : ''}`} aria-label="Workspace navigation">
      <div className="sidebar-brand">
        <div>
          <p className="eyebrow">LOCAL-FIRST</p>
          <h1>Folio Notes</h1>
        </div>
        <button
          type="button"
          className="icon-btn mobile-only"
          aria-label="Close sidebar"
          onClick={onCloseMobile}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
      </div>

      <div className="sidebar-actions">
        <button type="button" className="btn btn-primary full" onClick={() => { onNewNote(); onCloseMobile(); }}>
          + New Note
        </button>
        <div className="sidebar-action-row">
          <button type="button" className="btn full" onClick={() => { onOpenDaily(); onCloseMobile(); }}>
            Today
          </button>
          <button type="button" className="btn full" onClick={onOpenPalette} aria-label="Open command palette">
            Jump ⌘K
          </button>
        </div>
      </div>

      <nav className="nav-section" aria-label="Views">
        <p className="nav-label">WORKSPACE</p>
        <button
          type="button"
          className={`nav-item${activeView === 'all' && !activeTag ? ' active' : ''}`}
          onClick={() => selectViewAndClose('all')}
        >
          <span>All Notes</span>
          <span className="nav-count">{totalActiveCount}</span>
        </button>
        <button
          type="button"
          className={`nav-item${activeView === 'tasks' ? ' active' : ''}`}
          onClick={() => selectViewAndClose('tasks')}
        >
          <span>Open Tasks</span>
          <span className="nav-count">{openTaskCount}</span>
        </button>
        <button
          type="button"
          className={`nav-item${activeView === 'trash' ? ' active' : ''}`}
          onClick={() => selectViewAndClose('trash')}
        >
          <span>Trash</span>
          <span className="nav-count">{trashCount}</span>
        </button>
      </nav>

      <nav className="nav-section" aria-label="Folders">
        <p className="nav-label">FOLDERS</p>
        {FOLDERS.map((folder) => (
          <button
            key={folder}
            type="button"
            className={`nav-item${activeView === folder && !activeTag ? ' active' : ''}`}
            onClick={() => selectViewAndClose(folder)}
          >
            <span>{folder}</span>
            <span className="nav-count">{folderCounts[folder]}</span>
          </button>
        ))}
      </nav>

      {tags.length > 0 && (
        <div className="nav-section tags-section">
          <div className="nav-label-row">
            <p className="nav-label">TAGS</p>
            {activeTag && (
              <button type="button" className="btn-link tiny" onClick={() => onSelectTag('')}>
                Clear
              </button>
            )}
          </div>
          <div className="tag-cloud">
            {tags.map(({ tag, count }) => (
              <button
                key={tag}
                type="button"
                className={`tag-pill${activeTag === tag ? ' active' : ''}`}
                onClick={() => {
                  onSelectTag(activeTag === tag ? '' : tag);
                  onCloseMobile();
                }}
              >
                #{tag} <span>{count}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="sidebar-footer">
        <button type="button" className="btn full sync-trigger" onClick={() => { onOpenSync(); onCloseMobile(); }}>
          <span>Storage &amp; Sync</span>
          <span className="nav-count">{storageLabel}</span>
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".json,.md,.markdown,.txt,application/json,text/markdown,text/plain"
          multiple
          hidden
          onChange={(e) => {
            onImportFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <button type="button" className="btn full" onClick={() => fileRef.current?.click()}>
          Import .md / .json
        </button>
        <div className="sidebar-action-row">
          <button type="button" className="btn full" onClick={onExportAllMd}>
            Export .md
          </button>
          <button type="button" className="btn full" onClick={onExportAllJson}>
            Export .json
          </button>
        </div>
        <button type="button" className="btn-ghost theme-btn" onClick={onCycleTheme}>
          Theme: {theme[0].toUpperCase() + theme.slice(1)}
        </button>
      </div>
    </aside>
  );
}
