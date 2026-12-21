# Folio Notes — Local-First Markdown Workspace

Clean, local-first **TypeScript + React 18 + Vite 6** note workspace with folders, safe Markdown preview, undo delete, keyboard search, and validated JSON/Markdown import-export.

![Folio Notes desktop preview](docs/screenshots/desktop.png)

## Features
- **Safe Markdown Preview:** Renders headings, bullets, bold text, and inline code via pure React JSX (`src/components/SafeMarkdown.tsx`) with zero `dangerouslySetInnerHTML`.
- **Fast Organization:** Folders (`Work`, `Research`, `Ideas`, `Personal`), pinning, instant search (`Ctrl+K`), edit/delete, and one-click **Undo** bar.
- **Portable Backups:** Schema-validated JSON import (capped at 2 MB / 1,000 notes), JSON export, and Markdown export.
- **Zero Backend, Zero Secrets:** Persists locally in browser `localStorage`; deploys free to GitHub Pages via [`.github/workflows/pages.yml`](.github/workflows/pages.yml).

## Quickstart

```bash
npm install
npm run dev
```

## Verification

```bash
npm run verify
```

Runs `tsc --noEmit`, ESLint, dependency license audit (`scripts/check-licenses.mjs`), Vitest (`4` tests), and Vite production build.

## Docs & Contact
- [`SECURITY.md`](SECURITY.md) · [`CREDITS.md`](CREDITS.md) · [`AGENTS.md`](AGENTS.md) · [`CLAUDE.md`](CLAUDE.md)
- Contact: [zeroneblaize+github@gmail.com](mailto:zeroneblaize+github@gmail.com)
- License: MIT — see [`LICENSE`](LICENSE).
