import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/exo-2/700.css';
import '@fontsource/exo-2/800.css';
import './styles/theme.css';
import './styles/motion.css';
import { polyfillCountryFlagEmojis } from 'country-flag-emoji-polyfill';
import flagFont from 'country-flag-emoji-polyfill/dist/TwemojiCountryFlags.woff2?url';
import { App } from './App';
import { TermsGate } from './pages/Legal';
import { initI18n } from './i18n';
import { Intro } from './components/Intro';

// drapeaux des pays sous Windows (qui ne les dessine pas) : petite police chargée seulement si besoin
polyfillCountryFlagEmojis('Twemoji Country Flags', flagFont);

// la langue choisie est chargée avant le premier affichage (pas de texte français qui clignote)
initI18n().finally(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <TermsGate>
        <App />
      </TermsGate>
      <Intro />
    </StrictMode>,
  );
});
