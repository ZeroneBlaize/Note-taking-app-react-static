# Credits & Upstream Sources

**Folio Notes** does **not** vendor third-party agent skill files directly in GitHub. Upstream skills are declared in [`skills-lock.json`](skills-lock.json) and installed locally from source:

```bash
npx skills install
npx skills update
```

- **Humanizer (`blader/humanizer`)** — Siqi Chen (`@blader`), [github.com/blader/humanizer](https://github.com/blader/humanizer) (MIT) & [Wikipedia `WP:AISIGNS`](https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing) (CC BY-SA 4.0).
- **Core OSS:** React (MIT), Vite (MIT), TypeScript (Apache-2.0), ESLint (MIT), Vitest (MIT), Vercel Labs [`skills`](https://github.com/vercel-labs/skills) (MIT).
