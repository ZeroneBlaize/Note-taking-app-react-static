import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  applyAutocompleteSuggestion,
  detectAutocompleteTrigger,
  handleSmartEnter,
  handleSmartTab,
  type AutocompleteTrigger,
} from '../lib/editorHelpers';
import {
  FOLDERS,
  computeNoteStats,
  extractTags,
  extractWikiLinks,
  formatRelativeTime,
  getTemplates,
} from '../lib/notesUtils';
import type { EditorMode, NoteFolder, NoteItem, NoteTemplate } from '../types';
import { SafeMarkdown } from './SafeMarkdown';

interface NoteEditorProps {
  note: NoteItem;
  mode: EditorMode;
  backlinks: NoteItem[];
  resolvedTitles: ReadonlySet<string>;
  allTitles: readonly string[];
  allTags: readonly string[];
  storageLabel: string;
  focusMode: boolean;
  onToggleFocus: () => void;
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

const SNIPPETS: Array<{ label: string; before: string; after?: string; placeholder?: string; block?: boolean }> = [
  { label: 'H2', before: '## ', placeholder: 'Heading', block: true },
  { label: 'Bold', before: '**', after: '**', placeholder: 'bold' },
  { label: 'Italic', before: '*', after: '*', placeholder: 'italic' },
  { label: 'Code', before: '`', after: '`', placeholder: 'code' },
  { label: 'Task', before: '- [ ] ', placeholder: 'To-do item', block: true },
  { label: 'Quote', before: '> ', placeholder: 'Quote', block: true },
  { label: 'Link', before: '[[', after: ']]', placeholder: 'Note Title' },
  { label: '#Tag', before: '#', placeholder: 'tag' },
];

export function NoteEditor({
  note,
  mode,
  backlinks,
  resolvedTitles,
  allTitles,
  allTags,
  storageLabel,
  focusMode,
  onToggleFocus,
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
  const pendingSelectionRef = useRef<{ start: number; end: number } | null>(null);
  const templates = useMemo(() => getTemplates(), []);
  const [acTrigger, setAcTrigger] = useState<AutocompleteTrigger | null>(null);
  const [acIndex, setAcIndex] = useState(0);
  const [showFormatBar, setShowFormatBar] = useState(false);

  const stats = useMemo(() => computeNoteStats(note.body), [note.body]);
  const noteTags = useMemo(() => extractTags(`${note.title}\n${note.body}`), [note.title, note.body]);
  const outgoingLinks = useMemo(() => extractWikiLinks(note.body), [note.body]);

  const suggestions = useMemo<Array<{ value: string; label: string; hint: string }>>(() => {
    if (!acTrigger) return [];
    const q = acTrigger.query.trim().toLowerCase();
    if (acTrigger.kind === 'wikilink') {
      const matches = allTitles
        .filter((t) => t && t.toLowerCase() !== note.title.trim().toLowerCase())
        .filter((t) => !q || t.toLowerCase().includes(q))
        .slice(0, 7)
        .map((t) => ({ value: t, label: t, hint: 'Note' }));
      if (q && !allTitles.some((t) => t.toLowerCase() === q)) {
        matches.push({ value: acTrigger.query.trim(), label: `Create "${acTrigger.query.trim()}"`, hint: 'New' });
      }
      return matches;
    }
    return allTags
      .filter((t) => !q || t.toLowerCase().includes(q))
      .slice(0, 7)
      .map((t) => ({ value: t, label: `#${t}`, hint: 'Tag' }));
  }, [acTrigger, allTitles, allTags, note.title]);

  function refreshAutocomplete(nextBody: string, caret: number) {
    const trig = detectAutocompleteTrigger(nextBody, caret);
    setAcTrigger(trig);
    setAcIndex(0);
  }

  useLayoutEffect(() => {
    const pending = pendingSelectionRef.current;
    const el = textareaRef.current;
    if (!pending || !el) return;
    pendingSelectionRef.current = null;
    el.focus();
    el.setSelectionRange(pending.start, pending.end);
  }, [note.body]);

  function applyEdit(nextBody: string, start: number, end: number) {
    pendingSelectionRef.current = { start, end };
    onUpdate(note.id, { body: nextBody });
  }

  function insertSnippet(before: string, after = '', placeholder = '', block = false) {
    const el = textareaRef.current;
    if (!el) {
      const sep = note.body && !note.body.endsWith('\n') ? '\n' : '';
      onUpdate(note.id, { body: `${note.body}${sep}${before}${placeholder}${after}` });
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    if (block) {
      const lineStart = note.body.lastIndexOf('\n', start - 1) + 1;
      const lineEndIdx = note.body.indexOf('\n', end);
      const lineEnd = lineEndIdx === -1 ? note.body.length : lineEndIdx;
      const currentLine = note.body.slice(lineStart, lineEnd);
      const alreadyBlock = /^(?:## |### |# |[-*]\s+\[[ xX]\]\s*|[-*]\s+|>\s+)/.test(currentLine);
      if (alreadyBlock) {
        const insert = `\n${before}${placeholder}`;
        const nextBody = `${note.body.slice(0, lineEnd)}${insert}${note.body.slice(lineEnd)}`;
        const selStart = lineEnd + 1 + before.length;
        applyEdit(nextBody, selStart, selStart + placeholder.length);
        return;
      }
      const selected = note.body.slice(start, end) || placeholder;
      const needsLeadNewline = start > 0 && note.body[start - 1] !== '\n';
      const lead = needsLeadNewline ? '\n' : '';
      const nextBody = `${note.body.slice(0, start)}${lead}${before}${selected}${after}${note.body.slice(end)}`;
      const selStart = start + lead.length + before.length;
      applyEdit(nextBody, selStart, selStart + selected.length);
      return;
    }
    const selected = note.body.slice(start, end) || placeholder;
    const nextBody = `${note.body.slice(0, start)}${before}${selected}${after}${note.body.slice(end)}`;
    const selStart = start + before.length;
    applyEdit(nextBody, selStart, selStart + selected.length);
  }

  function acceptSuggestion(value: string) {
    if (!acTrigger) return;
    const res = applyAutocompleteSuggestion(note.body, acTrigger, value);
    setAcTrigger(null);
    setAcIndex(0);
    applyEdit(res.body, res.selectionStart, res.selectionEnd);
  }

  function onTextareaKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    const el = e.currentTarget;

    // Autocomplete popup keyboard controls
    if (acTrigger && suggestions.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setAcIndex((i) => (i + 1) % suggestions.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setAcIndex((i) => (i - 1 + suggestions.length) % suggestions.length);
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        acceptSuggestion(suggestions[acIndex]?.value ?? suggestions[0].value);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setAcTrigger(null);
        return;
      }
    }

    // Inline formatting shortcuts (Ctrl/Cmd + B / I / E)
    if (e.ctrlKey || e.metaKey) {
      const key = e.key.toLowerCase();
      if (key === 'b') {
        e.preventDefault();
        insertSnippet('**', '**', 'bold');
        return;
      }
      if (key === 'i') {
        e.preventDefault();
        insertSnippet('*', '*', 'italic');
        return;
      }
      if (key === 'e') {
        e.preventDefault();
        insertSnippet('`', '`', 'code');
        return;
      }
    }

    // Smart Enter list continuation (always read live textarea DOM value/caret)
    if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.metaKey) {
      const res = handleSmartEnter(el.value, el.selectionStart, el.selectionEnd);
      if (res) {
        e.preventDefault();
        setAcTrigger(null);
        applyEdit(res.body, res.selectionStart, res.selectionEnd);
      }
      return;
    }

    // Smart Tab / Shift+Tab indentation
    if (e.key === 'Tab') {
      e.preventDefault();
      const res = handleSmartTab(el.value, el.selectionStart, el.selectionEnd, e.shiftKey);
      applyEdit(res.body, res.selectionStart, res.selectionEnd);
    }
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
          <button
            type="button"
            className={`btn desktop-only${focusMode ? ' btn-accent-active' : ''}`}
            aria-pressed={focusMode}
            onClick={onToggleFocus}
          >
            {focusMode ? 'Exit Focus' : 'Focus'}
          </button>
          {mode !== 'preview' && (
            <button
              type="button"
              className={`btn${showFormatBar ? ' btn-accent-active' : ''}`}
              aria-pressed={showFormatBar}
              aria-label="Toggle formatting bar"
              onClick={() => setShowFormatBar((v) => !v)}
            >
              Aa
            </button>
          )}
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

      {mode !== 'preview' && showFormatBar && (
        <div className="format-strip" role="toolbar" aria-label="Markdown formatting">
          {SNIPPETS.map((s) => (
            <button
              key={s.label}
              type="button"
              className="fmt-btn"
              onClick={() => insertSnippet(s.before, s.after, s.placeholder, s.block)}
            >
              {s.label}
            </button>
          ))}
        </div>
      )}

      <div className={`editor-body mode-${mode}`}>
        {mode !== 'preview' && (
          <div className="editor-write-wrap">
            <textarea
              ref={textareaRef}
              className="editor-textarea"
              aria-label="Note body"
              placeholder="Write in Markdown… Type [[ for link autocomplete, # for tags, - [ ] for checklists (Enter continues lists, Tab indents)"
              value={note.body}
              onChange={(e) => {
                const next = e.target.value;
                onUpdate(note.id, { body: next });
                refreshAutocomplete(next, e.target.selectionStart);
              }}
              onClick={(e) => refreshAutocomplete(note.body, e.currentTarget.selectionStart)}
              onKeyDown={onTextareaKeyDown}
              onBlur={() => {
                // Slight delay lets suggestion button clicks register first
                window.setTimeout(() => setAcTrigger(null), 120);
              }}
            />
            {acTrigger && suggestions.length > 0 && (
              <div className="ac-popup" role="listbox" aria-label={acTrigger.kind === 'wikilink' ? 'Link suggestions' : 'Tag suggestions'}>
                <div className="ac-head">
                  {acTrigger.kind === 'wikilink' ? 'Link to note' : 'Insert tag'} · ↑↓ ↵ Tab
                </div>
                {suggestions.map((item, idx) => (
                  <button
                    key={`${item.hint}-${item.value}`}
                    type="button"
                    role="option"
                    aria-selected={idx === acIndex}
                    className={`ac-item${idx === acIndex ? ' selected' : ''}`}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      acceptSuggestion(item.value);
                    }}
                  >
                    <span>{item.label}</span>
                    <span className="palette-hint">{item.hint}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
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
          <span className="saved-pill">{storageLabel} · {formatRelativeTime(note.updatedAt)}</span>
        </div>
      </div>
    </section>
  );
}
