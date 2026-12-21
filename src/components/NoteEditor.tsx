import { useMemo, useRef } from 'react';
import {
  FOLDERS,
  getTemplates,
  computeNoteStats,
  extractTags,
  extractWikiLinks,
  formatRelativeTime,
} from '../lib/notesUtils';
import type { EditorMode, NoteFolder, NoteItem, NoteTemplate } from '../types';
import { SafeMarkdown } from './SafeMarkdown';

interface NoteEditorProps {
  note: NoteItem;
  mode: EditorMode;
  backlinks: NoteItem[];
  resolvedTitles: ReadonlySet<string>;
  onChangeMode: (mode: EditorMode) => void;
  onUpdate: (id: string, patch: Partial<Pick<NoteItem, 'title' | 'body' | 'folder' | 'pinned'>>) => void;
  onToggleTask: (id: string, lineIndex: number) => void;
  onTrash: (id: string) => void;
  onDownloadMd: (note: NoteItem) => void;
  onOpenWikiLink: (target: string) => void;
  onSelectNote: (id: string) => void;
  onSelectTag: (tag: string) => void;
  onCreateFromTemplate: (template: NoteTemplate) => void;
  onBackMobile: () => void;
}

const SNIPPETS: Array<{ label: string; before: string; after?: string; placeholder?: string }> = [
  { label: 'H2', before: '## ', placeholder: 'Heading' },
  { label: 'Bold', before: '**', after: '**', placeholder: 'bold' },
  { label: 'Italic', before: '*', after: '*', placeholder: 'italic' },
  { label: 'Code', before: '`', after: '`', placeholder: 'code' },
  { label: 'Task', before: '- [ ] ', placeholder: 'To-do item' },
  { label: 'Quote', before: '> ', placeholder: 'Quote' },
  { label: 'Link', before: '[[', after: ']]', placeholder: 'Note Title' },
  { label: '#Tag', before: '#', placeholder: 'tag' },
];

export function NoteEditor({
  note,
  mode,
  backlinks,
  resolvedTitles,
  onChangeMode,
  onUpdate,
  onToggleTask,
  onTrash,
  onDownloadMd,
  onOpenWikiLink,
  onSelectNote,
  onSelectTag,
  onCreateFromTemplate,
  onBackMobile,
}: NoteEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const templates = useMemo(() => getTemplates(), []);

  const stats = useMemo(() => computeNoteStats(note.body), [note.body]);
  const noteTags = useMemo(() => extractTags(`${note.title}\n${note.body}`), [note.title, note.body]);
  const outgoingLinks = useMemo(() => extractWikiLinks(note.body), [note.body]);

  function insertSnippet(before: string, after = '', placeholder = '') {
    const el = textareaRef.current;
    if (!el) {
      onUpdate(note.id, { body: `${note.body}${note.body && !note.body.endsWith('\n') ? '\n' : ''}${before}${placeholder}${after}` });
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = note.body.slice(start, end) || placeholder;
    const nextBody = `${note.body.slice(0, start)}${before}${selected}${after}${note.body.slice(end)}`;
    onUpdate(note.id, { body: nextBody });
    requestAnimationFrame(() => {
      el.focus();
      const cursorStart = start + before.length;
      el.setSelectionRange(cursorStart, cursorStart + selected.length);
    });
  }

  function applyTemplate(templateId: string) {
    const tpl = getTemplates().find((t) => t.id === templateId);
    if (!tpl) return;
    if (!note.title.trim() && !note.body.trim()) {
      onUpdate(note.id, {
        title: tpl.title,
        body: tpl.body,
        folder: tpl.folder,
      });
      return;
    }
    onCreateFromTemplate(tpl);
  }

  return (
    <section className="editor-pane" aria-label="Note editor">
      <div className="editor-topbar">
        <button type="button" className="btn mobile-only" onClick={onBackMobile}>
          ← Notes
        </button>

        <select
          className="editor-select"
          aria-label="Folder"
          value={note.folder}
          onChange={(e) => onUpdate(note.id, { folder: e.target.value as NoteFolder })}
        >
          {FOLDERS.map((f) => (
            <option key={f} value={f}>{f}</option>
          ))}
        </select>

        <div className="segmented" role="group" aria-label="Editor view mode">
          {(['write', 'split', 'preview'] as const).map((m) => (
            <button
              key={m}
              type="button"
              className={`seg-btn${mode === m ? ' active' : ''}`}
              aria-pressed={mode === m}
              onClick={() => onChangeMode(m)}
            >
              {m[0].toUpperCase() + m.slice(1)}
            </button>
          ))}
        </div>

        <div className="editor-topbar-right">
          <select
            className="editor-select"
            aria-label="New note from template"
            value=""
            onChange={(e) => {
              if (e.target.value) applyTemplate(e.target.value);
              e.target.value = '';
            }}
          >
            <option value="">+ Template…</option>
            <optgroup label="General">
              {templates
                .filter((t) => t.category === 'General')
                .map((t) => (
                  <option key={t.id} value={t.id}>{t.label}</option>
                ))}
            </optgroup>
            <optgroup label="Specific">
              {templates
                .filter((t) => t.category === 'Specific')
                .map((t) => (
                  <option key={t.id} value={t.id}>{t.label}</option>
                ))}
            </optgroup>
          </select>
          <button
            type="button"
            className={`btn${note.pinned ? ' btn-pin-active' : ''}`}
            aria-pressed={note.pinned}
            onClick={() => onUpdate(note.id, { pinned: !note.pinned })}
          >
            {note.pinned ? 'Pinned' : 'Pin'}
          </button>
          <button type="button" className="btn" onClick={() => onDownloadMd(note)}>
            .md
          </button>
          <button type="button" className="btn btn-danger-outline" onClick={() => onTrash(note.id)}>
            Trash
          </button>
        </div>
      </div>

      <input
        type="text"
        className="editor-title"
        aria-label="Note title"
        placeholder="Untitled note"
        value={note.title}
        onChange={(e) => onUpdate(note.id, { title: e.target.value })}
      />

      {mode !== 'preview' && (
        <div className="format-strip" role="toolbar" aria-label="Markdown formatting">
          {SNIPPETS.map((s) => (
            <button
              key={s.label}
              type="button"
              className="fmt-btn"
              onClick={() => insertSnippet(s.before, s.after, s.placeholder)}
            >
              {s.label}
            </button>
          ))}
        </div>
      )}

      <div className={`editor-body mode-${mode}`}>
        {mode !== 'preview' && (
          <textarea
            ref={textareaRef}
            className="editor-textarea"
            aria-label="Note body"
            placeholder="Start writing in Markdown… Try ## headings, - [ ] tasks, [[Note Title]], #tags, > quotes, or ```code```"
            value={note.body}
            onChange={(e) => onUpdate(note.id, { body: e.target.value })}
          />
        )}
        {mode !== 'write' && (
          <div className="editor-preview">
            {note.body.trim() ? (
              <SafeMarkdown
                text={note.body}
                resolvedTitles={resolvedTitles}
                onToggleTask={(lineIdx) => onToggleTask(note.id, lineIdx)}
                onOpenWikiLink={onOpenWikiLink}
                onSelectTag={onSelectTag}
              />
            ) : (
              <p className="empty-inline">Nothing to preview yet.</p>
            )}
          </div>
        )}
      </div>

      <div className="editor-footer">
        <div className="editor-links">
          {noteTags.length > 0 && (
            <div className="link-group">
              <span className="meta-label">Tags:</span>
              {noteTags.map((tag) => (
                <button key={tag} type="button" className="tag-chip" onClick={() => onSelectTag(tag)}>
                  #{tag}
                </button>
              ))}
            </div>
          )}
          {outgoingLinks.length > 0 && (
            <div className="link-group">
              <span className="meta-label">Links:</span>
              {outgoingLinks.map((target) => {
                const exists = resolvedTitles.has(target.toLowerCase());
                return (
                  <button
                    key={target}
                    type="button"
                    className={`md-wikilink${exists ? '' : ' unresolved'}`}
                    onClick={() => onOpenWikiLink(target)}
                  >
                    [[{target}]]
                  </button>
                );
              })}
            </div>
          )}
          {backlinks.length > 0 && (
            <div className="link-group">
              <span className="meta-label">Backlinks ({backlinks.length}):</span>
              {backlinks.map((bl) => (
                <button key={bl.id} type="button" className="backlink-chip" onClick={() => onSelectNote(bl.id)}>
                  ← {bl.title}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="editor-stats">
          <span>{stats.words} words</span>
          <span>{stats.chars} chars</span>
          {stats.readMinutes > 0 && <span>{stats.readMinutes} min read</span>}
          {stats.openTasks + stats.doneTasks > 0 && (
            <span>{stats.doneTasks}/{stats.openTasks + stats.doneTasks} tasks</span>
          )}
          <span className="saved-pill">Saved locally · {formatRelativeTime(note.updatedAt)}</span>
        </div>
      </div>
    </section>
  );
}
