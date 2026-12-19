import React from "react";

function Heading({ query, onQueryChange, noteCount }) {
  return (
    <header className="topbar">
      <div>
        <h1>Notes</h1>
        <span className="subtitle">{noteCount} saved locally</span>
      </div>
      <input
        type="search"
        className="search-input"
        placeholder="Search notes..."
        aria-label="Search notes"
        value={query}
        onChange={(e) => onQueryChange(e.target.value)}
      />
    </header>
  );
}

export default Heading;
