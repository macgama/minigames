import { h } from '../core/dom.js';
import { sfx, vibrate, tone } from '../core/sfx.js';
import { createCanvas, loop } from '../core/canvas.js';
import { playerSetup, PCOLORS, PEMOJI } from '../core/players.js';
import { ONE, keyHint, keyName } from '../core/keys.js';

const GRACE = 1.4;

export default {
  async start(ctx) {
    const mode = ctx.mode || 'solo', solo = mode === 'solo';
    let players;
    if (mode === '4') { players = await playerSetup(ctx.stage, { min: 3, max: 6 }); if (!ctx.alive) return; }
    else players = (solo ? [0] : [0, 1]).map((i) => ({ name: solo ? 'Toi' : `Joueur ${i + 1}`, color: PCOLORS[i], emoji: PEMOJI[i] }));
    const view = createCanvas(ctx.stage); ctx.onCleanup(view.destroy);
    const { g, canvas } = view; canvas.style.touchAction = 'none'; canvas.style.userSelect = 'none'; canvas.style.webkitUserSelect = 'none';
    ctx.on(canvas, 'contextmenu', (e) => e.preventDefault());
    ctx.stage.append(h('div', { style: { position: 'absolute', bottom: '6px', left: 0, right: 0, display: 'flex', justifyContent: 'center', pointerEvents: 'none' } },
      keyHint(h('span', `Au clavier, maintiens ta touche : ${players.map((p, i) => `${p.emoji} ${keyName(ONE[i % 4][0])}`).join(' · ')}${players.length > 4 ? ' (J5-6 au doigt)' : ''} · « Changez ! » : relâche et rappuie`))));
    const P = players.map((p, i) => ({ ...p, i, ptr: null, key: false, x: 0, y: 0, fx: 0, fy: 0, out: false, t: 0, grace: 0, phase: R(i), rad: 0 }));
    function R(i) { return i * 2.1 + ctx.rng.float() * 6; }
    let state = 'wait', t = 0, speed = 0.35, nextEvt = 6, fakes = 0, banner = null, bannerT = 0, over = false;
    const keyOf = (i) => (i < 4 ? ONE[i] : []);
    const base = (p) => { const n = P.length, cols = n <= 2 ? n : Math.ceil(n / 2), row = n <= 2 ? 0 : Math.floor(p.i / cols), col = n <= 2 ? p.i : p.i % cols, rows = n <= 2 ? 1 : 2; return [view.w * (col + 0.5) / cols, view.h * (row + 0.5) / rows]; };
    const place = (p) => {
      const [bx, by] = base(p), n = P.length, cols = n <= 2 ? Math.max(1, n) : Math.ceil(n / 2), rows = n <= 2 ? 1 : 2;
      const ax = view.w / cols / 2 - p.rad - 8, ay = view.h / rows / 2 - p.rad - 30, k = state === 'play' ? Math.min(1, t / 3) : 0;
      p.x = bx + Math.sin(p.phase + t * speed * 1.3) * Math.max(0, ax) * k; p.y = by + Math.sin(p.phase * 1.7 + t * speed) * Math.max(0, ay) * k;
    };
    const sizeUp = () => { const n = P.length; for (const p of P) p.rad = Math.max(34, Math.min(70, Math.min(view.w, view.h) / (n <= 2 ? 5 : 6.5))); };
    sizeUp();
    const holding = (p) => p.key || p.ptr != null;
    const inside = (p) => p.key || (p.ptr != null && Math.hypot(p.fx - p.x, p.fy - p.y) <= p.rad * 1.3);
    const eliminate = (p, why) => {
      if (p.out || over) return; p.out = true; p.t = t; sfx.bad(); vibrate([60, 40, 60]); ctx.shake(5);
      ctx.pop(`${p.emoji} ${why}`, p.x, p.y - p.rad, p.color, 22);
      const alive = P.filter((q) => !q.out);
      if (solo || alive.length <= 1) finish(alive[0]);
    };
    const finish = (winner) => {
      if (over) return; over = true; state = 'over';
      if (solo) { const s = Math.floor(P[0].t); return ctx.timeout(() => ctx.end({ score: s, display: `${s} s`, emoji: '👆', title: s >= 60 ? 'Pouce d’acier !' : s >= 30 ? 'Bien accroché' : 'Ça a glissé…', label: `${s} secondes · ${fakes} faux signaux ignorés`, feats: [s >= 60 && 'minute', fakes >= 3 && 'piege'].filter(Boolean) }), 900); }
      sfx.win();
      ctx.timeout(() => ctx.end({ multi: true, win: true, emoji: '👆', display: winner ? `${winner.emoji} ${winner.name}` : 'Égalité', title: winner ? `${winner.name} gagne !` : 'Tout le monde a lâché !', label: `Tenu ${Math.floor(t)} s` }), 900);
    };
    // Pointeurs
    ctx.on(canvas, 'pointerdown', (e) => {
      e.preventDefault(); const q = view.pos(e);
      for (const p of P) if (!p.out && p.ptr == null && !p.key && Math.hypot(q.x - p.x, q.y - p.y) <= p.rad * 1.15) { p.ptr = e.pointerId; p.fx = q.x; p.fy = q.y; tone(500 + p.i * 80, 0.05, { vol: 0.08 }); canvas.setPointerCapture?.(e.pointerId); return; }
    });
    ctx.on(canvas, 'pointermove', (e) => { const q = view.pos(e); for (const p of P) if (p.ptr === e.pointerId) { p.fx = q.x; p.fy = q.y; } });
    const lift = (e) => { for (const p of P) if (p.ptr === e.pointerId) { p.ptr = null; if (state === 'play' && p.grace <= 0) eliminate(p, 'a lâché !'); } };
    ctx.on(canvas, 'pointerup', lift); ctx.on(canvas, 'pointercancel', lift);
    ctx.on(window, 'keydown', (e) => { if (e.repeat) return; P.forEach((p) => { if (!p.out && keyOf(p.i).includes(e.code)) { e.preventDefault(); if (p.ptr == null) { p.key = true; if (p.grace > 0) p.rekey = true; } } }); });
    ctx.on(window, 'keyup', (e) => P.forEach((p) => { if (p.key && keyOf(p.i).includes(e.code)) { p.key = false; if (state === 'play' && p.grace <= 0) eliminate(p, 'a lâché !'); } }));
    ctx.on(window, 'blur', () => P.forEach((p) => (p.key = false)));
    const event = () => {
      if (solo && ctx.rng.chance(0.4) && t > 8) { banner = { txt: 'LÂCHE ! 😈', col: '#ff9f43', fake: true }; bannerT = 1.3; tone(300, 0.2, { type: 'square', vol: 0.08 }); return; }
      // « Changez ! » : les ronds sautent ailleurs, on a un court délai pour suivre
      banner = { txt: 'CHANGEZ ! 🔀', col: '#ffd23f' }; bannerT = 1.3; sfx.whoosh(); vibrate(40);
      if (P.length > 1) { const ph = ctx.rng.shuffle(P.map((p) => p.phase + 3)); P.forEach((p, i) => (p.phase = ph[i])); } else P[0].phase += 2.6 + ctx.rng.float() * 1.5;
      for (const p of P) if (!p.out) { p.grace = GRACE; p.rekey = false; }
    };
    const step = (dt) => {
      if (state === 'wait') {
        for (const p of P) place(p);
        if (P.every((p) => holding(p))) { state = 'count'; t = -3; sfx.count(); }
        return;
      }
      if (state === 'count') {
        const before = Math.ceil(-t); t += dt; for (const p of P) place(p);
        if (P.some((p) => !holding(p))) { state = 'wait'; t = 0; return; }
        if (Math.ceil(-t) !== before && t < 0) sfx.count();
        if (t >= 0) { state = 'play'; t = 0; sfx.go(); }
        return;
      }
      if (state !== 'play') return;
      t += dt; speed = 0.35 + t * 0.018;
      if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0 && banner?.fake) { fakes++; banner = null; } }
      if ((nextEvt -= dt) <= 0) { event(); nextEvt = Math.max(2.8, 6 - t * 0.04) + ctx.rng.float() * 2; }
      for (const p of P) {
        if (p.out) continue; place(p);
        if (p.grace > 0) {
          p.grace -= dt;
          if (p.grace <= 0) { if (p.key && P.length > 1 && !p.rekey) eliminate(p, 'n’a pas changé'); else if (!holding(p)) eliminate(p, 'trop lent !'); else if (!inside(p)) eliminate(p, 'est sorti !'); }
          continue;
        }
        if (!holding(p)) eliminate(p, 'a lâché !'); else if (!inside(p)) eliminate(p, 'est sorti !');
      }
      ctx.hud({ t: `⏱️ ${Math.floor(t)} s` }); if (solo) ctx.live(Math.floor(t), `${Math.floor(t)} s`);
    };
    const draw = () => {
      g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); g.clearRect(0, 0, view.w, view.h);
      for (const p of P) {
        g.globalAlpha = p.out ? 0.2 : 1;
        const r = p.rad, pulse = holding(p) ? 1 : 1 + Math.sin(performance.now() / 200) * 0.05;
        g.fillStyle = p.color + '33'; g.beginPath(); g.arc(p.x, p.y, r * 1.3 * pulse, 0, 7); g.fill();
        g.fillStyle = p.color; g.beginPath(); g.arc(p.x, p.y, r * pulse, 0, 7); g.fill();
        if (p.grace > 0) { g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.arc(p.x, p.y, r + 8, -Math.PI / 2, -Math.PI / 2 + (p.grace / GRACE) * Math.PI * 2); g.stroke(); }
        g.font = `${r * 0.8}px system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(p.out ? '💀' : p.emoji, p.x, p.y + 2);
        if (state !== 'play' && !holding(p)) { g.fillStyle = '#fff'; g.font = '800 15px system-ui'; g.fillText('Pose ton doigt', p.x, p.y + r + 22); }
        g.globalAlpha = 1;
      }
      g.textAlign = 'center'; g.textBaseline = 'middle';
      if (state === 'wait') { g.fillStyle = 'rgba(255,255,255,.85)'; g.font = '800 20px system-ui'; g.fillText(solo ? 'Pose ton doigt sur le rond' : 'Tout le monde pose son doigt !', view.w / 2, 34); }
      if (state === 'count') { g.fillStyle = '#ffd23f'; g.font = '900 64px system-ui'; g.fillText(String(Math.ceil(-t)), view.w / 2, view.h / 2); }
      if (banner && bannerT > 0) { g.globalAlpha = Math.min(1, bannerT * 2); g.fillStyle = banner.col; g.font = `900 ${Math.min(54, view.w / 9)}px system-ui`; g.fillText(banner.txt, view.w / 2, 46); g.globalAlpha = 1; }
    };
    const stop = loop((dt) => { step(dt); draw(); }); ctx.onCleanup(stop);
  },
};
