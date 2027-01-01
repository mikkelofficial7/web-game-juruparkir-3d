// The shops with a room of their own that the attendant goes to for how they look (world/Shop): clothes, shoes, and the barber.

import type { Boutique, MarkKind } from './types';

/** `door`: in the prompt at the door; `buy`: what P does inside. */
export const BOUTIQUES: Record<Boutique, { door: string; buy: string }> = {
  clothes: { door: 'toko baju', buy: 'Beli baju' },
  shoes: { door: 'toko sepatu', buy: 'Beli sepatu' },
  barber: { door: 'barbershop', buy: 'Potong rambut' },
};
export const isBoutique = (m: MarkKind | undefined): m is Boutique => !!m && m in BOUTIQUES;

/** A barber's: hairdressers mapped as such, but not those that are beauty salons by their name. */
export function isBarber(t: Record<string, string>): boolean {
  const name = t.name ?? '', men = /barber|pangkas|cukur/i.test(name);
  if (t.shop === 'barber' || (men && /^(hairdresser|beauty|yes)$/.test(t.shop ?? ''))) return true;
  return t.shop === 'hairdresser' && !/salon|beauty|\bspa\b|nail|muslimah|kecantikan|wanita|ladies|rud[yi] hadi|johnny andrean|irwan team/i.test(name);
}
