// Everyone on the street, modelled after a fixed cast: ten passers-by, three
// riders and two sellers. Clothes are described here and sewn in Human.ts.

import type { BagKind } from './Bags';
import type { VehicleDef } from '../game/GameConfig';
import type { HumanLook } from './Human';

/** Fabric patterns drawn by the person shader (numbers are its surface kinds). */
export const FABRIC = { floral: 6, batik: 7, plaid: 8, clear: 9, denim: 10, knit: 11, print: 12, check: 13 } as const;

const BASE: HumanLook = {
  skin: 0xc68a5e, top: 0xe9e5dc, bottom: 0x2f4260, shoes: 0x25272b, hair: 0x17130f, head: 'hair', headColor: 0x17130f, sleeves: 'short', plain: true, scale: 1,
};
const JEANS = { bottom: 0x35485e, bottomFabric: FABRIC.denim };
const DARK_JEANS = { bottom: 0x232f41, bottomFabric: FABRIC.denim };

/** Finished models in public/cast. */
export const CAST = [
  'hijabNavy', 'girl', 'boy', 'grandpa', 'grandmaHijab', 'sweater', 'navyTee', 'grandma', 'youngMan', 'polo',
  'jacket', 'peci', 'ojek', 'woman', 'man', 'police', 'policeBike', 'soldier', 'cashierMan', 'cashierWoman',
];

export const WALKERS: Record<string, HumanLook> = {
  hijabNavy: { ...BASE, model: 'hijabNavy', slim: true, head: 'hijab', headColor: 0xa07c7e, top: 0x262e46, sleeves: 'long', tunic: true, bottom: 0x8a7d74, wide: true, shoes: 0x2f3a57, sole: 0xe8e5de, scale: 0.95 },
  girl: { ...BASE, model: 'girl', child: true, slim: true, skin: 0xe2b08c, hair: 0x4a2e20, hairdo: 'ponytail', top: 0x8dbfc2, ...JEANS, shoes: 0x3c4a70, sole: 0xeceae4, laces: true, scale: 0.8 },
  boy: { ...BASE, model: 'boy', child: true, skin: 0xe2b08c, hair: 0x4b3020, top: 0x929395, ...JEANS, shoes: 0x3c4a70, sole: 0xeceae4, laces: true, scale: 0.82 },
  grandpa: { ...BASE, model: 'grandpa', skin: 0xd9a27e, hair: 0xb9b8b4, beard: 'full', glasses: true, top: 0x26304d, topFabric: FABRIC.knit, sleeve: 0x9db8dc, sleeves: 'long', neck: 'vest', bottom: 0x4c3625, shoes: 0x4a2a1c, cane: true, scale: 0.98 },
  grandmaHijab: { ...BASE, model: 'grandmaHijab', slim: true, skin: 0xcf9a74, hair: 0x9a9894, head: 'hijab', headColor: 0xa3837e, scarf: 'draped', glasses: true, top: 0xe0d2c4, topFabric: FABRIC.floral, over: 0x6d775a, overHem: 0.75, overFabric: FABRIC.knit, sleeves: 'long', bottom: 0x6f6059, wide: true, shoes: 0x4d2e22, cane: true, scale: 0.92 },
  sweater: { ...BASE, model: 'sweater', slim: true, skin: 0xdba784, hair: 0x4d3226, hairdo: 'bob', top: 0x575d40, topFabric: FABRIC.knit, sleeves: 'long', ...DARK_JEANS, shoes: 0xa99f92, sole: 0xe2ddd3, laces: true, scale: 0.95 },
  navyTee: { ...BASE, model: 'navyTee', slim: true, skin: 0xdba784, hair: 0x4d3126, hairdo: 'shoulder', top: 0x27304f, bottom: 0x44483a, shoes: 0x8d8b8a, sole: 0xdedcd8, laces: true, scale: 0.96 },
  grandma: { ...BASE, model: 'grandma', slim: true, skin: 0xe0ae8d, hair: 0xc4c3c0, hairdo: 'curly', glasses: true, neck: 'collar', collar: 0xe0d2c4, top: 0xe0d2c4, topFabric: FABRIC.floral, over: 0x7f606e, overHem: 0.9, overFabric: FABRIC.knit, overButtons: true, sleeves: 'long', bottom: 0x978366, wide: true, shoes: 0x8b7d6e, cane: true, scale: 0.92 },
  youngMan: { ...BASE, model: 'youngMan', skin: 0xcd9570, hair: 0x15120f, hairdo: 'tousled', top: 0xdedee0, over: 0x4a4c37, overHem: 0.985, hood: 0x9b9aa0, sleeves: 'rolled', bottom: 0x3a3636, cargo: true, shoes: 0xdad6cf, sole: 0xf0eeea, laces: true, watch: 0x17181a, scale: 1.02 },
  polo: { ...BASE, model: 'polo', skin: 0xbf8660, hair: 0x3b3a3a, beard: 'goatee', neck: 'polo', top: 0x232b4c, bottom: 0x8b7860, shoes: 0xb9b6b0, sole: 0xf0eeea, laces: true, watch: 0xb8bcc2, scale: 1 },
};

export const RIDERS: Record<string, HumanLook> = {
  jacket: { ...BASE, model: 'jacket', head: 'open', headColor: 0x26282b, top: 0x4a4b38, jacket: 'touring', sleeves: 'long', ...DARK_JEANS, gloves: 0x17181a, sling: 0x1a1b1e, shoes: 0x2b2a29, laces: true },
  peci: { ...BASE, model: 'peci', head: 'peci', headColor: 0x131315, top: 0xe6e4df, ...DARK_JEANS, belt: true, gloves: 0x17181a, watch: 0x1b1c1f, sling: 0x1a1b1e, shoes: 0x34312d, laces: true },
  ojek: { ...BASE, model: 'ojek', head: 'open', headColor: 0x1a8f35, top: 0x259a3b, jacket: 'ojek', badge: 'gojik', sleeves: 'long', bottom: 0x2c2d33, bottomFabric: FABRIC.denim, gloves: 0x17181a, pouch: true, shoes: 0x1c1c1e, laces: true },
};

const TOWEL = 0xe3dacb;
export const SELLERS: Record<string, HumanLook> = {
  woman: { ...BASE, model: 'woman', slim: true, skin: 0xb27a52, head: 'hijab', headColor: 0xa89184, scarf: 'back', scarfFabric: FABRIC.print, top: 0xe4dfd3, towel: TOWEL, towelSide: -1, skirt: true, bottom: 0x7a4d2c, bottomFabric: FABRIC.batik, apron: 0x2c565f, apronHem: 0.56, sandals: 0x2f56a8, shoes: 0x3f5fa0, scale: 0.94 },
  man: { ...BASE, model: 'man', skin: 0xa9714a, hair: 0x55524e, head: 'peci', headColor: 0x131315, top: 0xe4dfd3, towel: TOWEL, towelSide: 1, skirt: true, bottom: 0x2b2e4d, bottomFabric: FABRIC.plaid, apron: 0x35504f, apronHem: 0.62, waistTowel: true, sandals: 0xe9e6de, shoes: 0x2f6db0, scale: 0.97 },
};

const pick = <T>(from: T[], rnd: () => number): T => from[Math.floor(rnd() * from.length)];
/** Nobody is exactly the same height. */
const vary = (l: HumanLook, rnd: () => number): HumanLook => {
  const vary = 0.98 + rnd() * 0.04;
  return { ...l, scale: l.scale * vary, vary };
};

/** Goes through a cast in random order and starts over, so everyone gets a turn. */
function dealer(cast: Record<string, HumanLook>): (rnd: () => number) => HumanLook {
  let left: HumanLook[] = [];
  return (rnd) => {
    if (!left.length) left = Object.values(cast);
    return left.splice(Math.floor(rnd() * left.length), 1)[0];
  };
}
const dealRider = dealer({ ...RIDERS, sweater: WALKERS.sweater, navyTee: WALKERS.navyTee });

/** The bags that suit each walker; children carry a schoolbag, elders with a stick a small one. */
const BAGS: Record<string, BagKind[]> = {
  girl: ['backpack'], boy: ['backpack'], hijabNavy: ['crossbody'],
  navyTee: ['crossbody', 'backpack'], sweater: ['backpack', 'crossbody'], youngMan: ['backpack', 'crossbody'], polo: ['crossbody', 'backpack'],
  grandpa: ['crossbody'], grandma: ['crossbody'], grandmaHijab: ['crossbody'],
};
/** Every walker comes in two versions, without a bag and with one; both get their turn. */
function dealWalkers(who: Array<[string, HumanLook]>): (rnd: () => number) => HumanLook {
  const deal = dealer(Object.fromEntries(who.flatMap(([k, l]) => [[k, l], [`${k}+bag`, { ...l, bag: BAGS[k][0] }]])));
  return (rnd) => {
    const l = deal(rnd);
    return l.bag ? { ...l, bag: pick(BAGS[l.model!], rnd) } : l;
  };
}
const dealWalker = dealWalkers(Object.entries(WALKERS));
const dealDriver = dealWalkers(Object.entries(WALKERS).filter(([, l]) => !l.child));

/** Anyone on foot (`adult`: whoever drove here is no child). */
export function walkerLook(rnd: () => number, adult = false): HumanLook {
  return vary((adult ? dealDriver : dealWalker)(rnd), rnd);
}

/** Someone fit enough to go running. */
export function joggerLook(rnd: () => number): HumanLook {
  return vary(pick([WALKERS.navyTee, WALKERS.youngMan, WALKERS.polo, WALKERS.boy, WALKERS.sweater], rnd), rnd);
}

/** A rider: app-based taxi, touring jacket, peci and T-shirt, or a woman in everyday clothes (`bicycle`: no helmet). */
export function riderLook(rnd: () => number, bicycle = false): HumanLook {
  return bicycle ? RIDERS.peci : dealRider(rnd);
}

const drivers = new WeakMap<object, HumanLook>();
/**
 * Who drives this vehicle: the same person in the saddle, on foot and in their
 * voice. Grandparents only drive private cars.
 */
export function driverLook(v: { def: VehicleDef }): HumanLook {
  let l = drivers.get(v);
  if (!l) {
    const d = v.def;
    l = d.type === 'motorcycle' || d.trike ? riderLook(Math.random, !!d.pedal || !!d.trike)
      : d.driver || d.heavy ? vary(pick([WALKERS.youngMan, WALKERS.polo, WALKERS.navyTee, WALKERS.sweater, WALKERS.hijabNavy], Math.random), Math.random)
        : walkerLook(Math.random, true);
    drivers.set(v, l);
  }
  return l;
}

/** The same person at the wheel of what is now another object. */
export const sameDriver = (from: { def: VehicleDef }, to: object): void => void drivers.set(to, driverLook(from));

/** Somebody else drives it from now on. */
export const forgetDriver = (v: object): void => void drivers.delete(v);

export function sellerLook(rnd: () => number, female = false): HumanLook {
  return vary(female ? SELLERS.woman : SELLERS.man, rnd);
}

/** At a barber's: a plain black T-shirt, tattooed arms and black sunglasses (Barber.ts); always the same man. */
export const BARBER: HumanLook = { ...BASE, model: 'barber', skin: 0xbf8660, hairdo: 'tousled', glasses: true, top: 0x1b1c1f, bottom: 0x23262e, shoes: 0x17181a };

/** At the till of a minimarket: a shirt in the two colours of the shop, and long black trousers. */
export function cashierLook(dye: readonly [number, number], rnd: () => number, female = false): HumanLook {
  const [main, second] = dye;
  const shirt = { dye, neck: 'polo', top: main, sleeve: second, collar: second, bottom: 0x101114, shoes: 0x17181a } as const;
  return vary(female
    ? { ...BASE, ...shirt, model: 'cashierWoman', slim: true, skin: 0xcf9a74, hairdo: 'ponytail', scale: 0.94 }
    : { ...BASE, ...shirt, model: 'cashierMan', skin: 0xbf8660, hairdo: 'tousled' }, rnd);
}
