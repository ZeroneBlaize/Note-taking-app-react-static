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
- **Installable Offline PWA** — includes `manifest.webmanifest` and a lightweight relative-scope service worker for GitHub Pages subpath hosting.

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
