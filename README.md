# Folio Notes — Local-First Markdown Workspace

**Live app:** [zeroneblaize.github.io/folio-notes](https://zeroneblaize.github.io/folio-notes/)

Fast, offline-first **TypeScript + React 18 + Vite 6** note workspace designed around the daily workflows users actually keep using in communities like `r/ObsidianMD`, `r/PKMS`, `r/Logseq`, and `r/Notion` — without plugins, accounts, sync lock-in, or blank-canvas setup.

![Folio Notes desktop preview](docs/screenshots/desktop.png)

## Why these features (Reddit & GitHub synthesis)
People leave Notion for speed and plain-text ownership, and leave plugin-heavy tools because of tinkering fatigue. Folio Notes ships only the core habits that stick:

- **One-click Daily Note (`Today`)** — opens or creates today's `YYYY-MM-DD` log with focus tasks and quick capture.
- **Interactive Checklists & Open Tasks Roll-Up** — click `- [ ]` / `- [x]` directly inside preview, and manage every unchecked task across all notes in **Open Tasks**.
- **Bidirectional `[[Wikilinks]]` & Backlinks** — link notes inline with `[[Title]]` or `[[Title|Alias]]`; click an unresolved link to create the note, and view incoming **Backlinks** at the bottom of each note.
- **Inline `#tags`** — write `#research` or `#meeting` naturally anywhere in a note; auto-extracted into the sidebar filter (code blocks ignored).
- **Command Palette / Quick Switcher (`Ctrl+K` / `Cmd+K`)** — keyboard-first jump to any note, Daily Note, template, Tasks, Trash, theme, or export.
- **Grouped Starter Templates** — **General** (`Blank Note`, `Quick Checklist`, `Daily Log`, `Meeting Notes`, `Weekly Review`) listed first, followed by **Specific** (`Research / Paper Note`, `Project / Build Spec`, `Book / Article Summary`, `Personal Journal`). Selecting a template creates a new note (or fills a blank note in place).
- **Split / Write / Preview Editor** — auto-saves to browser `localStorage`, live word/char/read-time stats, formatting strip, and System / Light / Dark theme.
- **Safe Markdown Renderer (zero `dangerouslySetInnerHTML`)** — pure React JSX supporting `#`/`##`/`###` headings, blockquotes, fenced code blocks, numbered & bullet lists, interactive tasks, `**bold**`, `*italic*`, `` `code` ``, `[[wikilinks]]`, `#tags`, and `http`/`https`/`mailto`-validated links.
- **True `.md` Ownership & Recoverable Trash** — import `.md`, `.txt`, or `.json` files (with YAML frontmatter parsing and 2 MB cap), download individual notes as `.md` with Obsidian/Logseq-compatible frontmatter, export full JSON/Markdown backups, and recover deleted notes from **Trash**.
- **IndexedDB + Real Local Folder Sync** — automatically migrates from `localStorage` to **IndexedDB** (removing the ~5 MB cap), and on Chrome/Edge lets you link a real disk folder (**Open Local Folder**) to read/write plain `.md` files with YAML frontmatter compatible with Obsidian, Logseq, and VS Code.
- **Smart Markdown Editor** — `Enter` continues `- [ ]`, `- `, `* `, `1. `, and `> ` lists (exits cleanly on an empty item), `Tab` / `Shift+Tab` indents/outdents, `Ctrl/Cmd+B/I/E` formats selection, and typing `[[` or `#` opens keyboard-navigable note-link and tag autocomplete.
- **Optional Encrypted GitHub Gist Sync** — sync across desktop and mobile free using your own `gist`-scoped GitHub token directly from the browser (`api.github.com`), with optional client-side **PBKDF2 + AES-256-GCM** passphrase encryption and timestamp-based merge.
- **Installable Offline PWA & Mobile-First UX** — 4-item mobile bottom navigation bar (`Notes`, `Today`, `Tasks`, `Jump`), native modal `<dialog>` palette, `100dvh` + safe-area insets, `44px` touch targets, and network-first HTML caching (`sw.js`).

## Keyboard Shortcuts
| Shortcut | Action |
| :--- | :--- |
| `Ctrl+K` / `Cmd+K` | Open Quick Switcher / Command Palette |
| `Ctrl+Alt+N` / `Cmd+Alt+N` | Create a new blank note |
| `↑` / `↓` / `Enter` / `Esc` | Navigate, run, or close the Command Palette |

## Quickstart

```bash
npm install
npm run dev
```

## Verification

```bash
npm run verify
```

Runs `tsc --noEmit`, `eslint .`, `scripts/check-licenses.mjs`, `vitest run`, and `vite build`.

## Docs & Policies
- [SECURITY.md](SECURITY.md) · [CREDITS.md](CREDITS.md) · [LICENSE](LICENSE) · [AGENTS.md](AGENTS.md)
