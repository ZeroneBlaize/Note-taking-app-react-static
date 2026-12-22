import { useRef } from 'react';
import type { PaletteId } from '../lib/theme';
import type { ThemeMode } from '../types';
import { AppearancePanel } from './AppearancePanel';

interface SettingsViewProps {
  theme: ThemeMode;
  palette: PaletteId;
  storageLabel: string;
  sessionLabel: string;
  sessionActionLabel: string;
  noteCount: number;
  onChangeTheme: (theme: ThemeMode) => void;
  onChangePalette: (palette: PaletteId) => void;
  onOpenSync: () => void;
  onImportFiles: (files: FileList | null) => void;
  onExportAllMd: () => void;
  onExportAllJson: () => void;
  onLock: () => void;
}

export function SettingsView({
  theme,
  palette,
  storageLabel,
  sessionLabel,
  sessionActionLabel,
  noteCount,
  onChangeTheme,
  onChangePalette,
  onOpenSync,
  onImportFiles,
  onExportAllMd,
  onExportAllJson,
  onLock,
}: SettingsViewProps) {
  const fileRef = useRef<HTMLInputElement>(null);

  return (
    <section className="special-view" aria-label="Settings">
      <div className="special-header">
        <div>
          <p className="eyebrow">PREFERENCES</p>
          <h2>Settings</h2>
        </div>
      </div>

      <div className="settings-stack">
        <div className="sync-card">
          <h3>Appearance</h3>
          <p className="sync-desc">Choose a color palette and light/dark mode. Changes apply everywhere immediately.</p>
          <AppearancePanel
            theme={theme}
            palette={palette}
            onChangeTheme={onChangeTheme}
            onChangePalette={onChangePalette}
          />
        </div>

        <div className="sync-card">
          <div className="sync-card-head">
            <h3>Storage, Email &amp; Cloud Sync</h3>
            <span className="saved-chip">{storageLabel}</span>
          </div>
          <p className="sync-desc">
            {noteCount} active note{noteCount === 1 ? '' : 's'}. Send to mail, share to Drive, connect a local <code>.md</code> folder, or sync via your own Firebase / GitHub Gist keys.
          </p>
          <input
            ref={fileRef}
            type="file"
            accept=".json,.md,.markdown,.txt,application/json,text/markdown,text/plain"
            multiple
            hidden
            onChange={(e) => {
              onImportFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <div className="sync-row">
            <button type="button" className="btn btn-primary" onClick={onOpenSync}>
              Open Storage &amp; Sync
            </button>
            <button type="button" className="btn" onClick={() => fileRef.current?.click()}>
              Import .md / .json
            </button>
            <button type="button" className="btn" onClick={onExportAllMd}>
              Export .md
            </button>
            <button type="button" className="btn" onClick={onExportAllJson}>
              Export .json
            </button>
          </div>
        </div>

        <div className="sync-card">
          <div className="sync-card-head">
            <h3>Account</h3>
            <span className="meta-label">{sessionLabel}</span>
          </div>
          <p className="sync-desc">
            Local accounts use salted <code>PBKDF2-SHA256</code> hashes in this browser. No API keys are shipped.
          </p>
          <div className="sync-row">
            <button type="button" className="btn" onClick={onLock}>
              {sessionActionLabel}
            </button>
          </div>
        </div>

        <div className="sync-card">
          <h3>Keyboard Shortcuts</h3>
          <div className="shortcuts-grid">
            <span><code>Ctrl/Cmd + K</code></span><span>Quick Switcher &amp; commands</span>
            <span><code>Ctrl/Cmd + Alt + N</code></span><span>New blank note</span>
            <span><code>Ctrl/Cmd + B / I / E</code></span><span>Bold, italic, inline code</span>
            <span><code>[[</code> / <code>#</code></span><span>Link &amp; tag autocomplete</span>
            <span><code>Enter</code> / <code>Tab</code></span><span>Continue lists / indent</span>
          </div>
        </div>
      </div>
    </section>
  );
}
