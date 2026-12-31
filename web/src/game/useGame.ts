import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { t } from '../i18n';
import { askAI } from '../engine/ai';
import { loadEngine, type Engine, type GameState } from '../engine/wasm';
import { aiReward } from '../../../shared/economy';
import { coinBoost } from '../../../shared/events';
import { BOT_ELO, newElo, scoreOf } from '../../../shared/elo';
import { getSession, refreshAccount } from '../store/auth';
import { getProfile, GUEST_START_ELO, updateProfile } from '../store/profile';
import { act, type EloChange } from '../store/wallet';
import { saveOwnPuzzle } from '../store/puzzles';
import { pieceAt } from './coach';

// Moteur pour les règles (rapide, sur la page). L'IA, elle, tourne dans un worker.
export const enginePromise: Promise<Engine> = loadEngine();

export interface Setup {
  mode: 'ai' | 'local';
  level: number;          // 0 Débutant … 6 Expert
  color: 'w' | 'b';       // couleur du joueur contre l'IA
  base: number;           // secondes, 0 = sans limite
  inc: number;
  bot?: { name: string };  // bot de la « Partie rapide » (une partie contre l'IA, avec un nom)
}

export interface Result {
  title: string;
  text: string;
  win: boolean | null;    // null = nulle (ou partie à deux)
  coins: number;
  xp: number;
  outcome: 'win' | 'loss' | 'draw';   // pour la musique de fin (à deux, un gagnant suffit)
  elo?: EloChange;        // donné par le serveur, un peu après la fin
  helped?: boolean;       // conseil ou coup annulé pendant la partie
}

export { AI_LEVELS as LEVELS } from '../../../shared/elo';
// Niveau qui donne les conseils (« Indice ») : Difficile
export const HINT_LEVEL = 5;

export const DRAW_FROM = 40;   // demi-coups avant de pouvoir proposer la nulle à l'IA (le serveur a la même limite)

const colorName = (c: 'w' | 'b') => (c === 'w' ? 'Blancs' : 'Noirs');

export function useGame(setup: Setup) {
  const [engine, setEngine] = useState<Engine | null>(null);
  const [moves, setMoves] = useState<string[]>([]);
  const [thinking, setThinking] = useState(false);
  const [evaluation, setEvaluation] = useState<{ score: number; mate: number }>({ score: 0, mate: 0 });
  const [hint, setHint] = useState<string | null>(null);
  const [clocks, setClocks] = useState({ w: setup.base * 1000, b: setup.base * 1000 });
  const [result, setResult] = useState<Result | null>(null);
  const usedHelp = useRef(false);
  const ended = useRef(false);
  const lastTick = useRef(performance.now());

  useEffect(() => { enginePromise.then(setEngine); }, []);
  // L'état est calculé tout de suite à partir des coups : jamais en retard d'un coup.
  const state: GameState | null = useMemo(() => (engine ? engine.gameState(moves) : null), [engine, moves]);

  const isAITurn = setup.mode === 'ai' && state !== null && state.turn !== setup.color;
  const finished = result !== null;
  const movesRef = useRef(moves);
  movesRef.current = moves;

  const finish = useCallback((title: string, text: string, winner: 'w' | 'b' | null) => {
    if (ended.current) return;       // une partie ne se termine (et ne compte) qu'une fois
    ended.current = true;
    const played = movesRef.current;
    let win: boolean | null = null, coins = 0, xp = 0;
    if (setup.mode === 'ai') {
      win = winner === null ? null : winner === setup.color;
      ({ coins, xp } = aiReward(setup.level, win, usedHelp.current));
      coins *= coinBoost();   // week-end double jetons
    }
    // le serveur rejoue la partie avant de donner quoi que ce soit
    act({ type: 'game', mode: setup.mode === 'ai' ? 'ai' : 'local', level: setup.level, win, helped: usedHelp.current,
      moves: Math.ceil(played.length / 2) },
      { moves: played, color: setup.color, base: setup.base, inc: setup.inc, timeout: title === 'Temps écoulé' }).then((r) => {
      if (!r?.elo) return;
      const elo = r.elo;
      setResult((x) => x && { ...x, elo });
      refreshAccount();
    });
    // invité : son Elo estimé bouge comme celui d'un compte (sans conseil ni annulation), pour choisir la prochaine IA
    if (setup.mode === 'ai' && !getSession() && !usedHelp.current && played.length >= 4) {
      const p = getProfile();
      const before = p.guestElo ?? GUEST_START_ELO;
      updateProfile({ guestElo: newElo(before, p.guestGames ?? 0, BOT_ELO[setup.level], scoreOf(win)), guestGames: (p.guestGames ?? 0) + 1 });
    }
    // un mat de la partie devient un puzzle « tiré de tes parties »
    if (winner && engine?.gameState(played).status === 'checkmate') saveOwnPuzzle(played);
    const outcome = winner === null ? 'draw' : win === false ? 'loss' : 'win';
    setResult({ title, text, win, outcome, coins, xp: setup.mode === 'ai' ? xp : 0, helped: usedHelp.current });
  }, [setup, engine]);

  // Fin de partie selon les règles
  useEffect(() => {
    if (!state || finished) return;
    const mover: 'w' | 'b' = state.turn === 'w' ? 'b' : 'w';
    const draws: Record<string, string> = {
      stalemate: 'Pat : le joueur au trait ne peut plus bouger.',
      fifty: '50 coups sans prise ni coup de pion.',
      repetition: 'La même position est revenue trois fois.',
      material: 'Il ne reste pas assez de pièces pour mater.',
    };
    if (state.status === 'checkmate') finish('Échec et mat', t('Les {side} gagnent la partie.', { side: t(colorName(mover)) }), mover);
    else if (draws[state.status]) finish('Match nul', draws[state.status], null);
  }, [state, finished, finish]);

  // Tour de l'IA
  useEffect(() => {
    if (!isAITurn || finished || thinking) return;
    setThinking(true);
    const played = moves;
    const started = performance.now();
    askAI(played, setup.level).then(async (r) => {
      // L'IA ne répond pas tout de suite : le joueur a le temps de voir son propre coup, puis celui de l'IA.
      // Plus court en partie rapide, pour ne pas lui manger sa pendule.
      const fast = setup.base > 0 && setup.base <= 180;
      const wait = (fast ? 350 : 650 + Math.random() * 350) - (performance.now() - started);
      if (wait > 0) await new Promise((res) => setTimeout(res, wait));
      setThinking(false);
      if (!r.move) return;
      setEvaluation({ score: r.score, mate: r.mate });
      const aiSide = setup.color === 'w' ? 'b' : 'w';
      if (setup.inc && played.length > 0) setClocks((c) => ({ ...c, [aiSide]: c[aiSide] + setup.inc * 1000 }));
      lastTick.current = performance.now();
      setMoves((current) => (current === played ? [...current, r.move] : current));
    });
  }, [isAITurn, finished, thinking, moves, setup]);

  // Pendule : démarre après le premier coup.
  useEffect(() => {
    if (setup.base === 0) return;
    const timer = setInterval(() => {
      const now = performance.now();
      const dt = now - lastTick.current;
      lastTick.current = now;
      if (!state || finished || moves.length === 0) return;
      setClocks((c) => {
        const side = state.turn;
        const left = Math.max(0, c[side] - dt);
        if (left === 0) {
          const winner = side === 'w' ? 'b' : 'w';
          finish('Temps écoulé', t('Les {side} n\'ont plus de temps. Les {winner} gagnent.', { side: t(colorName(side)), winner: t(colorName(winner)) }), winner);
        }
        return { ...c, [side]: left };
      });
    }, 100);
    return () => clearInterval(timer);
  }, [setup.base, state, finished, moves.length, finish]);

  const play = useCallback((uci: string) => {
    if (!state || finished || isAITurn || !state.legal.includes(uci)) return false;
    if (moves.length > 0 && setup.inc) {
      setClocks((c) => ({ ...c, [state.turn]: c[state.turn] + setup.inc * 1000 }));
    }
    lastTick.current = performance.now();
    setHint(null);
    setMoves((m) => [...m, uci]);
    return true;
  }, [state, finished, isAITurn, moves.length, setup.inc]);

  const undo = useCallback(() => {
    if (thinking || moves.length === 0 || finished) return;
    usedHelp.current = true;
    setHint(null);
    if (setup.mode === 'ai') {
      const lastIsMine = ((moves.length - 1) % 2 === 0 ? 'w' : 'b') === setup.color;
      setMoves((m) => m.slice(0, lastIsMine ? -1 : -2));
    } else {
      setMoves((m) => m.slice(0, -1));
    }
  }, [thinking, moves, finished, setup]);

  const requestHint = useCallback(() => {
    if (finished || isAITurn || thinking) return;
    usedHelp.current = true;
    askAI(moves, HINT_LEVEL).then((r) => setHint(r.move || null));
  }, [finished, isAITurn, thinking, moves]);

  // Indice du coach : il dit quelle pièce jouer, sans montrer le coup (compte comme une aide)
  const requestTip = useCallback(async () => {
    if (finished || isAITurn || thinking || !state) return null;
    usedHelp.current = true;
    const r = await askAI(moves, HINT_LEVEL);
    if (!r.move) return null;
    const from = r.move.slice(0, 2);
    return { piece: pieceAt(state.fen, from), from, capture: /x/.test(engine?.gameState([...moves, r.move]).san.slice(-1)[0] ?? ''), check: !!engine?.gameState([...moves, r.move]).check, mate: r.mate };
  }, [finished, isAITurn, thinking, moves, state, engine]);

  const resign = useCallback(() => {
    if (finished || !state) return;
    const me = setup.mode === 'ai' ? setup.color : state.turn;
    const winner = me === 'w' ? 'b' : 'w';
    finish('Abandon', t('Les {side} abandonnent. Les {winner} gagnent.', { side: t(colorName(me)), winner: t(colorName(winner)) }), winner);
  }, [finished, state, setup, finish]);

  // Nulle : à deux, elle est décidée devant l'écran ; l'IA accepte seulement si elle n'est pas mieux.
  // Le serveur ne peut pas vérifier cet accord : la partie est gardée, mais sans Elo.
  const canDraw = !finished && !thinking && (setup.mode === 'local' ? moves.length > 0 : moves.length >= DRAW_FROM);
  const offerDraw = useCallback(async () => {
    if (finished || !state || thinking) return false;
    if (setup.mode === 'local') { finish('Match nul', 'Nulle par accord des deux joueurs.', null); return true; }
    if (moves.length < DRAW_FROM) return false;
    const played = moves;
    const r = await askAI(played, HINT_LEVEL);
    if (movesRef.current !== played || ended.current) return false;
    const forAI = setup.color === 'w' ? -1 : 1;
    if ((r.mate && r.mate * forAI > 0) || r.score * forAI > 40) return false;
    finish('Match nul', "L'IA accepte la nulle.", null);
    return true;
  }, [finished, state, thinking, setup, moves, finish]);

  return { canDraw, offerDraw, state, moves, thinking, evaluation, hint, clocks, result, isAITurn, play, undo, requestHint, requestTip, resign, engine, ready: engine !== null };
}
