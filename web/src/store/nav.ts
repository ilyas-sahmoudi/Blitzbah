// Petites demandes de navigation entre pages (ouvrir l'onglet Plus sur la roue, la boutique sur les achats…)
export type MoreView = 'menu' | 'library' | 'spin' | 'events';
export type ShopView = 'items' | 'premium';
let moreView: MoreView = 'menu';
let shopView: ShopView = 'items';
const emit = (name: string, v: string) => window.dispatchEvent(new CustomEvent(name, { detail: v }));
export const setMoreView = (v: MoreView) => { moreView = v; emit('blitz-more-view', v); };
export const takeMoreView = () => { const v = moreView; moreView = 'menu'; return v; };
export const setShopView = (v: ShopView) => { shopView = v; emit('blitz-shop-view', v); };
export const takeShopView = () => { const v = shopView; shopView = 'items'; return v; };
// livre à ouvrir directement en arrivant dans la bibliothèque (après une victoire qui l'a débloqué)
let pendingBook: string | null = null;
export const setPendingBook = (id: string | null) => { pendingBook = id; };
export const takePendingBook = () => { const v = pendingBook; pendingBook = null; return v; };
// fenêtre « 1 contre 1 avec un ami », ouverte depuis l'accueil, le chat ou un profil
export const openDuel = (friendId?: string) => emit('blitz-duel', friendId ?? '');
