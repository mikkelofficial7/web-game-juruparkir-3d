// The popup for cheat codes (Ctrl+Shift+C while playing): type one, Enter, and it works.

export class CheatDialog {
  private $ = (id: string) => document.getElementById(id)!;
  private code = this.$('cheat-code') as HTMLInputElement;
  private use: ((code: string) => boolean) | null = null;
  private done: (() => void) | null = null;

  /** `shut` hides the popup, after which `closed` is called. */
  constructor(private shut: () => void) {
    this.$('btn-cheat-ok').addEventListener('click', () => this.enter());
    this.$('btn-cheat-close').addEventListener('click', this.shut);
    this.code.addEventListener('input', () => (this.$('cheat-error').hidden = true));
    this.code.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.repeat) this.enter();
      else if (e.key === 'Escape') this.shut(); // the game does not hear keys typed in a field
    });
  }

  /** `use` tells whether the code is a real one; `done` is called once the popup is gone. */
  open(use: (code: string) => boolean, done: () => void): void {
    this.use = use;
    this.done = done;
    this.code.value = '';
    this.$('cheat-error').hidden = true;
    this.code.focus();
  }

  /** The popup has been closed, in whichever way. */
  closed(): void {
    const f = this.done;
    this.use = this.done = null;
    this.code.blur(); // or the keys would still go to the field
    f?.();
  }

  private enter(): void {
    if (this.use?.(this.code.value.trim().toUpperCase())) return this.shut();
    this.$('cheat-error').hidden = false;
    this.code.select();
  }
}
