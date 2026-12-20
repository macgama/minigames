import { h } from '../core/dom.js';
import { sfx, vibrate } from '../core/sfx.js';
import { makeRng } from '../core/rng.js';
import { daySeed, choiceGrid } from './kit.js';
import { keyHint } from '../core/keys.js';

const PRIMES = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53];

/** Une suite de nombres du niveau donné : { terms, answer, rule }. */
function numberSeq(R, lvl) {
  const pick = R.pick;
  const gens = {
    1: [() => { const a = R.int(1, 20), d = R.int(2, 9); return { t: (i) => a + d * i, rule: `+${d} à chaque fois` }; },
      () => { const a = R.int(1, 5); return { t: (i) => a * 2 ** i, rule: '×2 à chaque fois' }; },
      () => { const a = R.int(60, 99), d = R.int(3, 8); return { t: (i) => a - d * i, rule: `−${d} à chaque fois` }; }],
    2: [() => { const a = R.int(1, 3); return { t: (i) => a * 3 ** i, rule: '×3 à chaque fois' }; },
      () => { const s = R.int(1, 4); return { t: (i) => (i + s) ** 2, rule: 'les carrés' }; },
      () => { const a = R.int(1, 10), x = R.int(2, 6), y = R.int(7, 12); return { t: (i) => a + Math.ceil(i / 2) * x + Math.floor(i / 2) * y, rule: `+${x} puis +${y}, en alternance` }; },
      () => { const a = R.int(1, 9); return { t: (i) => a + (i * (i + 1)) / 2, rule: '+1, +2, +3, +4…' }; }],
    3: [() => { const a = R.int(1, 4), b = R.int(2, 6); const f = [a, b]; for (let i = 2; i < 8; i++) f.push(f[i - 1] + f[i - 2]); return { t: (i) => f[i], rule: 'chaque terme = la somme des deux précédents' }; },
      () => { const s = R.int(0, 5); return { t: (i) => PRIMES[i + s], rule: 'les nombres premiers' }; },
      () => { const s = R.int(1, 3); return { t: (i) => (i + s) ** 2 + 1, rule: 'carrés + 1' }; },
      () => { const a = R.int(2, 5); return { t: (i) => a * 2 ** i - 1, rule: '×2 puis +1' }; }],
    4: [() => { const a = R.int(1, 5), b = R.int(20, 30), d1 = R.int(2, 5), d2 = R.int(2, 4); return { t: (i) => (i % 2 === 0 ? a + d1 * (i / 2) : b - d2 * ((i - 1) / 2)), rule: 'deux suites mélangées : une monte, une descend' }; },
      () => { const s = R.int(1, 3); return { t: (i) => (i + s) ** 3, rule: 'les cubes' }; },
      () => { const a = R.int(1, 6); let v = a; const arr = [a]; for (let i = 1; i < 8; i++) { v += 2 ** i; arr.push(v); } return { t: (i) => arr[i], rule: 'les écarts doublent : +2, +4, +8…' }; },
      () => { const a = R.int(2, 4); const arr = [a]; for (let i = 1; i < 8; i++) arr.push(arr[i - 1] * 2 + 1); return { t: (i) => arr[i], rule: '×2 puis +1' }; }],
  };
  const g = pick(gens[Math.min(4, lvl)])(), n = lvl >= 3 ? 5 : 4;
  const terms = Array.from({ length: n }, (_, i) => g.t(i)), answer = g.t(n);
  const step = Math.max(1, Math.abs(answer - terms[n - 1]));
  const opts = new Set([answer]);
  for (const d of R.shuffle([1, -1, 2, -2, step, -step, Math.ceil(step / 2), 3])) { if (opts.size >= 4) break; const v = answer + d; if (v > 0 && !terms.includes(v)) opts.add(v); }
  while (opts.size < 4) opts.add(answer + opts.size * 7);
  return { show: terms.map(String), answer: String(answer), options: R.shuffle([...opts].map(String)), rule: g.rule };
}

/** Une suite de formes ou d'emojis. */
function shapeSeq(R, lvl) {
  const sets = [['🔴', '🔵', '🟢', '🟡', '🟣'], ['🍎', '🍌', '🍇', '🍓', '🍊'], ['⭐', '🌙', '☀️', '☁️', '⚡'], ['🐶', '🐱', '🐭', '🐰', '🦊']];
  const S = R.shuffle(R.pick(sets));
  const gens = [
    () => { const p = [S[0], S[1]]; return { f: (i) => p[i % 2], rule: 'motif qui se répète par 2' }; },
    () => { const p = [S[0], S[1], S[2]]; return { f: (i) => p[i % 3], rule: 'motif qui se répète par 3' }; },
    () => { const a = ['⬆️', '➡️', '⬇️', '⬅️']; const k = R.pick([1, 3]); return { f: (i) => a[(i * k) % 4], rule: k === 1 ? 'la flèche tourne d’un quart de tour' : 'la flèche tourne dans l’autre sens', pool: a }; },
    () => { return { f: (i) => S[0].repeat(i + 1), rule: 'un de plus à chaque fois', grow: true }; },
    () => { const p = [S[0], S[0], S[1]]; return { f: (i) => p[i % 3], rule: 'deux pareils, puis un autre' }; },
    () => { const a = ['🕐', '🕒', '🕔', '🕖', '🕘', '🕚', '🕐']; return { f: (i) => a[i], rule: 'l’aiguille avance de 2 heures', pool: a }; },
    () => { const p = [S[0], S[1], S[2], S[1]]; return { f: (i) => p[i % 4], rule: 'aller-retour' }; },
    () => { return { f: (i) => [S[0], S[1]][i % 2].repeat(Math.floor(i / 2) + 1), rule: 'en alternance, et un de plus tous les deux', grow: true }; },
  ];
  const pool = lvl <= 1 ? gens.slice(0, 3) : lvl === 2 ? gens.slice(1, 6) : gens.slice(3);
  const g = R.pick(pool)(), n = 5;
  const show = Array.from({ length: n }, (_, i) => g.f(i)), answer = g.f(n);
  const opts = new Set([answer]);
  const cand = g.grow ? [g.f(n - 1), g.f(n + 1), S[1].repeat(n + 1), S[0].repeat(n)] : [...(g.pool || S)];
  for (const c of R.shuffle(cand)) { if (opts.size >= 4) break; opts.add(c); }
  for (const c of S) { if (opts.size >= 4) break; opts.add(c); }
  return { show, answer, options: R.shuffle([...opts]), rule: g.rule, emoji: true };
}

export default {
  start(ctx) {
    const mode = ctx.mode || 'classic', nums = mode === 'nombres';
    const R = mode === 'jour' ? makeRng(daySeed('suite-logique')) : ctx.rng;
    let qi = 0, score = 0, lives = 3, good = 0, fast = 0, expert = false, t0 = 0, busy = false, q;
    const head = h('div.faint', { style: { fontWeight: 800, letterSpacing: '.08em', fontSize: '13px' } });
    const seqEl = h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '8px', justifyContent: 'center', alignItems: 'center', maxWidth: '94vw' } });
    const msg = h('div', { style: { minHeight: '44px', fontWeight: 700, maxWidth: '520px' } });
    const opts = h('div');
    ctx.stage.append(h('div.center-stage', { style: { gap: '16px' } }, head, seqEl, msg, opts, keyHint(h('span', 'Touches 1 2 3 4'))));
    const paint = () => ctx.hud({ pts: `${score} pts`, v: '❤️'.repeat(lives) || '💀' });
    const ask = () => {
      const lvl = 1 + Math.floor(qi / 3);
      q = nums || (!nums && mode !== 'classic' && R.chance(0.6)) || (mode === 'classic' && R.chance(0.5)) ? numberSeq(R, lvl) : shapeSeq(R, lvl);
      q.lvl = lvl; busy = false; t0 = performance.now(); msg.textContent = '';
      head.textContent = `SUITE ${qi + 1}/12 · NIVEAU ${lvl}`;
      const box = (txt, k) => h('div', { style: { minWidth: '52px', padding: '10px 12px', borderRadius: '14px', background: k ? 'rgba(124,92,255,.35)' : 'rgba(255,255,255,.08)', border: k ? '2px dashed #b388ff' : '0', fontWeight: 900, fontSize: q.emoji ? 'clamp(20px,6vw,30px)' : 'clamp(20px,6vw,32px)' } }, txt);
      seqEl.replaceChildren(...q.show.map((s) => box(s)), box('?', true));
      opts.replaceChildren(choiceGrid(q.options, (o, el) => answer(o, el), { style: () => ({ fontSize: q.emoji ? '24px' : '22px' }) }));
    };
    const answer = (o, el) => {
      if (busy) return; busy = true; const secs = (performance.now() - t0) / 1000;
      const right = o === q.answer;
      if (right) { const pts = 50 + q.lvl * 25 + Math.max(0, Math.round(50 - secs * 5)); score += pts; good++; if (secs < 3) fast++; if (q.lvl >= 4) expert = true; sfx.ok(); vibrate(8); el.style.background = 'rgba(61,220,151,.45)'; msg.innerHTML = ''; msg.append(h('div', { style: { color: 'var(--good, #3ddc97)' } }, `+${pts} · ${q.rule}`)); }
      else { lives--; sfx.bad(); vibrate([30, 30]); ctx.shake(4); el.style.background = 'rgba(255,61,90,.4)'; msg.innerHTML = ''; msg.append(h('div', `C’était ${q.answer} : ${q.rule}`)); [...opts.querySelectorAll('button')].find((b) => b.textContent === q.answer)?.style.setProperty('background', 'rgba(61,220,151,.45)'); }
      paint();
      ctx.timeout(() => { qi++; if (qi >= 12 || lives <= 0) finish(); else ask(); }, right ? 1100 : 2300);
    };
    const finish = () => ctx.end({ score, display: `${score} pts`, emoji: '🔢', board: mode === 'classic' ? null : mode, title: good === 12 ? 'Esprit logique !' : good >= 8 ? 'Bien raisonné' : 'Les suites ont gagné', label: `${good}/12 suites trouvées`,
      feats: [good === 12 && 'parfait', fast >= 5 && 'eclair', expert && 'expert'].filter(Boolean) });
    ctx.on(window, 'keydown', (e) => { const k = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Numpad1', 'Numpad2', 'Numpad3', 'Numpad4'].indexOf(e.code) % 4; if (k >= 0 && !busy && e.code.match(/\d/)) { const b = opts.querySelectorAll('button')[k]; if (b) b.click(); } });
    paint(); ask();
  },
};
