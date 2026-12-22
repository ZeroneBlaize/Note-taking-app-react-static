import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearActiveSession,
  createGuestSession,
  loadActiveSession,
  loadLocalAccounts,
  registerLocalAccount,
  saveActiveSession,
  verifyLocalAccount,
} from './localAuth';

class MemoryStorage implements Storage {
  private map = new Map<string, string>();
  get length(): number {
    return this.map.size;
  }
  clear(): void {
    this.map.clear();
  }
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  key(index: number): string | null {
    return [...this.map.keys()][index] ?? null;
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
}

describe('localAuth', () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, 'window', {
      value: {
        localStorage: new MemoryStorage(),
        sessionStorage: new MemoryStorage(),
      },
      configurable: true,
    });
  });

  it('registers a local account with a salted hash and never stores plaintext password', async () => {
    const session = await registerLocalAccount('User@Example.com', 's3cr3tPass!');
    expect(session.mode).toBe('local');
    expect(session.email).toBe('user@example.com');

    const stored = loadLocalAccounts();
    expect(stored).toHaveLength(1);
    expect(stored[0].passwordHash).not.toContain('s3cr3tPass!');
    expect(stored[0].salt).toHaveLength(32);

    await expect(registerLocalAccount('user@example.com', 'anotherPass')).rejects.toThrow(/already exists/);
  });

  it('verifies correct password and rejects wrong password', async () => {
    await registerLocalAccount('reader@example.com', 'correct-pass');
    const ok = await verifyLocalAccount('READER@example.com', 'correct-pass');
    expect(ok.email).toBe('reader@example.com');
    await expect(verifyLocalAccount('reader@example.com', 'wrong-pass')).rejects.toThrow(/Incorrect password/);
  });

  it('persists and clears sessions cleanly and never writes Firebase idToken to localStorage', () => {
    const guest = createGuestSession();
    saveActiveSession(guest, false);
    expect(loadActiveSession()?.mode).toBe('guest');
    clearActiveSession();
    expect(loadActiveSession()).toBeNull();

    saveActiveSession(
      {
        mode: 'firebase',
        userId: 'uid-1',
        email: 'a@b.com',
        firebase: { idToken: 'tok-secret', refreshToken: 'ref', localId: 'uid-1', email: 'a@b.com' },
      },
      true,
    );
    const localRaw = window.localStorage.getItem('folio.authSession.v1') ?? '';
    expect(localRaw).not.toContain('tok-secret');
  });
});
