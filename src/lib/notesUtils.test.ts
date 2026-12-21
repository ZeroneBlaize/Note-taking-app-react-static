import { describe, expect, it } from 'vitest';
import {
  collectAllTags,
  computeBacklinks,
  computeNoteStats,
  exportNotesAsMarkdown,
  exportSingleNoteMarkdown,
  extractTags,
  extractTasks,
  extractWikiLinks,
  filterAndSortNotes,
  findNoteByTitle,
  getDailyNoteDate,
  getTemplates,
  isSafeUrl,
  parseImportedNotes,
  parseMarkdownImport,
  slugify,
  toggleTaskLine,
} from './notesUtils';
import type { NoteItem } from '../types';

const SAMPLE: NoteItem[] = [
  { id: '1', title: 'Alpha', body: 'Older note with #work and [[Beta]]', folder: 'Work', pinned: false, updatedAt: 100 },
  {
    id: '2',
    title: 'Beta',
    body: 'Pinned research item #Research #guide\n- [ ] Check sensor drift\n- [x] Export CSV\n```md\n#ignored\n- [ ] ignored\n[[Ignored]]\n```',
    folder: 'Research',
    pinned: true,
    updatedAt: 50,
  },
  { id: '3', title: 'Gamma', body: 'Newer work item linking [[beta|Beta Doc]]', folder: 'Work', pinned: false, updatedAt: 200 },
  { id: '4', title: 'Trashed', body: 'Old #trash task\n- [ ] Skip me', folder: 'Personal', pinned: false, updatedAt: 300, trashedAt: 400 },
];

describe('notesUtils', () => {
  it('sorts pinned notes first, excludes trashed by default, then sorts by updatedAt desc', () => {
    const out = filterAndSortNotes(SAMPLE, '', 'All');
    expect(out.map((n) => n.id)).toEqual(['2', '3', '1']);
  });

  it('filters by folder, search, tag, and trash state', () => {
    expect(filterAndSortNotes(SAMPLE, 'work', 'All')).toHaveLength(2);
    expect(filterAndSortNotes(SAMPLE, 'alpha', 'Work').map((n) => n.id)).toEqual(['1']);
    expect(filterAndSortNotes(SAMPLE, '', 'Research').map((n) => n.id)).toEqual(['2']);
    expect(filterAndSortNotes(SAMPLE, '', 'All', '#research').map((n) => n.id)).toEqual(['2']);
    expect(filterAndSortNotes(SAMPLE, '', 'All', '', true).map((n) => n.id)).toEqual(['4']);
  });

  it('extracts tags and wikilinks while ignoring code blocks', () => {
    expect(extractTags(SAMPLE[1].body)).toEqual(['research', 'guide']);
    expect(extractWikiLinks(SAMPLE[1].body)).toEqual([]);
    expect(extractWikiLinks(SAMPLE[2].body)).toEqual(['beta']);
    const counts = collectAllTags(SAMPLE);
    expect(counts.find((c) => c.tag === 'trash')).toBeUndefined();
    expect(counts.find((c) => c.tag === 'work')?.count).toBe(1);
  });

  it('computes case-insensitive backlinks and finds note by title', () => {
    const backlinks = computeBacklinks(SAMPLE, 'Beta', '2');
    expect(backlinks.map((n) => n.id)).toEqual(['1', '3']);
    expect(findNoteByTitle(SAMPLE, 'beta')?.id).toBe('2');
    expect(findNoteByTitle(SAMPLE, 'trashed')).toBeUndefined();
  });

  it('extracts tasks excluding code blocks and trashed notes, and toggles task state', () => {
    const tasks = extractTasks(SAMPLE);
    expect(tasks).toHaveLength(2);
    expect(tasks[0]).toMatchObject({ noteId: '2', done: false, text: 'Check sensor drift' });
    expect(tasks[1]).toMatchObject({ noteId: '2', done: true, text: 'Export CSV' });

    const toggled = toggleTaskLine(SAMPLE[1].body, 1);
    expect(toggled).toContain('- [x] Check sensor drift');
    expect(toggleTaskLine(toggled, 1)).toContain('- [ ] Check sensor drift');
  });

  it('computes note word count, reading time, and task counts', () => {
    const stats = computeNoteStats(SAMPLE[1].body);
    expect(stats.words).toBeGreaterThan(10);
    expect(stats.readMinutes).toBe(1);
    expect(stats.openTasks).toBe(1);
    expect(stats.doneTasks).toBe(1);
  });

  it('validates safe URL schemes and rejects javascript/data URLs', () => {
    expect(isSafeUrl('https://example.com')).toBe(true);
    expect(isSafeUrl('http://localhost:3000')).toBe(true);
    expect(isSafeUrl('mailto:zeroneblaize+github@gmail.com')).toBe(true);
    expect(isSafeUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeUrl('data:text/html,<script>alert(1)</script>')).toBe(false);
  });

  it('exports Markdown bundle and single note with YAML frontmatter', () => {
    const md = exportNotesAsMarkdown(SAMPLE.slice(0, 3));
    expect(md).toContain('## Beta [Research] (Pinned)');

    const single = exportSingleNoteMarkdown(SAMPLE[1]);
    expect(single).toContain('---\ntitle: "Beta"\nfolder: Research\npinned: true');
    expect(single).toContain('tags: [research, guide]');
    expect(slugify('Hello, World! 2026')).toBe('hello-world-2026');
  });

  it('imports Markdown with frontmatter and H1 fallback', () => {
    const fromFm = parseMarkdownImport(
      'note.md',
      '---\ntitle: Field Log\nfolder: Research\npinned: true\n---\n- [ ] Check log',
    );
    expect(fromFm.title).toBe('Field Log');
    expect(fromFm.folder).toBe('Research');
    expect(fromFm.pinned).toBe(true);
    expect(fromFm.body).toBe('- [ ] Check log');

    const fromH1 = parseMarkdownImport('fallback.md', '# Heading Title\nBody line');
    expect(fromH1.title).toBe('Heading Title');
  });

  it('formats local daily note date as YYYY-MM-DD', () => {
    expect(getDailyNoteDate(new Date(2026, 11, 21))).toBe('2026-12-21');
  });

  it('orders General templates before Specific templates', () => {
    const tpls = getTemplates(new Date(2026, 11, 21));
    const categories = tpls.map((t) => t.category);
    const firstSpecific = categories.indexOf('Specific');
    const lastGeneral = categories.lastIndexOf('General');
    expect(firstSpecific).toBeGreaterThan(0);
    expect(lastGeneral).toBeLessThan(firstSpecific);
    expect(tpls.find((t) => t.id === 'daily')?.title).toBe('2026-12-21');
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
    expect(out[0].trashedAt).toBeNull();
  });
});
