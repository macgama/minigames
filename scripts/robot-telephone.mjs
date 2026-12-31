// Joueur robot sur un vrai téléphone simulé : capteurs, micro et doigts. Partagé par test-capteurs-fete.mjs et film/film.mjs.
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';

/** Faux micro : 2 s de souffle, 0,7 s de silence. Renvoie le chemin du fichier son. */
export const breath = (VOL = 1) => { const R = 16000, n = Math.round(R * 2.7), b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(R, 24); b.writeUInt32LE(R * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); let v = 0; for (let i = 0; i < n; i++) { v = v * 0.9 + (Math.random() - 0.5) * (i < R * 2 ? 0.5 : 0.002) * VOL; b.writeInt16LE(Math.max(-32000, Math.min(32000, v * 32000)), 44 + i * 2); } const f = mkdtempSync(tmpdir() + '/souffle-') + '/souffle.wav'; writeFileSync(f, b); return f; };

/** Dans la page du téléphone : capteurs et doigts pilotés en lisant l'écran, comme un joueur. */
export function robot({ kind, skill }) {
  const ios = kind === 'ios', touch = kind === 'touch';
  Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 5 });
  if (ios) Object.defineProperty(navigator, 'userAgent', { get: () => 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X)' });
  if (touch) { const q = navigator.permissions.query.bind(navigator.permissions); navigator.permissions.query = (d) => (d.name === 'microphone' ? Promise.resolve({ state: 'denied' }) : q(d)); navigator.mediaDevices.getUserMedia = () => Promise.reject(new Error('refusé')); }
  const $ = (s) => document.querySelector('.fete-pad ' + s), txt = () => { const s = $('.big-msg')?.textContent || ''; return window.__fr?.(s) || s; }, // __fr : le texte français d'origine, quand on filme dans une autre langue
    now = () => performance.now(), miss = () => Math.random() > skill;
  let pose = { x: 0, y: 0.7, z: 0.71 }, shake = [0, 0, 0], spin = 0;
  const point = (type, x, y, id = 1) => { const z = $('.fc-zone'); if (!z) return; const r = z.getBoundingClientRect(); z.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: id, clientX: r.left + x, clientY: r.top + y })); };
  const size = () => { const z = $('.fc-zone'); return z ? [z.clientWidth, z.clientHeight] : [0, 0]; };
  const st = window.__st = {}; let game = '', tick = 0;
  const pulse = (v, ms) => { shake = v; setTimeout(() => { shake = [0, 0, 0]; }, ms); };
  const swipe = (dx, dy) => { const [w, h] = size(); point('pointerdown', w / 2, h / 2); for (let i = 1; i <= 5; i++) point('pointermove', w / 2 + (dx * i) / 5, h / 2 + (dy * i) / 5); point('pointerup', w / 2 + dx, h / 2 + dy); };
  const rub = (t) => { const [w, h] = size(); if (!st.rub) { st.rub = true; point('pointerdown', w / 2, h / 2); } point('pointermove', w / 2 + Math.sin(t / 40) * w * 0.4, h / 2 + Math.cos(t / 55) * h * 0.3); };
  const unrub = () => { if (st.rub) { st.rub = false; point('pointerup', 5, 5); } };
  const G = {
    bouteille(t) { shake = [Math.sin(t / 38) * 15, Math.cos(t / 47) * 13, 0]; },
    oeuf(t) { pose = { x: Math.sin(t / 520) * 0.05, y: Math.cos(t / 680) * 0.05, z: 1 }; },
    bougies(t) { $('.fc-zone ~ .fete-motion .btn')?.click(); if (touch || /n’entend pas/.test($('.fc-swap')?.textContent)) (t % 3000 < 2300 ? rub(t) : unrub()); }, // bouton du micro, ou doigt si le souffle ne fait rien
    bille(t) {
      const b = $('.ball'), s = $('.star'); if (!b || !s) return; const p = (e, k) => parseFloat(e.style[k]), dx = p(s, 'left') - p(b, 'left'), dy = (p(s, 'top') - p(b, 'top')) * 1.3, vx = p(b, 'left') - (st.lx ?? 50), vy = (p(b, 'top') - (st.ly ?? 50)) * 1.3; st.lx = p(b, 'left'); st.ly = p(b, 'top');
      st.t0 ||= t; if (t - st.t0 < 1500) return; const c = (v, m) => Math.max(-m, Math.min(m, v)), ax = c(dx * 0.012 - vx * 0.35, 0.35 * skill), ay = c(dy * 0.012 - vy * 0.35, 0.28 * skill);
      if (touch) { if (!st.d) { st.d = true; point('pointerdown', 150, 200); } point('pointermove', 150 + ax * 150, 200 + ay * 150); } else pose = { x: ax, y: 0.7 + ay, z: 0.6 };
    },
    crepe(t) {
      if (touch) { if (t - (st.at || 0) < 1900) { if (st.c && t > st.c) { st.c = 0; const [w, h] = size(); point('pointerdown', w / 2, h / 2); point('pointerup', w / 2, h / 2); } return; } st.at = t; swipe(0, -90); st.c = t + 1130 + (miss() ? 400 : 0); return; }
      pose = { x: t < (st.bad || 0) ? 0.7 : 0, y: 0.05, z: 1 }; if (t - (st.at || 0) < 1700) return; st.at = t; pulse([0, 0, 14], 110); if (miss()) st.bad = t + 1500;
    },
    verre() {
      const w = parseFloat($('.water')?.style.height) || 0, l = parseFloat($('.line')?.style.bottom), hot = !!($('.jet') && +$('.jet').style.opacity); if (st.l !== l) { st.l = l; st.stop = false; st.err = miss() ? 14 : 5; }
      if (w > l - st.err) st.stop = true; if (touch) { if (!st.stop && !st.d) { st.d = true; point('pointerdown', 50, 50); } if (st.stop && st.d) { st.d = false; point('pointerup', 50, 50); } } else pose = st.stop ? { x: 0, y: 0.9, z: 0.4 } : { x: 0.75, y: 0.5, z: 0.3 }; void hot;
    },
    maracas(t) {
      if (t - (st.at || 0) < 300) return; const b = [...document.querySelectorAll('.fc-lane .beat')].find((e) => Math.abs(parseFloat(e.style.transform.slice(11))) < 9 && e.style.visibility !== 'hidden'); if (!b) return; if (b.classList.contains('rest') && !miss()) return; st.at = t;
      if (touch) $('.fc-tap')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })); else pulse([13, 0, 4], 90);
    },
    degaine(t) {
      const s = txt(), aim = (d) => { if (touch) { if (d && !st.d) { st.d = true; point('pointerdown', 50, 50); } if (!d && st.d) { st.d = false; point('pointerup', 50, 50); } } else pose = d ? { x: 0, y: -0.95, z: 0.2 } : { x: 0, y: 0.5, z: 0.8 }; };
      if (/Vise le sol|En place|…/.test(s)) { aim(true); st.f = 0; } else if (/^(FEU !|FIRE!)$/.test(s) || (/!$/.test(s) && s === s.toUpperCase() && miss() && Math.random() < 0.02)) { st.f ||= t + 200 + (1 - skill) * 500; } if (st.f && t > st.f) aim(false);
    },
    statue(t) { const d = /DANSE|DANCE/.test(txt()); if (!d) st.k ??= miss(); else st.k = undefined; const go = d || st.k; if (touch) go ? rub(t) : unrub(); else { const a = ios && d && (st.r || 0) % 2 ? 0.9 : 6; shake = go ? [Math.sin(t / 60) * a, Math.cos(t / 80) * a, 0] : [0, 0, 0]; } if (d !== st.d) { st.d = d; if (!d) st.r = (st.r || 0) + 1; } }, // l'iPhone danse trop mollement une manche sur deux
    tournevis(t) {
      const c = parseFloat($('.cur')?.style.left) || 0, g = $('.good'); if (!g) return; const lim = parseFloat(g.style.left) + 1.5 + (st.err || 0); if (c < 5 && st.on === false) { st.on = true; st.err = miss() ? 30 : 0; } st.on ??= true; if (c > lim) st.on = false;
      if (touch) { if (!st.on) return; const [w, h] = size(); if (!st.d) { st.d = true; point('pointerdown', w / 2 + 80, h / 2); } st.a = (st.a || 0) + 0.2; point('pointermove', w / 2 + Math.cos(st.a) * 80, h / 2 + Math.sin(st.a) * 80); } else spin = st.on ? Math.sin(t / 90) * 520 : 0;
    },
    grattage(t) {
      if (t - (st.at || 0) < 1700) return; const b = [...document.querySelectorAll('.fc-picks button')]; if (!b.length || b.some((x) => x.className)) return; st.at = t; const want = $('.pic').textContent; if (window.__F) { const [w, h] = size(), T = now(); point('pointerdown', w * 0.15, h * 0.2); const z = setInterval(() => { const k = Math.min(1, (now() - T) / 850); point('pointermove', w * (0.5 + Math.sin(k * 22) * 0.36), h * (0.2 + k * 0.55)); if (k >= 1) { clearInterval(z); point('pointerup', w / 2, h * 0.75); } }, 16); } else for (let k = 0; k < (skill > 0.8 ? 1 : 3); k++) swipe(90, (k - 1) * 60);
      setTimeout(() => b.find((x) => (x.textContent === want) !== miss())?.click(), window.__F ? 1100 : 500);
    },
    doigts() { const d = [...document.querySelectorAll('.fc-dots .dot')]; if (tick % 12 || !d.length) return; const w = d.map((e, i) => (e.classList.contains('want') ? i : -1)).filter((i) => i >= 0), k = w.join(); if (st.k === k) return; if (st.k != null && skill < 0.8 && Math.random() > 0.15) return; (st.ids || []).forEach((i) => point('pointerup', 0, 0, 10 + i)); st.k = k; st.ids = w; w.forEach((i) => point('pointerdown', d[i].offsetLeft + 20, d[i].offsetTop + 20, 10 + i)); },
    pincer() { const goal = window.__goal, b = $('.fc-ball'); if (!goal || !b || !/Refais|Make/.test(txt())) { st.d = 0; return; } const s = parseFloat(b.style.getPropertyValue('--s')), h = size()[1], want = goal + (1 - skill) * 30; if (!st.d) { st.d = 160; point('pointerdown', 100, 180, 1); point('pointerdown', 260, 180, 2); return; } st.d += Math.max(-6, Math.min(6, ((want - s) / 100) * h)); point('pointermove', 100 + st.d, 180, 2); },
    fantome(t) { st.t0 ||= t; if (t - st.t0 < 1200) return; const q = window.__ghost || [0, 0], wob = (1 - skill) * 0.3, a = q[0] * 0.41 + Math.sin(t / 300) * (0.03 + wob), b = -q[1] * 0.42 + Math.cos(t / 260) * (0.03 + wob); if (touch) { const [w, h] = size(); if (!st.d) { st.d = true; point('pointerdown', w / 2, h / 2); } point('pointermove', w / 2 + (a / 0.41 / 2.2) * w, h / 2 - (b / 0.42 / 2.2) * h); } else { const p = 0.78 + b; pose = { x: a, y: Math.sin(p) * Math.sqrt(1 - a * a), z: Math.cos(p) * Math.sqrt(1 - a * a) }; } },
    ordres(t) {
      const s = txt(); if (s === st.s) return; st.s = s; pose = { x: 0, y: 0.7, z: 0.7 }; const bad = miss();
      setTimeout(() => { if (/STATUE|BOUGE|TOUCHE À RIEN/.test(s)) { if (bad) touch ? swipe(80, 0) : pulse([9, 9, 0], 400); return; } if (bad) return; if (/TAPE/.test(s)) { point('pointerdown', 50, 50); point('pointerup', 50, 50); } else if (touch) { if (/FROTTE/.test(s)) { const [w, h] = size(); point('pointerdown', w / 2, h / 2); for (let i = 0; i < 12; i++) point('pointermove', w / 2 + (i % 2 ? 60 : -60), h / 2); point('pointerup', w / 2, h / 2); } else swipe(...(/GAUCHE/.test(s) ? [-90, 0] : /DROITE/.test(s) ? [90, 0] : /BAS/.test(s) ? [0, 90] : [0, -90])); } else if (/SECOUE/.test(s)) pulse([16, 8, 0], 300); else pose = /GAUCHE/.test(s) ? { x: -0.85, y: 0.3, z: 0.4 } : /DROITE/.test(s) ? { x: 0.85, y: 0.3, z: 0.4 } : /FACE/.test(s) ? { x: 0, y: 0.1, z: -0.98 } : { x: 0, y: -0.9, z: 0.3 }; }, 350);
    },
    bebe(t) { const T = skill > 0.8 ? 1850 : 1250, x = Math.sin((t / T) * 6.28) * 0.35; if (touch) { const [w] = size(); if (!st.d) { st.d = true; point('pointerdown', w / 2, 100); } point('pointermove', w / 2 + x * 400, 100); } else pose = { x, y: 0.65, z: 0.65 }; },
    escargot(t) { const [w, h] = size(); if (!st.d) { st.d = t; point('pointerdown', w / 2, h - 60); return; } if (tick % 6) return; const e = (t - st.d) / 1000 - 3.4; if (e < 0) return; st.y = (st.y || 0) + (skill > 0.8 ? 0.75 : 1.8); if (skill < 0.7 && e > 18) return; point('pointermove', w / 2, h - 60 - st.y); },
  };
  window.__play = (g) => { game = g; };
  window.__pose = () => ({ pose, shake, spin });
  setInterval(() => {
    tick++; const t = now(); if (game && document.querySelector('.fete-pad')?.dataset.phase === 'mini' && (!touch || game === 'maracas' || $('.fc-zone'))) G[game]?.(t);
    if (touch) return; const s = ios ? -1 : 1, e = new DeviceMotionEvent('devicemotion', { accelerationIncludingGravity: { x: s * (-pose.x * 9.8 + shake[0]), y: s * (pose.y * 9.8 + shake[1]), z: s * (pose.z * 9.8 + shake[2]) }, rotationRate: { alpha: 0, beta: 0, gamma: spin }, interval: 16 }); window.dispatchEvent(e);
  }, 16);
}
