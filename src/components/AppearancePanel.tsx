import type { CSSProperties } from 'react';
import { PALETTES, type PaletteId } from '../lib/theme';
import type { ThemeMode } from '../types';

interface AppearancePanelProps {
  theme: ThemeMode;
  palette: PaletteId;
  compact?: boolean;
  onChangeTheme: (theme: ThemeMode) => void;
  onChangePalette: (palette: PaletteId) => void;
}

export function AppearancePanel({
  theme,
  palette,
  compact = false,
  onChangeTheme,
  onChangePalette,
}: AppearancePanelProps) {
  return (
    <div className={`appearance-panel${compact ? ' compact' : ''}`}>
      <div className="swatch-row" role="radiogroup" aria-label="Color palette">
        {PALETTES.map((p) => {
          const active = palette === p.id;
          return (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={active}
              aria-label={`${p.label} color palette`}
              title={p.label}
              className={`swatch-btn${active ? ' active' : ''}`}
              style={{ '--swatch': p.swatch } as CSSProperties}
              onClick={() => onChangePalette(p.id)}
            />
          );
        })}
      </div>

      {!compact && (
        <div className="segmented appearance-modes" role="group" aria-label="Color mode">
          {(['system', 'light', 'dark'] as const).map((m) => (
            <button
              key={m}
              type="button"
              className={`seg-btn${theme === m ? ' active' : ''}`}
              aria-pressed={theme === m}
              onClick={() => onChangeTheme(m)}
            >
              {m[0].toUpperCase() + m.slice(1)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
