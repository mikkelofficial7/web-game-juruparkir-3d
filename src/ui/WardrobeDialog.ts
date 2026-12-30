// Buying clothes in a clothes shop: every outfit but the one worn, chosen like the vests on the start screen.

import { TOUCH } from '../app/device';
import { type Outfit, outfitById, shopOutfits, VESTS } from '../game/Character';
import { formatRupiah } from '../game/utils';
import { t } from '../i18n';
import { OutfitPager } from './OutfitPager';

export class WardrobeDialog {
  private $ = (id: string) => document.getElementById(id)!;
  private pager: OutfitPager | null = null;
  private chosen: Outfit | null = null;
  private has: readonly string[] = [];
  private money = 0;
  private done: ((outfit: Outfit | null) => void) | null = null;

  /** `shut` hides the popup, after which `closed` is called. */
  constructor(private shut: () => void) {
    this.$('btn-wardrobe-buy').addEventListener('click', () => this.buy());
    this.$('btn-wardrobe-close').addEventListener('click', this.shut);
    this.$('wardrobe-outfits').addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || e.target instanceof HTMLButtonElement) return;
      e.preventDefault();
      this.buy();
    });
  }

  /** `done` gets the outfit to put on, paid for unless they have it already, or null. */
  open(worn: string, has: readonly string[], money: number, done: (outfit: Outfit | null) => void): void {
    this.done = done;
    this.has = has;
    this.money = money;
    this.$('wardrobe-money').textContent = formatRupiah(money);
    this.pager ??= new OutfitPager(this.$('wardrobe-outfits'), (id) => this.show(outfitById(id)));
    this.pager.show(shopOutfits(worn));
    if (!TOUCH) this.pager.focus();
  }

  private show(o: Outfit): void {
    this.chosen = o;
    const own = this.has.includes(o.id), short = this.short(o);
    this.$('wardrobe-price').textContent = own ? t('Sudah punya') : formatRupiah(o.price);
    this.$('wardrobe-sale').hidden = own || !VESTS.includes(o);
    this.$('btn-wardrobe-buy').textContent = t(own ? 'Pakai' : 'Beli');
    this.$('wardrobe-note').textContent = short > 0 ? t('Uangnya kurang {x}.', { x: formatRupiah(short) }) : '';
    (this.$('btn-wardrobe-buy') as HTMLButtonElement).disabled = short > 0;
  }

  /** How much money is missing for it; what they have costs nothing. */
  private short(o: Outfit): number {
    return this.has.includes(o.id) ? 0 : o.price - this.money;
  }

  private buy(): void {
    if (!this.chosen || this.short(this.chosen) > 0) return;
    const f = this.done;
    this.done = null;
    this.shut();
    f?.(this.chosen);
  }

  /** The popup has been closed, in whichever way. */
  closed(): void {
    const f = this.done;
    this.done = null;
    f?.(null);
  }
}
