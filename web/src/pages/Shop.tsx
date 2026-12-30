import { useEffect, useState } from 'react';
import { t } from '../i18n';
import { Avatar } from '../components/Avatar';
import { BookReader } from '../components/Book';
import { toast } from '../components/Toast';
import { useProfile } from '../store/profile';
import {
  buy, CATEGORIES, dailyDeal, equip, ITEMS, itemById, owns, priceOf, useCosmetics,
  type Category, type Item,
} from '../store/shop';
import '../styles/cosmetics.css';
import './Shop.css';

const CUR = { coins: '🪙', gems: '💎' };

// Packs payants : affichés, mais pas encore en vente
const PACKS = [
  { gems: 50, price: '0,99 €', icon: '💎' },
  { gems: 120, price: '1,99 €', icon: '💎💎', bonus: 20 },
  { gems: 300, price: '4,49 €', icon: '👛', bonus: 33, tag: 'Populaire', best: true },
  { gems: 700, price: '8,99 €', icon: '💰', bonus: 55, tag: 'Meilleure offre' },
];

function untilMidnight() {
  const now = new Date();
  const end = new Date(now); end.setHours(24, 0, 0, 0);
  const m = Math.floor((end.getTime() - now.getTime()) / 60000);
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`;
}

// Petit plateau d'aperçu (2 × 2 ou 4 × 4 cases)
function MiniBoard({ item }: { item: Item }) {
  const look = useCosmetics();
  const board = item.board ?? look.board;
  const pieces = item.pieces ?? look.pieces;
  const size = item.cat === 'board' ? 4 : 2;
  const layout: Record<number, string> = size === 4 ? { 1: 'bQ', 6: 'bN', 9: 'wN', 14: 'wK' } : { 0: 'bQ', 1: 'bN', 2: 'wN', 3: 'wK' };
  return (
    <div className="mini-board" style={{ gridTemplateColumns: `repeat(${size}, 1fr)`, borderColor: board.rim,
      background: `linear-gradient(160deg, ${board.frame[0]}, ${board.frame[1]})` }}>
      {Array.from({ length: size * size }, (_, i) => {
        const light = (Math.floor(i / size) + i) % 2 === 0;
        const code = layout[i];
        return (
          <span key={i} style={{ background: light ? board.light : board.dark }}>
            {code && <img src={`/pieces/${code}.svg`} alt="" style={{ filter: (code[0] === 'w' ? pieces.w2d : pieces.b2d) || undefined }} />}
          </span>
        );
      })}
    </div>
  );
}

function EffectPreview({ item }: { item: Item }) {
  const look = useCosmetics();
  const [n, setN] = useState(0);
  useEffect(() => { const id = setInterval(() => setN((x) => x + 1), 1400); return () => clearInterval(id); }, []);
  return (
    <div className="fx-preview" style={{ background: look.board.dark }}>
      <img src="/pieces/wN.svg" alt="" style={{ filter: look.pieces.w2d || undefined }} />
      {item.effect !== 'none' && (
        <span key={n} className={`fx fx-${item.effect}`}>
          {(item.effect === 'sparks' || item.effect === 'petals') && [...Array(10)].map((_, k) => <i key={k} style={{ ['--a' as string]: `${k * 36}deg` }} />)}
        </span>
      )}
    </div>
  );
}

function VictoryPreview({ item }: { item: Item }) {
  const n = item.effect === 'fireworks' ? 4 : item.effect === 'hearts' ? 14 : 24;
  return (
    <div className="victory-preview">
      <span className="trophy">🏆</span>
      {item.effect !== 'none' && (
        <div className={`victory-fx inbox ${item.effect}`}>
          {Array.from({ length: n }, (_, i) => (
            <i key={i} style={{ left: `${(i * 41) % 100}%`, top: item.effect === 'fireworks' ? `${10 + ((i * 29) % 40)}%` : undefined,
              animationDelay: `${(i % 8) * (item.effect === 'confetti' ? 0.18 : 0.4)}s`, ['--hue' as string]: `${(i * 53) % 360}` }} />
          ))}
        </div>
      )}
    </div>
  );
}

export function Preview({ item, big = false }: { item: Item; big?: boolean }) {
  const look = useCosmetics();
  const size = big ? 110 : 76;
  switch (item.cat) {
    case 'board': case 'pieces': return <MiniBoard item={item} />;
    case 'avatar': return <Avatar emoji={item.avatar!} frame={look.frame} size={size} />;
    case 'frame': return <Avatar emoji={look.avatar} frame={item.frame} size={size} />;
    case 'effect': return <EffectPreview item={item} />;
    case 'victory': return <VictoryPreview item={item} />;
    case 'book': return <span className="book-cover">♞</span>;
  }
}

function Price({ item }: { item: Item }) {
  const price = priceOf(item);
  const old = item.oldPrice ?? (price !== item.price ? item.price : undefined);
  return (
    <span className="price">
      {old !== undefined && <s>{old}</s>}
      <b>{price.toLocaleString('fr-FR')}</b> {CUR[item.currency]}
    </span>
  );
}

function ItemCard({ item, onOpen, onRead }: { item: Item; onOpen: () => void; onRead: () => void }) {
  const p = useProfile();
  const mine = owns(p, item.id);
  const equipped = p.equipped[item.cat] === item.id;
  const deal = dailyDeal().item.id === item.id;
  return (
    <article className={`item-card r-${item.rarity.replace('é', 'e')} ${equipped ? 'equipped' : ''}`} onClick={onOpen}>
      {(deal || item.tag) && <span className={`ribbon ${deal ? 'deal' : ''}`}>{deal ? '−30 % aujourd\u2019hui' : item.tag}</span>}
      <div className="item-preview"><Preview item={item} /></div>
      <div className="item-info">
        <span className="rarity">{item.rarity}</span>
        <h3>{item.name}</h3>
        <p>{item.desc}</p>
      </div>
      <div className="item-action" onClick={(e) => e.stopPropagation()}>
        {mine && item.cat === 'book' ? (
          <button className="btn btn-violet" onClick={onRead}>📖 Lire</button>
        ) : equipped ? (
          <span className="equipped-label">✓ Équipé</span>
        ) : mine ? (
          <button className="btn btn-violet" onClick={() => { equip(item); toast(t('« {name} » équipé', { name: t(item.name) }), 'ok'); }}>Équiper</button>
        ) : (
          <button className="btn btn-gold buy" onClick={onOpen}><Price item={item} /></button>
        )}
      </div>
    </article>
  );
}

function BuyDialog({ item, onClose }: { item: Item; onClose: () => void }) {
  const p = useProfile();
  const price = priceOf(item);
  const balance = p[item.currency];
  const enough = balance >= price;
  const mine = owns(p, item.id);
  const confirm = async () => {
    if (await buy(item)) { toast(t(item.cat === 'book' ? '« {name} » acheté : bonne lecture !' : '« {name} » acheté et équipé !', { name: t(item.name) }), 'ok'); onClose(); }
  };
  return (
    <div className="overlay" onClick={onClose}>
      <div className={`dialog buy-dialog panel r-${item.rarity.replace('é', 'e')}`} onClick={(e) => e.stopPropagation()}>
        <span className="rarity">{item.rarity}</span>
        <div className="buy-preview"><Preview item={item} big /></div>
        <h2>{item.name}</h2>
        <p className="muted">{item.desc}</p>
        {mine ? (
          <div className="dialog-buttons">
            <button className="btn" onClick={onClose}>Fermer</button>
            {p.equipped[item.cat] !== item.id && item.cat !== 'book' &&
              <button className="btn btn-violet" onClick={() => { equip(item); onClose(); }}>Équiper</button>}
          </div>
        ) : (
          <>
            <div className="buy-sum">
              <span>Prix <Price item={item} /></span>
              <span>Après l&apos;achat : <b>{enough ? (balance - price).toLocaleString('fr-FR') : '—'}</b> {CUR[item.currency]}</span>
            </div>
            {!enough && (
              <p className="missing">
                Il te manque {price - balance} {CUR[item.currency]}.{' '}
                {item.currency === 'coins' ? 'Gagne des jetons en jouant contre l\u2019IA.' : 'Les gemmes se gagnent avec les défis du jour.'}
              </p>
            )}
            <div className="dialog-buttons">
              <button className="btn" onClick={onClose}>Annuler</button>
              <button className="btn btn-gold" disabled={!enough} onClick={confirm}>Acheter</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export function Shop() {
  const [cat, setCat] = useState<Category>('board');
  const [open, setOpen] = useState<Item | null>(null);
  const [reading, setReading] = useState(false);
  const [clock, setClock] = useState(untilMidnight());
  const p = useProfile();
  useEffect(() => { const id = setInterval(() => setClock(untilMidnight()), 30000); return () => clearInterval(id); }, []);
  const deal = dailyDeal();
  const novelty = itemById('board-amethyste');
  const items = ITEMS.filter((i) => i.cat === cat);
  const ownedCount = (c: Category) => ITEMS.filter((i) => i.cat === c && owns(p, i.id)).length;

  return (
    <main className="shop">
      <section className="shop-hero">
        <div className="hero-card deal panel" onClick={() => setOpen(deal.item)}>
          <div className="hero-text">
            <span className="kicker">Offre du jour · −30 %</span>
            <h2>{deal.item.name}</h2>
            <p className="muted">Encore {clock} pour en profiter.</p>
            <button className="btn btn-gold"><Price item={deal.item} /></button>
          </div>
          <div className="hero-art"><Preview item={deal.item} big /></div>
        </div>
        <div className="hero-card novelty panel" onClick={() => setOpen(novelty)}>
          <div className="hero-text">
            <span className="kicker violet">Nouveauté</span>
            <h2>{novelty.name}</h2>
            <p className="muted">{novelty.desc} Prix de lancement.</p>
            <button className="btn btn-gold"><Price item={novelty} /></button>
          </div>
          <div className="hero-art"><Preview item={novelty} big /></div>
        </div>
      </section>

      <section id="packs" className="packs">
        <div className="packs-head">
          <h2>💎 Packs de gemmes</h2>
          <span className="soon-pill">Bientôt disponible</span>
        </div>
        <div className="packs-grid">
          {PACKS.map((pk) => (
            <div key={pk.gems} className={`pack panel ${pk.best ? 'best' : ''}`}>
              {pk.tag && <span className="ribbon">{pk.tag}</span>}
              <span className="pack-icon">{pk.icon}</span>
              <b>{pk.gems} 💎</b>
              {pk.bonus && <small className="bonus">+{pk.bonus} % offerts</small>}
              <button className="btn btn-gold" disabled title="Le paiement arrive bientôt">{pk.price}</button>
            </div>
          ))}
        </div>
        <p className="muted packs-note">🔒 Le paiement sécurisé n&apos;est pas encore ouvert. En attendant, gagne des gemmes avec les missions, les trophées et le puzzle du jour.</p>
      </section>

      <nav className="shop-cats">
        {CATEGORIES.map((c) => (
          <button key={c.id} className={`cat ${cat === c.id ? 'active' : ''}`} onClick={() => setCat(c.id)}>
            <span>{c.icon}</span> {c.label}
            <small>{ownedCount(c.id)}/{ITEMS.filter((i) => i.cat === c.id).length}</small>
          </button>
        ))}
      </nav>

      <section className="shop-grid">
        {items.map((i) => <ItemCard key={i.id} item={i} onOpen={() => setOpen(i)} onRead={() => setReading(true)} />)}
      </section>

      <p className="shop-note muted">Tout s&apos;achète avec les jetons et les gemmes gagnés en jouant. Rien n&apos;est payant pour l&apos;instant.</p>

      {open && <BuyDialog item={open} onClose={() => setOpen(null)} />}
      {reading && <BookReader onClose={() => setReading(false)} />}
    </main>
  );
}
