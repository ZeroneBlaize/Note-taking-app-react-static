import { FOLDERS } from '../lib/notesUtils';
import { PALETTES, type PaletteId } from '../lib/theme';
import type { NavView, NoteFolder } from '../types';

interface SidebarProps {
  open: boolean;
  activeView: NavView;
  activeTag: string;
  folderCounts: Record<NoteFolder, number>;
  totalActiveCount: number;
  openTaskCount: number;
  trashCount: number;
  tags: Array<{ tag: string; count: number }>;
  palette: PaletteId;
  onSelectView: (view: NavView) => void;
  onSelectTag: (tag: string) => void;
  onNewNote: () => void;
  onOpenDaily: () => void;
  onOpenPalette: () => void;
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
  palette,
  onSelectView,
  onSelectTag,
  onNewNote,
  onOpenDaily,
  onOpenPalette,
  onCloseMobile,
}: SidebarProps) {
  const selectViewAndClose = (v: NavView) => {
    onSelectView(v);
    onCloseMobile();
  };

  const activeSwatch = PALETTES.find((p) => p.id === palette)?.swatch ?? '#27272a';

  return (
    <aside className={`sidebar${open ? ' open' : ''}`} aria-label="Workspace navigation">
      <div className="sidebar-brand">
        <h1>Folio</h1>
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
          + New
        </button>
        <div className="sidebar-action-row">
          <button type="button" className="btn full" onClick={() => { onOpenDaily(); onCloseMobile(); }}>
            Today
          </button>
          <button type="button" className="btn full" onClick={onOpenPalette} aria-label="Open command palette">
            Jump
          </button>
        </div>
      </div>

      <nav className="nav-section" aria-label="Views">
        <button
          type="button"
          className={`nav-item${activeView === 'all' && !activeTag ? ' active' : ''}`}
          onClick={() => selectViewAndClose('all')}
        >
          <span>Notes</span>
          <span className="nav-count">{totalActiveCount}</span>
        </button>
        <button
          type="button"
          className={`nav-item${activeView === 'tasks' ? ' active' : ''}`}
          onClick={() => selectViewAndClose('tasks')}
        >
          <span>Tasks</span>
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
        <details className="sidebar-tags" open={Boolean(activeTag)}>
          <summary>
            <span>TAGS ({tags.length})</span>
            {activeTag && (
              <button
                type="button"
                className="btn-link tiny"
                onClick={(e) => {
                  e.preventDefault();
                  onSelectTag('');
                }}
              >
                Clear
              </button>
            )}
          </summary>
          <div className="tag-cloud">
            {tags.map(({ tag }) => (
              <button
                key={tag}
                type="button"
                className={`tag-pill${activeTag === tag ? ' active' : ''}`}
                onClick={() => {
                  onSelectTag(activeTag === tag ? '' : tag);
                  onCloseMobile();
                }}
              >
                #{tag}
              </button>
            ))}
          </div>
        </details>
      )}

      <div className="sidebar-footer">
        <button
          type="button"
          className={`nav-item${activeView === 'settings' ? ' active' : ''}`}
          onClick={() => selectViewAndClose('settings')}
        >
          <span>Settings</span>
          <span
            className="palette-dot"
            style={{ background: activeSwatch }}
            aria-hidden="true"
          />
        </button>
      </div>
    </aside>
  );
}
