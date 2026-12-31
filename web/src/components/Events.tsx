import { useState } from 'react';
import { t } from '../i18n';
import { act } from '../store/wallet';
import { useProfile } from '../store/profile';
import { findItem } from '../../../shared/catalog';
import { isLive, type GameEvent } from '../../../shared/events';
import { allClaimed, countdown, goalClaimed, goalCount, useEvents } from '../store/events';
import { Preview } from './ItemPreview';
import { VictoryEffect } from './Avatar';
import './Events.css';

// Le décor animé en haut de chaque carte d'événement
function Scene({ e }: { e: GameEvent }) {
  if (e.scene === 'newyear') {
    return (
      <div className="ev-scene newyear" aria-hidden>
        {[0, 1, 2, 3].map((i) => <span key={i} className={`firework f${i}`}>{[...Array(12)].map((_, j) => <i key={j} style={{ '--a': `${j * 30}deg` } as React.CSSProperties} />)}</span>)}
        {[...Array(14)].map((_, i) => <span key={`s${i}`} className="flake" style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i * 0.7) % 5}s`, animationDuration: `${5 + (i % 4)}s` }}>❄</span>)}
        <b className="ev-big">2027</b>
      </div>
    );
  }
  if (e.scene === 'weekend') {
    return (
      <div className="ev-scene weekend" aria-hidden>
        {[...Array(10)].map((_, i) => <span key={i} className="coin-rain" style={{ left: `${(i * 23 + 5) % 100}%`, animationDelay: `${(i * 0.45) % 3}s` }}>🪙</span>)}
        <b className="ev-big">×2</b>
      </div>
    );
  }
  if (e.scene === 'puzzle') {
    return (
      <div className="ev-scene puzzle" aria-hidden>
        {[...Array(7)].map((_, i) => <span key={i} className="piece-float" style={{ left: `${10 + i * 13}%`, animationDelay: `${i * 0.4}s` }}>🧩</span>)}
        <b className="ev-big">♞</b>
      </div>
    );
  }
  return (
    <div className="ev-scene kings" aria-hidden>
      <span className="rays" />
      <b className="ev-big crown">👑</b>
    </div>
  );
}

function EventCard({ e, now, index }: { e: GameEvent; now: number; index: number }) {
  const p = useProfile();
  const [party, setParty] = useState(0);
  const live = isLive(e, now);
  const done = e.goals.filter((g) => goalClaimed(p, e, g.id)).length;
  const finalItem = e.final ? findItem(e.final.item) : undefined;
  const claim = async (id: string) => { if (await act({ type: 'claim', id: `ev:${e.id}:${id}` })) setParty((n) => n + 1); };
  return (
    <article className={`ev-card ${live ? 'live' : 'soon'}`} style={{ animationDelay: `${index * 90}ms` }}>
      <div className="ev-head">
        <Scene e={e} />
        <span className={`ev-timer ${live ? '' : 'soon'}`}>⏱ {countdown(e, now)}</span>
        {live && <span className="ev-live">{t('En direct')}</span>}
        <div className="ev-title"><span className="ev-icon">{e.icon}</span><h3>{t(e.name)}</h3></div>
      </div>
      <div className="ev-body">
        <p className="muted">{t(e.desc)}</p>
        {e.coinBoost && live && <p className="ev-boost">⚡ {t('Jetons ×{n} sur les parties contre l\u2019IA', { n: e.coinBoost })}</p>}
        <div className="ev-progress" title={`${done} / ${e.goals.length}`}>
          <span style={{ width: `${(done / e.goals.length) * 100}%` }} />
          <small>{t('{n} / {total} objectifs', { n: done, total: e.goals.length })}</small>
        </div>
        <ul className="ev-goals">
          {e.goals.map((g) => {
            const n = goalCount(p, e, g), claimed = goalClaimed(p, e, g.id), ready = !claimed && n >= g.goal;
            return (
              <li key={g.id} className={`${claimed ? 'claimed' : ''} ${ready ? 'ready' : ''}`}>
                <span className="g-text"><b>{t(g.text)}</b>
                  <span className="g-bar"><i style={{ width: `${(n / g.goal) * 100}%` }} /></span>
                  <small>{n} / {g.goal}</small>
                </span>
                <span className="g-reward">{g.coins ? `+${g.coins} 🪙` : ''}{g.gems ? ` +${g.gems} 💎` : ''}</span>
                {claimed ? <span className="g-done">✓</span>
                  : !live ? <span className="g-soon">🔒 {t('Bientôt')}</span>
                  : <button className="btn btn-gold" disabled={!ready} onClick={() => claim(g.id)}>{t('Réclamer')}</button>}
              </li>
            );
          })}
        </ul>
        {finalItem && e.final && (
          <div className={`ev-final ${goalClaimed(p, e, 'final') ? 'got' : allClaimed(p, e) ? 'ready' : ''}`}>
            <div className="ev-final-preview"><Preview item={finalItem} /></div>
            <div className="ev-final-text">
              <small>{t('Grande récompense')}</small>
              <b>{t(e.final.text)}</b>
              <span className="muted">{goalClaimed(p, e, 'final') ? t('Gagné : tu peux l\u2019équiper dans la boutique.') : t('Réclame tous les objectifs pour la gagner.')}</span>
            </div>
            {!goalClaimed(p, e, 'final') && (
              <button className="btn btn-gold" disabled={!allClaimed(p, e) || !live} onClick={() => claim('final')}>🎁 {t('Prendre')}</button>
            )}
          </div>
        )}
      </div>
      {party > 0 && <VictoryEffect key={party} kind="confetti" />}
    </article>
  );
}

export function Events() {
  const { now, events } = useEvents();
  return (
    <div className="events">
      <div className="events-head">
        <h2>🎆 Événements</h2>
        <p className="muted">Des défis pour un temps limité, avec des récompenses qu&apos;on ne trouve pas ailleurs.</p>
      </div>
      {events.length === 0 ? <p className="muted">Pas d&apos;événement en ce moment. Reviens bientôt !</p>
        : <div className="ev-list">{events.map((e, i) => <EventCard key={e.id} e={e} now={now} index={i} />)}</div>}
    </div>
  );
}
