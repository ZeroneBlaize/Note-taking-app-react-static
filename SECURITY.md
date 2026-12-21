# Security Policy

## Privacy & XSS Guarantees
- **Zero backend, zero telemetry, zero API keys:** All notes remain in browser `localStorage`.
- **Safe Markdown Rendering:** `src/components/SafeMarkdown.tsx` renders headings, bullets, bold, and inline code strictly as React JSX elements — no `dangerouslySetInnerHTML`.
- **Validated JSON Import:** Capped at 2 MB and 1,000 notes; folder tags, titles, body lengths, and timestamps are validated before loading.
- **License Audit:** `npm run check:licenses` enforces approved OSS licenses in CI.

## Reporting Issues
Contact: [zeroneblaize+github@gmail.com](mailto:zeroneblaize+github@gmail.com).
