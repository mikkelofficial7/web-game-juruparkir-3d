// An exported saved game (.pkr): encrypted with AES-256-GCM, so it cannot be read, and any change to it is noticed.
// Layout: 'PKR1', salt (16 bytes), nonce (12), then the encrypted text with its 16-byte tag. Every file has a key of its
// own, made with HKDF-SHA-256 from GAME_KEY and the random salt; the 32 bytes in front are authenticated too.
//
// The game opens these files by itself, without a password or a server, so GAME_KEY has to be part of the game. It keeps
// players from reading or editing a save, not somebody who takes the game's own code apart.

/** Changing this makes every file exported before unreadable. */
const GAME_KEY = 'l/SjZj+8F639xfYLUehJLjpYhxOwp4WzX9EOl5aVLKU=';
const MAGIC = [0x50, 0x4b, 0x52, 0x31];
const SALT = 16, NONCE = 12, HEAD = MAGIC.length + SALT + NONCE, TAG = 16;

/** Browsers only encrypt on https and localhost. */
export const canSeal = (): boolean => !!globalThis.crypto?.subtle;

async function keyFor(salt: Uint8Array, use: 'encrypt' | 'decrypt'): Promise<CryptoKey> {
  const raw = Uint8Array.from(atob(GAME_KEY), (c) => c.charCodeAt(0));
  const base = await crypto.subtle.importKey('raw', raw, 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt, info: new TextEncoder().encode('dua-ribu-bang save') }, base, { name: 'AES-GCM', length: 256 }, false, [use]);
}

const cipher = (head: Uint8Array): AesGcmParams => ({ name: 'AES-GCM', iv: head.slice(HEAD - NONCE), additionalData: head, tagLength: TAG * 8 });
const saltOf = (head: Uint8Array): Uint8Array => head.slice(MAGIC.length, MAGIC.length + SALT);

export async function sealSave(text: string): Promise<Uint8Array> {
  const head = crypto.getRandomValues(new Uint8Array(HEAD));
  head.set(MAGIC);
  const body = await crypto.subtle.encrypt(cipher(head), await keyFor(saltOf(head), 'encrypt'), new TextEncoder().encode(text));
  const out = new Uint8Array(HEAD + body.byteLength);
  out.set(head);
  out.set(new Uint8Array(body), HEAD);
  return out;
}

/** The text again, or null when it is not such a file or anything in it was changed. */
export async function openSave(file: Uint8Array): Promise<string | null> {
  if (file.length < HEAD + TAG || MAGIC.some((b, i) => file[i] !== b)) return null;
  const head = file.slice(0, HEAD);
  try {
    return new TextDecoder().decode(await crypto.subtle.decrypt(cipher(head), await keyFor(saltOf(head), 'decrypt'), file.slice(HEAD)));
  } catch {
    return null;
  }
}
