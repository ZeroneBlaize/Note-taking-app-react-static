import type { FirebaseSession } from './firebaseSync';

const ACCOUNTS_KEY = 'folio.localAccounts.v1';
const SESSION_KEY = 'folio.authSession.v1';
const PBKDF2_ITERATIONS = 210_000;

export interface LocalUserAccount {
  id: string;
  email: string;
  salt: string;
  passwordHash: string;
  createdAt: number;
}

export interface AuthSession {
  mode: 'local' | 'firebase' | 'guest';
  userId: string;
  email: string;
  firebase?: FirebaseSession;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function timingSafeHexEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function validateCredentials(email: string, password: string): string {
  const normalized = normalizeEmail(email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    throw new Error('Enter a valid email address.');
  }
  if (password.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }
  return normalized;
}

async function derivePasswordHash(password: string, saltHex: string): Promise<string> {
  const saltBytes = hexToBytes(saltHex);
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes.buffer as ArrayBuffer,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    256,
  );
  return bytesToHex(new Uint8Array(bits));
}

export function loadLocalAccounts(): LocalUserAccount[] {
  try {
    const raw = window.localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is LocalUserAccount =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as LocalUserAccount).id === 'string' &&
        typeof (item as LocalUserAccount).email === 'string' &&
        typeof (item as LocalUserAccount).salt === 'string' &&
        typeof (item as LocalUserAccount).passwordHash === 'string',
    );
  } catch {
    return [];
  }
}

function saveLocalAccounts(accounts: readonly LocalUserAccount[]): void {
  window.localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
}

export async function registerLocalAccount(email: string, password: string): Promise<AuthSession> {
  const normalized = validateCredentials(email, password);
  const existing = loadLocalAccounts();
  if (existing.some((acc) => acc.email === normalized)) {
    throw new Error('An account with this email already exists in this browser. Sign in instead.');
  }
  const salt = bytesToHex(crypto.getRandomValues(new Uint8Array(16)));
  const passwordHash = await derivePasswordHash(password, salt);
  const account: LocalUserAccount = {
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    email: normalized,
    salt,
    passwordHash,
    createdAt: Date.now(),
  };
  saveLocalAccounts([...existing, account]);
  return { mode: 'local', userId: account.id, email: account.email };
}

export async function verifyLocalAccount(email: string, password: string): Promise<AuthSession> {
  const normalized = validateCredentials(email, password);
  const account = loadLocalAccounts().find((acc) => acc.email === normalized);
  if (!account) {
    throw new Error('No local account found for this email. Switch to Create Account first.');
  }
  const candidate = await derivePasswordHash(password, account.salt);
  if (!timingSafeHexEqual(candidate, account.passwordHash)) {
    throw new Error('Incorrect password.');
  }
  return { mode: 'local', userId: account.id, email: account.email };
}

export function createGuestSession(): AuthSession {
  return { mode: 'guest', userId: 'guest', email: 'Guest (local only)' };
}

export function loadActiveSession(): AuthSession | null {
  try {
    const raw =
      window.sessionStorage.getItem(SESSION_KEY) ??
      window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthSession>;
    if (
      (parsed.mode === 'local' || parsed.mode === 'firebase' || parsed.mode === 'guest') &&
      typeof parsed.userId === 'string' &&
      typeof parsed.email === 'string'
    ) {
      return parsed as AuthSession;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveActiveSession(session: AuthSession, remember: boolean): void {
  try {
    // Never persist raw Firebase idToken in localStorage — keep Firebase token in sessionStorage only
    const serializable: AuthSession =
      remember && session.mode === 'firebase'
        ? { mode: 'firebase', userId: session.userId, email: session.email }
        : session;
    const encoded = JSON.stringify(serializable);
    window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    if (remember) {
      window.localStorage.setItem(SESSION_KEY, encoded);
    } else {
      window.localStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // Non-fatal
  }
}

export function clearActiveSession(): void {
  try {
    window.sessionStorage.removeItem(SESSION_KEY);
    window.localStorage.removeItem(SESSION_KEY);
  } catch {
    // Non-fatal
  }
}
