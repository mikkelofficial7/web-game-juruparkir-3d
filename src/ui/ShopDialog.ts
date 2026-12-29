// The shelf of a minimarket or warung: a grid of goods. Each tap puts one more in the
// basket, the total runs along, and Bayar pays for all of it at once.

import { TOUCH } from '../app/device';
import { t } from '../i18n';
import { type Basket, basketCount, basketTotal, MOST, SHOP_GOODS, type ShopGood } from '../game/ShopGoods';
import { formatRupiah } from '../game/utils';

const SHAPES: Record<ShopGood['pack'][0], { body: string; extra: string; text: [y: number, wide: number] }> = {
  pouch: { body: 'M10 8 13 5 16 8 19 5 22 8 25 5 28 8 31 5 34 8 37 5 40 8 43 5 46 8 49 5 52 8 54 8 52 32 54 56 10 56 12 32Z', extra: '<path d="M11 14H53M11 50H53" stroke="#fff" stroke-opacity=".35" stroke-width="1.500"/>', text: [33, 37] },
  bar: { body: 'M4 20 7 22 4 25 7 28 4 31 7 34 4 37 7 40 4 43 60 43 57 40 60 37 57 34 60 31 57 28 60 25 57 22 60 20Z', extra: '<path d="M10 23H54" stroke="#fff" stroke-opacity=".35" stroke-width="2"/>', text: [33, 45] },
  bottle: { body: 'M27 11H37V17C37 21 43 22 43 28V55a3 3 0 0 1-3 3H24a3 3 0 0 1-3-3V28C21 22 27 21 27 17Z', extra: '<rect x="26" y="5" width="12" height="6" rx="1.500" fill="#f2f4f7"/><path d="M25 29V54" stroke="#fff" stroke-opacity=".4" stroke-width="2" stroke-linecap="round"/>', text: [41, 20] },
  carton: { body: 'M17 12H47V58H17Z', extra: '<path d="M17 12 22 6H52L47 12ZM47 12 52 6V52L47 58Z" fill="#fff" fill-opacity=".55"/><path d="M40 9 44-1" stroke="#f2f4f7" stroke-width="2.500"/>', text: [36, 27] },
  cup: { body: 'M15 22H49L45 58H19Z', extra: '<path d="M13 17H51V22H13Z" fill="#f2f4f7"/><path d="M26 13c-3-4 3-5 0-9M37 13c-3-4 3-5 0-9" fill="none" stroke="#fff" stroke-opacity=".65" stroke-width="2" stroke-linecap="round"/>', text: [41, 26] },
  box: { body: 'M17 8H47V58H17Z', extra: '<path d="M17 22H47" stroke="#000" stroke-opacity=".35"/><path d="M17 8H47V13H17Z" fill="#fff" fill-opacity=".3"/><path d="M47 8 51 6V55L47 58Z" fill="#000" fill-opacity=".45"/>', text: [39, 27] },
};

/** The pack as on the shelf; on a narrow one each word has its own line. */
function picture([shape, name, back, ink]: ShopGood['pack']): string {
  const s = SHAPES[shape], [y, wide] = s.text, lines = wide < 35 ? name.split(' ') : [name];
  const size = Math.min(13, (wide / Math.max(...lines.map((l) => l.length))) * 1.7);
  const text = lines.map((l, i) => `<text x="32" y="${(y + (i - (lines.length - 1) / 2) * size * 1.05).toFixed(1)}">${l}</text>`).join('');
  return `<svg viewBox="0 0 64 62" aria-hidden="true"><path d="${s.body}" fill="${back}" stroke="#0b0d10" stroke-opacity=".45"/>${s.extra}<g text-anchor="middle" dominant-baseline="middle" font-family="Arial, sans-serif" font-style="italic" font-weight="900" font-size="${size.toFixed(1)}" fill="${ink}">${text}</g></svg>`;
}

export class ShopDialog {
  private $ = (id: string) => document.getElementById(id)!;
  private basket: Basket = [];
  private money = 0;
  private done: ((b: Basket | null) => void) | null = null;
  private items: Array<{ box: HTMLElement; add: HTMLButtonElement; less: HTMLButtonElement; count: HTMLElement }> = [];

  /** `shut` hides the popup, after which `closed` is called. */
  constructor(private shut: () => void) {
    this.$('btn-shop-pay').addEventListener('click', () => {
      if (!this.payable) return;
      const f = this.done;
      this.done = null;
      this.shut();
      f?.(this.basket);
    });
    this.$('btn-shop-close').addEventListener('click', this.shut);
  }

  /** `done` gets the basket when it is to be paid, or null when nothing is bought. */
  open(title: string, money: number, done: (b: Basket | null) => void): void {
    this.basket = SHOP_GOODS.map(() => 0);
    this.money = money;
    this.done = done;
    this.$('shop-title').textContent = title;
    this.items = SHOP_GOODS.map((g, i) => {
      const box = document.createElement('div');
      box.className = 'shop-item';
      const add = document.createElement('button');
      add.type = 'button';
      add.className = 'shop-add';
      add.innerHTML = picture(g.pack);
      const name = document.createElement('strong'), price = document.createElement('small');
      name.textContent = t(g.name);
      price.textContent = formatRupiah(g.price);
      add.append(name, price);
      const less = document.createElement('button');
      less.type = 'button';
      less.className = 'shop-less';
      less.textContent = '−';
      less.setAttribute('aria-label', `${t('Kurangi')}: ${t(g.name)}`);
      const count = document.createElement('b');
      count.className = 'shop-count';
      box.append(add, less, count);
      add.addEventListener('click', () => this.put(i, 1));
      less.addEventListener('click', () => {
        this.put(i, -1);
        if (!this.basket[i]) add.focus(); // the button itself has gone
      });
      return { box, add, less, count };
    });
    this.$('shop-goods').replaceChildren(...this.items.map((o) => o.box));
    this.$('shop-money').textContent = formatRupiah(money);
    this.show();
    this.$('shop-goods').scrollTop = 0;
    if (!TOUCH) this.items[0].add.focus({ preventScroll: true });
  }

  /** The popup has been closed, in whichever way. */
  closed(): void {
    const f = this.done;
    this.done = null;
    f?.(null);
  }

  private get payable(): boolean {
    const total = basketTotal(this.basket);
    return total > 0 && total <= this.money;
  }

  private put(i: number, by: number): void {
    this.basket[i] = Math.max(0, Math.min(MOST, this.basket[i] + by));
    this.show();
  }

  private show(): void {
    this.items.forEach(({ box, add, less, count }, i) => {
      const n = this.basket[i];
      box.classList.toggle('picked', n > 0);
      less.hidden = count.hidden = !n;
      count.textContent = `×${n}`;
      add.setAttribute('aria-label', `${t(SHOP_GOODS[i].name)}, ${formatRupiah(SHOP_GOODS[i].price)}${n ? `, ×${n}` : ''}`);
    });
    const total = basketTotal(this.basket), short = total - this.money;
    this.$('shop-total').textContent = formatRupiah(total);
    this.$('shop-note').textContent = short > 0 ? t('Uangnya kurang {x}.', { x: formatRupiah(short) }) : basketCount(this.basket) ? t('{n} barang', { n: basketCount(this.basket) }) : t('Pilih barangnya, boleh lebih dari satu.');
    this.$('shop-note').classList.toggle('short', short > 0);
    (this.$('btn-shop-pay') as HTMLButtonElement).disabled = !this.payable;
  }
}
