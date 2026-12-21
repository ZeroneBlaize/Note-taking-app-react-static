import { useEffect, useRef, useState } from 'react';
import {
  loadSyncConfig,
  mergeNotes,
  pullNotesFromGist,
  pushNotesToGist,
  saveSyncConfig,
} from '../lib/gistSync';
import { formatRelativeTime } from '../lib/notesUtils';
import { isFileSystemAccessSupported } from '../lib/storage';
import type { NoteItem } from '../types';

interface SyncDialogProps {
  open: boolean;
  storageEngine: 'indexeddb' | 'localstorage';
  folderName: string | null;
  notes: readonly NoteItem[];
  onClose: () => void;
  onReplaceNotes: (next: NoteItem[], toastText: string) => void;
  onConnectFolder: () => Promise<void>;
  onSyncToFolder: () => Promise<void>;
  onLoadFromFolder: () => Promise<void>;
  onDisconnectFolder: () => Promise<void>;
  onExportAllMd: () => void;
  onExportAllJson: () => void;
}

export function SyncDialog({
  open,
  storageEngine,
  folderName,
  notes,
  onClose,
  onReplaceNotes,
  onConnectFolder,
  onSyncToFolder,
  onLoadFromFolder,
  onDisconnectFolder,
  onExportAllMd,
  onExportAllJson,
}: SyncDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const initialCfg = useRef(loadSyncConfig());

  const [token, setToken] = useState(initialCfg.current.token);
  const [gistId, setGistId] = useState(initialCfg.current.gistId);
  const [rememberToken, setRememberToken] = useState(initialCfg.current.rememberToken);
  const [encrypted, setEncrypted] = useState(initialCfg.current.encrypted);
  const [passphrase, setPassphrase] = useState('');
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(initialCfg.current.lastSyncedAt);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  const fsSupported = isFileSystemAccessSupported();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setStatus('');
      setError('');
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  function persistMeta(nextGistId: string, nextSyncedAt: number | null) {
    saveSyncConfig({
      gistId: nextGistId,
      rememberToken,
      token,
      lastSyncedAt: nextSyncedAt,
      encrypted,
    });
    setLastSyncedAt(nextSyncedAt);
  }

  async function handlePush() {
    setBusy(true);
    setError('');
    setStatus('');
    try {
      const res = await pushNotesToGist({ token, gistId, notes, passphrase, encrypted });
      setGistId(res.gistId);
      persistMeta(res.gistId, res.syncedAt);
      setStatus(
        encrypted
          ? 'Encrypted backup pushed to your private GitHub Gist.'
          : 'Backup pushed to your private GitHub Gist.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Push failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handlePull() {
    setBusy(true);
    setError('');
    setStatus('');
    try {
      const res = await pullNotesFromGist({ token, gistId, passphrase });
      const merged = mergeNotes(notes, res.notes);
      persistMeta(gistId, res.syncedAt);
      setEncrypted(res.encrypted);
      onReplaceNotes(merged, `Merged ${res.notes.length} notes from GitHub Gist`);
      setStatus(`Pulled and merged ${res.notes.length} notes (newer timestamps win).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Pull failed.');
    } finally {
      setBusy(false);
    }
  }

  async function runFolderAction(fn: () => Promise<void>) {
    setBusy(true);
    setError('');
    setStatus('');
    try {
      await fn();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Folder action failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="sync-dialog"
      aria-labelledby="sync-dialog-title"
      {...({ closedby: 'any' } as Record<string, string>)}
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        onClose();
      }}
    >
      <div className="sync-header">
        <div>
          <p className="eyebrow">DATA OWNERSHIP</p>
          <h2 id="sync-dialog-title">Storage &amp; Sync</h2>
        </div>
        <button
          type="button"
          className="icon-btn"
          aria-label="Close storage and sync dialog"
          onClick={() => dialogRef.current?.close()}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
      </div>

      <div className="sync-body">
        <section className="sync-card">
          <h3>1. Local Storage &amp; Real <code>.md</code> Folder</h3>
          <p className="sync-desc">
            Active browser store: <strong>{storageEngine === 'indexeddb' ? 'IndexedDB' : 'localStorage fallback'}</strong>{' '}
            ({notes.length} notes). Connect a folder on disk to read and write real <code>.md</code> files directly.
          </p>
          {fsSupported ? (
            folderName ? (
              <div className="sync-row">
                <span className="saved-chip">Folder: {folderName}</span>
                <button type="button" className="btn" disabled={busy} onClick={() => runFolderAction(onSyncToFolder)}>
                  Write <code>.md</code> Files
                </button>
                <button type="button" className="btn" disabled={busy} onClick={() => runFolderAction(onLoadFromFolder)}>
                  Pull from Folder
                </button>
                <button type="button" className="btn btn-danger-outline" disabled={busy} onClick={() => runFolderAction(onDisconnectFolder)}>
                  Disconnect
                </button>
              </div>
            ) : (
              <div className="sync-row">
                <button type="button" className="btn btn-primary" disabled={busy} onClick={() => runFolderAction(onConnectFolder)}>
                  Open Local Folder
                </button>
              </div>
            )
          ) : (
            <p className="sync-hint">
              Direct disk folder access requires Chrome or Edge. On this browser, IndexedDB and <code>.md</code>/<code>.json</code> export keep your notes portable.
            </p>
          )}
          <div className="sync-row">
            <button type="button" className="btn" onClick={onExportAllMd}>Export All (.md)</button>
            <button type="button" className="btn" onClick={onExportAllJson}>Export Backup (.json)</button>
          </div>
        </section>

        <section className="sync-card">
          <div className="sync-card-head">
            <h3>2. Private GitHub Gist Sync (Optional)</h3>
            {lastSyncedAt && (
              <span className="meta-label">Last synced {formatRelativeTime(lastSyncedAt)}</span>
            )}
          </div>
          <p className="sync-desc">
            Sync across laptop &amp; phone free using your own GitHub token (<code>gist</code> scope only). Calls go straight to <code>api.github.com</code> from your browser — zero intermediary server.
          </p>

          <label className="sync-field">
            <span>GitHub Token (<code>gist</code> scope)</span>
            <input
              type="password"
              autoComplete="off"
              placeholder="github_pat_..."
              value={token}
              onChange={(e) => setToken(e.target.value)}
            />
          </label>

          <label className="sync-field">
            <span>Gist ID (optional on first push)</span>
            <input
              type="text"
              placeholder="Auto-created on first push"
              value={gistId}
              onChange={(e) => setGistId(e.target.value)}
            />
          </label>

          <label className="sync-check">
            <input
              type="checkbox"
              checked={encrypted}
              onChange={(e) => setEncrypted(e.target.checked)}
            />
            <span>Encrypt with AES-256-GCM passphrase before uploading</span>
          </label>

          {encrypted && (
            <label className="sync-field">
              <span>Encryption Passphrase (min 6 chars, never saved)</span>
              <input
                type="password"
                autoComplete="new-password"
                placeholder="Choose a passphrase to lock your Gist"
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
              />
            </label>
          )}

          <label className="sync-check">
            <input
              type="checkbox"
              checked={rememberToken}
              onChange={(e) => setRememberToken(e.target.checked)}
            />
            <span>Remember token in this browser’s localStorage</span>
          </label>

          <div className="sync-row">
            <button type="button" className="btn btn-primary" disabled={busy} onClick={handlePush}>
              {busy ? 'Syncing…' : 'Push to Gist'}
            </button>
            <button type="button" className="btn" disabled={busy} onClick={handlePull}>
              Pull &amp; Merge
            </button>
          </div>
        </section>

        {status && <p className="sync-ok" role="status">{status}</p>}
        {error && <p className="error" role="alert">{error}</p>}
      </div>
    </dialog>
  );
}
