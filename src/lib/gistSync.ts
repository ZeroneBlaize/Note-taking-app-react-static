import type { NoteItem } from '../types';
import { parseImportedNotes } from './notesUtils';

const GIST_FILENAME = 'folio-notes.json';
const GIST_ENC_FILENAME = 'folio-notes.enc.json';
const SYNC_META_KEY = 'folio.gistSync.v1';

export interface SyncConfig {
  gistId: string;
  rememberToken: boolean;
  token: string;
  lastSyncedAt: number | null;
  encrypted: boolean;
}

interface EncryptedEnvelope {
  format: 'folio-enc-v1';
  salt: string;
  iv: string;
  ct: string;
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

async function deriveKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    { name: 'PBKDF2' },
    false,
    ['deriveKey'],
  );
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt.buffer as ArrayBuffer,
      iterations: 210_000,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function encryptPayload(plaintext: string, passphrase: string): Promise<string> {
  if (passphrase.trim().length < 6) {
    throw new Error('Passphrase must be at least 6 characters.');
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(passphrase, salt);
  const encoded = new TextEncoder().encode(plaintext);
  const cipher = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv.buffer as ArrayBuffer }, key, encoded),
  );
  const envelope: EncryptedEnvelope = {
    format: 'folio-enc-v1',
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ct: bytesToBase64(cipher),
  };
  return JSON.stringify(envelope, null, 2);
}

export async function decryptPayload(rawEnvelope: string, passphrase: string): Promise<string> {
  const parsed = JSON.parse(rawEnvelope) as Partial<EncryptedEnvelope>;
  if (parsed.format !== 'folio-enc-v1' || !parsed.salt || !parsed.iv || !parsed.ct) {
    throw new Error('Not a valid encrypted Folio Notes backup.');
  }
  if (!passphrase.trim()) {
    throw new Error('Enter your passphrase to decrypt this Gist.');
  }
  try {
    const key = await deriveKey(passphrase, base64ToBytes(parsed.salt));
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: base64ToBytes(parsed.iv).buffer as ArrayBuffer },
      key,
      base64ToBytes(parsed.ct).buffer as ArrayBuffer,
    );
    return new TextDecoder().decode(plain);
  } catch {
    throw new Error('Wrong passphrase or corrupted encrypted Gist.');
  }
}

export function mergeNotes(local: readonly NoteItem[], remote: readonly NoteItem[]): NoteItem[] {
  const byId = new Map<string, NoteItem>();
  for (const n of local) byId.set(n.id, n);
  for (const r of remote) {
    const existing = byId.get(r.id);
    if (!existing || r.updatedAt > existing.updatedAt) {
      byId.set(r.id, r);
    }
  }
  return [...byId.values()].sort((a, b) => b.updatedAt - a.updatedAt);
}

export function loadSyncConfig(): SyncConfig {
  try {
    const raw = window.localStorage.getItem(SYNC_META_KEY);
    if (!raw) {
      return { gistId: '', rememberToken: false, token: '', lastSyncedAt: null, encrypted: true };
    }
    const parsed = JSON.parse(raw) as Partial<SyncConfig>;
    return {
      gistId: typeof parsed.gistId === 'string' ? parsed.gistId : '',
      rememberToken: Boolean(parsed.rememberToken),
      token: parsed.rememberToken && typeof parsed.token === 'string' ? parsed.token : '',
      lastSyncedAt: typeof parsed.lastSyncedAt === 'number' ? parsed.lastSyncedAt : null,
      encrypted: parsed.encrypted !== false,
    };
  } catch {
    return { gistId: '', rememberToken: false, token: '', lastSyncedAt: null, encrypted: true };
  }
}

export function saveSyncConfig(cfg: SyncConfig): void {
  try {
    const toStore: SyncConfig = {
      ...cfg,
      token: cfg.rememberToken ? cfg.token : '',
    };
    window.localStorage.setItem(SYNC_META_KEY, JSON.stringify(toStore));
  } catch {
    // Non-fatal
  }
}

function authHeaders(token: string): HeadersInit {
  return {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token.trim()}`,
    'Content-Type': 'application/json',
  };
}

export async function pushNotesToGist(opts: {
  token: string;
  gistId: string;
  notes: readonly NoteItem[];
  passphrase: string;
  encrypted: boolean;
}): Promise<{ gistId: string; syncedAt: number }> {
  const token = opts.token.trim();
  if (!token) throw new Error('Enter a GitHub token with the `gist` scope.');

  const rawJson = JSON.stringify(opts.notes, null, 2);
  const content = opts.encrypted ? await encryptPayload(rawJson, opts.passphrase) : rawJson;
  const filename = opts.encrypted ? GIST_ENC_FILENAME : GIST_FILENAME;

  const files: Record<string, { content: string } | null> = {
    [filename]: { content },
    // Clean up opposite filename when toggling encryption mode
    [opts.encrypted ? GIST_FILENAME : GIST_ENC_FILENAME]: null,
  };

  const isUpdate = Boolean(opts.gistId.trim());
  const url = isUpdate
    ? `https://api.github.com/gists/${encodeURIComponent(opts.gistId.trim())}`
    : 'https://api.github.com/gists';

  const res = await fetch(url, {
    method: isUpdate ? 'PATCH' : 'POST',
    headers: authHeaders(token),
    body: JSON.stringify({
      description: 'Folio Notes private sync backup',
      public: false,
      files: isUpdate ? files : { [filename]: { content } },
    }),
  });

  if (!res.ok) {
    throw new Error(
      res.status === 401
        ? 'GitHub token rejected (check `gist` scope).'
        : `GitHub Gist push failed (HTTP ${res.status}).`,
    );
  }

  const data = (await res.json()) as { id: string };
  return { gistId: data.id, syncedAt: Date.now() };
}

export async function pullNotesFromGist(opts: {
  token: string;
  gistId: string;
  passphrase: string;
}): Promise<{ notes: NoteItem[]; encrypted: boolean; syncedAt: number }> {
  const token = opts.token.trim();
  const gistId = opts.gistId.trim();
  if (!token) throw new Error('Enter a GitHub token with the `gist` scope.');
  if (!gistId) throw new Error('Enter your existing Gist ID first.');

  const res = await fetch(`https://api.github.com/gists/${encodeURIComponent(gistId)}`, {
    method: 'GET',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
    },
  });

  if (!res.ok) {
    throw new Error(
      res.status === 404
        ? 'Gist not found. Check the Gist ID and token permissions.'
        : `GitHub Gist pull failed (HTTP ${res.status}).`,
    );
  }

  const data = (await res.json()) as {
    files?: Record<string, { content?: string; raw_url?: string }>;
  };
  const files = data.files ?? {};
  const encFile = files[GIST_ENC_FILENAME];
  const plainFile = files[GIST_FILENAME];

  if (encFile?.content) {
    const plain = await decryptPayload(encFile.content, opts.passphrase);
    return { notes: parseImportedNotes(plain), encrypted: true, syncedAt: Date.now() };
  }
  if (plainFile?.content) {
    return { notes: parseImportedNotes(plainFile.content), encrypted: false, syncedAt: Date.now() };
  }
  throw new Error('This Gist does not contain a Folio Notes backup file.');
}
