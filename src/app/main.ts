import '../styles/global.css';
import '../styles/hud.css';
import '../styles/menus.css';
import '../styles/touch.css';
import '../styles/dialogs.css';
import '../styles/glass.css';
import { startLanguage, t } from '../i18n';
import { setupShell } from './AppShell';
import { TOUCH } from './device';
import { openWithSound } from '../ui/LoadingTitle';
import { windowReady } from './viewport';

startLanguage();
document.getElementById('boot')?.remove();
openWithSound();

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;

async function start(): Promise<void> {
  if (!canvas) {
    document.body.innerHTML = `<p style="color:#fff;padding:2rem">${t('Layar game tidak ditemukan.')}</p>`;
    return;
  }
  document.body.classList.toggle('touch', TOUCH);
  setupShell();
  await windowReady();
  try {
    const { GameApp } = await import('./GameApp');
    new GameApp(canvas);
  } catch (err) {
    console.error('Gagal mulai game:', err);
    const errScreen = document.getElementById('screen-error');
    const errText = document.getElementById('error-text');
    if (errScreen && errText) {
      errText.textContent = t('Game gagal dibuka. Coba muat ulang halaman.');
      errScreen.classList.remove('hidden');
    }
  }
}

void start();
