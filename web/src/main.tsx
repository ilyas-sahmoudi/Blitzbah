import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/exo-2/700.css';
import '@fontsource/exo-2/800.css';
import './styles/theme.css';
import { App } from './App';
import { TermsGate } from './pages/Legal';
import { initI18n } from './i18n';
import { Intro } from './components/Intro';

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
