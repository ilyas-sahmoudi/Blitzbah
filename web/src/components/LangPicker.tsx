import { LANGS, setLang, useLang } from '../i18n';

// Choix de la langue : français, anglais ou darija (lettres arabes)
export function LangPicker({ onClose }: { onClose: () => void }) {
  const lang = useLang();
  return (
    <>
      <div className="menu-backdrop" onClick={onClose} />
      <div className="profile-menu panel theme-picker lang-picker" translate="no">
        <b>Langue · Language · اللغة</b>
        <div className="langs">
          {LANGS.map((l) => (
            <button key={l.id} className={`theme-chip ${lang === l.id ? 'on' : ''}`} lang={l.id === 'ar' ? 'ar' : l.id}
                    onClick={() => { setLang(l.id); onClose(); }}>
              <span className="lang-flag">{l.id === 'fr' ? '🇫🇷' : l.id === 'en' ? '🇬🇧' : '🇲🇦'}</span>{l.label}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
