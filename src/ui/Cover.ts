// The four-second game cover (public/cover.gif). It plays on the first load of
// a tab and after a location is chosen, nowhere else: a refresh during a shift,
// going back to the menu or starting again never show it.

const SECONDS = 4;
/** On a slow line the game does not wait longer than this for the picture. */
const PATIENCE = 5000;

export class Cover {
  private box = document.getElementById('cover')!;
  private img = document.getElementById('cover-img') as HTMLImageElement;
  private note = document.getElementById('cover-note')!;
  private file: Promise<Blob> | null = null;
  private url = '';
  private end: (() => void) | null = null;

  constructor() {
    const skip = () => this.end?.();
    this.box.addEventListener('click', skip);
    window.addEventListener('keydown', (e) => {
      if (!this.end || !['Escape', 'Enter', 'Space'].includes(e.code)) return;
      e.preventDefault();
      e.stopPropagation();
      skip();
    }, true);
  }

  /** The cover the page itself put up (see index.html), if it did. */
  async first(): Promise<void> {
    if (this.box.classList.contains('hidden')) return;
    await this.run(this.shown());
  }

  /** From the first frame again, over the loading of a location. */
  async replay(): Promise<void> {
    this.setNote('');
    this.box.classList.remove('hidden');
    this.img.removeAttribute('src');
    // A new address each time, or the browser goes on from the middle.
    this.file ??= fetch('./cover.gif').then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))));
    await this.run(
      this.file.then((b) => {
        if (this.url) URL.revokeObjectURL(this.url);
        this.url = URL.createObjectURL(b);
        this.img.src = this.url;
        return this.shown();
      }).catch(() => {
        this.file = null;
        this.end?.();
      }),
    );
  }

  setNote(text: string): void {
    this.note.textContent = text;
  }

  hide(): void {
    this.box.classList.add('hidden');
    this.img.removeAttribute('src');
  }

  private shown(): Promise<void> {
    if (this.img.complete && this.img.naturalWidth) return Promise.resolve();
    return new Promise((ok) => {
      this.img.addEventListener('load', () => ok(), { once: true });
      this.img.addEventListener('error', () => (this.end?.(), ok()), { once: true });
    });
  }

  /** Settles four seconds after the picture appears, or as soon as it is skipped. */
  private run(visible: Promise<void>): Promise<void> {
    return new Promise((done) => {
      let timer = window.setTimeout(() => this.end?.(), PATIENCE);
      this.end = () => {
        clearTimeout(timer);
        this.end = null;
        done();
      };
      const mine = this.end;
      void visible.then(() => {
        if (this.end !== mine) return;
        clearTimeout(timer);
        timer = window.setTimeout(mine, SECONDS * 1000);
      });
    });
  }
}
