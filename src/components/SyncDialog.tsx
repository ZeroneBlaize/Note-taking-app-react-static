import { useEffect, useRef, useState } from 'react';
import {
  firebaseEmailAuth,
  firebaseSendPasswordReset,
  getEnvFirebaseDefaults,
  loadFirebaseConfig,
  pullNotesFromFirestore,
  pushNotesToFirestore,
  saveFirebaseConfig,
  type FirebaseSession,
} from '../lib/firebaseSync';
import {
  loadSyncConfig,
  mergeNotes,
  pullNotesFromGist,
  pushNotesToGist,
  saveSyncConfig,
} from '../lib/gistSync';
import {
  exportNotesAsMarkdown,
  exportSingleNoteMarkdown,
  formatRelativeTime,
} from '../lib/notesUtils';
import { buildMailtoBackupUrl, canShareFiles, shareNotesFile } from '../lib/shareExport';
import { isFileSystemAccessSupported } from '../lib/storage';
import type { NoteItem } from '../types';

type SyncTab = 'local' | 'firebase' | 'gist';

interface SyncDialogProps {
  open: boolean;
  storageEngine: 'indexeddb' | 'localstorage';
  folderName: string | null;
  notes: readonly NoteItem[];
  selectedNote: NoteItem | null;
  initialFirebaseSession?: FirebaseSession | null;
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
  selectedNote,
  initialFirebaseSession = null,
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
  const initialGist = useRef(loadSyncConfig());
  const initialFb = useRef(loadFirebaseConfig());
  const envFb = getEnvFirebaseDefaults();
  const hasEnvFb = Boolean(envFb.apiKey && envFb.projectId);

  const [tab, setTab] = useState<SyncTab>('local');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  // Local / Email share state
  const [recipient, setRecipient] = useState(initialFb.current.email);
  const [emailScope, setEmailScope] = useState<'current' | 'all'>(selectedNote ? 'current' : 'all');

  // Firebase Email Sync state
  const [fbApiKey, setFbApiKey] = useState(initialFb.current.apiKey);
  const [fbProjectId, setFbProjectId] = useState(initialFb.current.projectId);
  const [fbEmail, setFbEmail] = useState(initialFb.current.email);
  const [fbPassword, setFbPassword] = useState('');
  const [fbEncrypted, setFbEncrypted] = useState(initialFb.current.encrypted);
  const [fbPassphrase, setFbPassphrase] = useState('');
  const [fbRemember, setFbRemember] = useState(initialFb.current.rememberConfig);
  const [fbLastSynced, setFbLastSynced] = useState<number | null>(initialFb.current.lastSyncedAt);
  const [fbSession, setFbSession] = useState<FirebaseSession | null>(initialFirebaseSession);

  useEffect(() => {
    if (initialFirebaseSession) setFbSession(initialFirebaseSession);
  }, [initialFirebaseSession]);

  // GitHub Gist state
  const [gistToken, setGistToken] = useState(initialGist.current.token);
  const [gistId, setGistId] = useState(initialGist.current.gistId);
  const [gistRemember, setGistRemember] = useState(initialGist.current.rememberToken);
  const [gistEncrypted, setGistEncrypted] = useState(initialGist.current.encrypted);
  const [gistPassphrase, setGistPassphrase] = useState('');
  const [gistLastSynced, setGistLastSynced] = useState<number | null>(initialGist.current.lastSyncedAt);

  const fsSupported = isFileSystemAccessSupported();
  const shareSupported = canShareFiles();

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

  function switchTab(next: SyncTab) {
    setTab(next);
    setStatus('');
    setError('');
  }

  async function runAction(fn: () => Promise<void>) {
    setBusy(true);
    setError('');
    setStatus('');
    try {
      await fn();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleEmailSend() {
    setError('');
    setStatus('');
    const useSingle = emailScope === 'current' && selectedNote !== null;
    const subject = useSingle
      ? `Folio Note: ${selectedNote.title || 'Untitled'}`
      : `Folio Notes Backup (${notes.filter((n) => !n.trashedAt).length} notes)`;
    const content = useSingle
      ? exportSingleNoteMarkdown(selectedNote)
      : exportNotesAsMarkdown(notes.filter((n) => !n.trashedAt));

    const { url, truncated } = buildMailtoBackupUrl({
      recipient,
      subject,
      body: content,
    });

    if (truncated && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(content);
      } catch {
        // Non-fatal
      }
    }

    window.location.href = url;
    setStatus(
      truncated
        ? 'Email draft opened with preview — full Markdown copied to clipboard (paste or attach .md).'
        : 'Opened email draft in your mail app.',
    );
  }

  async function handleShare(format: 'md' | 'json') {
    await runAction(async () => {
      const targetSingle = emailScope === 'current' ? selectedNote : null;
      const result = await shareNotesFile(
        notes.filter((n) => !n.trashedAt),
        format,
        targetSingle,
      );
      if (result === 'shared') setStatus('Shared file to your chosen Mail / Drive app.');
      else if (result === 'downloaded') setStatus(`Downloaded .${format} file — upload to Drive or attach to email.`);
    });
  }

  async function handleFirebaseAuth(mode: 'signin' | 'signup') {
    await runAction(async () => {
      const session = await firebaseEmailAuth({
        mode,
        apiKey: fbApiKey,
        email: fbEmail,
        password: fbPassword,
      });
      setFbSession(session);
      setFbPassword('');
      saveFirebaseConfig({
        apiKey: fbApiKey,
        projectId: fbProjectId,
        email: session.email,
        rememberConfig: fbRemember,
        encrypted: fbEncrypted,
        lastSyncedAt: fbLastSynced,
      });
      setStatus(mode === 'signup' ? `Account created for ${session.email}.` : `Signed in as ${session.email}.`);
    });
  }

  async function handleFirebaseReset() {
    await runAction(async () => {
      await firebaseSendPasswordReset(fbApiKey, fbEmail);
      setStatus(`Password reset email sent to ${fbEmail.trim()}.`);
    });
  }

  async function handleFirebasePush() {
    await runAction(async () => {
      if (!fbSession) throw new Error('Sign in with your email first.');
      const res = await pushNotesToFirestore({
        projectId: fbProjectId,
        session: fbSession,
        notes,
        encrypted: fbEncrypted,
        passphrase: fbPassphrase,
      });
      setFbLastSynced(res.syncedAt);
      saveFirebaseConfig({
        apiKey: fbApiKey,
        projectId: fbProjectId,
        email: fbSession.email,
        rememberConfig: fbRemember,
        encrypted: fbEncrypted,
        lastSyncedAt: res.syncedAt,
      });
      setStatus(
        fbEncrypted
          ? 'Encrypted notes synced to Firebase Firestore.'
          : 'Notes synced to Firebase Firestore.',
      );
    });
  }

  async function handleFirebasePull() {
    await runAction(async () => {
      if (!fbSession) throw new Error('Sign in with your email first.');
      const res = await pullNotesFromFirestore({
        projectId: fbProjectId,
        session: fbSession,
        passphrase: fbPassphrase,
      });
      const merged = mergeNotes(notes, res.notes);
      setFbLastSynced(res.syncedAt);
      setFbEncrypted(res.encrypted);
      saveFirebaseConfig({
        apiKey: fbApiKey,
        projectId: fbProjectId,
        email: fbSession.email,
        rememberConfig: fbRemember,
        encrypted: res.encrypted,
        lastSyncedAt: res.syncedAt,
      });
      onReplaceNotes(merged, `Merged ${res.notes.length} notes from Firebase Cloud`);
      setStatus(`Pulled and merged ${res.notes.length} notes (newer timestamps win).`);
    });
  }

  async function handleGistPush() {
    await runAction(async () => {
      const res = await pushNotesToGist({
        token: gistToken,
        gistId,
        notes,
        passphrase: gistPassphrase,
        encrypted: gistEncrypted,
      });
      setGistId(res.gistId);
      setGistLastSynced(res.syncedAt);
      saveSyncConfig({
        gistId: res.gistId,
        rememberToken: gistRemember,
        token: gistToken,
        lastSyncedAt: res.syncedAt,
        encrypted: gistEncrypted,
      });
      setStatus(
        gistEncrypted
          ? 'Encrypted backup pushed to your private GitHub Gist.'
          : 'Backup pushed to your private GitHub Gist.',
      );
    });
  }

  async function handleGistPull() {
    await runAction(async () => {
      const res = await pullNotesFromGist({
        token: gistToken,
        gistId,
        passphrase: gistPassphrase,
      });
      const merged = mergeNotes(notes, res.notes);
      setGistLastSynced(res.syncedAt);
      setGistEncrypted(res.encrypted);
      saveSyncConfig({
        gistId,
        rememberToken: gistRemember,
        token: gistToken,
        lastSyncedAt: res.syncedAt,
        encrypted: res.encrypted,
      });
      onReplaceNotes(merged, `Merged ${res.notes.length} notes from GitHub Gist`);
      setStatus(`Pulled and merged ${res.notes.length} notes (newer timestamps win).`);
    });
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
          <p className="eyebrow">DATA OWNERSHIP &amp; SYNC</p>
          <h2 id="sync-dialog-title">Storage, Email &amp; Cloud Sync</h2>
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

      <div className="sync-tabs" role="tablist" aria-label="Sync options">
        {([
          ['local', 'Local & Share'],
          ['firebase', 'Email Sync'],
          ['gist', 'GitHub Gist'],
        ] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={`sync-tab${tab === id ? ' active' : ''}`}
            onClick={() => switchTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="sync-body">
        {tab === 'local' && (
          <>
            <section className="sync-card">
              <h3>Send to Email or Drive (Zero Setup)</h3>
              <p className="sync-desc">
                Share a <code>.md</code> or <code>.json</code> file straight to Gmail, Google Drive, or Files, or open a pre-filled email draft.
              </p>
              <div className="segmented" role="group" aria-label="Share scope">
                <button
                  type="button"
                  className={`seg-btn${emailScope === 'current' ? ' active' : ''}`}
                  aria-pressed={emailScope === 'current'}
                  disabled={!selectedNote}
                  onClick={() => setEmailScope('current')}
                >
                  Current Note
                </button>
                <button
                  type="button"
                  className={`seg-btn${emailScope === 'all' ? ' active' : ''}`}
                  aria-pressed={emailScope === 'all'}
                  onClick={() => setEmailScope('all')}
                >
                  All Notes
                </button>
              </div>
              <label className="sync-field">
                <span>Recipient email (optional)</span>
                <input
                  type="email"
                  placeholder="you@example.com"
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value)}
                />
              </label>
              <div className="sync-row">
                <button type="button" className="btn btn-primary" onClick={() => void handleEmailSend()}>
                  Send to Mail
                </button>
                <button type="button" className="btn" disabled={busy} onClick={() => void handleShare('md')}>
                  {shareSupported ? 'Share .md (Drive/Mail)' : 'Download .md'}
                </button>
                <button type="button" className="btn" disabled={busy} onClick={() => void handleShare('json')}>
                  {shareSupported ? 'Share Backup (.json)' : 'Download .json'}
                </button>
              </div>
            </section>

            <section className="sync-card">
              <h3>Local Storage &amp; Real <code>.md</code> Folder</h3>
              <p className="sync-desc">
                Active store: <strong>{storageEngine === 'indexeddb' ? 'IndexedDB' : 'localStorage fallback'}</strong>{' '}
                ({notes.length} notes). Link a disk folder (e.g. inside Google Drive / Dropbox / OneDrive Desktop) to auto-port plain <code>.md</code> files.
              </p>
              {fsSupported ? (
                folderName ? (
                  <div className="sync-row">
                    <span className="saved-chip">Folder: {folderName}</span>
                    <button type="button" className="btn" disabled={busy} onClick={() => void runAction(onSyncToFolder)}>
                      Write <code>.md</code> Files
                    </button>
                    <button type="button" className="btn" disabled={busy} onClick={() => void runAction(onLoadFromFolder)}>
                      Pull from Folder
                    </button>
                    <button type="button" className="btn btn-danger-outline" disabled={busy} onClick={() => void runAction(onDisconnectFolder)}>
                      Disconnect
                    </button>
                  </div>
                ) : (
                  <div className="sync-row">
                    <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void runAction(onConnectFolder)}>
                      Open Local Folder
                    </button>
                  </div>
                )
              ) : (
                <p className="sync-hint">
                  Direct folder access requires Chrome or Edge. Use Share / Export below on this browser.
                </p>
              )}
              <div className="sync-row">
                <button type="button" className="btn" onClick={onExportAllMd}>Export All (.md)</button>
                <button type="button" className="btn" onClick={onExportAllJson}>Export Backup (.json)</button>
              </div>
            </section>
          </>
        )}

        {tab === 'firebase' && (
          <section className="sync-card">
            <div className="sync-card-head">
              <h3>Firebase Email Sync (Free Spark Tier)</h3>
              {fbLastSynced && (
                <span className="meta-label">Synced {formatRelativeTime(fbLastSynced)}</span>
              )}
            </div>
            <p className="sync-desc">
              Sign in with email &amp; password to sync directly to <strong>Cloud Firestore</strong> (<code>users/&#123;uid&#125;/vault/notes</code>) via REST API — zero backend server, zero Redis needed.
            </p>

            {!hasEnvFb && (
              <>
                <label className="sync-field">
                  <span>Firebase Project ID</span>
                  <input
                    type="text"
                    placeholder="my-folio-notes"
                    value={fbProjectId}
                    onChange={(e) => setFbProjectId(e.target.value)}
                  />
                </label>
                <label className="sync-field">
                  <span>Firebase Web API Key</span>
                  <input
                    type="password"
                    autoComplete="off"
                    placeholder="AIza..."
                    value={fbApiKey}
                    onChange={(e) => setFbApiKey(e.target.value)}
                  />
                </label>
                <label className="sync-check">
                  <input
                    type="checkbox"
                    checked={fbRemember}
                    onChange={(e) => setFbRemember(e.target.checked)}
                  />
                  <span>Remember Firebase config in this browser</span>
                </label>
              </>
            )}

            {fbSession ? (
              <>
                <div className="sync-row">
                  <span className="saved-chip">Signed in: {fbSession.email}</span>
                  <button type="button" className="btn-ghost" onClick={() => setFbSession(null)}>
                    Sign out
                  </button>
                </div>
                <label className="sync-check">
                  <input
                    type="checkbox"
                    checked={fbEncrypted}
                    onChange={(e) => setFbEncrypted(e.target.checked)}
                  />
                  <span>Encrypt with AES-256-GCM passphrase before upload</span>
                </label>
                {fbEncrypted && (
                  <label className="sync-field">
                    <span>Encryption Passphrase (never saved)</span>
                    <input
                      type="password"
                      autoComplete="new-password"
                      placeholder="Min 6 characters"
                      value={fbPassphrase}
                      onChange={(e) => setFbPassphrase(e.target.value)}
                    />
                  </label>
                )}
                <div className="sync-row">
                  <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void handleFirebasePush()}>
                    {busy ? 'Syncing…' : 'Push to Cloud'}
                  </button>
                  <button type="button" className="btn" disabled={busy} onClick={() => void handleFirebasePull()}>
                    Pull &amp; Merge
                  </button>
                </div>
              </>
            ) : (
              <>
                <label className="sync-field">
                  <span>Email</span>
                  <input
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={fbEmail}
                    onChange={(e) => setFbEmail(e.target.value)}
                  />
                </label>
                <label className="sync-field">
                  <span>Password</span>
                  <input
                    type="password"
                    autoComplete="current-password"
                    placeholder="Min 6 characters"
                    value={fbPassword}
                    onChange={(e) => setFbPassword(e.target.value)}
                  />
                </label>
                <div className="sync-row">
                  <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void handleFirebaseAuth('signin')}>
                    {busy ? 'Signing in…' : 'Sign In'}
                  </button>
                  <button type="button" className="btn" disabled={busy} onClick={() => void handleFirebaseAuth('signup')}>
                    Create Account
                  </button>
                  <button type="button" className="btn-ghost" disabled={busy} onClick={() => void handleFirebaseReset()}>
                    Reset password
                  </button>
                </div>
              </>
            )}
          </section>
        )}

        {tab === 'gist' && (
          <section className="sync-card">
            <div className="sync-card-head">
              <h3>Private GitHub Gist Sync</h3>
              {gistLastSynced && (
                <span className="meta-label">Synced {formatRelativeTime(gistLastSynced)}</span>
              )}
            </div>
            <p className="sync-desc">
              Sync free using your own GitHub token (<code>gist</code> scope only). Calls go straight to <code>api.github.com</code> from your browser.
            </p>
            <label className="sync-field">
              <span>GitHub Token (<code>gist</code> scope)</span>
              <input
                type="password"
                autoComplete="off"
                placeholder="github_pat_..."
                value={gistToken}
                onChange={(e) => setGistToken(e.target.value)}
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
                checked={gistEncrypted}
                onChange={(e) => setGistEncrypted(e.target.checked)}
              />
              <span>Encrypt with AES-256-GCM passphrase before upload</span>
            </label>
            {gistEncrypted && (
              <label className="sync-field">
                <span>Encryption Passphrase (never saved)</span>
                <input
                  type="password"
                  autoComplete="new-password"
                  placeholder="Min 6 characters"
                  value={gistPassphrase}
                  onChange={(e) => setGistPassphrase(e.target.value)}
                />
              </label>
            )}
            <label className="sync-check">
              <input
                type="checkbox"
                checked={gistRemember}
                onChange={(e) => setGistRemember(e.target.checked)}
              />
              <span>Remember token in this browser</span>
            </label>
            <div className="sync-row">
              <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void handleGistPush()}>
                {busy ? 'Syncing…' : 'Push to Gist'}
              </button>
              <button type="button" className="btn" disabled={busy} onClick={() => void handleGistPull()}>
                Pull &amp; Merge
              </button>
            </div>
          </section>
        )}

        {status && <p className="sync-ok" role="status">{status}</p>}
        {error && <p className="error" role="alert">{error}</p>}
      </div>
    </dialog>
  );
}
