// The saved game as an encrypted file of the player's own (.pkr, see SaveFile): a download, or on a phone the share sheet where it takes files.

import { toast } from '../app/AppShell';
import { TOUCH } from '../app/device';
import { canSeal, sealSave } from '../game/SaveFile';
import { SaveManager } from '../game/SaveManager';
import { t } from '../i18n';

/** False when there was nothing to export, or the player closed the share sheet. */
export async function exportSave(): Promise<boolean> {
  const text = SaveManager.exportPlayer();
  if (!text) return false;
  if (!canSeal()) {
    toast(t('Ekspor dan unggah data cuma bisa lewat alamat https.'));
    return false;
  }
  const d = new Date(), two = (n: number) => String(n).padStart(2, '0');
  const stamp = `${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}`;
  const file = new File([await sealSave(text)], `Dua-ribu-bang-${stamp}.pkr`, { type: 'application/octet-stream' });
  if (TOUCH && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return false;
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000); // some browsers fetch it only after a while
  return true;
}
