// Petites demandes de navigation entre pages (ouvrir l'onglet Plus sur la roue, la boutique sur les achats…)
export type MoreView = 'menu' | 'library' | 'spin';
export type ShopView = 'items' | 'premium';
let moreView: MoreView = 'menu';
let shopView: ShopView = 'items';
const emit = (name: string, v: string) => window.dispatchEvent(new CustomEvent(name, { detail: v }));
export const setMoreView = (v: MoreView) => { moreView = v; emit('blitz-more-view', v); };
export const takeMoreView = () => { const v = moreView; moreView = 'menu'; return v; };
export const setShopView = (v: ShopView) => { shopView = v; emit('blitz-shop-view', v); };
export const takeShopView = () => { const v = shopView; shopView = 'items'; return v; };
