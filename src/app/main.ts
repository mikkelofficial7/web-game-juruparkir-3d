import '../styles/global.css';
import '../styles/hud.css';
import '../styles/menus.css';
import { GameApp } from './GameApp';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;

if (!canvas) {
  document.body.innerHTML = '<p style="color:#fff;padding:2rem">Canvas tidak ditemukan.</p>';
} else {
  try {
    new GameApp(canvas);
  } catch (err) {
    console.error('Gagal memulai game:', err);
    const errScreen = document.getElementById('screen-error');
    const errText = document.getElementById('error-text');
    if (errScreen && errText) {
      errText.textContent = 'Terjadi kesalahan saat memulai game. Muat ulang halaman.';
      errScreen.classList.remove('hidden');
    }
  }
}
