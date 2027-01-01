// Buying clothes in a clothes shop: "Fulset", every outfit but the one worn, chosen like the vests on the
// start screen, or "Batangan", hat, shirt, trousers, shoes and what is carried put together from all of them.
// In a shoe shop there are only shoes, every pair but the one worn, chosen like Fulset and put on with the clothes they wear;
// at a barber's only haircuts, each paid for every time, for which the hat comes off.

import { TOUCH } from '../app/device';
import { type Dressed, dressed, type Haircut, HAIRCUTS, hasPiece, type Mix, type Outfit, outfitById, outfitPrice, type Piece, pieceById, PARTS, shopHaircuts, shopOutfits, shopShoes, VESTS, wearing, worn } from '../game/Character';
import { BOUTIQUES } from '../geo/Boutiques';
import type { Boutique } from '../geo/types';
import { formatRupiah } from '../game/utils';
import { label, t } from '../i18n';
import { loadOutfit } from '../world/Gear';
import { MixPicker } from './MixPicker';
import { outfitPager, Pager } from './OutfitPager';

/** What to put on, what it costs (0: they have it all) and what to call it. */
export interface Choice {
  wear: Required<Omit<Dressed, 'hairStyle'>> & Pick<Dressed, 'hairStyle'>;
  price: number;
  name: string;
}

const TABS = ['set', 'mix'] as const;
type Tab = (typeof TABS)[number];
/** What is shown: one of the tabs, or what a shop without tabs has. */
type View = Tab | 'shoes' | 'hair';

export class WardrobeDialog {
  private $ = (id: string) => document.getElementById(id)!;
  private pager: Pager<Outfit> | null = null;
  private shoePager: Pager<Piece> | null = null;
  private picker: MixPicker | null = null;
  private hairPager: Pager<Haircut> | null = null;
  private tab: View = 'set';
  private outfit: Outfit | null = null;
  private mix: Mix | null = null;
  private shoes: Piece | null = null;
  private hair: Haircut | null = null;
  private me: Dressed | null = null;
  private has: readonly string[] = [];
  private money = 0;
  private done: ((choice: Choice | null) => void) | null = null;

  /** `shut` hides the popup, after which `closed` is called. */
  constructor(private shut: () => void) {
    this.$('btn-wardrobe-buy').addEventListener('click', () => this.buy());
    this.$('btn-wardrobe-close').addEventListener('click', this.shut);
    for (const id of ['wardrobe-outfits', 'wardrobe-mix', 'wardrobe-shoes', 'wardrobe-hair']) {
      this.$(id).addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' || e.target instanceof HTMLButtonElement) return;
        e.preventDefault();
        this.buy();
      });
    }
    for (const tab of TABS) {
      this.$(`wardrobe-tab-${tab}`).addEventListener('click', () => this.turnTo(tab));
      this.$(`wardrobe-tab-${tab}`).addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        const other = tab === 'set' ? 'mix' : 'set';
        this.turnTo(other);
        this.$(`wardrobe-tab-${other}`).focus();
      });
    }
  }

  /** `done` gets what to put on, with what is to be paid for it, or null. */
  open(shop: Boutique, me: Dressed, has: readonly string[], money: number, done: (choice: Choice | null) => void): void {
    this.done = done;
    this.me = me;
    this.has = has;
    this.money = money;
    this.$('wardrobe-money').textContent = formatRupiah(money);
    label(this.$('wardrobe-title'), () => t(BOUTIQUES[shop].buy));
    this.$('wardrobe-tabs').hidden = shop !== 'clothes';
    if (shop === 'shoes') return this.openShoes(me);
    if (shop === 'barber') return this.openBarber(me);
    this.pager ??= outfitPager(this.$('wardrobe-outfits'), (id) => {
      this.outfit = outfitById(id);
      this.show();
    });
    this.picker ??= new MixPicker(this.$('wardrobe-mix'), (m) => {
      this.mix = m;
      this.show();
    });
    this.picker.show(wearing(me), has);
    this.pager.show(shopOutfits(me.mix ? '' : me.outfit));
    this.turnTo('set');
    if (!TOUCH) this.pager.focus();
  }

  private openShoes(me: Dressed): void {
    this.shoePager ??= new Pager<Piece>(this.$('wardrobe-shoes'), {
      title: 'Sepatu', prev: 'Sepatu sebelumnya', next: 'Sepatu berikutnya',
      picture: (x) => `shoes-${x.id}`,
      ready: (x) => void loadOutfit(worn(this.inShoes(x)).look),
    }, (id) => {
      this.shoes = pieceById('shoes', id);
      this.show();
    });
    this.turnTo('shoes');
    this.shoePager.show(shopShoes(me));
    if (!TOUCH) this.shoePager.focus();
  }

  private openBarber(me: Dressed): void {
    this.hairPager ??= new Pager<Haircut>(this.$('wardrobe-hair'), {
      title: 'Potongan rambut', prev: 'Potongan sebelumnya', next: 'Potongan berikutnya',
      picture: (x) => `hair-${x.id}`,
      ready: (x) => void loadOutfit(worn(this.withCut(x)).look),
    }, (id) => {
      this.hair = HAIRCUTS.find((x) => x.id === id)!;
      this.show();
    });
    this.turnTo('hair');
    this.hairPager.show(shopHaircuts(me));
    if (!TOUCH) this.hairPager.focus();
  }

  /** What they have on, bareheaded, with this haircut. */
  private withCut(x: Haircut): Choice['wear'] {
    return { ...dressed({ ...wearing(this.me!), hat: '' }), hairStyle: x.id };
  }

  /** What they have on, with these shoes. */
  private inShoes(x: Piece): Choice['wear'] {
    return dressed({ ...wearing(this.me!), shoes: x.id });
  }

  private turnTo(tab: View): void {
    this.tab = tab;
    for (const x of TABS) {
      const b = this.$(`wardrobe-tab-${x}`);
      b.setAttribute('aria-selected', String(x === tab));
      b.tabIndex = x === tab ? 0 : -1;
    }
    this.$('wardrobe-outfits').hidden = tab !== 'set';
    this.$('wardrobe-mix').hidden = tab !== 'mix';
    this.$('wardrobe-shoes').hidden = tab !== 'shoes';
    this.$('wardrobe-hair').hidden = tab !== 'hair';
    this.show();
  }

  /** What is chosen in the open tab; null when it is what they have on. */
  private choice(): Choice | null {
    if (this.tab === 'set') {
      const o = this.outfit!;
      return { wear: { outfit: o.id, hat: true, mix: null }, price: outfitPrice(this.has, o), name: t(o.label) };
    }
    if (this.tab === 'shoes') {
      const x = this.shoes!;
      return { wear: this.inShoes(x), price: hasPiece(this.has, 'shoes', x.id) ? 0 : x.price, name: t(x.label) };
    }
    if (this.tab === 'hair') {
      const x = this.hair!;
      return { wear: this.withCut(x), price: x.price, name: t(x.label) };
    }
    const m = this.mix!, on = wearing(this.me!), wear = dressed(m);
    if (PARTS.every((p) => m[p] === on[p])) return null;
    const bought = PARTS.filter((p) => !hasPiece(this.has, p, m[p])).map((p) => pieceById(p, m[p]));
    const name = bought.length > 2 ? t('{n} barang', { n: bought.length }) : bought.length ? bought.map((x) => t(x.label)).join(' + ')
      : wear.mix ? t('setelan campuran') : t(outfitById(wear.outfit).label);
    return { wear, price: bought.reduce((sum, x) => sum + x.price, 0), name };
  }

  private show(): void {
    if (this.tab === 'shoes' ? !this.shoes : this.tab === 'hair' ? !this.hair : !this.outfit || !this.mix) return;
    const c = this.choice(), short = (c?.price ?? 0) - this.money;
    this.$('wardrobe-price').textContent = !c ? t('Sedang dipakai') : c.price ? formatRupiah(c.price) : t('Sudah punya');
    this.$('wardrobe-sale').hidden = this.tab !== 'set' || !c?.price || !VESTS.includes(this.outfit!);
    this.$('btn-wardrobe-buy').textContent = t(this.tab === 'hair' ? 'Potong' : c?.price ? 'Beli' : 'Pakai');
    this.$('wardrobe-note').textContent = c?.price && short > 0 ? t('Uangnya kurang {x}.', { x: formatRupiah(short) }) : '';
    (this.$('btn-wardrobe-buy') as HTMLButtonElement).disabled = !c || (c.price > 0 && short > 0);
  }

  private buy(): void {
    const c = this.choice();
    if (!c || c.price > Math.max(0, this.money)) return;
    const f = this.done;
    this.done = null;
    this.shut();
    f?.(c);
  }

  /** The popup has been closed, in whichever way. */
  closed(): void {
    const f = this.done;
    this.done = null;
    f?.(null);
  }
}
