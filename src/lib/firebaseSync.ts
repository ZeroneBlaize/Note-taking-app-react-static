import type { NoteItem } from '../types';
import { decryptPayload, encryptPayload } from './gistSync';
import { parseImportedNotes } from './notesUtils';

const FIREBASE_META_KEY = 'folio.firebaseSync.v1';

export interface FirebaseConfig {
  apiKey: string;
  projectId: string;
  email: string;
  rememberConfig: boolean;
  encrypted: boolean;
  lastSyncedAt: number | null;
}

export interface FirebaseSession {
  idToken: string;
  refreshToken: string;
  localId: string;
  email: string;
}

interface EnvLike {
  VITE_FIREBASE_API_KEY?: string;
  VITE_FIREBASE_PROJECT_ID?: string;
}

export function getEnvFirebaseDefaults(): { apiKey: string; projectId: string } {
  const env = import.meta.env as EnvLike;
  return {
    apiKey: (env.VITE_FIREBASE_API_KEY ?? '').trim(),
    projectId: (env.VITE_FIREBASE_PROJECT_ID ?? '').trim(),
  };
}

export function loadFirebaseConfig(): FirebaseConfig {
  const envDefaults = getEnvFirebaseDefaults();
  try {
    const raw = window.localStorage.getItem(FIREBASE_META_KEY);
    if (!raw) {
      return {
        apiKey: envDefaults.apiKey,
        projectId: envDefaults.projectId,
        email: '',
        rememberConfig: true,
        encrypted: true,
        lastSyncedAt: null,
      };
    }
    const parsed = JSON.parse(raw) as Partial<FirebaseConfig>;
    return {
      apiKey: typeof parsed.apiKey === 'string' && parsed.apiKey.trim()
        ? parsed.apiKey.trim()
        : envDefaults.apiKey,
      projectId: typeof parsed.projectId === 'string' && parsed.projectId.trim()
        ? parsed.projectId.trim()
        : envDefaults.projectId,
      email: typeof parsed.email === 'string' ? parsed.email : '',
      rememberConfig: parsed.rememberConfig !== false,
      encrypted: parsed.encrypted !== false,
      lastSyncedAt: typeof parsed.lastSyncedAt === 'number' ? parsed.lastSyncedAt : null,
    };
  } catch {
    return {
      apiKey: envDefaults.apiKey,
      projectId: envDefaults.projectId,
      email: '',
      rememberConfig: true,
      encrypted: true,
      lastSyncedAt: null,
    };
  }
}

export function saveFirebaseConfig(cfg: FirebaseConfig): void {
  try {
    const toStore: FirebaseConfig = cfg.rememberConfig
      ? cfg
      : { ...cfg, apiKey: '', projectId: '' };
    window.localStorage.setItem(FIREBASE_META_KEY, JSON.stringify(toStore));
  } catch {
    // Non-fatal
  }
}

function readableFirebaseError(code?: string): string {
  switch (code) {
    case 'EMAIL_EXISTS':
      return 'An account already exists for this email. Use Sign In instead.';
    case 'INVALID_LOGIN_CREDENTIALS':
    case 'INVALID_PASSWORD':
    case 'EMAIL_NOT_FOUND':
      return 'Invalid email or password.';
    case 'WEAK_PASSWORD':
      return 'Password must be at least 6 characters.';
    case 'INVALID_EMAIL':
      return 'Enter a valid email address.';
    case 'API_KEY_INVALID':
      return 'Invalid Firebase Web API key.';
    case 'TOO_MANY_ATTEMPTS_TRY_LATER':
      return 'Too many attempts. Wait a moment and try again.';
    default:
      return code ? `Firebase error: ${code.replace(/_/g, ' ').toLowerCase()}.` : 'Firebase request failed.';
  }
}

export async function firebaseEmailAuth(opts: {
  mode: 'signin' | 'signup';
  apiKey: string;
  email: string;
  password: string;
}): Promise<FirebaseSession> {
  const apiKey = opts.apiKey.trim();
  const email = opts.email.trim();
  if (!apiKey) throw new Error('Enter your Firebase Web API key.');
  if (!email) throw new Error('Enter your email address.');
  if (opts.password.length < 6) throw new Error('Password must be at least 6 characters.');

  const endpoint = opts.mode === 'signup' ? 'signUp' : 'signInWithPassword';
  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:${endpoint}?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: opts.password, returnSecureToken: true }),
    },
  );

  const data = (await res.json()) as {
    idToken?: string;
    refreshToken?: string;
    localId?: string;
    email?: string;
    error?: { message?: string };
  };

  if (!res.ok || !data.idToken || !data.localId) {
    throw new Error(readableFirebaseError(data.error?.message?.split(' ')[0]));
  }

  return {
    idToken: data.idToken,
    refreshToken: data.refreshToken ?? '',
    localId: data.localId,
    email: data.email ?? email,
  };
}

export async function firebaseSendPasswordReset(apiKey: string, email: string): Promise<void> {
  if (!apiKey.trim() || !email.trim()) {
    throw new Error('Enter your Firebase Web API key and email address first.');
  }
  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=${encodeURIComponent(apiKey.trim())}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ requestType: 'PASSWORD_RESET', email: email.trim() }),
    },
  );
  if (!res.ok) {
    const err = (await res.json()) as { error?: { message?: string } };
    throw new Error(readableFirebaseError(err.error?.message?.split(' ')[0]));
  }
}

export async function pushNotesToFirestore(opts: {
  projectId: string;
  session: FirebaseSession;
  notes: readonly NoteItem[];
  encrypted: boolean;
  passphrase: string;
}): Promise<{ syncedAt: number }> {
  const projectId = opts.projectId.trim();
  if (!projectId) throw new Error('Enter your Firebase Project ID.');

  const rawJson = JSON.stringify(opts.notes);
  const payload = opts.encrypted ? await encryptPayload(rawJson, opts.passphrase) : rawJson;
  const syncedAt = Date.now();

  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/users/${encodeURIComponent(opts.session.localId)}/vault/notes`;
  const res = await fetch(url, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${opts.session.idToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      fields: {
        payload: { stringValue: payload },
        encrypted: { booleanValue: opts.encrypted },
        updatedAt: { integerValue: String(syncedAt) },
      },
    }),
  });

  if (!res.ok) {
    throw new Error(
      res.status === 403
        ? 'Firestore permission denied. Ensure rules allow auth.uid == userId on /users/{userId}/vault/notes.'
        : `Firestore push failed (HTTP ${res.status}).`,
    );
  }
  return { syncedAt };
}

export async function pullNotesFromFirestore(opts: {
  projectId: string;
  session: FirebaseSession;
  passphrase: string;
}): Promise<{ notes: NoteItem[]; encrypted: boolean; syncedAt: number }> {
  const projectId = opts.projectId.trim();
  if (!projectId) throw new Error('Enter your Firebase Project ID.');

  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/users/${encodeURIComponent(opts.session.localId)}/vault/notes`;
  const res = await fetch(url, {
    method: 'GET',
    headers: { Authorization: `Bearer ${opts.session.idToken}` },
  });

  if (res.status === 404) {
    throw new Error('No cloud backup found for this account yet. Push first.');
  }
  if (!res.ok) {
    throw new Error(
      res.status === 403
        ? 'Firestore permission denied. Check your Firestore security rules.'
        : `Firestore pull failed (HTTP ${res.status}).`,
    );
  }

  const data = (await res.json()) as {
    fields?: {
      payload?: { stringValue?: string };
      encrypted?: { booleanValue?: boolean };
    };
  };
  const payload = data.fields?.payload?.stringValue;
  const encrypted = Boolean(data.fields?.encrypted?.booleanValue);
  if (!payload) {
    throw new Error('Cloud document is empty.');
  }
  const plain = encrypted ? await decryptPayload(payload, opts.passphrase) : payload;
  return { notes: parseImportedNotes(plain), encrypted, syncedAt: Date.now() };
}
