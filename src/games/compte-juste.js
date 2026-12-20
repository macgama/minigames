import { h } from '../core/dom.js';
import { sfx, vibrate, tone } from '../core/sfx.js';
import { makeRng } from '../core/rng.js';
import { daySeed, passTo } from './kit.js';
import { keyHint } from '../core/keys.js';

const ROUNDS = 5, SECS = 60;
const OPS = { '+': (a, b) => a + b, '−': (a, b) => (a > b ? a - b : null), '×': (a, b) => a * b, '÷': (a, b) => (b && a % b === 0 ? a / b : null) };

/** Tirage : 6 plaques et une cible atteignable (construite à partir des plaques). */
export function draw(R, round) {
  const big = [25, 50, 75, 100], nb = round < 2 ? 1 : R.int(1, 2);
  const nums = [...R.shuffle(big).slice(0, nb), ...Array.from({ length: 6 - nb }, () => R.int(1, 10))];
  for (let t = 0; t < 500; t++) {
    let pool = R.shuffle(nums.slice()), steps = [], k = 2 + Math.min(3, round) + R.int(0, 1);
    for (let s = 0; s < k && pool.length > 1; s++) {
      const a = pool.pop(), b = pool.pop(), ops = R.shuffle(Object.keys(OPS));
      let done = false;
      for (const o of ops) { const v = OPS[o](Math.max(a, b), Math.min(a, b)); if (v != null && v > 0 && v !== a && v !== b) { pool.push(v); steps.push(`${Math.max(a, b)} ${o} ${Math.min(a, b)} = ${v}`); done = true; break; } }
      if (!done) { pool.push(a, b); break; }
    }
    const target = pool[pool.length - 1];
    if (target >= 101 && target <= (round < 2 ? 400 : 999) && !nums.includes(target)) return { nums, target, steps };
  }
  return { nums: [100, 5, 3, 7, 2, 1], target: 320, steps: ['100 × 3 = 300', '7 × 2 = 14', '300 + 14 = 314', '314 + 5 = 319', '319 + 1 = 320'] };
}

export default {
  async start(ctx) {
    const mode = ctx.mode || 'solo', duo = mode === 'duo';
    const R = mode === 'jour' ? makeRng(daySeed('compte')) : ctx.rng;
    const area = h('div.center-stage', { style: { gap: '12px' } }); ctx.stage.append(area);
    const rounds = duo ? 3 : ROUNDS;
    const pl = (duo ? ['🔵 Joueur 1', '🔴 Joueur 2'] : ['Toi']).map((name) => ({ name, pts: 0, wins: 0 }));
    let exact = 0, quick = false, all6 = false, keyH = null;
    ctx.on(window, 'keydown', (e) => keyH?.(e));

    /** Une manche pour un joueur : résout { best, secs }. */
    const play = (tir, who) => new Promise((resolve) => {
      let tiles = tir.nums.map((v, i) => ({ v, id: i })), hist = [], selA = null, op = null, left = SECS, done = false;
      const t0 = performance.now();
      const target = h('div', { style: { fontSize: 'clamp(44px,12vw,64px)', fontWeight: 900, letterSpacing: '.04em', color: '#ffd23f', textShadow: '0 4px 20px rgba(255,210,63,.35)' } }, String(tir.target));
      const timer = h('div.bar', { style: { width: 'min(92vw,520px)' } }, h('i', { style: { width: '100%' } }));
      const tilesEl = h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px', width: 'min(92vw,420px)' } });
      const opsEl = h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '10px', width: 'min(92vw,420px)' } });
      const best = h('div.muted', { style: { minHeight: '22px', fontWeight: 700 } });
      const logEl = h('div.faint', { style: { minHeight: '20px', fontSize: '14px' } });
      const closest = () => tiles.reduce((b, t) => (Math.abs(t.v - tir.target) < Math.abs(b - tir.target) ? t.v : b), tiles[0].v);
      const render = () => {
        tilesEl.replaceChildren(...tiles.map((t, i) => h('button.btn', { style: { minHeight: '62px', fontSize: '26px', fontWeight: 900, background: selA === t ? 'rgba(255,210,63,.45)' : t.id >= 100 ? 'rgba(61,220,151,.18)' : '' },
          onclick: () => tapTile(t) }, String(t.v), h('small', { style: { position: 'absolute', top: '4px', left: '8px', fontSize: '11px', opacity: 0.4 } }, String(i + 1)))));
        tilesEl.querySelectorAll('.btn').forEach((b) => (b.style.position = 'relative'));
        opsEl.replaceChildren(...Object.keys(OPS).map((o) => h('button.btn', { style: { minHeight: '54px', fontSize: '26px', fontWeight: 900, background: op === o ? 'rgba(124,92,255,.5)' : '' }, onclick: () => { if (selA) { op = o; tone(600, 0.03, { vol: 0.05 }); render(); } } }, o)));
        const c = closest(); best.textContent = c === tir.target ? '🎯 Le compte est bon !' : `Plus proche : ${c} (écart ${Math.abs(c - tir.target)})`;
        logEl.textContent = hist.map((x) => x.txt).join(' · ');
      };
      const tapTile = (t) => {
        if (done) return;
        if (!selA || !op) { selA = selA === t ? null : t; op = null; tone(800, 0.03, { vol: 0.05 }); return render(); }
        if (t === selA) return;
        const a = selA.v, b = t.v, v = OPS[op](a, b);
        if (v == null) { sfx.bad(); best.textContent = op === '−' ? 'Le résultat doit rester positif' : 'La division doit tomber juste'; selA = null; op = null; return render(); }
        hist.push({ tiles: tiles.slice(), txt: `${a} ${op} ${b} = ${v}` });
        tiles = tiles.filter((x) => x !== selA && x !== t); const nt = { v, id: 100 + hist.length }; tiles.push(nt); selA = nt; op = null; sfx.pop();
        render();
        if (v === tir.target) finish();
      };
      const undo = () => { if (done || !hist.length) return; tiles = hist.pop().tiles; selA = null; op = null; render(); };
      const finish = () => {
        if (done) return; done = true; keyH = null;
        const c = closest(), secs = (performance.now() - t0) / 1000;
        if (c === tir.target) { sfx.win(); vibrate(30); if (secs < 10) quick = true; if (tiles.length === 1 && hist.length === 5) all6 = true; } else sfx.lose();
        resolve({ best: c, gap: Math.abs(c - tir.target), secs, hist: hist.map((x) => x.txt) });
      };
      keyH = (e) => {
        const n = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Numpad1', 'Numpad2', 'Numpad3', 'Numpad4', 'Numpad5', 'Numpad6'].indexOf(e.code);
        if (n >= 0 && e.key !== '+' && e.key !== '/' && e.key !== '*') { const t = tiles[n % 6]; if (t) tapTile(t); return; }
        const o = { '+': '+', '-': '−', '*': '×', x: '×', X: '×', '/': '÷', ':': '÷' }[e.key]; if (o && selA) { e.preventDefault(); op = o; render(); }
        if (e.code === 'Backspace') { e.preventDefault(); undo(); }
        if (e.code === 'Enter') { e.preventDefault(); finish(); }
      };
      area.replaceChildren(h('div.faint', { style: { fontWeight: 800, letterSpacing: '.08em', fontSize: '13px' } }, `${who ? who + ' · ' : ''}CIBLE`), target, timer, tilesEl, opsEl, best, logEl,
        h('div.btn-row', h('button.btn', { onclick: undo }, '↶ Annuler'), h('button.btn.btn-primary', { onclick: finish }, '✔ Je garde ça')),
        keyHint(h('span', 'Plaques 1-6 · opérations + − × / · ⌫ annuler · Entrée valider')));
      render();
      const iv = ctx.interval(() => {
        if (done) return clearInterval(iv); left = SECS - (performance.now() - t0) / 1000;
        timer.firstChild.style.width = `${Math.max(0, left / SECS) * 100}%`;
        if (left <= 5 && Math.ceil(left) !== Math.ceil(left + 0.1)) sfx.tick();
        if (left <= 0) { clearInterval(iv); finish(); }
      }, 100);
    });

    const pointsFor = (r) => (r.gap === 0 ? 100 + Math.max(0, Math.round(SECS - r.secs)) : r.gap === 1 ? 60 : r.gap <= 5 ? 30 : 0);
    const recap = (tir, lines) => new Promise((res) => area.replaceChildren(h('div.card', { style: { textAlign: 'center', maxWidth: '440px' } },
      h('h2', `Cible ${tir.target}`), ...lines,
      h('p.faint', { style: { fontSize: '14px' } }, `Une solution : ${tir.steps.join(' · ')}`),
      h('button.btn.btn-primary.btn-lg.btn-block', { onclick: res }, 'Suite'))));

    for (let r = 0; r < rounds; r++) {
      const tir = draw(R, r + (duo ? 1 : 0));
      if (!duo) {
        ctx.hud({ m: `🧮 ${r + 1}/${rounds}`, s: `${pl[0].pts} pts` });
        const res = await play(tir); if (!ctx.alive) return;
        const p = pointsFor(res); pl[0].pts += p; if (res.gap === 0) exact++;
        ctx.hud({ m: `🧮 ${r + 1}/${rounds}`, s: `${pl[0].pts} pts` });
        await recap(tir, [h('p', { style: { fontSize: '20px', fontWeight: 800 } }, res.gap === 0 ? `🎯 Pile en ${Math.round(res.secs)} s · +${p} pts` : `Tu as fait ${res.best} (écart ${res.gap}) · +${p} pts`)]);
      } else {
        ctx.hud({ m: `Manche ${r + 1}/${rounds}`, s: `${pl[0].wins} – ${pl[1].wins}` });
        const out = [];
        for (let k = 0; k < 2; k++) { await passTo(area, { name: pl[k].name, color: k ? '#ff5c7a' : '#4cc9f0', emoji: k ? '🔴' : '🔵' }, 'Même tirage pour les deux. L’autre ne regarde pas !', 'Prêt'); if (!ctx.alive) return; out.push(await play(tir, pl[k].name)); if (!ctx.alive) return; }
        const w = out[0].gap !== out[1].gap ? (out[0].gap < out[1].gap ? 0 : 1) : out[0].secs <= out[1].secs ? 0 : 1;
        pl[w].wins++;
        await recap(tir, [...out.map((o, k) => h('p', `${pl[k].name} : ${o.best} (écart ${o.gap}, ${Math.round(o.secs)} s)`)), h('p', { style: { fontSize: '20px', fontWeight: 800 } }, `${pl[w].name} gagne la manche !`)]);
      }
      if (!ctx.alive) return;
    }
    if (duo) {
      const [a, b] = pl; return ctx.end({ multi: true, win: true, emoji: '🧮', display: `${a.wins} – ${b.wins}`, title: `${a.wins > b.wins ? a.name : b.name} gagne !`, label: `${rounds} tirages` });
    }
    const s = pl[0].pts;
    ctx.end({ score: s, display: `${s} pts`, emoji: '🧮', board: mode === 'solo' ? null : mode, title: exact === 5 ? 'Le compte est bon !' : exact >= 3 ? 'Calculateur' : 'Bien tenté',
      label: `${exact}/5 cibles pile`, feats: [exact === 5 && 'pile', quick && 'eclair', all6 && 'six'].filter(Boolean) });
  },
};
