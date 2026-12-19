import React, { useEffect, useMemo, useState } from "react";
import Heading from "./Heading.jsx";
import Note from "./Note.jsx";
import Footer from "./Footer.jsx";

const STORAGE_KEY = "zeroneblaize.notes.v2";

const DEFAULT_NOTES = [
  {
    id: "starter-1",
    title: "Note #1",
    body: "A place to learn and grow at your own pace. Add, edit, pin, search, or delete notes — everything persists in localStorage.",
    pinned: true,
    updatedAt: Date.now(),
  },
];

function loadInitialNotes() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_NOTES;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : DEFAULT_NOTES;
  } catch {
    return DEFAULT_NOTES;
  }
}

function App() {
  const [notes, setNotes] = useState(loadInitialNotes);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [query, setQuery] = useState("");

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }, [notes]);

  function addNote(e) {
    e.preventDefault();
    const cleanTitle = title.trim();
    const cleanBody = body.trim();
    if (!cleanTitle && !cleanBody) return;
    setNotes((prev) => [
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title: cleanTitle || "Untitled",
        body: cleanBody,
        pinned: false,
        updatedAt: Date.now(),
      },
      ...prev,
    ]);
    setTitle("");
    setBody("");
  }

  function deleteNote(id) {
    setNotes((prev) => prev.filter((n) => n.id !== id));
  }

  function togglePin(id) {
    setNotes((prev) =>
      prev.map((n) => (n.id === id ? { ...n, pinned: !n.pinned } : n))
    );
  }

  function updateNote(id, patch) {
    setNotes((prev) =>
      prev.map((n) => (n.id === id ? { ...n, ...patch, updatedAt: Date.now() } : n))
    );
  }

  const visibleNotes = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q
      ? notes.filter(
          (n) =>
            n.title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q)
        )
      : notes;
    return [...filtered].sort((a, b) => Number(b.pinned) - Number(a.pinned));
  }, [notes, query]);

  return (
    <div className="app-shell">
      <Heading query={query} onQueryChange={setQuery} noteCount={notes.length} />

      <main className="main-content">
        <form onSubmit={addNote} className="composer">
          <input
            type="text"
            placeholder="Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <textarea
            rows={3}
            placeholder="Take a note..."
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
          <button type="submit" className="btn-primary">
            Add Note
          </button>
        </form>

        {visibleNotes.length === 0 ? (
          <p className="empty-state">No matching notes found.</p>
        ) : (
          <section className="notes-grid" aria-label="Notes list">
            {visibleNotes.map((note) => (
              <Note
                key={note.id}
                note={note}
                onDelete={deleteNote}
                onTogglePin={togglePin}
                onUpdate={updateNote}
              />
            ))}
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
}

export default App;
