![Folio Notes banner](public/og-image.png)

# Folio Notes — Local-First Markdown Workspace

**Live app:** [zeroneblaize.github.io/folio-notes](https://zeroneblaize.github.io/folio-notes/)

Calm, offline-first **TypeScript + React 18 + Vite 6** note workspace designed around the daily workflows users actually keep using in communities like `r/ObsidianMD`, `r/PKMS`, `r/Logseq`, and `r/Notion` — without plugins, mandatory accounts, sync lock-in, or blank-canvas setup.

![Folio Notes desktop workspace](docs/screenshots/desktop.png)

## Gallery
| Sign-In (Key-Free Auth) | Dedicated Settings & Palettes | Mobile (`375×812`) |
| :---: | :---: | :---: |
| ![Folio Notes Auth Gate](docs/screenshots/auth.png) | ![Folio Notes Settings](docs/screenshots/settings.png) | ![Folio Notes Mobile](docs/screenshots/mobile.png) |

## Why these features (Reddit & GitHub synthesis)
People leave Notion for speed and plain-text ownership, and leave plugin-heavy tools because of tinkering fatigue. Folio Notes ships only the core habits that stick:

- **One-click Daily Note (`Today`)** — opens or creates today's `YYYY-MM-DD` log with focus tasks and quick capture.
- **Interactive Checklists & Open Tasks Roll-Up** — click `- [ ]` / `- [x]` directly inside preview, and manage every unchecked task across all notes in **Open Tasks**.
- **Bidirectional `[[Wikilinks]]` & Backlinks** — link notes inline with `[[Title]]` or `[[Title|Alias]]`; click an unresolved link to create the note, and view incoming **Backlinks** at the bottom of each note.
- **Inline `#tags`** — write `#research` or `#meeting` naturally anywhere in a note; auto-extracted into the sidebar filter (code blocks ignored).
- **Command Palette / Quick Switcher (`Ctrl+K` / `Cmd+K`)** — keyboard-first jump to any note, Daily Note, template, Tasks, Trash, theme, or export.
- **Grouped Starter Templates** — **General** (`Blank Note`, `Quick Checklist`, `Daily Log`, `Meeting Notes`, `Weekly Review`) listed first, followed by **Specific** (`Research / Paper Note`, `Project / Build Spec`, `Book / Article Summary`, `Personal Journal`). Selecting a template creates a new note (or fills a blank note in place).
- **Minimalist Multi-Page Layout & Color Panel** — clean sidebar with a dedicated **Settings** page (6 Light/Dark palettes defaulting to monochrome `Slate`), collapsible `TAGS`, and desktop **Focus** mode (`Esc` exits).
- **Key-Free Login / Auth Gate** — salted `PBKDF2-SHA256` local accounts, optional **BYO Firebase** login (no bundled API keys), and one-click **Guest** mode.
- **Split / Write / Preview Editor** — auto-saves to **IndexedDB**, live word/char/read-time stats, toggleable **`Aa`** formatting strip, and `System / Light / Dark` mode.
- **Safe Markdown Renderer (zero `dangerouslySetInnerHTML`)** — pure React JSX supporting `#`/`##`/`###` headings, blockquotes, fenced code blocks, numbered & bullet lists, interactive tasks, `**bold**`, `*italic*`, `` `code` ``, `[[wikilinks]]`, `#tags`, and `http`/`https`/`mailto`-validated links.
- **True `.md` Ownership & Recoverable Trash** — import `.md`, `.txt`, or `.json` files (with YAML frontmatter parsing and 2 MB cap), download individual notes as `.md` with Obsidian/Logseq-compatible frontmatter, export full JSON/Markdown backups, and recover deleted notes from **Trash**.
- **IndexedDB + Real Local Folder Sync** — automatically migrates from `localStorage` to **IndexedDB** (removing the ~5 MB cap), and on Chrome/Edge lets you link a real disk folder (**Open Local Folder**) to read/write plain `.md` files with YAML frontmatter compatible with Obsidian, Logseq, and VS Code.
- **Smart Markdown Editor** — `Enter` continues `- [ ]`, `- `, `* `, `1. `, and `> ` lists (exits cleanly on an empty item), `Tab` / `Shift+Tab` indents/outdents, `Ctrl/Cmd+B/I/E` formats selection, and typing `[[` or `#` opens keyboard-navigable note-link and tag autocomplete.
- **Send to Email, Share to Drive & Optional Cloud Sync** — open the tabbed **Storage, Email & Cloud Sync** dialog to:
  1. **Send to Mail / Share to Drive (Zero Setup):** pre-filled `mailto:` draft (with truncation guard + clipboard copy fallback) and native Web Share API file sharing (`.md` / `.json`) straight to Gmail, Google Drive, or Files.
  2. **Email Sync (Firebase Auth + Firestore REST):** sign in with email/password (zero backend server, zero extra npm SDK) and sync directly to `users/{uid}/vault/notes` with optional `PBKDF2 + AES-256-GCM` encryption and timestamp-based merge. Supports optional build-time `VITE_FIREBASE_API_KEY` + `VITE_FIREBASE_PROJECT_ID` env vars or user-supplied project config.
  3. **GitHub Gist Sync:** private Gist backup using your own `gist`-scoped token directly from the browser (`api.github.com`) with optional `AES-256-GCM` encryption.
- **Installable Offline PWA & Mobile-First UX** — 4-item mobile bottom navigation bar (`Notes`, `Today`, `Tasks`, `Jump`), native modal `<dialog>` palette, `100dvh` + safe-area insets, `44px` touch targets, and network-first HTML caching (`sw.js`).

## Keyboard Shortcuts
| Shortcut | Action |
| :--- | :--- |
| `Ctrl+K` / `Cmd+K` | Open Quick Switcher / Command Palette |
| `Ctrl+Alt+N` / `Cmd+Alt+N` | Create a new blank note |
| `↑` / `↓` / `Enter` / `Esc` | Navigate, run, or close the Command Palette |

## Enable Zero-Config Email Sync (Free Firebase Spark Tier)
1. Create a free Firebase project at [console.firebase.google.com](https://console.firebase.google.com/), enable **Authentication → Email/Password**, and create a **Cloud Firestore** database.
2. Deploy the hardened rules included in [`firestore.rules`](firestore.rules) (configured via [`firebase.json`](firebase.json)):
   ```bash
   npx -y firebase-tools@latest login
   npx -y firebase-tools@latest deploy --only firestore:rules --project <YOUR_PROJECT_ID>
   ```
3. In GitHub **Settings → Secrets and variables → Actions → Variables**, add:
   - `VITE_FIREBASE_API_KEY` (your Firebase Web API key; restrict HTTP referrers to `zeroneblaize.github.io/*` in Google Cloud Console)
   - `VITE_FIREBASE_PROJECT_ID` (your Firebase project ID)
4. Re-run `Deploy GitHub Pages` — visitors will now see a direct Email + Password sign-in with no API key fields required. See [`.env.example`](.env.example) for local dev.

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
