import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AI_LEVELS, closestBotLevel } from '../../../shared/elo';
import {
  gradePlacement, isRight, nextPlacementQuestion, PLACEMENT_COUNT,
  type PlacementAnswer, type PlacementCategory, type PlacementQuestion, type PlacementResult, type PlacementTheme,
} from '../../../shared/placement';
import { play as playSound, ui } from '../game/sound';
import { t, useLang } from '../i18n';
import { onPlacementSaved, submitPlacement, useSession } from '../store/auth';
import { clearPendingPlacement, savePendingPlacement } from '../store/placement';
import { updateProfile } from '../store/profile';
import { AnimatedNumber } from './AnimatedNumber';
import { AuthDialog } from './AuthDialog';
import { VictoryEffect } from './Avatar';
import { BoardView, useBoardView } from './BoardView';
import { toast } from './Toast';
import './PlacementTest.css';

// Test de niveau mené par le coach : 10 positions qui s'adaptent aux réponses, puis l'Elo de départ et des conseils.

export const THEME_LABEL: Record<PlacementTheme, string> = {
  piece: 'Pièce en prise', mate1: 'Mat en 1', mate2: 'Mat en 2', mate3: 'Mat en 3', fork: 'Fourchette', pin: 'Clouage',
  skewer: 'Enfilade', discovered: 'Attaque à la découverte', backrank: 'Mat du couloir', smothered: 'Mat à l\u2019étouffée',
  quiet: 'Coup tranquille', trap: 'Piège d\u2019ouverture', promotion: 'Sous-promotion', breakthrough: 'Percée de pions', study: 'Étude de finale',
};
const CATEGORY_LABEL: Record<PlacementCategory, string> = { tactique: 'Tactique', mat: 'Mats', ouverture: 'Ouvertures', finale: 'Finales' };
const ADVICE: Record<PlacementCategory, string> = {
  tactique: 'Fourchettes, clouages, pièces en prise : fais un puzzle chaque jour et regarde toujours ce que chaque coup attaque.',
  mat: 'Entraîne-toi aux mats : les puzzles « mat en 1, 2, 3 » t\u2019apprennent à voir les cases du roi adverse.',
  ouverture: 'Les pièges d\u2019ouverture coûtent cher : lis les livres de la bibliothèque, ils montrent les bonnes idées dès le début.',
  finale: 'Les finales font gagner des parties : apprends l\u2019opposition, les pions passés et la promotion.',
};

type Phase = 'intro' | 'play' | 'result';
interface Step { q: PlacementQuestion; move: string | null }     // move : null tant que le joueur n'a pas répondu ; '' = je ne sais pas

export function PlacementHost({ onPlayLevel, onPuzzles, onLibrary, hidden }: {
  onPlayLevel: (level: number) => void; onPuzzles: () => void; onLibrary: () => void; hidden: boolean;
}) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const on = () => setOpen(true);
    window.addEventListener('blitz-placement', on);
    return () => window.removeEventListener('blitz-placement', on);
  }, []);
  // test fait en invité, envoyé à la connexion : le coach annonce l'Elo de départ
  useEffect(() => onPlacementSaved((r) => toast(t('Test de niveau enregistré : ton Elo de départ est {elo}.', { elo: r.elo }), 'ok')), []);
  if (!open || hidden) return null;
  const close = () => setOpen(false);
  return createPortal(
    <PlacementTest onClose={close}
      onPlayLevel={(l) => { close(); onPlayLevel(l); }} onPuzzles={() => { close(); onPuzzles(); }} onLibrary={() => { close(); onLibrary(); }} />,
    document.body);
}

export function PlacementTest({ onClose, onPlayLevel, onPuzzles, onLibrary }: {
  onClose: () => void; onPlayLevel: (level: number) => void; onPuzzles: () => void; onLibrary: () => void;
}) {
  useLang();
  const session = useSession();
  const user = session?.user;
  const placed = user?.placementElo != null;
  // le résultat compte-t-il ? (compte sans test fait et avec au moins un classement encore vierge)
  const counts = !!user && !placed && ((user.ratedGames ?? 0) === 0 || (user.aiRatedGames ?? 0) === 0);
  const [phase, setPhase] = useState<Phase>('intro');
  const [steps, setSteps] = useState<Step[]>([]);
  const [result, setResult] = useState<PlacementResult | null>(null);
  const [saved, setSaved] = useState<'saving' | 'saved' | 'kept' | 'guest' | 'error' | null>(null);
  const [auth, setAuth] = useState(false);
  const { view } = useBoardView();

  // compte créé depuis l'écran du résultat : le test vient d'être envoyé
  useEffect(() => onPlacementSaved(() => setSaved((v) => (v === 'guest' ? 'saved' : v))), []);
  const current = steps[steps.length - 1];
  const answered = !!current && current.move !== null;

  const start = () => {
    ui('tab');
    setSteps([{ q: nextPlacementQuestion([])!, move: null }]);
    setResult(null); setSaved(null); setPhase('play');
  };
  const answer = (move: string) => {
    if (!current || answered) return;
    const ok = isRight(current.q, move);
    if (ok) playSound(current.q.san.includes('x') ? 'capture' : current.q.san.includes('+') || current.q.san.includes('#') ? 'check' : 'move');
    setSteps((s) => [...s.slice(0, -1), { ...current, move }]);
  };
  const next = () => {
    const done = steps.map((s) => ({ id: s.q.id, ok: isRight(s.q, s.move ?? '') }));
    const q = nextPlacementQuestion(done);
    ui('tick');
    if (q) { setSteps((s) => [...s, { q, move: null }]); return; }
    finish(steps.map((s) => ({ id: s.q.id, move: s.move ?? '' })));
  };
  const finish = async (answers: PlacementAnswer[]) => {
    const r = gradePlacement(answers)!;
    setResult(r); setPhase('result');
    if (!user) {
      savePendingPlacement(answers);
      updateProfile({ guestElo: r.elo });
      setSaved('guest');
    } else if (counts) {
      setSaved('saving');
      try { await submitPlacement(answers); clearPendingPlacement(); setSaved('saved'); }
      catch (e) { setSaved('error'); toast((e as Error).message, 'error'); }
    } else setSaved('kept');
  };

  // Échap ferme (sauf pendant l'enregistrement)
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && saved !== 'saving') onClose(); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose, saved]);

  return (
    <div className="overlay pt-overlay">
      <div className="pt panel" role="dialog" aria-label={t('Test de niveau')}>
        <button className="pt-close" onClick={onClose} aria-label={t('Fermer')} disabled={saved === 'saving'}>✕</button>
        {phase === 'intro' && (
          <div className="pt-intro">
            <Coach text={t('Salut ! Je suis ton coach. Je vais te montrer 10 positions pour trouver ton vrai niveau. Joue le coup qui te semble le meilleur. Si tu ne sais pas, ce n\u2019est pas grave : dis-le-moi.')} big />
            <ul className="pt-points">
              <li><span>🎯</span>{t('10 positions, de plus en plus dures quand tu trouves')}</li>
              <li><span>⏱️</span>{t('Environ 5 minutes, sans chrono')}</li>
              <li><span>📈</span>{counts ? t('Le résultat devient ton Elo de départ (une seule fois)')
                : placed ? t('Tu as déjà fait le test ({elo} Elo) : celui-ci est pour t\u2019entraîner.', { elo: user!.placementElo! })
                : user ? t('Tu as déjà des parties classées : ton Elo ne changera pas.')
                : t('Crée un compte après le test pour garder ton niveau.')}</li>
            </ul>
            <div className="pt-buttons">
              <button className="btn" onClick={onClose}>{t('Plus tard')}</button>
              <button className="btn btn-gold" onClick={start}>{t('Commencer le test')}</button>
            </div>
          </div>
        )}

        {phase === 'play' && current && (
          <div className="pt-play">
            <div className="pt-top">
              <b>{t('Question {n} / {total}', { n: steps.length, total: PLACEMENT_COUNT })}</b>
              <div className="pt-progress"><i style={{ width: `${((steps.length - (answered ? 0 : 1)) / PLACEMENT_COUNT) * 100}%` }} /></div>
            </div>
            <p className={`pt-task ${current.q.side === 'w' ? 'white' : 'black'}`}>
              <span className="pt-side" aria-hidden />
              {current.q.mate
                ? t(current.q.side === 'w' ? 'Les Blancs jouent et font mat en {n}' : 'Les Noirs jouent et font mat en {n}', { n: current.q.mate })
                : t(current.q.side === 'w' ? 'Les Blancs jouent : trouve le meilleur coup' : 'Les Noirs jouent : trouve le meilleur coup')}
              {current.q.mate && current.q.mate > 1 && <small>{t('Joue seulement le premier coup.')}</small>}
            </p>
            <div className="pt-board" key={current.q.id} data-q={current.q.id}>
              <BoardView view={view} fen={current.q.fen} legal={answered ? [] : current.q.legal} check={current.q.check}
                flipped={current.q.side === 'b'} interactive={!answered} onMove={answer}
                lastMove={answered && current.move ? current.move : undefined}
                hint={answered ? current.q.solution[0] : null} />
            </div>
            {!answered ? (
              <div className="pt-buttons">
                <button className="btn" onClick={() => answer('')}>{t('Je ne sais pas')}</button>
              </div>
            ) : (
              <Feedback step={current} last={steps.length >= PLACEMENT_COUNT} onNext={next} />
            )}
          </div>
        )}

        {phase === 'result' && result && (
          <Result result={result} saved={saved} placedBefore={placed} currentElo={user?.aiElo ?? null}
            onRetry={() => { setSaved(null); finish(steps.map((s) => ({ id: s.q.id, move: s.move ?? '' }))); }}
            onSignup={() => setAuth(true)} onPlayLevel={onPlayLevel} onPuzzles={onPuzzles} onLibrary={onLibrary} onClose={onClose} />
        )}
      </div>
      {auth && <AuthDialog initialMode="register" onClose={() => setAuth(false)} />}
    </div>
  );
}

function Coach({ text, big = false, mood = 'calm' }: { text: string; big?: boolean; mood?: 'calm' | 'happy' | 'sad' }) {
  return (
    <div className={`pt-coach ${big ? 'big' : ''} ${mood}`}>
      <span className="pt-coach-face" aria-hidden>🎓</span>
      <div className="pt-bubble"><b>{t('Coach Blitzbah')}</b><p>{text}</p></div>
    </div>
  );
}

function Feedback({ step, last, onNext }: { step: Step; last: boolean; onNext: () => void }) {
  const lang = useLang();
  const ok = isRight(step.q, step.move ?? '');
  const head = ok ? t('Bien vu ! {move} est le bon coup.', { move: step.q.san })
    : step.move ? t('Pas tout à fait. Le bon coup était {move}.', { move: step.q.san })
    : t('Le bon coup était {move}.', { move: step.q.san });
  return (
    <div className={`pt-feedback ${ok ? 'ok' : 'ko'}`}>
      <Coach text={`${head} ${step.q.explain[lang]}`} mood={ok ? 'happy' : 'sad'} />
      <div className="pt-feedback-row">
        <span className="pt-tag">{t(THEME_LABEL[step.q.theme])}</span>
        <button className="btn btn-gold" onClick={onNext} autoFocus>{last ? t('Voir mon niveau') : t('Suivant')} →</button>
      </div>
    </div>
  );
}

function Result({ result, saved, placedBefore, currentElo, onRetry, onSignup, onPlayLevel, onPuzzles, onLibrary, onClose }: {
  result: PlacementResult; saved: string | null; placedBefore: boolean; currentElo: number | null;
  onRetry: () => void; onSignup: () => void; onPlayLevel: (l: number) => void; onPuzzles: () => void; onLibrary: () => void; onClose: () => void;
}) {
  const [shown, setShown] = useState(0);
  useEffect(() => { const id = setTimeout(() => setShown(result.elo), 250); return () => clearTimeout(id); }, [result.elo]);
  const level = closestBotLevel(result.elo);
  const cats = (Object.keys(result.categories) as PlacementCategory[]).filter((c) => result.categories[c].total > 0);
  // point faible : la catégorie la moins réussie (au moins une erreur)
  const weak = cats.filter((c) => result.categories[c].right < result.categories[c].total)
    .sort((a, b) => result.categories[a].right / result.categories[a].total - result.categories[b].right / result.categories[b].total)[0];
  const mood = result.right >= 7 ? 'happy' : 'calm';
  const words = result.right >= 8 ? t('Impressionnant !') : result.right >= 5 ? t('Beau travail !') : t('Bon début !');
  return (
    <div className="pt-result">
      {result.right >= 7 && <VictoryEffect kind="confetti" />}
      <div className="pt-score">
        <small>{t('Ton niveau estimé')}</small>
        <b className="pt-elo"><AnimatedNumber value={shown} /> <span>Elo</span></b>
        <span className="pt-right">{t('{n} bonnes réponses sur {total}', { n: result.right, total: PLACEMENT_COUNT })}</span>
      </div>
      <p className={`pt-saved ${saved ?? ''}`}>
        {saved === 'saving' ? t('Enregistrement…')
          : saved === 'saved' ? t('C\u2019est ton Elo de départ, en ligne et contre l\u2019IA. Il bougera ensuite avec tes parties classées.')
          : saved === 'kept' ? (placedBefore ? t('Test d\u2019entraînement : ton Elo ne change pas.') : t('Tu as déjà des parties classées : ton Elo reste {elo}.', { elo: currentElo ?? 0 }))
          : saved === 'guest' ? t('Crée ton compte pour garder ce niveau : il deviendra ton Elo de départ.')
          : saved === 'error' ? t('Le niveau n\u2019a pas pu être enregistré.') : ''}
      </p>
      <div className="pt-cats">
        {cats.map((c) => {
          const v = result.categories[c];
          return (
            <div key={c} className="pt-cat">
              <span>{t(CATEGORY_LABEL[c])}</span>
              <div className="pt-bar"><i style={{ width: `${(v.right / v.total) * 100}%` }} /></div>
              <b dir="ltr">{v.right} / {v.total}</b>
            </div>
          );
        })}
      </div>
      <Coach mood={mood} text={`${words} ${weak ? t(ADVICE[weak]) : t('Tu as tout trouvé : défie l\u2019IA la plus forte !')} ${t('Je te conseille l\u2019IA {level} pour commencer.', { level: t(AI_LEVELS[level]) })}`} />
      <div className="pt-buttons wrap">
        {saved === 'guest' && <button className="btn btn-gold" onClick={onSignup}>{t('Créer mon compte')}</button>}
        {saved === 'error' && <button className="btn btn-gold" onClick={onRetry}>{t('Réessayer')}</button>}
        <button className={`btn ${saved === 'guest' || saved === 'error' ? '' : 'btn-gold'}`} onClick={() => onPlayLevel(level)}>
          ♞ {t('Jouer contre l\u2019IA {level}', { level: t(AI_LEVELS[level]) })}
        </button>
        {(weak === 'tactique' || weak === 'mat') && <button className="btn" onClick={onPuzzles}>🧩 {t('Puzzles')}</button>}
        {(weak === 'ouverture' || weak === 'finale') && <button className="btn" onClick={onLibrary}>📚 {t('Bibliothèque')}</button>}
        <button className="btn" onClick={onClose}>{t('Fermer')}</button>
      </div>
    </div>
  );
}
