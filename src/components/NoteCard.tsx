import React, { useState } from 'react';
import { FOLDERS } from '../lib/notesUtils';
import type { NoteFolder, NoteItem } from '../types';
import { SafeMarkdown } from './SafeMarkdown';

interface NoteCardProps {
  note: NoteItem;
  preview: boolean;
  onTogglePin: (id: string) => void;
  onDelete: (id: string) => void;
  onUpdate: (id: string, patch: Pick<NoteItem, 'title' | 'body' | 'folder'>) => void;
}

export function NoteCard({ note, preview, onTogglePin, onDelete, onUpdate }: NoteCardProps) {
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(note.title);
  const [draftBody, setDraftBody] = useState(note.body);
  const [draftFolder, setDraftFolder] = useState<NoteFolder>(note.folder);

  function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!draftTitle.trim() && !draftBody.trim()) return;
    onUpdate(note.id, {
      title: draftTitle.trim() || 'Untitled',
      body: draftBody,
      folder: draftFolder,
    });
    setEditing(false);
  }

  return (
    <article className={`note${note.pinned ? ' pinned' : ''}`}>
      {editing ? (
        <form onSubmit={saveEdit} className="note-edit-form">
          <input value={draftTitle} onChange={(e) => setDraftTitle(e.target.value)} placeholder="Title" />
          <select value={draftFolder} onChange={(e) => setDraftFolder(e.target.value as NoteFolder)}>
            {FOLDERS.map((f) => (
              <option key={f} value={f}>{f}</option>
            ))}
          </select>
          <textarea rows={4} value={draftBody} onChange={(e) => setDraftBody(e.target.value)} placeholder="Write note..." />
          <div className="note-actions">
            <button type="submit" className="btn btn-primary">Save</button>
            <button type="button" className="btn" onClick={() => setEditing(false)}>Cancel</button>
          </div>
        </form>
      ) : (
        <>
          <div className="note-header">
            <div>
              <span className="folder-tag">{note.folder}</span>
              <h2>{note.title}</h2>
            </div>
            {note.pinned && <span className="pin-badge">Pinned</span>}
          </div>
          {preview ? (
            <SafeMarkdown text={note.body} />
          ) : (
            <p className="plain-body">{note.body}</p>
          )}
          <div className="note-actions">
            <button type="button" className="btn-ghost" onClick={() => onTogglePin(note.id)}>
              {note.pinned ? 'Unpin' : 'Pin'}
            </button>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                setDraftTitle(note.title);
                setDraftBody(note.body);
                setDraftFolder(note.folder);
                setEditing(true);
              }}
            >
              Edit
            </button>
            <button type="button" className="btn-ghost danger" onClick={() => onDelete(note.id)}>
              Delete
            </button>
          </div>
        </>
      )}
    </article>
  );
}
