import { describe, expect, it } from 'vitest';
import {
  exportNotesAsMarkdown,
  filterAndSortNotes,
  parseImportedNotes,
} from './notesUtils';
import type { NoteItem } from '../types';

const SAMPLE: NoteItem[] = [
  { id: '1', title: 'Alpha', body: 'Older note', folder: 'Work', pinned: false, updatedAt: 100 },
  { id: '2', title: 'Beta', body: 'Pinned research item', folder: 'Research', pinned: true, updatedAt: 50 },
  { id: '3', title: 'Gamma', body: 'Newer work item', folder: 'Work', pinned: false, updatedAt: 200 },
];

describe('notesUtils', () => {
  it('sorts pinned notes first, then by updatedAt descending', () => {
    const out = filterAndSortNotes(SAMPLE, '', 'All');
    expect(out.map((n) => n.id)).toEqual(['2', '3', '1']);
  });

  it('filters by folder and case-insensitive search', () => {
    expect(filterAndSortNotes(SAMPLE, 'work', 'All')).toHaveLength(2);
    expect(filterAndSortNotes(SAMPLE, 'alpha', 'Work').map((n) => n.id)).toEqual(['1']);
    expect(filterAndSortNotes(SAMPLE, '', 'Research').map((n) => n.id)).toEqual(['2']);
  });

  it('exports Markdown cleanly', () => {
    const md = exportNotesAsMarkdown(SAMPLE);
    expect(md).toContain('## Beta [Research] (Pinned)');
  });

  it('validates imported JSON notes safely', () => {
    const raw = JSON.stringify([
      { title: 'Imported', body: 'Safe body', folder: 'BadFolder', pinned: 'yes', updatedAt: -5 },
      { title: '', body: '   ' },
    ]);
    const out = parseImportedNotes(raw);
    expect(out).toHaveLength(1);
    expect(out[0].folder).toBe('Ideas');
    expect(out[0].updatedAt).toBeGreaterThan(0);
  });
});
