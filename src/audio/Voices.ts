// Who sounds like whom, and every line each voice has to know. The recordings
// in public/voice are made from this list by scripts/make-voices.py; a test
// checks that none is missing.

import { AGAIN, FIRST, type DazzledKind } from '../game/Dazzle';
import { CART_BROKEN, FED_UP, FREE_LEAVING, FREE_PARKED } from '../game/Remarks';
import { ASK, CAB, CHAT, PAY, THANKS, TILL } from '../game/SmallTalk';
import { VENDOR_TYPES } from '../game/VendorTypes';

/** Children of 12, men and women of 35, grandparents of 75, and the two cashiers of the minimarkets, of 25. */
export type Voice = 'boy' | 'girl' | 'man' | 'woman' | 'grandpa' | 'grandma' | 'cashierMan' | 'cashierWoman';
const STREET: readonly Voice[] = ['man', 'woman', 'grandpa', 'grandma', 'boy', 'girl'];
export const VOICES: readonly Voice[] = [...STREET, 'cashierMan', 'cashierWoman'];

/** Every model in public/cast has its voice here; a new one is added with it. */
export const BY_MODEL: Record<string, Voice> = {
  boy: 'boy', girl: 'girl', grandpa: 'grandpa', grandma: 'grandma', grandmaHijab: 'grandma',
  hijabNavy: 'woman', sweater: 'woman', navyTee: 'woman', woman: 'woman',
  youngMan: 'man', polo: 'man', man: 'man', jacket: 'man', peci: 'man', ojek: 'man', police: 'man', policeBike: 'man', soldier: 'man',
  cashierMan: 'cashierMan', cashierWoman: 'cashierWoman', barber: 'cashierMan',
};
/** The voice that goes with a figure on the street. */
export const voiceOfModel = (model: string | undefined): Voice => BY_MODEL[model ?? ''] ?? 'man';
/** Someone of 35 instead of 75, for drivers nobody has seen on foot. */
export const younger = (v: Voice): Voice => (v === 'grandpa' ? 'man' : v === 'grandma' ? 'woman' : v);

/** What someone with this voice says in passing. */
export const chatFor = (v: Voice, officer: boolean): readonly string[] =>
  officer ? CHAT.officer : v === 'boy' || v === 'girl' ? CHAT.child : v === 'grandpa' || v === 'grandma' ? CHAT.elder : CHAT.adult;

/** Every line, by voice; Indonesian, as in the code. */
export function voiceLines(): Record<Voice, string[]> {
  const out = Object.fromEntries(VOICES.map((v) => [v, new Set<string>()])) as Record<Voice, Set<string>>;
  const add = (voices: readonly Voice[], lines: Iterable<string>) => {
    for (const v of voices) for (const l of lines) out[v].add(l);
  };
  const both: Voice[] = ['man', 'woman'];
  const mind = (k: DazzledKind) => [...FIRST[k], ...AGAIN[k]];
  for (const t of VENDOR_TYPES) add([t.female ? 'woman' : 'man'], t.shouts);
  add(both, [...CART_BROKEN, THANKS, ...mind('seller'), ...mind('driver'), ...ASK]);
  add(both, [...CAB.ask, ...CAB.go, ...CAB.there]);
  add(['man'], [...mind('officer'), ...CHAT.officer]);
  add(STREET, mind('foot'));
  add(['cashierMan', 'cashierWoman'], [...TILL.welcome, ...TILL.serve, ...TILL.bye]);
  add(['cashierMan'], TILL.haircut);
  add(['man', 'woman', 'grandpa', 'grandma'], [...FREE_PARKED, ...FREE_LEAVING, ...FED_UP, ...PAY]);
  add(['grandpa', 'grandma'], [...mind('driver'), ...ASK]);
  add(['boy', 'girl'], CHAT.child);
  add(both, CHAT.adult);
  add(['grandpa', 'grandma'], CHAT.elder);
  return Object.fromEntries(VOICES.map((v) => [v, [...out[v]]])) as Record<Voice, string[]>;
}
