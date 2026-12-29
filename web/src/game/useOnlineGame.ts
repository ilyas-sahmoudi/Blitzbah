import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from '../components/Toast';
import type { Engine, GameState } from '../engine/wasm';
import { wsUrl } from '../store/auth';
import type { Opponent } from '../store/online';
import { onlineReward } from '../../../shared/economy';
import { enginePromise } from './useGame';

type Color = 'w' | 'b';
export interface OnlineResult { result: string; reason: string; winner: Color | null; delta?: Record<Color, number> }
export interface ChatLine { from: Color; text: string; at: number }
export interface OnlineSetup { code: string; create?: boolean; base?: number; inc?: number }

export const REACTIONS = ['👍', '👏', '😮', '😂', '😅', '🔥', '🤝', '♟️'];
export const QUICK = ['Bonne partie !', 'Bien joué !', 'Oups…', 'Merci !', 'Revanche ?'];

// Les récompenses en ligne sont données par le serveur ; ici on ne fait que les afficher.
const reward = onlineReward;

export function useOnlineGame(setup: OnlineSetup) {
  const [engine, setEngine] = useState<Engine | null>(null);
  const [phase, setPhase] = useState<'connecting' | 'waiting' | 'playing' | 'over' | 'error'>('connecting');
  const [error, setError] = useState('');
  const [info, setInfo] = useState<{ rated: boolean; base: number; inc: number; white: Opponent | null; black: Opponent | null; you: Color | null }>(
    { rated: false, base: 0, inc: 0, white: null, black: null, you: null });
  const [moves, setMoves] = useState<string[]>([]);
  const [clockBase, setClockBase] = useState({ w: 0, b: 0, at: performance.now() });
  const [now, setNow] = useState(performance.now());
  const [result, setResult] = useState<(OnlineResult & { aborted?: boolean; coins: number; xp: number }) | null>(null);
  const [drawOffer, setDrawOffer] = useState<Color | null>(null);
  const [takeback, setTakeback] = useState<Color | null>(null);
  const [score, setScore] = useState<Record<Color, number>>({ w: 0, b: 0 });
  const [rematchOffer, setRematchOffer] = useState<Color | null>(null);
  const [chat, setChat] = useState<ChatLine[]>([]);
  const [reaction, setReaction] = useState<{ from: Color; emoji: string; id: number } | null>(null);
  const [away, setAway] = useState<Color[]>([]);
  const [reconnecting, setReconnecting] = useState(false);
  const ws = useRef<WebSocket | null>(null);
  const opened = useRef(false);
  const closed = useRef(false);
  const youRef = useRef<Color | null>(null);
  const ratedRef = useRef(false);
  const movesRef = useRef<string[]>([]);

  useEffect(() => { enginePromise.then(setEngine); }, []);
  movesRef.current = moves;
  const state: GameState | null = useMemo(() => (engine ? engine.gameState(moves) : null), [engine, moves]);

  const send = useCallback((msg: unknown) => {
    if (ws.current?.readyState === WebSocket.OPEN) ws.current.send(JSON.stringify(msg));
  }, []);

  useEffect(() => {
    closed.current = false;
    let retry = 0;
    let ping = 0;
    const connect = (create: boolean) => {
      const q = create ? `?create=1&base=${setup.base ?? 0}&inc=${setup.inc ?? 0}` : '';
      const sock = new WebSocket(wsUrl(`/play/${setup.code}${q}`));
      ws.current = sock;
      sock.onopen = () => {
        opened.current = true; retry = 0; setReconnecting(false);
        ping = window.setInterval(() => sock.readyState === WebSocket.OPEN && sock.send('{"t":"ping"}'), 25000);
      };
      sock.onmessage = (e) => {
        const m = JSON.parse(e.data);
        switch (m.t) {
          case 'state':
            youRef.current = m.you;
            ratedRef.current = m.rated;
            setInfo({ rated: m.rated, base: m.base, inc: m.inc, white: m.white, black: m.black, you: m.you });
            setPhase(m.phase);
            setMoves(m.moves);
            setClockBase({ ...m.clocks, at: performance.now() });
            setDrawOffer(m.drawOffer);
            setTakeback(m.takeback ?? null);
            setScore(m.score ?? { w: 0, b: 0 });
            setChat(m.chat);
            setAway(m.away);
            if (m.phase !== 'over') { setResult(null); setRematchOffer(null); }
            else if (m.result) onOver(m.result, false, false);
            break;
          case 'move':
            setMoves((prev) => (m.ply === prev.length + 1 ? [...prev, m.move] : m.ply === prev.length && prev[prev.length - 1] === m.move ? prev : prev));
            setClockBase({ ...m.clocks, at: performance.now() });
            setTakeback(null);
            setDrawOffer((d) => (d && d !== (m.ply % 2 === 1 ? 'w' : 'b') ? null : d));
            break;
          case 'error':
            toast(m.error, 'error');
            if (m.moves) setMoves(m.moves);
            break;
          case 'over':
            setClockBase({ ...m.clocks, at: performance.now() });
            setPhase('over');
            setDrawOffer(null);
            setTakeback(null);
            if (m.score) setScore(m.score);
            onOver(m.result, m.aborted, true);
            break;
          case 'draw-offer': setDrawOffer(m.from); break;
          case 'draw-declined': setDrawOffer(null); if (youRef.current) toast('Nulle refusée.'); break;
          case 'takeback': setTakeback(m.from); break;
          case 'takeback-declined':
            setTakeback(null);
            if (youRef.current === m.from && m.by !== m.from) toast('Ton adversaire refuse de reprendre le coup.');
            break;
          case 'chat': setChat((c) => [...c.slice(-49), { from: m.from, text: m.text, at: m.at }]); break;
          case 'react': setReaction({ from: m.from, emoji: m.emoji, id: Date.now() }); break;
          case 'away': setAway((a) => [...new Set([...a, m.color])]); break;
          case 'back': setAway((a) => a.filter((c) => c !== m.color)); break;
          case 'rematch-offer': setRematchOffer(m.from); break;
        }
      };
      sock.onclose = () => {
        clearInterval(ping);
        if (closed.current) return;
        if (!opened.current) {
          setPhase('error');
          setError(create ? 'Impossible de créer la partie.' : 'Partie introuvable. Vérifie le code.');
          return;
        }
        setReconnecting(true);
        setTimeout(() => !closed.current && connect(false), Math.min(8000, 800 * 2 ** retry++));
      };
    };
    // apply = vrai seulement au moment où la partie se termine (pas en revenant sur une partie finie)
    const onOver = (r: OnlineResult, aborted: boolean, apply: boolean) => {
      const me = youRef.current;
      let gain = { coins: 0, xp: 0 };
      if (me && !aborted) {
        gain = reward(ratedRef.current, r.winner === null ? null : r.winner === me);

      }
      setResult({ ...r, aborted, ...gain });
    };
    connect(!!setup.create);
    return () => { closed.current = true; clearInterval(ping); ws.current?.close(); };
  }, [setup.code, setup.create, setup.base, setup.inc]);

  // Pendule affichée : on part de la dernière valeur du serveur
  useEffect(() => {
    const id = setInterval(() => setNow(performance.now()), 200);
    return () => clearInterval(id);
  }, []);
  const turn: Color = moves.length % 2 === 0 ? 'w' : 'b';
  const clocks = { w: clockBase.w, b: clockBase.b };
  if (phase === 'playing' && moves.length >= 2 && info.base > 0) clocks[turn] = Math.max(0, clocks[turn] - (now - clockBase.at));

  const play = useCallback((uci: string) => {
    if (!state || phase !== 'playing' || state.turn !== info.you || !state.legal.includes(uci)) return false;
    setMoves((m) => [...m, uci]);        // affiché tout de suite, le serveur confirme
    send({ t: 'move', move: uci });
    return true;
  }, [state, phase, info.you, send]);

  return {
    takeback, score,
    askTakeback: () => send({ t: 'takeback' }),
    declineTakeback: () => send({ t: 'takeback-decline' }),
    phase, error, info, moves, state, clocks, result, drawOffer, rematchOffer, chat, reaction, away, reconnecting,
    play,
    resign: () => send({ t: 'resign' }),
    offerDraw: () => { send({ t: 'draw-offer' }); toast('Nulle proposée.'); },
    declineDraw: () => { send({ t: 'draw-decline' }); setDrawOffer(null); },
    rematch: () => send({ t: 'rematch' }),
    say: (text: string) => send({ t: 'chat', text }),
    quick: (i: number) => send({ t: 'quick', i }),
    react: (emoji: string) => send({ t: 'react', emoji }),
  };
}
