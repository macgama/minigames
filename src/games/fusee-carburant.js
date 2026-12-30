import { h } from '../core/dom.js';
import { createCanvas, loop } from '../core/canvas.js';
import { sfx, vibrate, tone } from '../core/sfx.js';
import { makeRng, todayKey } from '../core/rng.js';

const WW = 300, WH = 420;
const PUSH = 10, SIDE = 9, VMAX = 24; // poussée nette vers le haut (gravité déjà compensée), poussée de côté, vitesse de chute maximale
const SAFE = 10, SLIDE = 7; // vitesses acceptées à l'atterrissage, vers le bas et de côté
const ROAM = 45; // course d'une plateforme mobile, de chaque côté
const BAR = 104; // hauteur des boutons sous le terrain
const MISSIONS = [
  { name: 'La Lune', g: 1.62, fuel: 6, pad: 70, rough: 30, sky: ['#05060f', '#1b1f3a'], ground: '#9a9aa6' },
  { name: 'Mars', g: 3.7, fuel: 8, pad: 60, rough: 50, sky: ['#2a0f0a', '#a8502c'], ground: '#b5532b', wind: 1.2 },
  { name: 'Mercure', g: 3.7, fuel: 7, pad: 50, rough: 70, sky: ['#08070a', '#3b3030'], ground: '#7d6e66' },
  { name: 'Titan', g: 1.35, fuel: 6, pad: 46, rough: 60, sky: ['#3a2a05', '#c79a3c'], ground: '#7a5a22', wind: 2.5 },
  { name: 'La Terre', g: 9.8, fuel: 13, pad: 50, rough: 45, sky: ['#2a6fdb', '#8ec5ff'], ground: '#3f7a4a', wind: 1.5 },
  { name: 'Io (Jupiter)', g: 1.8, fuel: 7, pad: 48, rough: 80, sky: ['#120a00', '#5a3a10'], ground: '#d9c24a', move: 10 },
];

export default {
  start(ctx) {
    const mode = ctx.mode || 'missions';
    const R = mode === 'jour' ? makeRng('fusee-' + todayKey()) : ctx.rng;
    const view = createCanvas(ctx.stage, { onResize: () => {} }); ctx.onCleanup(view.destroy);
    const { g } = view;
    const held = { left: false, right: false, fire: false };
    const ctl = (key, text, aria, style = {}) => h('button.btn', { 'aria-label': aria, style: { height: '76px', fontSize: '26px', fontWeight: 900, touchAction: 'none', userSelect: 'none', padding: '0 6px', ...style }, onpointerdown: (e) => { e.preventDefault(); held[key] = true; }, onpointerup: () => (held[key] = false), onpointerleave: () => (held[key] = false), onpointercancel: () => (held[key] = false) }, text);
    const fire = ctl('fire', '🔥 Freiner', 'Freiner', { flex: 1, fontSize: '20px', color: '#fff', background: '#d9480f' });
    const bar = h('div', { style: { position: 'absolute', left: '12px', right: '12px', bottom: '14px', maxWidth: '560px', margin: '0 auto', display: 'flex', gap: '10px', zIndex: 3 } }, ctl('left', '◀', 'Aller à gauche', { width: '78px' }), ctl('right', '▶', 'Aller à droite', { width: '78px' }), fire);
    const label = h('div', { style: { position: 'absolute', top: '8px', left: 0, right: 0, textAlign: 'center', zIndex: 3, pointerEvents: 'none', fontWeight: 800 } });
    const next = h('button.btn.btn-primary.btn-lg', { style: { position: 'absolute', bottom: '18px', left: '50%', transform: 'translateX(-50%)', zIndex: 3, display: 'none' } });
    ctx.stage.append(label, bar, next);
    let mi = 0, tries = 0, M, ship, terrain, pad, phase = 'fly', total = 0, ok = 0, plume = false, eco = false, finger = null, thrusting = false, parts = [], t = 0, msg = '', windNow = 0;
    const geo = () => { const s = Math.min(view.w / WW, (view.h - 60 - BAR) / WH); return { s, ox: (view.w - WW * s) / 2, oy: 50 + (view.h - 60 - BAR - WH * s) / 2 }; };
    const toW = (p) => { const { s, ox, oy } = geo(); return { x: (p.x - ox) / s, y: WH - (p.y - oy) / s }; };
    const groundAt = (x) => { if (x >= pad.x && x <= pad.x + pad.w) return pad.y; const i = Math.max(0, Math.min(terrain.length - 2, Math.floor(x / 10))); const k = (x - i * 10) / 10; return terrain[i] + (terrain[i + 1] - terrain[i]) * k; };
    let start;
    const launch = () => {
      pad.x = start.padX; if (M.move) pad.vx = M.move;
      ship = { x: start.x, y: WH - 30, vx: 0, vy: 0, a: 0, fuel: M.fuel };
      held.left = held.right = held.fire = false; thrusting = false; finger = null;
      phase = 'fly'; next.style.display = 'none'; bar.style.display = 'flex'; parts = []; msg = '';
    };
    const setup = () => {
      M = MISSIONS[mi];
      const pw = M.pad, px = R.float(30, WW - 30 - pw), py = R.float(30, 80);
      terrain = Array.from({ length: WW / 10 + 1 }, (_, i) => { const x = i * 10; return Math.max(8, py + R.float(-1, 1) * M.rough * 0.5 + Math.sin(x / 37 + R.float(0, 6)) * M.rough * 0.6 + (Math.abs(x - (px + pw / 2)) / WW) * M.rough * 1.2); });
      // Pas de falaise au ras de la plateforme : le terrain ne s'élève qu'en s'éloignant (et reste bas sur tout le trajet d'une plateforme mobile)
      const reach = 14 + (M.move ? ROAM : 0);
      terrain = terrain.map((y, i) => Math.min(y, py + Math.max(0, Math.max(px - i * 10, i * 10 - (px + pw)) - reach) * 0.8));
      pad = { x: px, w: pw, y: py, vx: M.move ? M.move : 0 };
      start = { x: R.float(60, WW - 60), padX: px }; tries = 0; launch();
      label.replaceChildren(h('div.faint', { style: { fontSize: '12px', letterSpacing: '.1em' } }, `MISSION ${mi + 1}/6 · GRAVITÉ ${M.g.toString().replace('.', ',')} m/s²`), h('div', { style: { fontSize: '20px' } }, `🚀 ${M.name}${M.wind ? ' · 🌬️ vent' : ''}${M.move ? ' · plateforme mobile' : ''}`));
      ctx.hud({ pts: `${total} pts` });
    };
    ctx.on(view.canvas, 'pointerdown', (e) => { e.preventDefault(); finger = toW(view.pos(e)); thrusting = true; view.canvas.setPointerCapture?.(e.pointerId); });
    ctx.on(view.canvas, 'pointermove', (e) => { if (thrusting) finger = toW(view.pos(e)); });
    const up = () => { thrusting = false; finger = null; }; ctx.on(view.canvas, 'pointerup', up); ctx.on(view.canvas, 'pointercancel', up);
    const keys = {}; ctx.on(window, 'keydown', (e) => { keys[e.key] = true; if (e.key === ' ' || e.key.startsWith('Arrow')) e.preventDefault(); }); ctx.on(window, 'keyup', (e) => (keys[e.key] = false));

    const step = (dt) => {
      t += dt;
      if (pad.vx) { pad.x += pad.vx * dt; if ((pad.x < Math.max(10, start.padX - ROAM) && pad.vx < 0) || (pad.x > Math.min(WW - 10 - pad.w, start.padX + ROAM) && pad.vx > 0)) pad.vx *= -1; }
      if (phase !== 'fly') return;
      const on = (held.fire || thrusting || keys[' '] || keys.ArrowUp) && ship.fuel > 0;
      // Déplacement de côté : boutons, flèches, ou doigt posé nettement à côté de la fusée
      let side = (held.right || keys.ArrowRight ? 1 : 0) - (held.left || keys.ArrowLeft ? 1 : 0);
      if (!side && finger && Math.abs(finger.x - ship.x) > 30) side = Math.max(-1, Math.min(1, (finger.x - ship.x) / 90));
      ship.a += (side * 0.25 - ship.a) * Math.min(1, dt * 6);
      windNow = M.wind ? Math.sin(t * 0.7) * M.wind + Math.sin(t * 2.3) * M.wind * 0.4 : 0;
      ship.vx += (windNow + side * SIDE) * dt; ship.vy = Math.max(-VMAX, ship.vy - M.g * dt);
      if (!side) ship.vx *= Math.exp(-0.9 * dt); // sans appui, la fusée se stabilise toute seule
      if (on) { ship.vy = Math.min(16, ship.vy + (M.g + PUSH) * dt); ship.fuel = Math.max(0, ship.fuel - dt); if (R.float(0, 1) < 0.9) parts.push({ x: ship.x - Math.sin(ship.a) * 14, y: ship.y - Math.cos(ship.a) * 14, vx: -Math.sin(ship.a) * 40 + R.float(-10, 10), vy: -Math.cos(ship.a) * 40 + R.float(-10, 10), life: 0.5 }); if (Math.floor(t * 20) % 3 === 0) tone(70 + R.float(0, 30), 0.05, { type: 'sawtooth', vol: 0.03 }); }
      ship.x += ship.vx * dt; ship.y += ship.vy * dt;
      if (ship.x < 8) { ship.x = 8; ship.vx = Math.abs(ship.vx) * 0.3; } if (ship.x > WW - 8) { ship.x = WW - 8; ship.vx = -Math.abs(ship.vx) * 0.3; }
      if (ship.y > WH + 40) ship.vy = Math.min(ship.vy, 0);
      for (const p of parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; } parts = parts.filter((p) => p.life > 0);
      const feet = ship.y - 12;
      if (feet <= groundAt(ship.x - 7) || feet <= groundAt(ship.x + 7) || feet <= groundAt(ship.x)) land();
      ctx.hud({ pts: `${total} pts`, fuel: `⛽ ${Math.round((ship.fuel / M.fuel) * 100)} %` });
    };
    const land = () => {
      const onPad = ship.x - 6 >= pad.x && ship.x + 6 <= pad.x + pad.w;
      const vy = -ship.vy, vx = Math.abs(ship.vx - pad.vx * (onPad ? 1 : 0));
      const good = onPad && vy < SAFE && (M.move || vx < SLIDE); // plateforme mobile : elle attrape la fusée
      phase = 'done'; bar.style.display = 'none'; ship.y = groundAt(ship.x) + 12;
      if (good) {
        const fuelK = ship.fuel / M.fuel, soft = Math.max(0, (SAFE - vy) / SAFE);
        const p = Math.round((300 + fuelK * 400 + soft * 200) / (tries ? 2 : 1)); total += p; ok++;
        if (vy < 0.5) plume = true; if (fuelK > 0.6) eco = true;
        ship.vx = ship.vy = 0; sfx.win(); ctx.flash('rgba(61,220,151,.3)'); vibrate([20, 40, 20]);
        msg = `✅ Posé à ${vy.toFixed(1).replace('.', ',')} m/s · +${p}`;
      } else {
        sfx.bad(); ctx.shake(10); vibrate([60, 40, 100]);
        for (let i = 0; i < 40; i++) parts.push({ x: ship.x, y: ship.y, vx: R.float(-60, 60), vy: R.float(0, 90), life: R.float(0.5, 1.4), boom: true });
        msg = !onPad ? '💥 Hors de la plateforme' : vy >= SAFE ? `💥 Trop rapide : ${Math.round(vy)} m/s, il faut moins de ${SAFE}` : '💥 Glissade';
        ship.dead = true;
      }
      ctx.hud({ pts: `${total} pts` });
      again = !good && tries === 0;
      next.textContent = again ? 'Réessayer (points ÷ 2)' : mi < MISSIONS.length - 1 ? 'Mission suivante' : 'Résultats';
      ctx.timeout(() => (next.style.display = ''), 700);
    };
    let again = false;
    next.onclick = () => { if (again) { tries++; return launch(); } mi++; if (mi < MISSIONS.length) setup(); else finish(); };
    const finish = () => ctx.end({
      score: total, display: `${total} pts`, emoji: '🚀', board: mode === 'jour' ? 'jour' : null,
      title: ok === 6 ? 'Astronaute confirmé' : ok >= 4 ? 'Pilote fiable' : ok >= 2 ? 'Quelques cratères en plus' : 'Houston, on a un problème',
      label: `${ok}/6 atterrissages réussis`,
      feats: [plume && 'plume', eco && 'econome', ok === 6 && 'toutes'].filter(Boolean),
    });
    const draw = (dt) => {
      const { s, ox, oy } = geo(); const X = (x) => ox + x * s, Y = (y) => oy + (WH - y) * s;
      const sky = g.createLinearGradient(0, 0, 0, view.h); sky.addColorStop(0, M.sky[0]); sky.addColorStop(1, M.sky[1]); g.fillStyle = sky; g.fillRect(0, 0, view.w, view.h);
      g.fillStyle = 'rgba(255,255,255,.6)'; for (let i = 0; i < 30; i++) g.fillRect((i * 97) % view.w, (i * 53) % (view.h * 0.5), 1.5, 1.5);
      g.fillStyle = M.ground; g.beginPath(); g.moveTo(X(0), view.h);
      for (let x = 0; x <= WW; x += 2) g.lineTo(X(x), Y(groundAt(x))); g.lineTo(X(WW), view.h); g.lineTo(0, view.h); g.fill();
      g.fillStyle = '#3ddc97'; g.fillRect(X(pad.x), Y(pad.y) - 2, pad.w * s, 5); g.fillStyle = '#ffd23f'; for (const k of [0, 1]) g.fillRect(X(pad.x + k * pad.w) - 2, Y(pad.y) - 12, 4, 12);
      for (const p of parts) { p.x += 0; g.globalAlpha = Math.max(0, p.life * 2); g.fillStyle = p.boom ? (Math.random() < 0.5 ? '#ff9f43' : '#ff3d5a') : '#ffd23f'; g.fillRect(X(p.x) - 2, Y(p.y) - 2, 4, 4); } g.globalAlpha = 1;
      if (phase !== 'fly') { for (const p of parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy -= 60 * dt; p.life -= dt; } parts = parts.filter((p) => p.life > 0); }
      if (!ship.dead) {
        g.save(); g.translate(X(ship.x), Y(ship.y)); g.rotate(ship.a);
        g.fillStyle = '#eaf4ff'; g.beginPath(); g.moveTo(0, -16 * s * 1.25); g.lineTo(7 * s * 1.25, 6 * s * 1.25); g.lineTo(-7 * s * 1.25, 6 * s * 1.25); g.fill();
        g.fillStyle = '#ff3d5a'; g.fillRect(-9 * s * 1.25, 4 * s * 1.25, 18 * s * 1.25, 4 * s * 1.25);
        g.strokeStyle = '#ccc'; g.lineWidth = 2; g.beginPath(); g.moveTo(-6 * s * 1.25, 8 * s * 1.25); g.lineTo(-10 * s * 1.25, 14 * s * 1.25); g.moveTo(6 * s * 1.25, 8 * s * 1.25); g.lineTo(10 * s * 1.25, 14 * s * 1.25); g.stroke();
        g.fillStyle = '#4cc9f0'; g.beginPath(); g.arc(0, -4 * s * 1.25, 2.5 * s * 1.25, 0, 7); g.fill();
        g.restore();
      }
      // Aide au pilotage : point de chute sous la fusée, vitesse à côté d'elle, et alerte quand il est temps de freiner
      if (phase === 'fly') {
        const vy = Math.max(0, -ship.vy), gy = groundAt(ship.x), alt = Math.max(0, ship.y - 12 - gy);
        const over = ship.x - 6 >= pad.x && ship.x + 6 <= pad.x + pad.w, okV = vy < SAFE;
        const brake = !okV && alt < (vy * vy - 9) / (2 * PUSH) + vy * 0.9;
        g.strokeStyle = over ? '#3ddc97' : 'rgba(255,255,255,.55)'; g.lineWidth = 2; g.setLineDash([5, 7]); g.beginPath(); g.moveTo(X(ship.x), Y(ship.y - 16)); g.lineTo(X(ship.x), Y(gy)); g.stroke(); g.setLineDash([]);
        const right = ship.x < WW * 0.6, tx = X(ship.x) + (right ? 24 : -24) * s;
        g.textAlign = right ? 'left' : 'right'; g.textBaseline = 'middle'; g.font = '800 18px Outfit, sans-serif'; g.lineWidth = 4; g.strokeStyle = 'rgba(0,0,0,.6)';
        const txt = `↓ ${Math.round(vy)} m/s`; g.strokeText(txt, tx, Y(ship.y)); g.fillStyle = okV ? '#3ddc97' : '#ff8fa3'; g.fillText(txt, tx, Y(ship.y));
        if (brake) { g.font = '900 24px Outfit, sans-serif'; g.strokeText('Freine !', tx, Y(ship.y) + 26); g.fillStyle = '#ffd23f'; g.fillText('Freine !', tx, Y(ship.y) + 26); }
        fire.style.boxShadow = brake ? '0 0 0 5px #ffd23f, 0 0 30px #ffd23f' : '';
        if (M.wind) { g.font = '700 14px Outfit, sans-serif'; g.textAlign = 'center'; g.fillStyle = '#fff'; g.fillText(`🌬️ ${windNow > 0 ? '→' : '←'}`, view.w / 2, 66); }
      }
      if (msg) { g.font = '800 18px Outfit, sans-serif'; g.textAlign = 'center'; g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, view.h * 0.35 - 22, view.w, 44); g.fillStyle = msg.startsWith('✅') ? '#3ddc97' : '#ff5c7a'; g.textBaseline = 'middle'; g.fillText(msg, view.w / 2, view.h * 0.35); }
      if (phase === 'fly' && t < 6 && mi === 0 && tries === 0) { g.font = '700 15px Outfit, sans-serif'; g.textAlign = 'center'; g.fillStyle = '#fff'; g.fillText('◀ ▶ : place-toi au-dessus de la plateforme verte', view.w / 2, view.h * 0.3, view.w - 20); g.fillText('🔥 : freine avant de toucher le sol', view.w / 2, view.h * 0.3 + 24, view.w - 20); }
    };
    setup();
    const stop = loop((dt) => { for (let i = 0; i < 2; i++) step((dt / 2) * 1.5); draw(dt); });
    ctx.onCleanup(stop);
  },
};
