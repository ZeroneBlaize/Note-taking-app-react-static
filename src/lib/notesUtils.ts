import type { NoteFolder, NoteItem, NoteStats, NoteTemplate, TaskEntry } from '../types';

export const FOLDERS: readonly NoteFolder[] = [
  'Work',
  'Research',
  'Ideas',
  'Personal',
];

export const MAX_IMPORT_BYTES = 2 * 1024 * 1024;
export const MAX_NOTES_IMPORT = 1000;
export const MAX_TITLE_LENGTH = 140;
export const MAX_BODY_LENGTH = 50000;

export function getDailyNoteDate(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatDailyTemplate(dateStr: string): string {
  return [
    `## Focus for ${dateStr}`,
    '- [ ] Top priority task',
    '- [ ] Follow-up item',
    '',
    '## Quick Capture',
    '- Jot ideas, links, or meeting notes here — tag with #daily or link [[Welcome to Folio Notes]]',
    '',
    '## End-of-Day Note',
    '- What moved forward today?',
  ].join('\n');
}

export function getTemplates(now: Date = new Date()): NoteTemplate[] {
  const dateStr = getDailyNoteDate(now);
  return [
    // General templates — work for anyone
    {
      id: 'blank',
      category: 'General',
      label: 'Blank Note',
      folder: 'Ideas',
      title: 'Untitled',
      body: '',
    },
    {
      id: 'checklist',
      category: 'General',
      label: 'Quick Checklist',
      folder: 'Personal',
      title: `Checklist — ${dateStr}`,
      body: [
        '## To Do',
        '- [ ] ',
        '- [ ] ',
        '- [ ] ',
        '',
        '## Notes',
        '- ',
        '',
        '#checklist',
      ].join('\n'),
    },
    {
      id: 'daily',
      category: 'General',
      label: 'Daily Log',
      folder: 'Personal',
      title: dateStr,
      body: formatDailyTemplate(dateStr),
    },
    {
      id: 'meeting',
      category: 'General',
      label: 'Meeting Notes',
      folder: 'Work',
      title: `Meeting — ${dateStr}`,
      body: [
        '## Context',
        '- Attendees: ',
        '- Goal: ',
        '',
        '## Key Decisions',
        '- ',
        '',
        '## Action Items',
        '- [ ] Owner — next step',
        '',
        '#meeting',
      ].join('\n'),
    },
    {
      id: 'weekly',
      category: 'General',
      label: 'Weekly Review',
      folder: 'Ideas',
      title: `Weekly Review — ${dateStr}`,
      body: [
        '## Wins',
        '- ',
        '',
        '## Open Loops',
        '- [ ] Review unchecked tasks in Open Tasks',
        '- [ ] Archive stale notes or clear Trash',
        '',
        '## Next Week Focus',
        '- ',
        '',
        '#review',
      ].join('\n'),
    },
    // Specific templates — tailored workflows
    {
      id: 'research',
      category: 'Specific',
      label: 'Research / Paper Note',
      folder: 'Research',
      title: 'Research Summary',
      body: [
        '## Question',
        'What problem or paper is this note answering?',
        '',
        '## Method & Findings',
        '- Key result or equation',
        '- Dataset / assumption to double-check',
        '',
        '## Sources & Follow-ups',
        '- [ ] Verify citation and source URL',
        '- [ ] Link related note via [[Field Reading Checklist]]',
        '',
        '#research',
      ].join('\n'),
    },
    {
      id: 'project',
      category: 'Specific',
      label: 'Project / Build Spec',
      folder: 'Work',
      title: 'Project Spec',
      body: [
        '## Goal',
        'What are we building and why now?',
        '',
        '## Scope',
        '- In scope: ',
        '- Out of scope: ',
        '',
        '## Milestones',
        '- [ ] First working version',
        '- [ ] Test & review',
        '- [ ] Ship',
        '',
        '#project',
      ].join('\n'),
    },
    {
      id: 'reading',
      category: 'Specific',
      label: 'Book / Article Summary',
      folder: 'Ideas',
      title: 'Reading Summary',
      body: [
        '## Source',
        '- Title / Author: ',
        '- Link: ',
        '',
        '## Key Takeaways',
        '- ',
        '- ',
        '',
        '## Quotes & Questions',
        '> ',
        '',
        '#reading',
      ].join('\n'),
    },
    {
      id: 'journal',
      category: 'Specific',
      label: 'Personal Journal',
      folder: 'Personal',
      title: `Journal — ${dateStr}`,
      body: [
        '## What happened today',
        '- ',
        '',
        '## What felt good / hard',
        '- ',
        '',
        '## One thought to carry forward',
        '- ',
        '',
        '#journal',
      ].join('\n'),
    },
  ];
}

export const TEMPLATES: readonly NoteTemplate[] = getTemplates();

export const DEFAULT_NOTES: NoteItem[] = [
  {
    id: 'starter-1',
    title: 'Welcome to Folio Notes',
    body: [
      'A calm, local-first Markdown workspace built for speed — no plugins, no login, no lock-in.',
      '',
      '## What to try right now',
      '- [x] Open notes directly from your browser `localStorage`',
      '- [ ] Press **Ctrl+K** (or **Cmd+K**) to jump to any note, template, or command',
      '- [ ] Click **Today** in the sidebar to start your daily capture log',
      '- [ ] Click [[Field Reading Checklist]] to test bidirectional links & backlinks',
      '- [ ] Filter your workspace with inline hashtags like #guide or #workflow',
      '',
      '> Tip: Everything exports cleanly as plain `.md` files with YAML frontmatter — compatible with Obsidian, Logseq, and VS Code.',
      '',
      '#guide #workflow',
    ].join('\n'),
    folder: 'Ideas',
    pinned: true,
    createdAt: 1734652800000,
    updatedAt: 1734652800000,
    trashedAt: null,
    kind: 'note',
  },
  {
    id: 'starter-2',
    title: 'Field Reading Checklist',
    body: [
      'Connected from [[Welcome to Folio Notes]] — check the **Backlinks** section below.',
      '',
      '## Tasks',
      '- [ ] Re-check ERA5 grid spacing before batching runs',
      '- [ ] Verify station QC thresholds for outliers',
      '- [x] Draft summary plot labels in plain units',
      '',
      '```text',
      'qc_status = "passed" if residual_std < 3.0 else "flag"',
      '```',
      '',
      '#research #checklist',
    ].join('\n'),
    folder: 'Research',
    pinned: false,
    createdAt: 1734566400000,
    updatedAt: 1734566400000,
    trashedAt: null,
    kind: 'note',
  },
  {
    id: 'starter-3',
    title: 'Shipping Notes Shortcut Sheet',
    body: [
      'Built around the workflows people actually keep using:',
      '',
      '1. **Daily Notes** as your zero-friction inbox',
      '2. **Checklists** rolled up automatically into Open Tasks',
      '3. **Wikilinks** (`[[Note Title]]`) for just-in-time structure',
      '4. **Quick Switcher** (`Ctrl+K`) so your hands stay on the keyboard',
      '5. **Trash recovery** & plain `.md` exports so nothing is ever lost',
      '',
      '#workflow #shortcuts',
    ].join('\n'),
    folder: 'Work',
    pinned: false,
    createdAt: 1734480000000,
    updatedAt: 1734480000000,
    trashedAt: null,
    kind: 'note',
  },
];

function stripCodeBlocksAndInlineCode(text: string): string {
  const withoutFences = text.replace(/```[\s\S]*?```/g, '');
  return withoutFences.replace(/`[^`\n]+`/g, '');
}

export function extractTags(text: string): string[] {
  const cleaned = stripCodeBlocksAndInlineCode(text);
  const found = new Set<string>();
  const re = /(?:^|[\s([,;])#([a-zA-Z][a-zA-Z0-9_-]{0,31})\b/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(cleaned)) !== null) {
    found.add(match[1].toLowerCase());
  }
  return [...found];
}

export function collectAllTags(notes: readonly NoteItem[]): Array<{ tag: string; count: number }> {
  const counts = new Map<string, number>();
  for (const note of notes) {
    if (note.trashedAt) continue;
    for (const tag of extractTags(`${note.title}\n${note.body}`)) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => (b.count !== a.count ? b.count - a.count : a.tag.localeCompare(b.tag)));
}

export function extractWikiLinks(text: string): string[] {
  const cleaned = stripCodeBlocksAndInlineCode(text);
  const found = new Set<string>();
  const re = /\[\[([^\]|\n]+)(?:\|[^\]\n]*)?\]\]/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(cleaned)) !== null) {
    const target = match[1].trim();
    if (target) found.add(target);
  }
  return [...found];
}

export function findNoteByTitle(
  notes: readonly NoteItem[],
  title: string,
): NoteItem | undefined {
  const needle = title.trim().toLowerCase();
  if (!needle) return undefined;
  return notes.find((n) => !n.trashedAt && n.title.trim().toLowerCase() === needle);
}

export function computeBacklinks(
  notes: readonly NoteItem[],
  targetTitle: string,
  excludeId: string,
): NoteItem[] {
  const needle = targetTitle.trim().toLowerCase();
  if (!needle) return [];
  return notes.filter((n) => {
    if (n.trashedAt || n.id === excludeId) return false;
    const links = extractWikiLinks(n.body);
    return links.some((link) => link.trim().toLowerCase() === needle);
  });
}

export function extractTasks(notes: readonly NoteItem[]): TaskEntry[] {
  const tasks: TaskEntry[] = [];
  for (const note of notes) {
    if (note.trashedAt) continue;
    const lines = note.body.split('\n');
    let inFence = false;
    for (let i = 0; i < lines.length; i += 1) {
      const trimmed = lines[i].trim();
      if (trimmed.startsWith('```')) {
        inFence = !inFence;
        continue;
      }
      if (inFence) continue;
      const match = /^[-*]\s+\[([ xX])\]\s+(.*)$/.exec(trimmed);
      if (match) {
        tasks.push({
          noteId: note.id,
          noteTitle: note.title,
          folder: note.folder,
          lineIndex: i,
          done: match[1].toLowerCase() === 'x',
          text: match[2].trim(),
        });
      }
    }
  }
  return tasks;
}

export function toggleTaskLine(body: string, lineIndex: number): string {
  const lines = body.split('\n');
  if (lineIndex < 0 || lineIndex >= lines.length) return body;
  const line = lines[lineIndex];
  const toggled = line.replace(/^(\s*[-*]\s+)\[([ xX])\](\s+)/, (_m, p1: string, state: string, p3: string) => {
    const next = state.toLowerCase() === 'x' ? ' ' : 'x';
    return `${p1}[${next}]${p3}`;
  });
  if (toggled === line) return body;
  lines[lineIndex] = toggled;
  return lines.join('\n');
}

export function computeNoteStats(body: string): NoteStats {
  const trimmed = body.trim();
  const words = trimmed ? trimmed.split(/\s+/).length : 0;
  const chars = body.length;
  const readMinutes = words === 0 ? 0 : Math.max(1, Math.ceil(words / 220));
  let openTasks = 0;
  let doneTasks = 0;
  let inFence = false;
  for (const line of body.split('\n')) {
    const t = line.trim();
    if (t.startsWith('```')) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const match = /^[-*]\s+\[([ xX])\]\s+/.exec(t);
    if (match) {
      if (match[1].toLowerCase() === 'x') doneTasks += 1;
      else openTasks += 1;
    }
  }
  return { words, chars, readMinutes, openTasks, doneTasks };
}

export function isSafeUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' || parsed.protocol === 'mailto:';
  } catch {
    return false;
  }
}

export function filterAndSortNotes(
  notes: readonly NoteItem[],
  query = '',
  folder: NoteFolder | 'All' = 'All',
  tagFilter = '',
  includeTrashed = false,
): NoteItem[] {
  const q = query.trim().toLowerCase();
  const tagNeedle = tagFilter.trim().toLowerCase().replace(/^#/, '');
  const filtered = notes.filter((n) => {
    if (includeTrashed ? !n.trashedAt : Boolean(n.trashedAt)) return false;
    if (folder !== 'All' && n.folder !== folder) return false;
    if (tagNeedle) {
      const noteTags = extractTags(`${n.title}\n${n.body}`);
      if (!noteTags.includes(tagNeedle)) return false;
    }
    if (!q) return true;
    return `${n.title} ${n.body} ${n.folder}`.toLowerCase().includes(q);
  });
  return [...filtered].sort((a, b) => {
    if (includeTrashed) {
      return (b.trashedAt ?? 0) - (a.trashedAt ?? 0);
    }
    const pinDiff = Number(b.pinned) - Number(a.pinned);
    return pinDiff !== 0 ? pinDiff : b.updatedAt - a.updatedAt;
  });
}

export function slugify(title: string): string {
  const cleaned = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return cleaned || 'untitled-note';
}

export function exportSingleNoteMarkdown(note: NoteItem): string {
  const tags = extractTags(`${note.title}\n${note.body}`);
  const safeTitle = note.title.replace(/"/g, '\\"');
  const updatedIso = new Date(note.updatedAt).toISOString();
  const frontmatter = [
    '---',
    `title: "${safeTitle}"`,
    `folder: ${note.folder}`,
    `pinned: ${note.pinned ? 'true' : 'false'}`,
    `updated: ${updatedIso}`,
  ];
  if (tags.length > 0) {
    frontmatter.push(`tags: [${tags.join(', ')}]`);
  }
  frontmatter.push('---', '');
  return `${frontmatter.join('\n')}${note.body.trimEnd()}\n`;
}

export function exportNotesAsMarkdown(notes: readonly NoteItem[]): string {
  const lines: string[] = ['# Folio Notes Export', ''];
  for (const n of notes) {
    lines.push(`## ${n.title} [${n.folder}]${n.pinned ? ' (Pinned)' : ''}`);
    lines.push(n.body);
    lines.push('');
  }
  return `${lines.join('\n').trim()}\n`;
}

export function parseMarkdownImport(filename: string, rawContent: string): NoteItem {
  const fallbackTitle = filename.replace(/\.(md|markdown|txt)$/i, '').trim() || 'Imported Note';
  let title = fallbackTitle;
  let folder: NoteFolder = 'Ideas';
  let pinned = false;
  let body = rawContent.replace(/\r\n/g, '\n');

  const fmMatch = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(body);
  if (fmMatch) {
    const metaLines = fmMatch[1].split('\n');
    body = fmMatch[2];
    for (const line of metaLines) {
      const idx = line.indexOf(':');
      if (idx === -1) continue;
      const key = line.slice(0, idx).trim().toLowerCase();
      const val = line.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
      if (key === 'title' && val) title = val;
      if (key === 'folder' && FOLDERS.includes(val as NoteFolder)) folder = val as NoteFolder;
      if (key === 'pinned') pinned = val.toLowerCase() === 'true';
    }
  } else {
    const h1Match = /^#\s+(.+)\n?/.exec(body.trimStart());
    if (h1Match) {
      title = h1Match[1].trim();
    }
  }

  const now = Date.now();
  return {
    id: `note-${now}-${Math.random().toString(36).slice(2, 7)}`,
    title: title.slice(0, MAX_TITLE_LENGTH) || 'Imported Note',
    body: body.slice(0, MAX_BODY_LENGTH),
    folder,
    pinned,
    createdAt: now,
    updatedAt: now,
    trashedAt: null,
    kind: /^\d{4}-\d{2}-\d{2}$/.test(title.trim()) ? 'daily' : 'note',
  };
}

export function parseImportedNotes(rawJson: string): NoteItem[] {
  const parsed: unknown = JSON.parse(rawJson);
  if (!Array.isArray(parsed)) {
    throw new Error('Import file must be a JSON array of notes.');
  }
  const clean: NoteItem[] = [];
  for (const item of parsed.slice(0, MAX_NOTES_IMPORT)) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const rec = item as Record<string, unknown>;
    const title = typeof rec.title === 'string' ? rec.title.trim().slice(0, MAX_TITLE_LENGTH) : '';
    const body = typeof rec.body === 'string' ? rec.body.slice(0, MAX_BODY_LENGTH) : '';
    if (!title && !body.trim()) continue;
    const rawFolder = typeof rec.folder === 'string' ? rec.folder : 'Ideas';
    const folder: NoteFolder = FOLDERS.includes(rawFolder as NoteFolder)
      ? (rawFolder as NoteFolder)
      : 'Ideas';
    const updatedAtRaw = Number(rec.updatedAt);
    const updatedAt = Number.isFinite(updatedAtRaw) && updatedAtRaw > 0 ? updatedAtRaw : Date.now();
    const createdAtRaw = Number(rec.createdAt);
    const createdAt = Number.isFinite(createdAtRaw) && createdAtRaw > 0 ? createdAtRaw : updatedAt;
    const trashedAtRaw = rec.trashedAt === null || rec.trashedAt === undefined ? null : Number(rec.trashedAt);
    const trashedAt = trashedAtRaw !== null && Number.isFinite(trashedAtRaw) && trashedAtRaw > 0 ? trashedAtRaw : null;
    const kind = rec.kind === 'daily' ? 'daily' : 'note';
    clean.push({
      id: typeof rec.id === 'string' && rec.id.trim()
        ? rec.id.trim().slice(0, 64)
        : `note-${Date.now()}-${clean.length}`,
      title: title || 'Untitled',
      body,
      folder,
      pinned: Boolean(rec.pinned),
      createdAt,
      updatedAt,
      trashedAt,
      kind,
    });
  }
  if (!clean.length) {
    throw new Error('No valid notes found in import file.');
  }
  return clean;
}

export function formatRelativeTime(ts: number, now: number = Date.now()): string {
  const diffSec = Math.max(0, Math.floor((now - ts) / 1000));
  if (diffSec < 60) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
