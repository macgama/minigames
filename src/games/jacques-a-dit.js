import { h } from '../core/dom.js';
import { sfx, vibrate, tone } from '../core/sfx.js';
import { makeRng } from '../core/rng.js';
import { daySeed } from './kit.js';
import { keyHint, keysName } from '../core/keys.js';
import { ROUGE, BLEU, VERT, JAUNE } from '../data/encres.js';

const COLORS = [{ id: 'bleu', c: BLEU, e: '🔵' }, { id: 'rouge', c: ROUGE, e: '🔴' }, { id: 'vert', c: VERT, e: '🟢' }, { id: 'jaune', c: JAUNE, e: '🟡' }];
const KEYS = [['KeyQ', 'KeyW', 'KeyE', 'KeyR'], ['KeyU', 'KeyI', 'KeyO', 'KeyP']];
const MAX = 60;

export default {
  start(ctx) {
    const mode = ctx.mode || 'solo', duo = mode === 'duo';
    const R = mode === 'jour' ? makeRng(daySeed('jacques')) : ctx.rng;
    const order = R.shuffle([...Array(MAX).keys()]).map(() => ({ simon: R.chance(0.62), col: R.int(0, 3), twist: R.int(0, 9) }));
    const P = (duo ? [0, 1] : [0]).map((i) => ({ i, lives: 3, ok: 0, traps: 0, errs: 0, cleanRun: 0, bestClean: 0, done: false, acted: false }));
    const cmd = h('div', { style: { fontSize: 'clamp(22px,6vw,34px)', fontWeight: 900, textAlign: 'center', minHeight: '86px', display: 'grid', placeItems: 'center', padding: '0 10px', lineHeight: 1.15 } });
    const bar = h('div.bar', { style: { width: 'min(92vw,560px)' } }, h('i', { style: { width: '100%' } }));
    const panels = h('div', { style: { display: 'flex', gap: '14px', justifyContent: 'center', width: '100%' } });
    ctx.stage.append(h('div.center-stage', { style: { gap: '12px' } }, cmd, bar, panels,
      keyHint(h('span', duo ? `🔵 J1 : ${keysName(KEYS[0], ' ')} · 🔴 J2 : ${keysName(KEYS[1], ' ')}` : `Touches ${keysName(KEYS[0], ' ')} (ou 1 2 3 4)`))));
    for (const p of P) {
      p.btns = COLORS.map((c, k) => h('button', { 'aria-label': c.id, style: { aspectRatio: '1', border: 0, borderRadius: '22px', background: c.c, boxShadow: `0 6px 0 ${c.c}88`, fontSize: '28px', cursor: 'pointer', touchAction: 'manipulation', transition: 'transform .08s, filter .2s' },
        onpointerdown: (e) => { e.preventDefault(); press(p, k); } }, ''));
      p.status = h('div', { style: { fontWeight: 900, fontSize: '18px', textAlign: 'center' } });
      p.el = h('div', { style: { display: 'grid', gap: '8px', justifyItems: 'center' } }, p.status,
        h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px', width: duo ? 'min(44vw, calc((100dvh - 320px)), 300px)' : 'min(80vw, calc(100dvh - 330px), 360px)' } }, p.btns));
      panels.append(p.el);
    }
    let ci = -1, cur = null, live = false, t0 = 0, win = 2.2, over = false;
    const paint = () => { for (const p of P) p.status.textContent = `${duo ? (p.i ? '🔴 ' : '🔵 ') : ''}${'❤️'.repeat(p.lives)}${'🖤'.repeat(3 - p.lives)} · ${p.ok}`; ctx.hud({ s: duo ? `🔵 ${P[0].ok} · 🔴 ${P[1].ok}` : `✅ ${P[0].ok}` }); };
    const fail = (p, why) => {
      p.lives--; p.errs++; p.cleanRun = 0; sfx.bad(); vibrate([50, 30, 50]);
      p.el.animate([{ transform: 'translateX(-8px)' }, { transform: 'translateX(8px)' }, { transform: 'none' }], { duration: 200 });
      ctx.pop(why, ...posOf(p.el), '#ff5c7a', 22);
      if (p.lives <= 0) { p.done = true; p.el.style.filter = 'grayscale(1) brightness(.5)'; }
      paint();
    };
    const good = (p) => { p.ok++; p.cleanRun++; p.bestClean = Math.max(p.bestClean, p.cleanRun); paint(); };
    const posOf = (el) => { const r = el.getBoundingClientRect(), s = ctx.stage.getBoundingClientRect(); return [r.left - s.left + r.width / 2, r.top - s.top + 30]; };
    const press = (p, k) => {
      if (over || p.done || !live || p.acted) return;
      p.btns[k].animate([{ transform: 'scale(.9)' }, { transform: 'none' }], { duration: 120 });
      p.acted = true;
      if (!cur.simon) return fail(p, 'Jacques n’a rien dit !');
      if (cur.none) return fail(p, 'Il fallait ne rien toucher !');
      if (k !== cur.col) return fail(p, 'Mauvaise couleur !');
      tone(520 + k * 90, 0.08, { type: 'triangle', vol: 0.12 }); good(p);
    };
    const next = () => {
      // fin de la consigne précédente
      if (cur) for (const p of P) if (!p.done) {
        if (!p.acted) { if (cur.simon && !cur.none) fail(p, 'Trop lent !'); else { good(p); if (!cur.simon) p.traps++; } }
      }
      if (P.every((p) => p.done) || ci >= MAX - 1) return finish();
      ci++; const o = order[ci];
      cur = { simon: o.simon, col: o.col, none: o.simon && o.twist === 0 };
      const c = COLORS[cur.col];
      // pièges : couleur du texte trompeuse
      const txtCol = o.twist >= 7 ? COLORS[(cur.col + 1) % 4].c : '#fff';
      cmd.replaceChildren(h('div', h('div', { style: { fontSize: '0.6em', opacity: cur.simon ? 1 : 0.0001, color: '#ffd23f' } }, cur.simon ? 'Jacques a dit :' : '…'),
        h('div', { style: { color: txtCol } }, cur.none ? 'Ne touche rien ! ✋' : `Touche le ${c.id} ${c.e}`)));
      cmd.animate([{ transform: 'scale(.85)', opacity: 0.3 }, { transform: 'none', opacity: 1 }], { duration: 150 });
      for (const p of P) p.acted = false;
      live = true; t0 = performance.now(); win = Math.max(0.95, 2.2 - ci * 0.035);
      cur.simon ? tone(660, 0.07, { vol: 0.08 }) : tone(440, 0.07, { vol: 0.06 });
      ctx.timeout(() => { live = false; ctx.timeout(next, 280); }, win * 1000);
    };
    const finish = () => {
      over = true; live = false;
      if (duo) { const [a, b] = P; sfx.win(); return ctx.end({ multi: true, win: true, emoji: '🗣️', display: `${a.ok} – ${b.ok}`, title: a.ok === b.ok ? 'Égalité !' : `Joueur ${a.ok > b.ok ? 1 : 2} gagne !`, label: 'Consignes réussies' }); }
      const p = P[0]; p.lives > 0 ? sfx.win() : sfx.lose();
      ctx.end({ score: p.ok, display: `${p.ok} consignes`, emoji: '🗣️', board: mode === 'solo' ? null : mode, title: p.lives > 0 ? 'Jacques est impressionné !' : p.ok >= 30 ? 'Très obéissant' : 'Jacques t’a eu',
        label: `${p.traps} piège${p.traps > 1 ? 's' : ''} évité${p.traps > 1 ? 's' : ''} · ${p.errs} erreur${p.errs > 1 ? 's' : ''}`,
        feats: [p.traps >= 10 && 'sangfroid', p.ok >= 30 && 'trente', p.ok >= 20 && p.bestClean >= 20 && 'parfait'].filter(Boolean) });
    };
    const bar0 = bar.firstChild;
    const iv = ctx.interval(() => { if (!live) return; const k = 1 - (performance.now() - t0) / (win * 1000); bar0.style.width = `${Math.max(0, k) * 100}%`; }, 50); void iv;
    ctx.on(window, 'keydown', (e) => {
      if (e.repeat) return;
      for (const p of P) { const k = KEYS[p.i].indexOf(e.code); if (k >= 0) { e.preventDefault(); press(p, k); return; } }
      if (!duo) { const k = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code); if (k >= 0) press(P[0], k); }
    });
    paint(); cmd.textContent = 'Prêt ? Obéis seulement à Jacques !';
    ctx.timeout(next, 1800);
  },
};
