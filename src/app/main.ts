import '../styles/global.css';
import '../styles/hud.css';
import '../styles/menus.css';
import { GameApp } from './GameApp';

document.getElementById('boot')?.remove();

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;

if (!canvas) {
  document.body.innerHTML = '<p style="color:#fff;padding:2rem">Layar game tidak ditemukan.</p>';
} else {
  try {
    new GameApp(canvas);
  } catch (err) {
    console.error('Gagal mulai game:', err);
    const errScreen = document.getElementById('screen-error');
    const errText = document.getElementById('error-text');
    if (errScreen && errText) {
      errText.textContent = 'Game gagal dibuka. Coba muat ulang halaman.';
      errScreen.classList.remove('hidden');
    }
  }
}
