import React, { useState } from 'react';
import {
  firebaseEmailAuth,
  firebaseSendPasswordReset,
  getEnvFirebaseDefaults,
  loadFirebaseConfig,
  saveFirebaseConfig,
} from '../lib/firebaseSync';
import {
  createGuestSession,
  loadLocalAccounts,
  registerLocalAccount,
  saveActiveSession,
  verifyLocalAccount,
  type AuthSession,
} from '../lib/localAuth';
import type { PaletteId } from '../lib/theme';
import type { ThemeMode } from '../types';
import { AppearancePanel } from './AppearancePanel';

type AuthTab = 'local' | 'firebase';

interface AuthGateProps {
  theme: ThemeMode;
  palette: PaletteId;
  onChangeTheme: (theme: ThemeMode) => void;
  onChangePalette: (palette: PaletteId) => void;
  onAuthenticated: (session: AuthSession) => void;
}

export function AuthGate({
  theme,
  palette,
  onChangeTheme,
  onChangePalette,
  onAuthenticated,
}: AuthGateProps) {
  const existingLocalCount = loadLocalAccounts().length;
  const initialFb = loadFirebaseConfig();
  const envFb = getEnvFirebaseDefaults();
  const hasEnvFb = Boolean(envFb.apiKey && envFb.projectId);

  const [tab, setTab] = useState<AuthTab>('local');
  const [localMode, setLocalMode] = useState<'signin' | 'signup'>(
    existingLocalCount > 0 ? 'signin' : 'signup',
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);

  const [fbProjectId, setFbProjectId] = useState(initialFb.projectId);
  const [fbApiKey, setFbApiKey] = useState(initialFb.apiKey);
  const [fbEmail, setFbEmail] = useState(initialFb.email);
  const [fbPassword, setFbPassword] = useState('');
  const [fbRememberCfg, setFbRememberCfg] = useState(initialFb.rememberConfig);

  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  async function submitLocal(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setStatus('');
    try {
      const session =
        localMode === 'signup'
          ? await registerLocalAccount(email, password)
          : await verifyLocalAccount(email, password);
      saveActiveSession(session, remember);
      onAuthenticated(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  }

  async function submitFirebase(mode: 'signin' | 'signup') {
    setBusy(true);
    setError('');
    setStatus('');
    try {
      const fbSession = await firebaseEmailAuth({
        mode,
        apiKey: fbApiKey,
        email: fbEmail,
        password: fbPassword,
      });
      saveFirebaseConfig({
        apiKey: fbApiKey,
        projectId: fbProjectId,
        email: fbSession.email,
        rememberConfig: fbRememberCfg,
        encrypted: initialFb.encrypted,
        lastSyncedAt: initialFb.lastSyncedAt,
      });
      const session: AuthSession = {
        mode: 'firebase',
        userId: fbSession.localId,
        email: fbSession.email,
        firebase: fbSession,
      };
      saveActiveSession(session, remember);
      onAuthenticated(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Firebase login failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleResetPassword() {
    setBusy(true);
    setError('');
    setStatus('');
    try {
      await firebaseSendPasswordReset(fbApiKey, fbEmail);
      setStatus(`Password reset email sent to ${fbEmail.trim()}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send reset email.');
    } finally {
      setBusy(false);
    }
  }

  function continueAsGuest() {
    const session = createGuestSession();
    saveActiveSession(session, false);
    onAuthenticated(session);
  }

  return (
    <main className="auth-shell">
      <section className="auth-card" aria-labelledby="auth-title">
        <div className="auth-brand">
          <svg width="36" height="36" viewBox="0 0 64 64" fill="none" aria-hidden="true">
            <rect width="64" height="64" rx="14" fill="var(--accent)" />
            <rect x="16" y="14" width="32" height="36" rx="4" fill="#ffffff" />
            <rect x="22" y="23" width="20" height="3.5" rx="1.75" fill="var(--accent)" />
            <rect x="22" y="31" width="16" height="3" rx="1.5" fill="#9ca3af" />
            <rect x="22" y="38.5" width="18" height="3" rx="1.5" fill="#9ca3af" />
          </svg>
          <div>
            <p className="eyebrow">LOCAL-FIRST WORKSPACE</p>
            <h1 id="auth-title">Folio Notes</h1>
          </div>
        </div>

        <div className="sync-tabs auth-tabs" role="tablist" aria-label="Sign-in method">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'local'}
            className={`sync-tab${tab === 'local' ? ' active' : ''}`}
            onClick={() => {
              setTab('local');
              setError('');
              setStatus('');
            }}
          >
            Local Account
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'firebase'}
            className={`sync-tab${tab === 'firebase' ? ' active' : ''}`}
            onClick={() => {
              setTab('firebase');
              setError('');
              setStatus('');
            }}
          >
            BYO Firebase
          </button>
        </div>

        {tab === 'local' ? (
          <form className="auth-form" onSubmit={(e) => void submitLocal(e)}>
            <p className="sync-desc">
              No API keys shipped — passwords are salted and hashed locally using{' '}
              <code>PBKDF2-SHA256</code> right in this browser.
            </p>
            <div className="segmented" role="group" aria-label="Local account mode">
              <button
                type="button"
                className={`seg-btn${localMode === 'signup' ? ' active' : ''}`}
                aria-pressed={localMode === 'signup'}
                onClick={() => {
                  setLocalMode('signup');
                  setError('');
                }}
              >
                Create Account
              </button>
              <button
                type="button"
                className={`seg-btn${localMode === 'signin' ? ' active' : ''}`}
                aria-pressed={localMode === 'signin'}
                onClick={() => {
                  setLocalMode('signin');
                  setError('');
                }}
              >
                Sign In
              </button>
            </div>

            <label className="sync-field">
              <span>Email</span>
              <input
                type="email"
                autoComplete="email"
                required
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <label className="sync-field">
              <span>Password</span>
              <input
                type="password"
                autoComplete={localMode === 'signup' ? 'new-password' : 'current-password'}
                required
                minLength={6}
                placeholder="Min 6 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            <label className="sync-check">
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
              />
              <span>Keep me signed in on this device</span>
            </label>
            <button type="submit" className="btn btn-primary full" disabled={busy}>
              {busy ? 'Please wait…' : localMode === 'signup' ? 'Create Local Account' : 'Unlock Workspace'}
            </button>
          </form>
        ) : (
          <div className="auth-form">
            <p className="sync-desc">
              Bring your own free Firebase Spark keys — Folio Notes never bundles a shared API key. Calls go straight to Google Identity Toolkit from your browser.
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
                    checked={fbRememberCfg}
                    onChange={(e) => setFbRememberCfg(e.target.checked)}
                  />
                  <span>Remember keys in this browser</span>
                </label>
              </>
            )}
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
              <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void submitFirebase('signin')}>
                {busy ? 'Signing in…' : 'Sign In'}
              </button>
              <button type="button" className="btn" disabled={busy} onClick={() => void submitFirebase('signup')}>
                Create Account
              </button>
              <button type="button" className="btn-ghost" disabled={busy} onClick={() => void handleResetPassword()}>
                Reset password
              </button>
            </div>
          </div>
        )}

        {status && <p className="sync-ok" role="status">{status}</p>}
        {error && <p className="error" role="alert">{error}</p>}

        <div className="auth-divider">
          <span>or</span>
        </div>

        <button type="button" className="btn full" onClick={continueAsGuest}>
          Continue as Guest (no login)
        </button>

        <div className="auth-appearance">
          <AppearancePanel
            theme={theme}
            palette={palette}
            onChangeTheme={onChangeTheme}
            onChangePalette={onChangePalette}
          />
        </div>
      </section>
    </main>
  );
}
