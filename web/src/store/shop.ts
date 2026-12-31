import { owns as ownsItem } from '../../../shared/economy';
import { useProfile, type Profile } from './profile';
import { act } from './wallet';

export * from '../../../shared/catalog';
import { DEFAULT_EQUIPPED, itemById, type Item, type Look } from '../../../shared/catalog';

// ---------- Achats et équipement ----------
export const owns = (p: Profile, id: string) => ownsItem(p, id);

export async function buy(item: Item) { return (await act({ type: 'buy', item: item.id })) !== null; }
export function equip(item: Item) { return act({ type: 'equip', item: item.id }); }

// Ce que le joueur a équipé, prêt à l'emploi pour le plateau et le profil.
export function useCosmetics() {
  const p = useProfile();
  // un objet équipé mais plus possédé (logo réservé aux admins…) : celui de départ à la place
  const get = (c: Look) => {
    const id = p.equipped[c] ?? DEFAULT_EQUIPPED[c];
    const it = itemById(id);
    return it && ownsItem(p, id) ? it : itemById(DEFAULT_EQUIPPED[c]);
  };
  return {
    board: get('board').board!,
    pieces: get('pieces').pieces!,
    avatar: get('avatar').avatar!,
    frame: get('frame').frame!,
    effect: get('effect').effect!,
    victory: get('victory').effect!,
  };
}
