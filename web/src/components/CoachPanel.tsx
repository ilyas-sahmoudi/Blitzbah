import { useEffect, useRef, useState } from 'react';
import type { Engine } from '../engine/wasm';
import { analyseGame, coachContext, lossWords, moveLabel, type Analysis, type Moment } from '../game/coach';
import { call, useSession } from '../store/auth';
import { getLang, t } from '../i18n';
import './CoachPanel.css';

// Le coach : analyse la partie avec le moteur (gaffes, erreurs, meilleurs coups) en messages de chat,
// donne des indices pendant la partie, et répond aux questions avec l'IA (compte connecté).
interface Msg { from: 'coach' | 'me'; text: string; moment?: Moment }
export interface Tip { piece: string; from: string; capture: boolean; check: boolean; mate: number }

interface Props {
  engine: Engine | null;
  moves: string[];
  san: string[];
  color: 'w' | 'b' | null;          // camp du joueur (null : partie à deux, on analyse les deux)
  finished: boolean;
  resultText: string;
  startSignal: number;              // change pour lancer l'analyse depuis l'extérieur (fenêtre de fin)
  onShow: (ply: number, best: string | null) => void;
  onTip?: () => Promise<Tip | null>;
}

function momentText(m: Moment) {
  const label = moveLabel(m.ply, m.san);
  const better = m.bestSan ? ' ' + t('Mieux : {move}.', { move: m.bestSan }) : '';
  switch (m.kind) {
    case 'mat-rate': return `${label} — ` + t('Tu avais un mat en {n} avec {move} !', { n: m.mateIn ?? 1, move: m.bestSan ?? '' });
    case 'gaffe': return `${label} ?? — ` + (m.allowsMate ? t('Gaffe : ce coup laisse un mat en {n} à ton adversaire.', { n: m.allowsMate })
      : t('Gaffe : tu perds {what}.', { what: lossWords(m.loss) })) + better;
    case 'erreur': return `${label} ? — ` + t('Erreur : tu perds {what}.', { what: lossWords(m.loss) }) + better;
    default: return `${label} ?! — ` + t('Imprécision.') + (m.bestSan ? ' ' + t('{move} était plus précis.', { move: m.bestSan }) : '');
  }
}

function summary(a: Analysis) {
  const { gaffe, erreur, imprecision } = a.counts;
  const verdict = a.accuracy >= 90 ? t('Excellente partie, bravo !') : a.accuracy >= 75 ? t('Bonne partie, quelques détails à corriger.')
    : a.accuracy >= 55 ? t('Pas mal ! Regardons les moments clés.') : t('Partie difficile, mais on apprend beaucoup de ses erreurs.');
  return t('Précision : {acc} %. Gaffes : {g}, erreurs : {e}, imprécisions : {i}.', { acc: a.accuracy, g: gaffe, e: erreur, i: imprecision }) + ' ' + verdict;
}

export function CoachPanel({ engine, moves, san, color, finished, resultText, startSignal, onShow, onTip }: Props) {
  const session = useSession();
  const [msgs, setMsgs] = useState<Msg[]>([{ from: 'coach', text: onTip
    ? t('Salut ! Je suis ton coach. Pendant la partie, demande-moi un indice. À la fin, j\u2019analyse tes coups avec toi.')
    : t('Salut ! Je suis ton coach. La partie est finie : je peux analyser tes coups avec toi.') }]);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const chat = useRef<HTMLDivElement>(null);
  const say = (m: Msg | Msg[]) => setMsgs((x) => [...x, ...(Array.isArray(m) ? m : [m])]);
  useEffect(() => { chat.current?.scrollTo({ top: chat.current.scrollHeight, behavior: 'smooth' }); }, [msgs, progress]);

  const analyse = async () => {
    if (!engine || progress !== null || analysis || moves.length < 2) return;
    setProgress(0);
    try {
      const a = await analyseGame(engine, moves, color, (d, t) => setProgress(Math.round((d / t) * 100)));
      setAnalysis(a);
      const key = [...a.moments].sort((x, y) => y.loss - x.loss).slice(0, 6).sort((x, y) => x.ply - y.ply);
      say([
        { from: 'coach', text: summary(a) },
        ...(key.length ? key.map((m) => ({ from: 'coach' as const, text: momentText(m), moment: m }))
          : [{ from: 'coach' as const, text: t('Aucune grosse erreur dans cette partie : continue comme ça !') }]),
        ...(key.length ? [{ from: 'coach' as const, text: t('Clique sur un moment pour le revoir sur l\u2019échiquier : la flèche montre le meilleur coup.') }] : []),
        { from: 'coach', text: session ? t('Tu peux aussi me poser une question sur ta partie, juste en dessous.') : t('Connecte-toi pour poser tes questions au coach IA.') },
      ]);
    } finally { setProgress(null); }
  };
  useEffect(() => { if (startSignal > 0 && finished) analyse(); }, [startSignal]);   // eslint-disable-line react-hooks/exhaustive-deps

  const tip = async () => {
    if (!onTip || busy) return;
    setBusy(true);
    try {
      const tip = await onTip();
      if (!tip) return;
      const extra = tip.mate > 0 ? t('Il y a un mat à trouver !') : tip.check ? t('Pense à mettre le roi en échec.') : tip.capture ? t('Il y a quelque chose à prendre.') : '';
      say({ from: 'coach', text: `💡 ${t('Regarde ton {piece} en {square}.', { piece: tip.piece, square: tip.from })}${extra ? ' ' + extra : ''} ${t('(Un indice compte comme une aide.)')}` });
    } finally { setBusy(false); }
  };

  const ask = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = question.trim();
    if (!q || busy || !session) return;
    setQuestion('');
    const history = msgs.filter((m) => !m.moment).slice(-6).map((m) => ({ role: m.from === 'me' ? 'user' : 'assistant', content: m.text }));
    say({ from: 'me', text: q });
    setBusy(true);
    try {
      const context = analysis ? coachContext(analysis, san, resultText, color) : `Partie en cours : ${san.join(' ')}`;   // pour l'IA : reste en français
      const r = await call<{ answer: string }>('/coach', { method: 'POST', body: JSON.stringify({ question: q, history, context, lang: getLang() }) });
      say({ from: 'coach', text: r.answer });
    } catch (err) {
      say({ from: 'coach', text: `⚠️ ${(err as Error).message}` });
    } finally { setBusy(false); }
  };

  return (
    <div className="coach panel">
      <div className="coach-head"><span className="coach-face">🎓</span><b>Coach</b>{analysis && <small>Précision {analysis.accuracy} %</small>}</div>
      <div className="coach-chat" ref={chat} translate="no">
        {msgs.map((m, i) => (
          <div key={i} className={`coach-msg ${m.from} ${m.moment ? `moment k-${m.moment.kind}` : ''}`}
               onClick={m.moment ? () => onShow(m.moment!.ply, m.moment!.best) : undefined} role={m.moment ? 'button' : undefined}>
            {m.text}
          </div>
        ))}
        {progress !== null && <div className="coach-msg coach">Analyse en cours… {progress} %<span className="coach-bar"><i style={{ width: `${progress}%` }} /></span></div>}
        {busy && progress === null && <div className="coach-msg coach typing">…</div>}
      </div>
      <div className="coach-actions">
        {!finished && onTip && <button className="btn" onClick={tip} disabled={busy}>💡 Indice du coach</button>}
        {finished && !analysis && <button className="btn btn-gold" onClick={analyse} disabled={progress !== null || moves.length < 2}>🎓 Analyser ma partie</button>}
      </div>
      {session && (finished || analysis) && (
        <form className="coach-ask" onSubmit={ask}>
          <input value={question} maxLength={300} placeholder="Pose une question au coach…" onChange={(e) => setQuestion(e.target.value)} />
          <button className="btn btn-gold" disabled={busy || !question.trim()}>➤</button>
        </form>
      )}
    </div>
  );
}
