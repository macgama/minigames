import { h } from '../core/dom.js';
import { sfx, vibrate, tone } from '../core/sfx.js';
import { makeRng } from '../core/rng.js';
import { daySeed, choiceGrid } from './kit.js';
import { keyHint } from '../core/keys.js';

const FRUITS = ['🍎', '🍌', '🍇', '🍓', '🍍', '🥝', '🍐', '🍒'];

/** Plateau de balance dessiné en CSS. tilt : -1 (gauche lourde) … 1 (droite lourde). */
function scale(left, right, tilt = 0) {
  const pan = (items) => h('div', { style: { minWidth: '96px', minHeight: '46px', padding: '6px 8px', borderRadius: '0 0 40px 40px', background: 'rgba(255,255,255,.1)', borderTop: '3px solid #ffd23f', display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'flex-end', gap: '2px', fontSize: 'clamp(18px,5vw,26px)', maxWidth: '42vw' } }, items);
  return h('div', { style: { display: 'grid', justifyItems: 'center' } },
    h('div', { style: { display: 'flex', alignItems: 'flex-end', gap: '18px', transform: `rotate(${tilt * 8}deg)`, transition: 'transform .6s cubic-bezier(.3,1.6,.5,1)' } }, pan(left), h('div', { style: { fontSize: '20px', paddingBottom: '10px', color: '#ffd23f' } }, tilt ? '' : '='), pan(right)),
    h('div', { style: { width: '5px', height: '12px', background: '#ffd23f' } }), h('div', { style: { width: '60px', height: '6px', borderRadius: '4px', background: '#ffd23f' } }));
}

export default {
  start(ctx) {
    const mode = ctx.mode || 'classic', pesee = mode === 'pesee';
    const R = mode === 'jour' ? makeRng(daySeed('balance')) : ctx.rng;
    const area = h('div.center-stage', { style: { gap: '12px' } }); ctx.stage.append(area);
    let qi = 0, score = 0, lives = 3, good = 0, quick4 = false, coinWins = 0, busy = false;
    const paint = () => ctx.hud({ pts: `${score} pts`, v: pesee ? `🪙 ${qi + 1}/6` : '❤️'.repeat(lives) || '💀' });

    // ---------- Énigmes ----------
    const puzzle = () => {
      const k = Math.min(4, 2 + Math.floor(qi / 3)), F = R.shuffle(FRUITS).slice(0, k), w = F.map(() => R.int(1, 9));
      const eqs = [];
      // 1re balance : n × fruit A = nombre
      const n0 = R.int(2, 4); eqs.push([[...Array(n0)].map(() => F[0]), w[0] * n0]);
      for (let i = 1; i < k; i++) {
        const prev = R.int(0, i - 1), np = R.int(1, 2), ni = R.int(1, 2);
        eqs.push([[...Array(np)].map(() => F[prev]).concat([...Array(ni)].map(() => F[i])), w[prev] * np + w[i] * ni]);
      }
      const cnt = F.map((_, i) => (i === k - 1 ? R.int(1, 2) : R.int(0, 1))), ans = cnt.reduce((s, c, i) => s + c * w[i], 0);
      const items = F.flatMap((f, i) => [...Array(cnt[i])].map(() => f));
      const opts = new Set([ans]); for (const d of R.shuffle([1, -1, 2, -2, 3, w[k - 1], -w[0]])) { if (opts.size >= 4) break; if (ans + d > 0) opts.add(ans + d); }
      while (opts.size < 4) opts.add(ans + opts.size + 3);
      busy = false; const t0 = performance.now();
      const msg = h('div', { style: { minHeight: '22px', fontWeight: 800 } });
      area.replaceChildren(h('div.faint', { style: { fontWeight: 800, letterSpacing: '.08em', fontSize: '13px' } }, `ÉNIGME ${qi + 1}/10 · ${k} FRUITS`),
        h('div', { style: { display: 'grid', gap: '10px', justifyItems: 'center' } }, eqs.map(([l, v]) => scale(l, [h('b', { style: { fontSize: '22px' } }, `${v} kg`)]))),
        h('div', { style: { fontWeight: 900, fontSize: '20px' } }, 'Combien pèse :'), scale(items, [h('b', { style: { fontSize: '26px', color: '#b388ff' } }, '?')]), msg,
        choiceGrid(R.shuffle([...opts]), (o, el) => {
          if (busy) return; busy = true; const secs = (performance.now() - t0) / 1000;
          if (o === ans) { const pts = 60 + k * 20 + Math.max(0, Math.round(40 - secs * 2)); score += pts; good++; if (k >= 4 && secs < 8) quick4 = true; sfx.ok(); el.style.background = 'rgba(61,220,151,.45)'; msg.textContent = `+${pts} pts`; }
          else { lives--; sfx.bad(); ctx.shake(4); el.style.background = 'rgba(255,61,90,.4)'; msg.textContent = `C’était ${ans} kg (${F.map((f, i) => `${f} = ${w[i]}`).join(', ')})`; }
          paint(); ctx.timeout(() => { qi++; if (qi >= 10 || lives <= 0) finish(); else puzzle(); }, o === ans ? 1100 : 2600);
        }, { cols: 4, label: (v) => `${v} kg` }),
        keyHint(h('span', 'Touches 1 2 3 4')));
    };

    // ---------- La fausse pièce ----------
    const coins = () => {
      const fake = R.int(0, 7); let left = new Set(), right = new Set(), weighs = 0, tilt = 0, phase = 'weigh';
      const msg = h('div', { style: { minHeight: '22px', fontWeight: 800 } });
      const render = () => {
        const coin = (i) => { const side = left.has(i) ? 'L' : right.has(i) ? 'R' : ''; return h('button.btn', { style: { width: '52px', height: '52px', borderRadius: '50%', padding: 0, fontSize: '15px', fontWeight: 900, background: side === 'L' ? 'rgba(76,201,240,.4)' : side === 'R' ? 'rgba(255,92,122,.4)' : 'radial-gradient(circle at 35% 30%, #fff3b0, #ffd23f 50%, #c99a1a)', color: '#3a2a00' },
          onclick: () => { if (busy) return; if (phase === 'pick') return pick(i); if (left.has(i)) { left.delete(i); right.add(i); } else if (right.has(i)) right.delete(i); else left.add(i); tilt = 0; tone(900, 0.03, { vol: 0.05 }); render(); } }, String(i + 1)); };
        area.replaceChildren(h('div.faint', { style: { fontWeight: 800, letterSpacing: '.08em', fontSize: '13px' } }, `PIÈCE TRUQUÉE ${qi + 1}/6 · PESÉES : ${weighs}/2`),
          scale([...left].map((i) => h('span', { style: { fontSize: '18px' } }, `🪙${i + 1}`)), [...right].map((i) => h('span', { style: { fontSize: '18px' } }, `🪙${i + 1}`)), tilt),
          h('p.muted', { style: { maxWidth: '460px' } }, phase === 'pick' ? 'Touche la pièce la plus lourde.' : 'Touche une pièce : 1 fois à gauche (bleu), 2 fois à droite (rouge), 3 fois pour la retirer.'),
          h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(4, auto)', gap: '10px', justifyContent: 'center' } }, [...Array(8).keys()].map(coin)),
          msg,
          h('div.btn-row', phase === 'weigh' && h('button.btn.btn-primary', { disabled: !left.size || !right.size || weighs >= 3, onclick: weigh }, '⚖️ Peser'), phase === 'weigh' && h('button.btn', { onclick: () => { phase = 'pick'; render(); } }, 'Je sais !')));
      };
      const weigh = () => {
        weighs++; const l = [...left].reduce((s, i) => s + (i === fake ? 11 : 10), 0), r = [...right].reduce((s, i) => s + (i === fake ? 11 : 10), 0);
        tilt = l > r ? -1 : r > l ? 1 : 0; tone(tilt ? 300 : 600, 0.2, { type: 'triangle', vol: 0.12 }); vibrate(15);
        msg.textContent = left.size !== right.size ? '⚠️ Pas le même nombre de pièces de chaque côté…' : tilt ? (tilt < 0 ? 'La gauche est plus lourde' : 'La droite est plus lourde') : 'Équilibre parfait';
        if (weighs >= 3) phase = 'pick';
        render();
      };
      const pick = (i) => {
        busy = true; const ok = i === fake;
        if (ok) { const pts = weighs <= 2 ? 200 : 100; score += pts; good++; if (weighs <= 2) coinWins++; sfx.win(); msg.textContent = `Bien vu ! +${pts} pts`; }
        else { sfx.bad(); ctx.shake(4); msg.textContent = `Raté, c’était la pièce ${fake + 1}`; }
        paint(); ctx.timeout(() => { busy = false; qi++; if (qi >= 6) finish(); else coins(); }, 1800);
      };
      render();
    };
    const finish = () => ctx.end({ score, display: `${score} pts`, emoji: '⚖️', board: mode === 'classic' ? null : mode,
      title: pesee ? (coinWins >= 5 ? 'Peseur d’or' : 'Fin des pesées') : good === 10 ? 'Juste milieu !' : good >= 7 ? 'Bien pesé' : 'Ça penche du mauvais côté',
      label: pesee ? `${good}/6 pièces trouvées` : `${good}/10 énigmes`,
      feats: [!pesee && good === 10 && 'parfait', coinWins >= 5 && 'pesee', quick4 && 'eclair'].filter(Boolean) });
    ctx.on(window, 'keydown', (e) => { const k = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code); if (k >= 0 && !pesee) area.querySelectorAll('.btn')[k]?.click(); });
    paint(); pesee ? coins() : puzzle();
  },
};
