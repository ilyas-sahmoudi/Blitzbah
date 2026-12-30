import { toast } from '../components/Toast';
import { AI_COINS, AI_LEVEL_COUNT } from '../../../shared/economy';
import { AI_LEVELS, BOT_ELO } from '../../../shared/elo';
import { claim, useMissions } from '../store/missions';
import { levelOf, useProfile } from '../store/profile';
import './Puzzles.css';

const reward = (r: { coins?: number; gems?: number; xp?: number }) =>
  [r.coins && `${r.coins} 🪙`, r.gems && `${r.gems} 💎`, r.xp && `${r.xp} XP`].filter(Boolean).join(' · ');

function untilReset(weekly: boolean) {
  const now = new Date();
  const end = new Date(now); end.setHours(24, 0, 0, 0);
  if (weekly) end.setDate(end.getDate() + ((8 - end.getDay()) % 7));
  const h = Math.floor((end.getTime() - now.getTime()) / 3600000);
  return h >= 24 ? `${Math.floor(h / 24)} j ${h % 24} h` : `${h} h`;
}

export function Missions({ onPlayLevel }: { onPlayLevel: (level: number) => void }) {
  const p = useProfile();
  const m = useMissions();
  const { level, progress } = levelOf(p.xp);
  const take = async (id: string, r: { coins?: number; gems?: number; xp?: number }) => {
    if (await claim(id)) toast(`+${reward(r)}`, 'ok');
  };
  const row = (x: (typeof m.daily)[number]) => (
    <div key={x.id} className={`mission ${x.claimed ? 'claimed' : ''}`}>
      <div className="m-body">
        <b>{x.text}</b>
        <div className="m-bar">
          <div className="xp-track"><i style={{ width: `${(x.value / x.goal) * 100}%` }} /></div>
          {x.value}/{x.goal}
        </div>
      </div>
      <span className="m-reward">{reward(x)}</span>
      {x.claimed ? <span className="equipped-label">✓</span> :
        <button className={`btn btn-gold ${x.done ? 'ready' : ''}`} disabled={!x.done} onClick={() => take(x.id, x)}>{x.done ? 'Réclamer' : 'En cours'}</button>}
    </div>
  );
  return (
    <main className="missions">
      <div className="level-card panel">
        <span className="level-badge">{level}</span>
        <div>
          <b>Niveau {level}</b>
          <div className="xp-track"><i style={{ width: `${progress * 100}%` }} /></div>
          <small className="muted">{p.xp} XP au total · gagne de l&apos;XP en jouant, en résolvant des puzzles et avec les missions</small>
        </div>
      </div>
      <section className="ai-challenge">
        <h3>🏅 Défi des 7 IA <span className={`badge-count ${(p.beaten?.length ?? 0) === AI_LEVEL_COUNT ? 'full' : ''}`}>{p.beaten?.length ?? 0}/{AI_LEVEL_COUNT}</span></h3>
        <div className="panel challenge-panel">
          <p className="muted">Bats chaque niveau de l&apos;IA, sans conseil ni coup annulé : à 4/7 et à 7/7, tu gagnes un trophée et des gemmes. Ici tu choisis le niveau ; la partie compte quand même pour ton Elo IA.</p>
          <div className="challenge-grid">
            {AI_LEVELS.map((name, i) => {
              const done = p.beaten?.includes(i);
              return (
                <button key={name} className={`challenge-level ${done ? 'done' : ''}`} onClick={() => onPlayLevel(i)}>
                  <span className="cl-medal">{done ? '🏅' : i + 1}</span>
                  <b>{name}</b>
                  <small>{BOT_ELO[i]} Elo · +{AI_COINS[i]} 🪙</small>
                  <span className="cl-action">{done ? 'Battue ✓ · rejouer' : 'Jouer'}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>
      <section>
        <h3>Missions du jour <span>nouvelles dans {untilReset(false)}</span></h3>
        <div className="panel">{m.daily.map(row)}</div>
      </section>
      <section>
        <h3>Défis de la semaine <span>{untilReset(true)}</span></h3>
        <div className="panel">{m.weekly.map(row)}</div>
      </section>
      <section>
        <h3>Trophées <span>{m.trophies.filter((t) => t.done).length}/{m.trophies.length}</span></h3>
        <div className="trophies">
          {m.trophies.map((t) => (
            <div key={t.id} className={`trophy panel ${t.done ? 'done' : ''}`}>
              <span className="t-icon">{t.icon}</span>
              <b>{t.name}</b>
              <small>{t.text}</small>
              <small>{t.value}/{t.goal}</small>
              {t.claimed ? <span className="equipped-label">✓ {t.gems} 💎</span> :
                <button className={`btn btn-gold ${t.done ? 'ready' : ''}`} disabled={!t.done} onClick={() => take(t.id, { gems: t.gems })}>{t.gems} 💎</button>}
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
