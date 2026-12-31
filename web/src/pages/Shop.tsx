import { useEffect, useState } from 'react';
import { t } from '../i18n';
import { BookReader } from '../components/Book';
import { Preview } from '../components/ItemPreview';
import { toast } from '../components/Toast';
import { takeShopView, type ShopView } from '../store/nav';
import { FREE_CATS } from '../../../shared/economy';
import { useProfile } from '../store/profile';
import {
  buy, CATEGORIES, dailyDeal, equip, ITEMS, itemById, owns, priceOf,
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

// Objets qu'on ne peut pas acheter : réservés aux admins, ou à gagner à la roue
const visible = (p: ReturnType<typeof useProfile>, i: Item) => !i.admin || owns(p, i.id);

function ItemCard({ item, onOpen, onRead, onSpin, onEvents }: { item: Item; onOpen: () => void; onRead: () => void; onSpin: () => void; onEvents: () => void }) {
  const p = useProfile();
  const mine = owns(p, item.id);
  const equipped = p.equipped[item.cat] === item.id;
  const deal = dailyDeal().item.id === item.id;
  const gift = FREE_CATS.includes(item.cat) && item.price > 0;   // plateaux offerts à tous
  return (
    <article className={`item-card r-${item.rarity.replace('é', 'e')} ${equipped ? 'equipped' : ''}`} onClick={onOpen}>
      {gift ? <span className="ribbon gift">🎁 Offert</span>
        : (deal || item.tag) && <span className={`ribbon ${deal ? 'deal' : ''}`}>{deal ? '−30 % aujourd\u2019hui' : item.tag}</span>}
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
        ) : item.eventOnly ? (
          <button className="btn spin-only" onClick={onEvents}>🎆 Événement</button>
        ) : item.spinOnly ? (
          <button className="btn spin-only" onClick={onSpin}>🎡 À la roue</button>
        ) : (
          <button className="btn btn-gold buy" onClick={onOpen}><Price item={item} /></button>
        )}
      </div>
    </article>
  );
}

function BuyDialog({ item, onClose, onSpin, onEvents }: { item: Item; onClose: () => void; onSpin: () => void; onEvents: () => void }) {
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
        {!mine && item.eventOnly ? (
          <>
            <p className="missing spin-note">🎆 Cet objet ne se vend pas : il se gagne seulement en finissant un événement.</p>
            <div className="dialog-buttons">
              <button className="btn" onClick={onClose}>Fermer</button>
              <button className="btn btn-gold" onClick={() => { onClose(); onEvents(); }}>Voir les événements</button>
            </div>
          </>
        ) : !mine && item.spinOnly ? (
          <>
            <p className="missing spin-note">🎡 Cet objet ne se vend pas : il se gagne seulement à la roue de la chance.</p>
            <div className="dialog-buttons">
              <button className="btn" onClick={onClose}>Fermer</button>
              <button className="btn btn-gold" onClick={() => { onClose(); onSpin(); }}>Aller à la roue</button>
            </div>
          </>
        ) : mine ? (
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

// Achats en argent réel : visibles mais fermés, à part des objets du jeu
function Premium({ onBack }: { onBack: () => void }) {
  return (
    <section className="premium">
      <div className="premium-head">
        <button className="btn" onClick={onBack}>← Objets</button>
        <h2>🔒 Achats</h2>
        <span className="soon-pill">Bientôt disponible</span>
      </div>
      <div className="premium-pass panel locked">
        <span className="lock-badge">🔒</span>
        <div className="pass-art">👑</div>
        <div>
          <h3>Pass Blitzbah</h3>
          <p className="muted">Un tour de roue en plus chaque jour, un cadre exclusif et le double de jetons sur les missions.</p>
        </div>
        <button className="btn btn-gold" disabled title="Le paiement arrive bientôt">Bientôt</button>
      </div>
      <div className="packs-grid">
        {PACKS.map((pk, i) => (
          <div key={pk.gems} className={`pack panel locked ${pk.best ? 'best' : ''}`} style={{ animationDelay: `${i * 60}ms` }}>
            {pk.tag && <span className="ribbon">{pk.tag}</span>}
            <span className="lock-badge">🔒</span>
            <span className="pack-icon">{pk.icon}</span>
            <b>{pk.gems} 💎</b>
            {pk.bonus && <small className="bonus">+{pk.bonus} % offerts</small>}
            <button className="btn btn-gold" disabled title="Le paiement arrive bientôt">{pk.price}</button>
          </div>
        ))}
      </div>
      <p className="muted packs-note">🔒 Le paiement sécurisé n&apos;est pas encore ouvert, et rien ne sera jamais obligatoire : tout ce qui compte pour gagner se gagne en jouant.</p>
    </section>
  );
}

export function Shop({ onSpin, onEvents }: { onSpin: () => void; onEvents: () => void }) {
  const [view, setView] = useState<ShopView>(() => takeShopView());
  useEffect(() => {
    const on = (e: Event) => { setView((e as CustomEvent<ShopView>).detail); takeShopView(); window.scrollTo({ top: 0, behavior: 'smooth' }); };
    window.addEventListener('blitz-shop-view', on);
    return () => window.removeEventListener('blitz-shop-view', on);
  }, []);
  const [cat, setCat] = useState<Category>('board');
  const [open, setOpen] = useState<Item | null>(null);
  const [reading, setReading] = useState(false);
  const [clock, setClock] = useState(untilMidnight());
  const p = useProfile();
  useEffect(() => { const id = setInterval(() => setClock(untilMidnight()), 30000); return () => clearInterval(id); }, []);
  const deal = dailyDeal();
  const novelty = itemById('board-amethyste');
  const items = ITEMS.filter((i) => i.cat === cat && visible(p, i));
  const ownedCount = (c: Category) => ITEMS.filter((i) => i.cat === c && visible(p, i) && owns(p, i.id)).length;

  if (view === 'premium') return <main className="shop"><Premium onBack={() => setView('items')} /></main>;
  return (
    <main className="shop">
      <nav className="shop-switch">
        <button className="active">🛍️ Objets du jeu</button>
        <button onClick={() => setView('premium')}>🔒 Achats</button>
      </nav>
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

      <nav className="shop-cats">
        {CATEGORIES.map((c) => (
          <button key={c.id} className={`cat ${cat === c.id ? 'active' : ''}`} onClick={() => setCat(c.id)}>
            <span>{c.icon}</span> {c.label}
            <small>{ownedCount(c.id)}/{ITEMS.filter((i) => i.cat === c.id && visible(p, i)).length}</small>
          </button>
        ))}
      </nav>

      <section className="shop-grid">
        {items.map((i) => <ItemCard key={i.id} item={i} onOpen={() => setOpen(i)} onRead={() => setReading(true)} onSpin={onSpin} onEvents={onEvents} />)}
      </section>

      <p className="shop-note muted">Tout s&apos;achète avec les jetons et les gemmes gagnés en jouant. Les objets marqués 🎡 se gagnent à la roue.</p>

      {open && <BuyDialog item={open} onClose={() => setOpen(null)} onSpin={onSpin} onEvents={onEvents} />}
      {reading && <BookReader onClose={() => setReading(false)} />}
    </main>
  );
}
