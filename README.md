# Notes App (React + Vite)

Clean, responsive note-taking web app upgraded from a 2023 CodeSandbox static template (`react-scripts@4`) to **React 18 + Vite 6**.

## What Was Fixed & Added
- Migrated off broken `react-scripts@4.0.0` to **Vite 6** (builds cleanly on Node 20/22/24 LTS).
- Removed mixed CommonJS `require("react")` calls inside ES modules.
- Fixed `"Copywrite"` typo in footer.
- Added full **create, edit, pin, search, delete**, and **`localStorage` persistence**.

## Quickstart

```bash
npm install
npm run dev
```

## Production Build

```bash
npm run build
npm run preview
```

## License

MIT — see [`LICENSE`](LICENSE).
