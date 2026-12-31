// Catalogue de la boutique, partagé entre le site et le serveur (les prix font foi côté serveur).
// ---------- Catalogue de la boutique ----------
export type Category = 'board' | 'pieces' | 'avatar' | 'frame' | 'effect' | 'victory' | 'book';
export type Look = Exclude<Category, 'book'>;
export type Currency = 'coins' | 'gems';
export type Rarity = 'commun' | 'rare' | 'épique' | 'légendaire';

export interface BoardStyle { light: string; dark: string; frame: [string, string]; rim: string }
// Filtres CSS pour les pièces 2D et matières pour la 3D
export interface PieceStyle {
  w2d: string; b2d: string;
  w3d: { color: number; metal: number; rough: number; emissive?: number; opacity?: number };
  b3d: { color: number; metal: number; rough: number; emissive?: number; opacity?: number };
}

export interface Item {
  id: string;
  cat: Category;
  name: string;
  desc: string;
  price: number;
  currency: Currency;
  oldPrice?: number;
  tag?: 'Nouveau' | 'Promo' | 'Populaire';
  rarity: Rarity;
  board?: BoardStyle;
  pieces?: PieceStyle;
  avatar?: string;
  frame?: string;      // nom de classe CSS du cadre
  effect?: string;     // nom de classe CSS de l'effet
  admin?: boolean;     // réservé aux comptes admin (ex. le logo du jeu)
  spinOnly?: boolean;  // ne se gagne qu'à la roue, jamais vendu
  eventOnly?: boolean; // ne se gagne qu'en finissant un événement, jamais vendu
}

export const ITEMS: Item[] = [
  // Plateaux
  { id: 'board-sigma', cat: 'board', name: 'Noir Sigma', desc: 'Le plateau noir et argent de départ.', price: 0, currency: 'coins', rarity: 'commun',
    board: { light: '#e3e3e6', dark: '#7b7b84', frame: ['#1c1c21', '#050506'], rim: '#c9c9d0' } },
  { id: 'board-classique', cat: 'board', name: 'Classique Blitzbah', desc: 'Le plateau violet des débuts.', price: 0, currency: 'coins', rarity: 'commun',
    board: { light: '#efe4ff', dark: '#8d6bc4', frame: ['#4a1c95', '#170a36'], rim: '#f5c542' } },
  { id: 'board-bois', cat: 'board', name: 'Bois de noyer', desc: 'Le plateau de club, chaud et lisible.', price: 300, currency: 'coins', rarity: 'commun', tag: 'Populaire',
    board: { light: '#f0d9b5', dark: '#b58863', frame: ['#6b3f1d', '#2e1608'], rim: '#d9a85b' } },
  { id: 'board-ocean', cat: 'board', name: 'Océan', desc: 'Bleu profond et écume claire.', price: 500, currency: 'coins', rarity: 'rare',
    board: { light: '#dcecf7', dark: '#3b6fa0', frame: ['#123a63', '#071a30'], rim: '#9fd3ff' } },
  { id: 'board-emeraude', cat: 'board', name: 'Marbre émeraude', desc: 'Vert royal et filets d\u2019argent.', price: 650, currency: 'coins', rarity: 'rare',
    board: { light: '#e6f2ea', dark: '#2f7d5b', frame: ['#164a34', '#06231a'], rim: '#d7e4dc' } },
  { id: 'board-nuit', cat: 'board', name: 'Nuit étoilée', desc: 'Sombre et doux pour les longues parties.', price: 900, currency: 'coins', rarity: 'épique',
    board: { light: '#5a5f80', dark: '#2a2d45', frame: ['#1b1d33', '#08091a'], rim: '#b8c0ff' } },
  { id: 'board-amethyste', cat: 'board', name: 'Améthyste Royale', desc: 'Marbre violet et filets d\u2019or.', price: 8, oldPrice: 12, currency: 'gems', rarity: 'légendaire', tag: 'Nouveau',
    board: { light: '#e4d2ff', dark: '#5b2a9b', frame: ['#2d0b5e', '#12042b'], rim: '#ffd76a' } },
  { id: 'board-sakura', cat: 'board', name: 'Sakura', desc: 'Rose tendre, comme au printemps.', price: 12, currency: 'gems', rarity: 'légendaire',
    board: { light: '#fde7ef', dark: '#d07898', frame: ['#7a2847', '#3a0d20'], rim: '#ffd2e1' } },

  { id: 'board-rose', cat: 'board', name: 'Rose poudré', desc: 'Doux et lumineux, en rose et blanc.', price: 450, currency: 'coins', rarity: 'rare', tag: 'Nouveau',
    board: { light: '#fff0f6', dark: '#e88fb4', frame: ['#a33a6c', '#4d1030'], rim: '#ffd1e3' } },
  { id: 'board-lavande', cat: 'board', name: 'Lavande', desc: 'Champ de lavande au coucher du soleil.', price: 600, currency: 'coins', rarity: 'rare',
    board: { light: '#f1e9ff', dark: '#a98bd6', frame: ['#5b3d8f', '#24123f'], rim: '#e8d6ff' } },

  // Styles de pièces
  { id: 'pieces-classique', cat: 'pieces', name: 'Classique', desc: 'Ivoire et ébène.', price: 0, currency: 'coins', rarity: 'commun',
    pieces: { w2d: '', b2d: '', w3d: { color: 0xf6efe2, metal: 0.05, rough: 0.35 }, b3d: { color: 0x2a1745, metal: 0.25, rough: 0.3 } } },
  { id: 'pieces-or', cat: 'pieces', name: 'Or et onyx', desc: 'Des blancs en or massif face à l\u2019onyx.', price: 700, currency: 'coins', rarity: 'rare', tag: 'Populaire',
    pieces: { w2d: 'sepia(1) saturate(7) hue-rotate(-8deg) brightness(0.92) drop-shadow(0 0 3px rgba(255,210,90,.6))', b2d: 'brightness(0.7)',
      w3d: { color: 0xf5c542, metal: 0.95, rough: 0.22 }, b3d: { color: 0x141414, metal: 0.4, rough: 0.15 } } },
  { id: 'pieces-rubis', cat: 'pieces', name: 'Rubis et saphir', desc: 'Pierres précieuses, rouge contre bleu.', price: 1100, currency: 'coins', rarity: 'épique',
    pieces: { w2d: 'sepia(1) saturate(6) hue-rotate(-40deg) brightness(0.9)', b2d: 'invert(0.35) sepia(1) saturate(7) hue-rotate(180deg) brightness(0.8)',
      w3d: { color: 0xd8233f, metal: 0.3, rough: 0.15 }, b3d: { color: 0x1f4fd6, metal: 0.3, rough: 0.15 } } },
  { id: 'pieces-neon', cat: 'pieces', name: 'Néon', desc: 'Cyan contre magenta, ça brille.', price: 10, currency: 'gems', rarity: 'légendaire', tag: 'Promo', oldPrice: 14,
    pieces: { w2d: 'invert(0.2) sepia(1) saturate(8) hue-rotate(140deg) drop-shadow(0 0 5px #29e7ff)', b2d: 'invert(0.45) sepia(1) saturate(8) hue-rotate(270deg) drop-shadow(0 0 5px #ff3df2)',
      w3d: { color: 0x29e7ff, metal: 0.1, rough: 0.3, emissive: 0x0a6f80 }, b3d: { color: 0xff3df2, metal: 0.1, rough: 0.3, emissive: 0x6a0f66 } } },
  { id: 'pieces-cristal', cat: 'pieces', name: 'Cristal', desc: 'Verre taillé, presque transparent.', price: 15, currency: 'gems', rarity: 'légendaire',
    pieces: { w2d: 'opacity(0.8) drop-shadow(0 0 4px rgba(200,230,255,.9))', b2d: 'opacity(0.75) drop-shadow(0 0 4px rgba(180,120,255,.9))',
      w3d: { color: 0xdff2ff, metal: 0.0, rough: 0.05, opacity: 0.6 }, b3d: { color: 0x6b3bbf, metal: 0.0, rough: 0.05, opacity: 0.65 } } },

  { id: 'pieces-perle', cat: 'pieces', name: 'Perle et or rose', desc: 'Nacre et or rose, tout en élégance.', price: 900, currency: 'coins', rarity: 'épique', tag: 'Nouveau',
    pieces: { w2d: 'brightness(1.05) drop-shadow(0 0 3px rgba(255,220,235,.9))', b2d: 'invert(0.3) sepia(1) saturate(4) hue-rotate(300deg) brightness(0.85)',
      w3d: { color: 0xfff4f8, metal: 0.25, rough: 0.12 }, b3d: { color: 0xc96b8f, metal: 0.8, rough: 0.2 } } },

  // Avatars
  { id: 'avatar-logo', cat: 'avatar', name: 'Logo Blitzbah', desc: 'Le logo du jeu, réservé aux comptes admin.', price: 0, currency: 'coins', rarity: 'légendaire', avatar: 'logo', admin: true },
  { id: 'avatar-cavalier', cat: 'avatar', name: 'Cavalier', desc: 'L\u2019avatar de départ.', price: 0, currency: 'coins', rarity: 'commun', avatar: '♞' },
  { id: 'avatar-renard', cat: 'avatar', name: 'Renard', desc: 'Rusé, comme ton jeu.', price: 150, currency: 'coins', rarity: 'commun', avatar: '🦊' },
  { id: 'avatar-robot', cat: 'avatar', name: 'Robot', desc: 'Calcule tout, tout le temps.', price: 150, currency: 'coins', rarity: 'commun', avatar: '🤖' },
  { id: 'avatar-loup', cat: 'avatar', name: 'Loup', desc: 'Joue en meute.', price: 250, currency: 'coins', rarity: 'rare', avatar: '🐺' },
  { id: 'avatar-lion', cat: 'avatar', name: 'Lion', desc: 'Le roi de l\u2019échiquier.', price: 300, currency: 'coins', rarity: 'rare', avatar: '🦁' },
  { id: 'avatar-aigle', cat: 'avatar', name: 'Aigle', desc: 'Voit tout le plateau.', price: 400, currency: 'coins', rarity: 'épique', avatar: '🦅' },
  { id: 'avatar-dragon', cat: 'avatar', name: 'Dragon', desc: 'Pour les attaquants.', price: 6, currency: 'gems', rarity: 'légendaire', avatar: '🐉' },
  { id: 'avatar-couronne', cat: 'avatar', name: 'Couronne', desc: 'Réservé aux rois.', price: 9, currency: 'gems', rarity: 'légendaire', avatar: '👑' },

  { id: 'avatar-princesse', cat: 'avatar', name: 'Princesse', desc: 'La reine de l\u2019échiquier.', price: 300, currency: 'coins', rarity: 'rare', avatar: '👸' },
  { id: 'avatar-licorne', cat: 'avatar', name: 'Licorne', desc: 'Magique et imprévisible.', price: 5, currency: 'gems', rarity: 'légendaire', tag: 'Nouveau', avatar: '🦄' },
  { id: 'avatar-papillon', cat: 'avatar', name: 'Papillon', desc: 'Léger comme un cavalier.', price: 200, currency: 'coins', rarity: 'commun', avatar: '🦋' },
  { id: 'avatar-fleur', cat: 'avatar', name: 'Fleur', desc: 'Toute en douceur… jusqu\u2019au mat.', price: 150, currency: 'coins', rarity: 'commun', avatar: '🌸' },

  // Cadres
  { id: 'frame-aucun', cat: 'frame', name: 'Sans cadre', desc: 'Simple et propre.', price: 0, currency: 'coins', rarity: 'commun', frame: 'none' },
  { id: 'frame-argent', cat: 'frame', name: 'Argent', desc: 'Un cercle d\u2019argent poli.', price: 250, currency: 'coins', rarity: 'commun', frame: 'silver' },
  { id: 'frame-or', cat: 'frame', name: 'Or', desc: 'Le cadre des champions.', price: 450, currency: 'coins', rarity: 'rare', tag: 'Populaire', frame: 'gold' },
  { id: 'frame-amethyste', cat: 'frame', name: 'Halo améthyste', desc: 'Un halo violet qui respire.', price: 750, currency: 'coins', rarity: 'épique', frame: 'amethyst' },
  { id: 'frame-flammes', cat: 'frame', name: 'Flammes', desc: 'Un cercle de feu qui tourne.', price: 10, currency: 'gems', rarity: 'légendaire', frame: 'flames' },
  { id: 'frame-arcenciel', cat: 'frame', name: 'Arc-en-ciel', desc: 'Toutes les couleurs à la fois.', price: 14, currency: 'gems', rarity: 'légendaire', tag: 'Nouveau', frame: 'rainbow' },

  { id: 'frame-coeurs', cat: 'frame', name: 'Cœurs', desc: 'Un cadre rose qui bat comme un cœur.', price: 600, currency: 'coins', rarity: 'épique', tag: 'Nouveau', frame: 'hearts' },
  { id: 'frame-perles', cat: 'frame', name: 'Perles', desc: 'Un collier de perles nacrées.', price: 8, currency: 'gems', rarity: 'légendaire', frame: 'pearls' },

  // Effets de coup
  { id: 'effect-aucun', cat: 'effect', name: 'Sans effet', desc: 'Les pièces se posent, c\u2019est tout.', price: 0, currency: 'coins', rarity: 'commun', effect: 'none' },
  { id: 'effect-onde', cat: 'effect', name: 'Onde violette', desc: 'Une onde à chaque coup joué.', price: 350, currency: 'coins', rarity: 'rare', effect: 'ripple' },
  { id: 'effect-etincelles', cat: 'effect', name: 'Étincelles d\u2019or', desc: 'Des étincelles jaillissent de la case.', price: 600, currency: 'coins', rarity: 'épique', tag: 'Populaire', effect: 'sparks' },
  { id: 'effect-eclair', cat: 'effect', name: 'Éclair', desc: 'Un flash électrique à chaque coup.', price: 7, currency: 'gems', rarity: 'légendaire', effect: 'flash' },

  { id: 'effect-petales', cat: 'effect', name: 'Pétales', desc: 'Des pétales roses à chaque coup.', price: 500, currency: 'coins', rarity: 'épique', tag: 'Nouveau', effect: 'petals' },

  // Objets de la roue : jamais vendus
  { id: 'pieces-glace', cat: 'pieces', name: 'Glace', desc: 'Des pièces de glace bleutée. Seulement à la roue.', price: 0, currency: 'coins', rarity: 'épique', spinOnly: true,
    pieces: { w2d: 'brightness(1.08) saturate(0.6) hue-rotate(170deg) drop-shadow(0 0 4px rgba(150,220,255,.9))', b2d: 'invert(0.25) sepia(1) saturate(4) hue-rotate(165deg) brightness(0.75) drop-shadow(0 0 3px rgba(80,170,255,.8))',
      w3d: { color: 0xe6f7ff, metal: 0.05, rough: 0.08, opacity: 0.85 }, b3d: { color: 0x1d6fb8, metal: 0.2, rough: 0.1, opacity: 0.9 } } },
  { id: 'effect-etoiles', cat: 'effect', name: 'Étoiles filantes', desc: 'Des étoiles bleues jaillissent à chaque coup. Seulement à la roue.', price: 0, currency: 'coins', rarity: 'légendaire', spinOnly: true, effect: 'stars' },
  { id: 'frame-galaxie', cat: 'frame', name: 'Galaxie', desc: 'Un cadre cosmique qui tourne lentement. Seulement à la roue.', price: 0, currency: 'coins', rarity: 'légendaire', spinOnly: true, frame: 'galaxy' },

  // Objets d'événement : seulement en finissant tous les objectifs d'un événement
  { id: 'frame-feux', cat: 'frame', name: 'Feu d\u2019artifice', desc: 'Des étincelles dorées autour de l\u2019avatar. Événement du Nouvel An 2027.', price: 0, currency: 'coins', rarity: 'légendaire', eventOnly: true, frame: 'fireworks' },
  { id: 'pieces-couronne', cat: 'pieces', name: 'Couronne d\u2019or', desc: 'Or brillant contre nuit étoilée. Événement « Le défi des rois ».', price: 0, currency: 'coins', rarity: 'légendaire', eventOnly: true,
    pieces: { w2d: 'sepia(1) saturate(9) hue-rotate(-12deg) brightness(1.05) drop-shadow(0 0 5px rgba(255,200,60,.95))', b2d: 'invert(0.1) sepia(1) saturate(3) hue-rotate(200deg) brightness(0.55) drop-shadow(0 0 3px rgba(120,160,255,.8))',
      w3d: { color: 0xffcf40, metal: 1, rough: 0.12, emissive: 0x3a2600 }, b3d: { color: 0x101a3a, metal: 0.6, rough: 0.18 } } },

  // Effets de victoire
  { id: 'victory-aucun', cat: 'victory', name: 'Sobre', desc: 'Une victoire modeste.', price: 0, currency: 'coins', rarity: 'commun', effect: 'none' },
  { id: 'victory-confettis', cat: 'victory', name: 'Confettis', desc: 'Une pluie de confettis quand tu gagnes.', price: 500, currency: 'coins', rarity: 'rare', effect: 'confetti' },
  { id: 'victory-feu', cat: 'victory', name: 'Feu d\u2019artifice', desc: 'Des fusées dorées pour fêter ça.', price: 9, currency: 'gems', rarity: 'légendaire', tag: 'Nouveau', effect: 'fireworks' },

  { id: 'victory-coeurs', cat: 'victory', name: 'Pluie de cœurs', desc: 'Des cœurs partout quand tu gagnes.', price: 6, currency: 'gems', rarity: 'légendaire', tag: 'Nouveau', effect: 'hearts' },

  // Livres (se lisent dans la boutique une fois achetés)
  { id: 'book-guide', cat: 'book', name: 'Le Grand Livre des échecs', desc: 'Toutes les règles, la notation, l\u2019Elo et le top 100 mondial.', price: 12, currency: 'gems', rarity: 'légendaire', tag: 'Nouveau' },
];

export const CATEGORIES: { id: Category; label: string; icon: string }[] = [
  { id: 'board', label: 'Plateaux', icon: '♟️' },
  { id: 'pieces', label: 'Pièces', icon: '♛' },
  { id: 'avatar', label: 'Avatars', icon: '🦁' },
  { id: 'frame', label: 'Cadres', icon: '🖼️' },
  { id: 'effect', label: 'Effets de coup', icon: '✨' },
  { id: 'victory', label: 'Victoire', icon: '🎉' },
  { id: 'book', label: 'Livres', icon: '📖' },
];

export const DEFAULT_EQUIPPED: Record<Look, string> = {
  board: 'board-sigma', pieces: 'pieces-classique', avatar: 'avatar-cavalier',
  frame: 'frame-aucun', effect: 'effect-aucun', victory: 'victory-aucun',
};

export const itemById = (id: string) => ITEMS.find((i) => i.id === id)!;
export const findItem = (id: string): Item | undefined => ITEMS.find((i) => i.id === id);

// Offre du jour : un objet payant différent chaque jour, à −30 %.
export function dailyDeal(date = new Date()) {
  // les plateaux sont offerts : jamais en promo
  const paid = ITEMS.filter((i) => i.price > 0 && !i.oldPrice && !i.admin && !i.spinOnly && !i.eventOnly && i.cat !== 'board');
  const day = Math.floor(date.getTime() / 86400000);
  const item = paid[(day * 7) % paid.length];
  return { item, price: Math.max(1, Math.round(item.price * 0.7)) };
}

export function priceOf(item: Item) {
  const deal = dailyDeal();
  return deal.item.id === item.id ? deal.price : item.price;
}

