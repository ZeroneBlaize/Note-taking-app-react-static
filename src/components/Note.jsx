import React, { useState } from "react";

function Note({ note, onDelete, onTogglePin, onUpdate }) {
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(note.title);
  const [draftBody, setDraftBody] = useState(note.body);

  function saveEdit(e) {
    e.preventDefault();
    const cleanTitle = draftTitle.trim();
    const cleanBody = draftBody.trim();
    if (!cleanTitle && !cleanBody) return;
    onUpdate(note.id, {
      title: cleanTitle || "Untitled",
      body: cleanBody,
    });
    setEditing(false);
  }

  return (
    <article className={`note${note.pinned ? " pinned" : ""}`}>
      {editing ? (
        <form onSubmit={saveEdit} className="note-edit-form">
          <input
            value={draftTitle}
            onChange={(e) => setDraftTitle(e.target.value)}
            placeholder="Title"
          />
          <textarea
            rows={4}
            value={draftBody}
            onChange={(e) => setDraftBody(e.target.value)}
            placeholder="Write your note..."
          />
          <div className="note-actions">
            <button type="submit" className="btn-primary">Save</button>
            <button type="button" onClick={() => setEditing(false)}>Cancel</button>
          </div>
        </form>
      ) : (
        <>
          <div className="note-header">
            <h2>{note.title}</h2>
            {note.pinned && <span className="pin-badge">Pinned</span>}
          </div>
          <p>{note.body}</p>
          <div className="note-actions">
            <button type="button" onClick={() => onTogglePin(note.id)}>
              {note.pinned ? "Unpin" : "Pin"}
            </button>
            <button
              type="button"
              onClick={() => {
                setDraftTitle(note.title);
                setDraftBody(note.body);
                setEditing(true);
              }}
            >
              Edit
            </button>
            <button type="button" className="btn-danger" onClick={() => onDelete(note.id)}>
              Delete
            </button>
          </div>
        </>
      )}
    </article>
  );
}

export default Note;
