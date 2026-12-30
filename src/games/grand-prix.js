import { h } from '../core/dom.js';
import { sfx, vibrate, tone } from '../core/sfx.js';
import { createCanvas, loop } from '../core/canvas.js';
import { playerSetup, PCOLORS, PEMOJI } from '../core/players.js';
import { ONE, keyHint, keyName, hasKeyboard } from '../core/keys.js';

const TRACK = 1000, HURDLES = [170, 340, 500, 660, 820], AIR = 0.75;
const JUMP = [['KeyD', 'ArrowUp'], ['KeyK'], ['KeyB'], ['KeyO']]; // touche de saut de chaque joueur, à côté de sa touche de galop
const IMPULSE = 9, DECAY = 1.5, FAST = 1 / 8.5; // plus de 8 foulées par seconde = essoufflement

export default {
  async start(ctx) {
    const mode = ctx.mode || 'solo', solo = mode === 'solo', R = ctx.rng;
    let humans;
    if (mode === '4') { humans = await playerSetup(ctx.stage, { min: 3, max: 4 }); if (!ctx.alive) return; }
    else humans = (solo ? [0] : [0, 1]).map((i) => ({ name: solo ? 'Toi' : `Joueur ${i + 1}`, color: PCOLORS[i], emoji: PEMOJI[i] }));
    const horses = humans.map((p, i) => ({ ...p, i, human: true }));
    if (solo) ['Éclair', 'Tornade', 'Caramel'].forEach((name, k) => horses.push({ name, color: ['#ff8a00', '#a259ff', '#0b9a45'][k], emoji: '🐴', i: k + 1, human: false, rate: 4.7 + k * 0.35 + R.float() * 0.3, skill: 0.78 + R.float() * 0.12 }));
    for (const hs of horses) Object.assign(hs, { x: 0, v: 0, air: 0, stun: 0, tired: 0, stam: 100, last: -1, hits: 0, wasTired: false, done: null, next: 0, cleared: new Set() });
    const view = createCanvas(ctx.stage); ctx.onCleanup(view.destroy);
    const { g, canvas } = view; canvas.style.touchAction = 'none';
    ctx.stage.append(h('div', { style: { position: 'absolute', bottom: '6px', left: 0, right: 0, display: 'flex', justifyContent: 'center', pointerEvents: 'none' } },
      keyHint(h('span', `${humans.map((p, i) => `${p.emoji} ${keyName(ONE[i][0])} / ${keyName(JUMP[i][0])}`).join(' · ')} · galop / saut`))));
    let t = -1, state = 'count', order = [];
    // En solo, deux gros boutons sous la piste ; à plusieurs, un bouton de saut au bout de chaque couloir
    const PADH = solo ? 118 : 0, laneH = () => (view.h - PADH) / horses.length;
    const big = (label, color, fn) => h('button.btn', { style: { flex: 1, height: '88px', fontSize: '20px', fontWeight: 900, color: '#fff', background: color, touchAction: 'none', userSelect: 'none' }, onpointerdown: (e) => { e.preventDefault(); fn(); } }, label);
    let jumpBtn = null;
    if (solo) {
      jumpBtn = big('⬆️ Sauter', '#d9480f', () => tryJump(horses[0]));
      ctx.stage.append(h('div', { style: { position: 'absolute', left: '12px', right: '12px', bottom: hasKeyboard() ? '28px' : '14px', maxWidth: '620px', margin: '0 auto', display: 'flex', gap: '12px', zIndex: 3 } }, big('🏇 Galoper', '#1c7ed6', () => gallop(horses[0])), jumpBtn));
    } else humans.forEach((p, i) => ctx.stage.append(h('button.btn', { 'aria-label': `Sauter : ${p.name}`, style: { position: 'absolute', right: '8px', top: `calc(${((i + 0.5) / horses.length) * 100}% - 30px)`, width: '92px', height: '64px', padding: 0, fontSize: '16px', fontWeight: 900, color: '#fff', background: '#d9480f', touchAction: 'none', zIndex: 3 }, onpointerdown: (e) => { e.preventDefault(); tryJump(horses[i]); } }, '⬆️ Sauter')));
    const can = (hs) => state === 'run' && hs.done == null;
    const gallop = (hs) => { if (can(hs)) stride(hs); };
    const tryJump = (hs) => { if (can(hs)) jump(hs); };
    const stride = (hs) => {
      if (hs.stun > 0 || hs.air > 0) return;
      const gap = t - hs.last; hs.last = t;
      if (gap < FAST) { hs.stam -= 9; if (hs.stam <= 0) { hs.stam = 0; hs.tired = 2; hs.wasTired = true; if (hs.human) { sfx.bad(); vibrate(60); } } }
      hs.v += hs.tired > 0 ? 2 : IMPULSE;
      if (hs.human) tone(240 + Math.min(hs.v, 45) * 6, 0.03, { type: 'triangle', vol: 0.06 });
    };
    const jump = (hs) => { if (hs.air > 0 || hs.stun > 0) return; hs.air = AIR; if (hs.human) sfx.whoosh(); };
    // Entrées : la piste aussi fait galoper (solo : partout ; à plusieurs : son couloir)
    ctx.on(canvas, 'pointerdown', (e) => { e.preventDefault(); const lane = solo ? 0 : Math.min(horses.length - 1, Math.floor(view.pos(e).y / laneH())); const hs = horses[lane]; if (hs?.human) gallop(hs); });
    ctx.on(window, 'keydown', (e) => humans.forEach((p, i) => {
      const go = ONE[i].includes(e.code), up = JUMP[i].includes(e.code); if (!go && !up) return;
      e.preventDefault(); if (e.repeat) return;
      if (go) gallop(horses[i]); else tryJump(horses[i]);
    }));
    const ai = (hs, dt) => {
      if ((hs.next -= dt) <= 0) { hs.next = 1 / hs.rate * (0.85 + R.float() * 0.3); if (!hs.air) stride(hs); }
      const nh = HURDLES.find((x) => x > hs.x && !hs.cleared.has(x));
      if (nh != null && !hs.air && hs.v > 0) { const tt = (nh - hs.x) / Math.max(hs.v, 1); if (tt < AIR * 0.5 && !hs.planned) { hs.planned = true; if (R.chance(hs.skill)) jump(hs); } }
    };
    const step = (dt) => {
      if (state === 'count') { const b = Math.ceil(-t); t += dt; if (Math.ceil(-t) !== b && t < 0) sfx.count(); if (t >= 0) { state = 'run'; t = 0; sfx.go(); } return; }
      if (state !== 'run') return;
      t += dt;
      for (const hs of horses) {
        if (hs.done != null) { hs.v *= Math.exp(-2 * dt); hs.x += hs.v * dt; continue; }
        if (!hs.human) ai(hs, dt);
        hs.stun = Math.max(0, hs.stun - dt); hs.tired = Math.max(0, hs.tired - dt);
        if (hs.tired <= 0 && hs.stam < 100) hs.stam = Math.min(100, hs.stam + 22 * dt);
        if (hs.air > 0) hs.air = Math.max(0, hs.air - dt);
        if (hs.air <= 0) hs.v *= Math.exp(-DECAY * dt); /* en l'air, il garde son élan */ if (hs.stun > 0) hs.v = 0; if (hs.tired > 0) hs.v = Math.min(hs.v, 12);
        const nx = hs.x + hs.v * dt;
        for (const hx of HURDLES) if (hs.x < hx && nx >= hx && !hs.cleared.has(hx)) {
          hs.cleared.add(hx); hs.planned = false;
          if (hs.air <= 0) { hs.hits++; hs.stun = 0.9; hs.v = 0; if (hs.human) { sfx.boom(); vibrate([50, 30, 50]); ctx.shake(4); } }
          else if (hs.human) tone(880, 0.06, { vol: 0.08 });
        }
        hs.x = hs.stun > 0 ? Math.min(nx, hs.x) : nx;
        if (hs.x >= TRACK) { hs.done = t; order.push(hs); if (hs.human) { order.length === 1 ? sfx.win() : sfx.ok(); } }
      }
      const H = horses.filter((x) => x.human);
      if (H.every((x) => x.done != null) || t > 90) finish();
      const me = horses[0];
      if (solo) { const nh = HURDLES.find((x) => x > me.x), near = nh != null && me.air <= 0 && me.stun <= 0 && me.v > 5 && (nh - me.x) / me.v < AIR * 0.8; jumpBtn.style.boxShadow = near ? '0 0 0 5px #ffd23f, 0 0 30px #ffd23f' : ''; }
      if (solo) ctx.live(Math.min(TRACK, Math.round(me.x)), `${Math.min(100, Math.round((me.x / TRACK) * 100))} %`);
      ctx.hud({ t: `⏱️ ${t.toFixed(1).replace('.', ',')} s`, s: solo ? `🫁 ${Math.round(me.stam)}%` : null });
    };
    const finish = () => {
      if (state === 'over') return; state = 'over';
      for (const hs of horses) if (hs.done == null) hs.done = 999;
      if (!solo) { const w = [...horses].sort((a, b) => a.done - b.done)[0]; return ctx.timeout(() => ctx.end({ multi: true, win: true, emoji: '🏇', display: horses.map((x) => `${x.emoji} ${x.done < 999 ? x.done.toFixed(1).replace('.', ',') + ' s' : '—'}`).join(' · '), title: `${w.name} gagne le Grand Prix !`, label: `${HURDLES.length} haies` }), 1200); }
      const me = horses[0], tenth = Math.round(Math.min(me.done, 99) * 10), rank = [...horses].sort((a, b) => a.done - b.done).indexOf(me) + 1;
      ctx.timeout(() => ctx.end({ score: tenth, display: `${(tenth / 10).toFixed(1).replace('.', ',')} s`, emoji: rank === 1 ? '🏆' : '🏇', win: rank === 1,
        title: rank === 1 ? 'Vainqueur du Grand Prix !' : `${rank}e place`, label: `${me.hits ? `${me.hits} haie${me.hits > 1 ? 's' : ''} touchée${me.hits > 1 ? 's' : ''}` : 'Sans faute'}${me.wasTired ? ' · essoufflé' : ''}`,
        feats: [me.hits === 0 && 'sans', !me.wasTired && 'endurance', rank === 1 && 'victoire'].filter(Boolean) }), 1200);
    };
    const draw = () => {
      g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); g.clearRect(0, 0, view.w, view.h);
      if (solo) { g.fillStyle = '#1d4a26'; g.fillRect(0, view.h - PADH, view.w, PADH); }
      const lh = laneH(), span = Math.max(260, view.w * 0.55), sc = view.w / span;
      const focus = solo ? horses[0].x : Math.max(...horses.map((x) => x.x));
      const cam = Math.max(-20, Math.min(TRACK + 60 - span, focus - span * 0.45));
      const X = (x) => (x - cam) * sc;
      horses.forEach((hs, li) => {
        const y0 = li * lh;
        g.fillStyle = li % 2 ? '#2f7a3a' : '#358a41'; g.fillRect(0, y0, view.w, lh);
        g.fillStyle = 'rgba(255,255,255,.08)'; for (let x = Math.floor(cam / 40) * 40; x < cam + span + 40; x += 40) g.fillRect(X(x), y0 + lh - 4, 2, 4);
        for (const hx of HURDLES) { const px = X(hx); if (px < -20 || px > view.w + 20) continue; g.fillStyle = '#fff'; g.fillRect(px - 3, y0 + lh * 0.42, 6, lh * 0.45); g.fillStyle = '#ff3d5a'; for (let k = 0; k < 3; k++) g.fillRect(px - 3, y0 + lh * 0.42 + k * lh * 0.15, 6, lh * 0.07); }
        const fx = X(TRACK); for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? '#fff' : '#111'; g.fillRect(fx, y0 + k * lh / 8, 8, lh / 8); }
        const hop = hs.air > 0 ? Math.sin((1 - hs.air / AIR) * Math.PI) * lh * 0.35 : Math.abs(Math.sin(hs.x * 0.25)) * Math.min(6, hs.v * 0.2);
        const px = Math.max(16, Math.min(view.w - 16, X(hs.x))), size = Math.min(lh * 0.62, 64);
        g.save(); g.translate(px, y0 + lh * 0.62 - hop); g.scale(-1, 1); if (hs.stun > 0) g.rotate(0.4); g.font = `${size}px system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('🏇', 0, 0); g.restore();
        g.font = `800 ${Math.min(16, lh * 0.22)}px system-ui`; g.textAlign = 'left'; g.textBaseline = 'top';
        const tag = `${hs.emoji} ${hs.name}${hs.done != null && hs.done < 999 ? ` · ${order.indexOf(hs) + 1}e` : hs.tired > 0 ? ' · 🥵' : ''}`;
        const tagH = Math.min(16, lh * 0.22) + 8; // plaque sombre : le nom reste lisible sur l’herbe, même en vert
        g.fillStyle = 'rgba(8,12,24,.85)'; g.beginPath(); g.roundRect(4, y0 + 3, g.measureText(tag).width + 12, tagH, 8); g.fill();
        g.fillStyle = hs.color; g.fillText(tag, 10, y0 + 7);
        if (hs.human) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(view.w - 88 - (solo ? 0 : 100), y0 + 8, 80, 8); g.fillStyle = hs.stam > 30 ? '#3ddc97' : '#ff3d5a'; g.fillRect(view.w - 88 - (solo ? 0 : 100), y0 + 8, 80 * hs.stam / 100, 8); }
      });
      if (state === 'count') { g.fillStyle = '#ffd23f'; g.font = '900 64px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(Math.max(1, Math.ceil(-t))), view.w / 2, view.h / 2); }
    };
    t = -3; sfx.count();
    const stop = loop((dt) => { step(dt); draw(); }); ctx.onCleanup(stop);
  },
};
