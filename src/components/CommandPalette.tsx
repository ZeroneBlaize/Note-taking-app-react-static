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
  onSelectView,
  onCycleTheme,
  onExportAllMd,
  onExportAllJson,
}: CommandPaletteProps) {
  const [search, setSearch] = useState('');
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setSearch('');
      setCursor(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const q = search.trim().toLowerCase();
    const activeNotes = notes.filter((n) => !n.trashedAt);

    const actions: CommandItem[] = [
      { id: 'act-daily', group: 'Actions', label: 'Open Today’s Daily Note', hint: 'Inbox', run: onOpenDaily },
      { id: 'act-new', group: 'Actions', label: 'New Blank Note', hint: 'Create', run: onNewNote },
      { id: 'act-tasks', group: 'Actions', label: 'Open Tasks Inbox', hint: 'View', run: () => onSelectView('tasks') },
      { id: 'act-trash', group: 'Actions', label: 'Open Trash', hint: 'View', run: () => onSelectView('trash') },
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
      label: n.title,
      hint: n.folder,
      run: () => onSelectNote(n.id),
    }));

    const all = [...noteItems, ...actions, ...templates];
    if (!q) return all.slice(0, 18);
    return all.filter((item) => `${item.label} ${item.hint} ${item.group}`.toLowerCase().includes(q)).slice(0, 18);
  }, [notes, search, theme, onOpenDaily, onNewNote, onSelectView, onCycleTheme, onExportAllMd, onExportAllJson, onCreateFromTemplate, onSelectNote]);

  useEffect(() => {
    setCursor(0);
  }, [search]);

  if (!open) return null;

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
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
      onClose();
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="palette"
        role="dialog"
        aria-modal="true"
        aria-label="Quick switcher and command palette"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={onKeyDown}
      >
        <input
          ref={inputRef}
          type="search"
          className="palette-input"
          placeholder="Jump to a note, template, or command…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="palette-list" role="listbox">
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
                  onClose();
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
      </div>
    </div>
  );
}
