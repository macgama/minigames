import { h } from '../core/dom.js';
import { sfx, vibrate, tone } from '../core/sfx.js';
import { makeRng } from '../core/rng.js';
import { daySeed } from './kit.js';
import { keyHint, keysName } from '../core/keys.js';

const DUR = 45;
// Touches par position (de haut en bas, de gauche à droite)
const K1 = ['KeyQ', 'KeyW', 'KeyE', 'KeyA', 'KeyS', 'KeyD', 'KeyZ', 'KeyX', 'KeyC'];
const K2 = ['Numpad7', 'Numpad8', 'Numpad9', 'Numpad4', 'Numpad5', 'Numpad6', 'Numpad1', 'Numpad2', 'Numpad3'];
const K2b = ['KeyU', 'KeyI', 'KeyO', 'KeyJ', 'KeyK', 'KeyL', 'KeyM', 'Comma', 'Period'];
const KD = ['Digit7', 'Digit8', 'Digit9', 'Digit4', 'Digit5', 'Digit6', 'Digit1', 'Digit2', 'Digit3'];

export default {
  start(ctx) {
    const mode = ctx.mode || 'solo', duo = mode === 'duo';
    const R = mode === 'jour' ? makeRng(daySeed('taupe')) : ctx.rng;
    const players = (duo ? [0, 1] : [0]).map((i) => ({ i, score: 0, streak: 0, best: 0, hedge: 0, gold: 0, stun: 0, holes: [], el: null, scoreEl: null }));
    const wrap = h('div', { style: { display: 'flex', gap: duo ? '14px' : '0', justifyContent: 'center', alignItems: 'center', flexWrap: 'nowrap', width: '100%' } });
    const timerBar = h('div.bar', { style: { width: 'min(92vw,640px)' } }, h('i', { style: { width: '100%' } }));
    ctx.stage.append(h('div.center-stage', { style: { gap: '14px' } }, timerBar, wrap,
      duo ? keyHint(h('span', `🔵 J1 : ${keysName(['KeyQ', 'KeyW', 'KeyE'], '')} ${keysName(['KeyA', 'KeyS', 'KeyD'], '')} ${keysName(['KeyZ', 'KeyX', 'KeyC'], '')}`), h('span', `🔴 J2 : pavé 1-9 ou ${keysName(['KeyU', 'KeyI', 'KeyO'], '')} ${keysName(['KeyJ', 'KeyK', 'KeyL'], '')} ${keysName(['KeyM', 'Comma', 'Period'], '')}`))
        : keyHint(h('span', `Touches ${keysName(['KeyQ', 'KeyW', 'KeyE'], '')} / ${keysName(['KeyA', 'KeyS', 'KeyD'], '')} / ${keysName(['KeyZ', 'KeyX', 'KeyC'], '')} ou pavé numérique`))));
    const size = duo ? 'min(13vw, calc((100dvh - 280px) / 3), 100px)' : 'min(26vw, calc((100dvh - 280px) / 3), 130px)';
    for (const p of players) {
      p.scoreEl = h('div', { style: { fontWeight: 900, fontSize: '20px', color: duo ? (p.i ? '#ff5c7a' : '#4cc9f0') : '#fff' } });
      const grid = h('div', { style: { display: 'grid', gridTemplateColumns: `repeat(3, ${size})`, gap: duo ? '6px' : '10px', padding: '10px', borderRadius: '20px', background: 'linear-gradient(#4a8f3a,#2f6b26)', boxShadow: '0 6px 0 #1f4a18' } });
      for (let k = 0; k < 9; k++) {
        const who = h('span', { style: { display: 'block', transition: 'transform .09s ease-out, opacity .09s', transform: 'translateY(120%)', opacity: 0, fontSize: duo ? 'clamp(22px,6vw,40px)' : 'clamp(34px,10vw,58px)', lineHeight: 1 } }, '🐹');
        const btn = h('button', { 'aria-label': `Trou ${k + 1}`, style: { aspectRatio: '1', border: 0, borderRadius: '50%', background: 'radial-gradient(ellipse at 50% 70%, #1a0f05 55%, #5a3a1a 56%, #3a2510 100%)', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', touchAction: 'manipulation', padding: 0 },
          onpointerdown: (e) => { e.preventDefault(); whack(p, k); } }, who);
        p.holes.push({ btn, who, kind: null, until: 0 });
        grid.append(btn);
      }
      p.el = h('div', { style: { display: 'grid', justifyItems: 'center', gap: '6px', transition: 'filter .2s' } }, p.scoreEl, grid);
      wrap.append(p.el);
    }
    let t = 0, over = false, nextSpawn = 0.6;
    const paint = () => { for (const p of players) p.scoreEl.textContent = duo ? `${p.i ? '🔴' : '🔵'} ${p.score}` : `${p.score} pts${p.streak >= 5 ? ` · 🔥 ${p.streak}` : ''}`; ctx.hud({ t: `⏱️ ${Math.max(0, Math.ceil(DUR - t))} s` }); };
    const show = (hole, kind, life) => { hole.kind = kind; hole.until = t + life; hole.who.textContent = kind === 'hedge' ? '🦔' : kind === 'gold' ? '🌟' : '🐹'; hole.who.style.transform = 'translateY(8%)'; hole.who.style.opacity = 1; };
    const hide = (hole) => { hole.kind = null; hole.who.style.transform = 'translateY(120%)'; hole.who.style.opacity = 0; };
    const whack = (p, k) => {
      if (over || t < 0) return; const hole = p.holes[k];
      if (p.stun > t) { tone(150, 0.05, { type: 'square', vol: 0.05 }); return; }
      if (!hole.kind) { tone(200, 0.04, { type: 'sine', vol: 0.05 }); return; }
      const kind = hole.kind; hide(hole); hole.btn.animate([{ transform: 'scale(.9)' }, { transform: 'scale(1)' }], { duration: 120 });
      if (kind === 'hedge') { p.score = Math.max(0, p.score - 3); p.hedge++; p.streak = 0; p.stun = t + 0.8; sfx.bad(); vibrate([40, 30, 40]); p.el.style.filter = 'grayscale(1)'; setTimeout(() => (p.el.style.filter = ''), 800); }
      else { const v = kind === 'gold' ? 5 : 1; p.score += v; if (kind === 'gold') p.gold++; p.streak++; p.best = Math.max(p.best, p.streak); tone(kind === 'gold' ? 1100 : 520 + Math.min(p.streak, 15) * 25, 0.06, { type: 'triangle', vol: 0.14 }); vibrate(8); }
      paint();
    };
    ctx.on(window, 'keydown', (e) => {
      if (e.repeat) return;
      let k = K1.indexOf(e.code); if (k >= 0) { e.preventDefault(); return whack(players[0], k); }
      const tgt = duo ? players[1] : players[0];
      k = K2.indexOf(e.code); if (k < 0) k = K2b.indexOf(e.code); if (k < 0 && !duo) k = KD.indexOf(e.code);
      if (k >= 0) { e.preventDefault(); whack(tgt, k); }
    });
    const tick = () => {
      if (over) return; t += 0.05;
      const life = Math.max(0.55, 1.05 - t / 70);
      for (const p of players) for (const hole of p.holes) if (hole.kind && hole.until <= t) { if (hole.kind !== 'hedge') p.streak = 0; hide(hole); }
      nextSpawn -= 0.05;
      if (nextSpawn <= 0) {
        const n = t > 25 ? R.int(1, 3) : t > 10 ? R.int(1, 2) : 1;
        for (let j = 0; j < n; j++) {
          const k = R.int(0, 8), r = R.next(), kind = r < 0.08 ? 'gold' : r < 0.2 + Math.min(0.1, t / 300) ? 'hedge' : 'mole';
          for (const p of players) if (!p.holes[k].kind) show(p.holes[k], kind, kind === 'gold' ? life * 0.7 : life);
        }
        nextSpawn = Math.max(0.35, 0.85 - t / 80) * R.float(0.7, 1.2);
      }
      timerBar.firstChild.style.width = `${Math.max(0, 100 - (t / DUR) * 100)}%`;
      paint();
      if (t >= DUR) finish();
    };
    const finish = () => {
      over = true;
      if (duo) {
        const [a, b] = players; const w = a.score === b.score ? null : a.score > b.score ? a : b;
        return ctx.end({ multi: true, emoji: '🔨', display: `${a.score} – ${b.score}`, title: w ? `${w.i ? '🔴 J2' : '🔵 J1'} gagne !` : 'Égalité !', label: 'Mêmes taupes pour les deux jardins', win: true });
      }
      const p = players[0];
      ctx.end({ score: p.score, display: `${p.score} pts`, emoji: '🐹', board: mode === 'solo' ? null : mode,
        title: p.score >= 65 ? 'Marteau d’or' : p.score >= 40 ? 'Jardin nettoyé' : 'Les taupes rigolent encore', label: `Meilleure série : ${p.best} · hérissons : ${p.hedge}`,
        feats: [p.best >= 15 && 'serie', p.hedge === 0 && p.score >= 20 && 'herisson', p.gold >= 5 && 'dore'].filter(Boolean) });
    };
    paint();
    t = -1.5; ctx.countdown(2).then(() => { if (!ctx.alive) return; t = 0; ctx.interval(tick, 50); });
  },
};
