import { setTheme, THEMES, useTheme } from '../store/theme';

export function ThemePicker({ onClose }: { onClose: () => void }) {
  const theme = useTheme();
  return (
    <>
      <div className="menu-backdrop" onClick={onClose} />
      <div className="profile-menu panel theme-picker">
        <b>Thème de l&apos;application</b>
        <div className="themes">
          {THEMES.map((t) => (
            <button key={t.id} className={`theme-chip ${theme === t.id ? 'on' : ''}`} onClick={() => setTheme(t.id)}>
              <span style={{ background: `linear-gradient(135deg, ${t.colors[0]} 50%, ${t.colors[1]} 50%)` }} />{t.name}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
