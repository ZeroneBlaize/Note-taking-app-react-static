import React, { useEffect, useMemo, useRef, useState } from 'react';
import { getTemplates } from '../lib/notesUtils';
import type { NavView, NoteItem, NoteTemplate, ThemeMode } from '../types';

interface CommandItem {
  id: string;
  group: 'Notes' | 'Actions' | 'Templates';
  label: string;
  hint: string;
  run: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  notes: readonly NoteItem[];
  theme: ThemeMode;
  onClose: () => void;
  onSelectNote: (id: string) => void;
  onNewNote: () => void;
  onCreateFromTemplate: (template: NoteTemplate) => void;
  onOpenDaily: () => void;
  onOpenSync: () => void;
  onLock: () => void;
  onSelectView: (view: NavView) => void;
  onCycleTheme: () => void;
  onExportAllMd: () => void;
  onExportAllJson: () => void;
}

export function CommandPalette({
  open,
  notes,
  theme,
  onClose,
  onSelectNote,
  onNewNote,
  onCreateFromTemplate,
  onOpenDaily,
  onOpenSync,
  onLock,
  onSelectView,
  onCycleTheme,
  onExportAllMd,
  onExportAllJson,
}: CommandPaletteProps) {
  const [search, setSearch] = useState('');
  const [cursor, setCursor] = useState(0);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const pressedOutsideRef = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      setSearch('');
      setCursor(0);
      dialog.showModal();
      requestAnimationFrame(() => inputRef.current?.focus());
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Fallback light-dismiss for browsers without native <dialog closedby="any"> (e.g. Safari)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;

    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    const onPointerDown = (e: PointerEvent) => {
      pressedOutsideRef.current = isOutside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutsideRef.current && isOutside(e) && dialog.open) {
        dialog.close();
      }
      pressedOutsideRef.current = false;
    };
    dialog.addEventListener('pointerdown', onPointerDown);
    dialog.addEventListener('pointerup', onPointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', onPointerDown);
      dialog.removeEventListener('pointerup', onPointerUp);
    };
  }, []);

  const items = useMemo<CommandItem[]>(() => {
    const q = search.trim().toLowerCase();
    const activeNotes = notes.filter((n) => !n.trashedAt);

    const actions: CommandItem[] = [
      { id: 'act-daily', group: 'Actions', label: 'Open Today’s Daily Note', hint: 'Inbox', run: onOpenDaily },
      { id: 'act-new', group: 'Actions', label: 'New Blank Note', hint: 'Create', run: onNewNote },
      { id: 'act-tasks', group: 'Actions', label: 'Open Tasks Inbox', hint: 'View', run: () => onSelectView('tasks') },
      { id: 'act-trash', group: 'Actions', label: 'Open Trash', hint: 'View', run: () => onSelectView('trash') },
      { id: 'act-settings', group: 'Actions', label: 'Open Settings & Color Palette', hint: 'View', run: () => onSelectView('settings') },
      { id: 'act-sync', group: 'Actions', label: 'Open Storage & Sync (Folder / Gist)', hint: 'Data', run: onOpenSync },
      { id: 'act-lock', group: 'Actions', label: 'Lock / Switch Account', hint: 'Auth', run: onLock },
      { id: 'act-theme', group: 'Actions', label: `Switch Theme (current: ${theme})`, hint: 'Appearance', run: onCycleTheme },
      { id: 'act-exp-md', group: 'Actions', label: 'Export All Notes as Markdown', hint: '.md', run: onExportAllMd },
      { id: 'act-exp-json', group: 'Actions', label: 'Export All Notes as JSON', hint: '.json', run: onExportAllJson },
    ];

    const templates: CommandItem[] = getTemplates().map((tpl) => ({
      id: `tpl-${tpl.id}`,
      group: 'Templates',
      label: `New from template: ${tpl.label}`,
      hint: `${tpl.category} · ${tpl.folder}`,
      run: () => onCreateFromTemplate(tpl),
    }));

    const noteItems: CommandItem[] = activeNotes.map((n) => ({
      id: `note-${n.id}`,
      group: 'Notes',
      label: n.title || 'Untitled',
      hint: n.folder,
      run: () => onSelectNote(n.id),
    }));

    const all = [...noteItems, ...actions, ...templates];
    if (!q) return all.slice(0, 18);
    return all
      .filter((item) => `${item.label} ${item.hint} ${item.group}`.toLowerCase().includes(q))
      .slice(0, 18);
  }, [
    notes,
    search,
    theme,
    onOpenDaily,
    onOpenSync,
    onLock,
    onNewNote,
    onSelectView,
    onCycleTheme,
    onExportAllMd,
    onExportAllJson,
    onCreateFromTemplate,
    onSelectNote,
  ]);

  useEffect(() => {
    setCursor(0);
  }, [search]);

  function onKeyDown(e: React.KeyboardEvent<HTMLDialogElement>) {
    if (e.key === 'Escape') {
      e.preventDefault();
      dialogRef.current?.close();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setCursor((c) => (items.length ? (c + 1) % items.length : 0));
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setCursor((c) => (items.length ? (c - 1 + items.length) % items.length : 0));
      return;
    }
    if (e.key === 'Enter' && items[cursor]) {
      e.preventDefault();
      items[cursor].run();
      dialogRef.current?.close();
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="palette"
      aria-label="Quick switcher and command palette"
      {...({ closedby: 'any' } as Record<string, string>)}
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        onClose();
      }}
      onKeyDown={onKeyDown}
    >
      <div className="palette-header">
        <input
          ref={inputRef}
          type="text"
          role="searchbox"
          autoFocus
          className="palette-input"
          aria-label="Search notes, templates, or commands"
          placeholder="Search notes or commands…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button
          type="button"
          className="icon-btn palette-close"
          aria-label="Close command palette"
          onClick={() => dialogRef.current?.close()}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
      </div>
      <div className="palette-list" role="listbox" aria-label="Quick switcher results">
        {items.length === 0 ? (
          <p className="empty-inline">No matching notes or commands.</p>
        ) : (
          items.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              role="option"
              aria-selected={idx === cursor}
              className={`palette-item${idx === cursor ? ' selected' : ''}`}
              onMouseEnter={() => setCursor(idx)}
              onClick={() => {
                item.run();
                dialogRef.current?.close();
              }}
            >
              <span className="palette-label">{item.label}</span>
              <span className="palette-hint">{item.group} · {item.hint}</span>
            </button>
          ))
        )}
      </div>
      <div className="palette-footer">
        <span>↑↓ navigate</span>
        <span>↵ select</span>
        <span>Esc close</span>
      </div>
    </dialog>
  );
}
