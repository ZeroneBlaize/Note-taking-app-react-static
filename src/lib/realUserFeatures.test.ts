import { describe, expect, it } from 'vitest';
import {
  applyAutocompleteSuggestion,
  detectAutocompleteTrigger,
  handleSmartEnter,
  handleSmartTab,
} from './editorHelpers';
import { decryptPayload, encryptPayload, mergeNotes } from './gistSync';
import { buildMailtoBackupUrl } from './shareExport';
import type { NoteItem } from '../types';

describe('editorHelpers', () => {
  it('continues task lists and resets checked items to unchecked on Enter', () => {
    const body = '- [x] First task';
    const res = handleSmartEnter(body, body.length, body.length);
    expect(res?.body).toBe('- [x] First task\n- [ ] ');
  });

  it('exits an empty bullet or task item on Enter', () => {
    const body = '- [ ] ';
    const res = handleSmartEnter(body, body.length, body.length);
    expect(res?.body).toBe('');
  });

  it('auto-increments numbered lists on Enter', () => {
    const body = '2. Second item';
    const res = handleSmartEnter(body, body.length, body.length);
    expect(res?.body).toBe('2. Second item\n3. ');
  });

  it('skips smart Enter inside fenced code blocks', () => {
    const body = '```md\n- item';
    expect(handleSmartEnter(body, body.length, body.length)).toBeNull();
  });

  it('indents and outdents with Tab / Shift+Tab', () => {
    const indented = handleSmartTab('- item', 0, 6, false);
    expect(indented.body).toBe('  - item');
    const outdented = handleSmartTab(indented.body, 0, indented.body.length, true);
    expect(outdented.body).toBe('- item');
  });

  it('detects and applies [[wikilink]] and #tag autocomplete triggers', () => {
    const wikiBody = 'See [[fie';
    const wikiTrig = detectAutocompleteTrigger(wikiBody, wikiBody.length);
    expect(wikiTrig).toEqual({ kind: 'wikilink', query: 'fie', start: 4, end: 9 });
    const appliedWiki = applyAutocompleteSuggestion(wikiBody, wikiTrig!, 'Field Reading Checklist');
    expect(appliedWiki.body).toBe('See [[Field Reading Checklist]]');

    const tagBody = 'Note #res';
    const tagTrig = detectAutocompleteTrigger(tagBody, tagBody.length);
    expect(tagTrig).toEqual({ kind: 'tag', query: 'res', start: 5, end: 9 });
    const appliedTag = applyAutocompleteSuggestion(tagBody, tagTrig!, 'research');
    expect(appliedTag.body).toBe('Note #research ');
  });
});

describe('gistSync', () => {
  it('merges notes keeping the newer updatedAt per id', () => {
    const local: NoteItem[] = [
      { id: 'a', title: 'Local A', body: 'new', folder: 'Work', pinned: false, updatedAt: 200 },
      { id: 'b', title: 'Local B', body: 'old', folder: 'Ideas', pinned: false, updatedAt: 100 },
    ];
    const remote: NoteItem[] = [
      { id: 'a', title: 'Remote A', body: 'old', folder: 'Work', pinned: false, updatedAt: 150 },
      { id: 'b', title: 'Remote B', body: 'newer', folder: 'Ideas', pinned: true, updatedAt: 300 },
      { id: 'c', title: 'Remote C', body: 'only remote', folder: 'Personal', pinned: false, updatedAt: 50 },
    ];
    const merged = mergeNotes(local, remote);
    expect(merged.map((n) => `${n.id}:${n.title}`)).toEqual([
      'b:Remote B',
      'a:Local A',
      'c:Remote C',
    ]);
  });

  it('encrypts and decrypts payloads cleanly with AES-256-GCM and rejects wrong passphrase', async () => {
    const secret = JSON.stringify([{ title: 'Private Journal', body: 'Top secret note' }]);
    const encrypted = await encryptPayload(secret, 'correct horse battery');
    expect(encrypted).not.toContain('Private Journal');
    expect(encrypted).toContain('folio-enc-v1');

    const decrypted = await decryptPayload(encrypted, 'correct horse battery');
    expect(decrypted).toBe(secret);

    await expect(decryptPayload(encrypted, 'wrong passphrase')).rejects.toThrow(/Wrong passphrase/);
  });
});

describe('shareExport', () => {
  it('builds safe mailto URLs and truncates oversized bodies cleanly', () => {
    const short = buildMailtoBackupUrl({
      recipient: 'zeroneblaize+github@gmail.com',
      subject: 'Folio Note: Test',
      body: 'Hello **world**',
    });
    expect(short.truncated).toBe(false);
    expect(short.url).toContain('mailto:zeroneblaize%2Bgithub%40gmail.com');
    expect(short.url).toContain('subject=Folio%20Note%3A%20Test');

    const long = buildMailtoBackupUrl({
      recipient: '',
      subject: 'Huge Backup',
      body: 'x'.repeat(2500),
    });
    expect(long.truncated).toBe(true);
    expect(long.url).toContain('Truncated%20for%20email%20URL%20limit');
  });
});
