import type { NoteFolder, NoteItem } from '../types';

export const FOLDERS: readonly NoteFolder[] = [
  'Work',
  'Research',
  'Ideas',
  'Personal',
];

export const DEFAULT_NOTES: NoteItem[] = [
  {
    id: 'starter-1',
    title: 'Welcome to Folio Notes',
    body: '- Everything saves automatically in browser localStorage\n- Toggle **Preview** to render safe Markdown headings, bullets, and `inline code`\n- Use Ctrl+K to jump straight to search',
    folder: 'Ideas',
    pinned: true,
    updatedAt: 1734652800000,
  },
  {
    id: 'starter-2',
    title: 'Field Reading Checklist',
    body: '- Re-check ERA5 grid spacing before batching runs\n- Verify station QC thresholds for outliers\n- Draft summary plot labels in plain units',
    folder: 'Research',
    pinned: false,
    updatedAt: 1734566400000,
  },
];

export function filterAndSortNotes(
  notes: readonly NoteItem[],
  query = '',
  folder: NoteFolder | 'All' = 'All',
): NoteItem[] {
  const q = query.trim().toLowerCase();
  const filtered = notes.filter((n) => {
    if (folder !== 'All' && n.folder !== folder) return false;
    if (!q) return true;
    return `${n.title} ${n.body} ${n.folder}`.toLowerCase().includes(q);
  });
  return [...filtered].sort((a, b) => {
    const pinDiff = Number(b.pinned) - Number(a.pinned);
    return pinDiff !== 0 ? pinDiff : b.updatedAt - a.updatedAt;
  });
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

export function parseImportedNotes(rawJson: string): NoteItem[] {
  const parsed: unknown = JSON.parse(rawJson);
  if (!Array.isArray(parsed)) {
    throw new Error('Import file must be a JSON array of notes.');
  }
  const clean: NoteItem[] = [];
  for (const item of parsed.slice(0, 1000)) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const rec = item as Record<string, unknown>;
    const title = typeof rec.title === 'string' ? rec.title.trim().slice(0, 140) : '';
    const body = typeof rec.body === 'string' ? rec.body.slice(0, 10000) : '';
    if (!title && !body.trim()) continue;
    const rawFolder = typeof rec.folder === 'string' ? rec.folder : 'Ideas';
    const folder: NoteFolder = FOLDERS.includes(rawFolder as NoteFolder)
      ? (rawFolder as NoteFolder)
      : 'Ideas';
    const updatedAt = Number(rec.updatedAt);
    clean.push({
      id: typeof rec.id === 'string' && rec.id.trim() ? rec.id.trim().slice(0, 64) : `note-${Date.now()}-${clean.length}`,
      title: title || 'Untitled',
      body,
      folder,
      pinned: Boolean(rec.pinned),
      updatedAt: Number.isFinite(updatedAt) && updatedAt > 0 ? updatedAt : Date.now(),
    });
  }
  if (!clean.length) {
    throw new Error('No valid notes found in import file.');
  }
  return clean;
}
