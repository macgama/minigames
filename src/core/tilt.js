/** Inclinaison gauche-droite du téléphone, mesurée par rapport à la position tenue au moment où on l'active. */
import { h } from './dom.js';
import { clamp } from './canvas.js';

const rad = Math.PI / 180;
/** Degrés d'inclinaison vers la droite de l'écran. Reste stable téléphone à plat, debout ou à l'horizontale (gamma seul s'emballe quand le téléphone est droit). */
export function roll(e, angle = screen.orientation?.angle ?? 0) {
  const b = (e.beta || 0) * rad, c = (e.gamma || 0) * rad;
  const down = angle === 90 ? Math.sin(b) : angle === 270 ? -Math.sin(b) : angle === 180 ? -Math.cos(b) * Math.sin(c) : Math.cos(b) * Math.sin(c);
  return Math.asin(clamp(down, -1, 1)) / rad;
}

/**
 * Bouton « Activer l'inclinaison ». Rien n'est lu avant ce choix : un téléphone tenu un peu penché ne dévie donc jamais le jeu.
 * onTilt reçoit une valeur de -1 (gauche) à 1 (droite) ; `range` = degrés pour l'inclinaison maximale. Retoucher le bouton redéfinit la position neutre.
 */
export function tiltButton(ctx, onTilt, { range = 25, dead = 3 } = {}) {
  if (!('DeviceOrientationEvent' in window) || !matchMedia('(pointer: coarse)').matches) return h('span');
  let zero = null, on = false, turn = null;
  const btn = h('button.btn.btn-sm', { style: { pointerEvents: 'auto', color: '#fff', background: '#1b1450' }, onclick: async () => {
    zero = null;
    if (on) return;
    try {
      if (typeof DeviceOrientationEvent.requestPermission === 'function' && (await DeviceOrientationEvent.requestPermission()) !== 'granted') return;
      if (!ctx.alive || on) return;
      on = true;
      ctx.on(window, 'deviceorientation', (e) => {
        if (e.gamma == null) return;
        const angle = screen.orientation?.angle ?? 0;
        if (angle !== turn) { turn = angle; zero = null; } // écran tourné : nouvelle position neutre
        const r = roll(e, angle); zero ??= r;
        const d = r - zero;
        onTilt(Math.abs(d) < dead ? 0 : clamp((d - Math.sign(d) * dead) / (range - dead), -1, 1));
      });
      btn.textContent = '📱 Inclinaison active';
    } catch { btn.textContent = 'Indisponible'; }
  } }, '📱 Activer l’inclinaison');
  return btn;
}
