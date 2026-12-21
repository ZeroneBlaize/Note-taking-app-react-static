import type { NoteItem } from '../types';
import { exportNotesAsMarkdown, exportSingleNoteMarkdown, slugify } from './notesUtils';

const SAFE_MAILTO_BODY_LIMIT = 1400;

export function canShareFiles(): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
    return false;
  }
  if (typeof navigator.canShare !== 'function') return false;
  try {
    const probe = new File(['ok'], 'probe.txt', { type: 'text/plain' });
    return navigator.canShare({ files: [probe] });
  } catch {
    return false;
  }
}

export async function shareNotesFile(
  notes: readonly NoteItem[],
  format: 'md' | 'json',
  singleNote?: NoteItem | null,
): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const filename = singleNote
    ? `${slugify(singleNote.title)}.${format}`
    : `folio-notes-backup.${format}`;
  const content = format === 'md'
    ? (singleNote ? exportSingleNoteMarkdown(singleNote) : exportNotesAsMarkdown(notes))
    : JSON.stringify(singleNote ? [singleNote] : notes, null, 2);
  const mime = format === 'md' ? 'text/markdown' : 'application/json';

  if (canShareFiles()) {
    try {
      const file = new File([content], filename, { type: mime });
      await navigator.share({
        title: singleNote ? singleNote.title || 'Folio Note' : 'Folio Notes Backup',
        text: 'Exported from Folio Notes',
        files: [file],
      });
      return 'shared';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return 'cancelled';
      }
      // Fall through to normal file download if share target fails
    }
  }

  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
  return 'downloaded';
}

export function buildMailtoBackupUrl(opts: {
  recipient: string;
  subject: string;
  body: string;
}): { url: string; truncated: boolean } {
  const cleanRecipient = opts.recipient.trim();
  const safeSubject = opts.subject.trim() || 'Folio Notes Backup';
  const truncated = opts.body.length > SAFE_MAILTO_BODY_LIMIT;
  const bodySnippet = truncated
    ? `${opts.body.slice(0, SAFE_MAILTO_BODY_LIMIT)}\n\n[Truncated for email URL limit — paste the full note from your clipboard or attach the downloaded .md file.]`
    : opts.body;
  const params = new URLSearchParams({
    subject: safeSubject,
    body: bodySnippet,
  });
  return {
    url: `mailto:${encodeURIComponent(cleanRecipient)}?${params.toString().replace(/\+/g, '%20')}`,
    truncated,
  };
}
