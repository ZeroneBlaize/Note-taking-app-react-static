import { useState } from 'react';
import { formatRelativeTime } from '../lib/notesUtils';
import type { NoteItem } from '../types';

interface TrashViewProps {
  notes: NoteItem[];
  onRestore: (id: string) => void;
  onDeleteForever: (id: string) => void;
  onEmptyTrash: () => void;
}

export function TrashView({ notes, onRestore, onDeleteForever, onEmptyTrash }: TrashViewProps) {
  const [confirmEmpty, setConfirmEmpty] = useState(false);

  return (
    <section className="special-view" aria-label="Trash">
      <div className="special-header">
        <div>
          <p className="eyebrow">RECOVERABLE</p>
          <h2>Trash ({notes.length})</h2>
        </div>
        {notes.length > 0 && (
          confirmEmpty ? (
            <div className="sync-row">
              <button
                type="button"
                className="btn btn-danger-outline"
                onClick={() => {
                  onEmptyTrash();
                  setConfirmEmpty(false);
                }}
              >
                Confirm Empty
              </button>
              <button type="button" className="btn" onClick={() => setConfirmEmpty(false)}>
                Cancel
              </button>
            </div>
          ) : (
            <button type="button" className="btn btn-danger-outline" onClick={() => setConfirmEmpty(true)}>
              Empty Trash
            </button>
          )
        )}
      </div>

      {notes.length === 0 ? (
        <p className="empty">Trash is empty. Deleted notes stay here until you remove them forever.</p>
      ) : (
        <div className="trash-list">
          {notes.map((n) => (
            <article key={n.id} className="trash-row">
              <div>
                <span className="folder-tag">{n.folder}</span>
                <h3>{n.title || 'Untitled'}</h3>
                <p className="trash-snippet">{n.body.slice(0, 140) || 'Empty note'}</p>
                <span className="meta-label">
                  Trashed {n.trashedAt ? formatRelativeTime(n.trashedAt) : 'recently'}
                </span>
              </div>
              <div className="trash-actions">
                <button type="button" className="btn" onClick={() => onRestore(n.id)}>
                  Restore
                </button>
                <button type="button" className="btn btn-danger-outline" onClick={() => onDeleteForever(n.id)}>
                  Delete Forever
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
