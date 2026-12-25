/**
 * Mode Fête : le classement sous forme de parcours (1 point = 1 case, le trophée au bout),
 * et l'entrée en scène de la manche finale. Affichage seulement : les places et les points viennent de mode-fete.js.
 */
import '../styles/fete-parcours.css';
import { h } from '../core/dom.js';
import { sfx } from '../core/sfx.js';
import { avatar, medal, names, ptsTxt, teamBar } from './fete-ui.js';

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// Tracé : trois lignes droites reliées par deux demi-tours, de bas en haut (repère de 800 x 440)
const W = 800, H = 440, R = 68, TURN = Math.PI * R, X0 = 84, X1 = 652, X2 = 140, X3 = 640, Y = [368, 232, 96];
const LEGS = [X1 - X0, TURN, X1 - X2, TURN, X3 - X2], TOTAL = LEGS.reduce((a, b) => a + b);
const PATH = `M${X0} ${Y[0]}H${X1}A${R} ${R} 0 0 0 ${X1} ${Y[1]}H${X2}A${R} ${R} 0 0 1 ${X2} ${Y[2]}H${X3}`;
/** Point du tracé, u de 0 (départ) à 1 (trophée). */
function at(u) {
  let d = Math.max(0, Math.min(1, u)) * TOTAL, i = 0;
  while (i < 4 && d > LEGS[i]) d -= LEGS[i++];
  if (i === 0) return [X0 + d, Y[0]];
  if (i === 2) return [X1 - d, Y[1]];
  if (i === 4) return [X2 + d, Y[2]];
  const a = d / R, side = i === 1 ? 1 : -1, x = i === 1 ? X1 : X2, y = (i === 1 ? Y[0] + Y[1] : Y[1] + Y[2]) / 2;
  return [x + side * Math.sin(a) * R, y + Math.cos(a) * R];
}
/** Longueur du parcours : le trophée reste toujours devant le premier, il ne se gagne qu'au podium. */
const goalFor = (lead) => [20, 30, 40, 60, 80, 100, 150, 200].find((n) => n >= lead + 4) || lead + 50;

const TREE = '<g><path d="M-4 0h8v16h-8z" fill="#7a4a22"/><circle cy="-10" r="17" fill="#2c8f4c"/><circle cx="-6" cy="-15" r="8" fill="#45ad63"/></g>';
const BUSH = '<g><ellipse rx="19" ry="11" fill="#2c8f4c"/><ellipse cx="-6" cy="-4" rx="8" ry="5" fill="#45ad63"/><g fill="#ffd9ec"><circle cx="8" cy="-2" r="2.6"/><circle cx="-10" cy="3" r="2.6"/></g></g>';
const HUT = '<g><path d="M-18 0h36v24h-36z" fill="#ffe3b8"/><path d="M-25 2 0-20 25 2z" fill="#d8452f"/><path d="M-5 24V9H5v15z" fill="#7a4a22"/></g>';
function board(goal) {
  const dots = Array.from({ length: goal - 1 }, (_, i) => i + 1).map((n) => {
    const [x, y] = at(n / goal), ten = n % 10 === 0, five = n % 5 === 0;
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${ten ? 13 : five ? 8 : Math.min(6, (TOTAL / goal) * 0.22)}" fill="${ten ? '#ff8a00' : five ? '#ffc53d' : '#fff'}" stroke="#a86a16" stroke-width="2"/>${ten ? `<text x="${x.toFixed(1)}" y="${(y + 4.5).toFixed(1)}" text-anchor="middle" font-size="12.5" font-weight="900" fill="#fff">${n}</text>` : ''}`;
  }).join('');
  const put = (svg, spots) => spots.map(([x, y]) => `<g transform="translate(${x} ${y})">${svg}</g>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><defs><linearGradient id="pc-g" x2="0" y2="1"><stop stop-color="#8ad07a"/><stop offset="1" stop-color="#4fae5c"/></linearGradient></defs>
<rect width="${W}" height="${H}" fill="url(#pc-g)"/><path d="M0 60q120-50 260-20t260-14 280 10V0H0z" fill="#9edc8b"/><path d="M300 440c10-30 50-42 90-38s70 14 84 38zM420 172c40-20 110-10 130 10-30 20-110 16-130-10z" fill="#5cc3f2"/><path d="M438 170c30-10 70-6 92 6" stroke="#fff" stroke-width="3" opacity=".6" fill="none"/>
<path d="${PATH}" fill="none" stroke="#a86a16" stroke-width="46" stroke-linecap="round"/><path d="${PATH}" fill="none" stroke="#f0c98c" stroke-width="38" stroke-linecap="round"/>${dots}
${put(TREE, [[34, 168], [28, 296], [250, 168], [600, 304], [770, 330], [560, 24], [216, 26]])}${put(BUSH, [[330, 166], [470, 300], [180, 306], [756, 412], [420, 30]])}${put(HUT, [[620, 158], [110, 290]])}
<g transform="translate(${X0 - 34} ${Y[0] - 70})"><path d="M0 0v92" stroke="#5d3514" stroke-width="5"/><path d="M2 2h40l-9 13 9 13H2z" fill="#e8112d"/></g></svg>`;
}

/** Classement de la soirée : le parcours, et la liste où chacun glisse de son ancienne place vers la nouvelle. */
export function standingsScene({ before, after, news, height, teams }) {
  const n = after.length, narrow = innerWidth <= 900, was = new Map(before.map((b) => [b.p, b]));
  const goal = goalFor(Math.max(...after.map((e) => e.v), ...before.map((e) => e.v)));
  const boardH = narrow ? 0 : Math.max(230, Math.min(height - 6, 560)), boardW = Math.round(boardH * W / H), rowH = narrow ? Math.max(30, Math.min(44, Math.floor((height - innerWidth * 0.55) / n))) : Math.max(26, Math.min(58, Math.floor(boardH / n)));

  // ——— Pions : ceux qui ont le même nombre de points se serrent sur la même case ———
  const spot = (list, p) => {
    const v = list.find((e) => e.p === p).v, mates = list.filter((e) => e.v === v), i = mates.findIndex((e) => e.p === p), line = Math.floor(i / 4), inLine = Math.min(4, mates.length - line * 4), [x, y] = at(v / goal);
    return { v, x: x / W * 100, y: y / H * 100, dx: ((i % 4) - (inLine - 1) / 2) * 62, dy: -line * 62 - 22, z: 100 - line * 10 + i };
  };
  const css = (s, hop = 0) => ({ left: `${s.x}%`, top: `${s.y}%`, transform: `translate(${s.dx - 50}%, ${s.dy - 50 - hop}%)` });
  const top = after.some((e) => e.v);
  const pawns = after.map((e) => {
    const a = spot(before, e.p), b = spot(after, e.p), el = h('span.pawn', { style: { ...css(b), zIndex: b.z } }, top && e.place === 1 ? h('i.crown', '👑') : '', avatar(e.p, 40));
    const steps = Math.abs(b.v - a.v);
    if (!still() && (steps || a.dx !== b.dx || a.dy !== b.dy)) {
      const frames = [css(a)];
      for (let k = 1; k <= steps; k++) {
        const u = (v) => { const [x, y] = at(v / goal); return { x: x / W * 100, y: y / H * 100, dx: a.dx + (b.dx - a.dx) * (k / steps), dy: a.dy + (b.dy - a.dy) * (k / steps) }; }, dir = Math.sign(b.v - a.v);
        frames.push(css(u(a.v + dir * (k - 0.5)), 55), css(k === steps ? b : u(a.v + dir * k)));
      }
      if (!steps) frames.push(css(b));
      el.animate(frames, { duration: Math.min(2400, 420 + steps * 260), delay: 700, easing: 'linear', fill: 'backwards' });
    }
    return el;
  });
  const map = h('div.parcours', { class: n > 8 ? 'many' : '', translate: 'no' }, h('div.land', { html: board(goal) }), h('span.cup', '🏆'), pawns);

  // ——— Liste ———
  const list = h('div.ranks', { style: { height: `${n * rowH}px` } }, after.map((e, i) => {
    const old = was.get(e.p), from = before.indexOf(old), up = before.some((b) => b.v) ? old.place - e.place : 0, pts = h('b.pts', String(old.v));
    const row = h('div.fete-row', { class: e.place === 1 ? 'top' : '', style: { position: 'absolute', left: 0, right: 0, top: `${i * rowH}px`, height: `${rowH - 5}px`, minHeight: 0, paddingBlock: 0 } },
      h('span.rk', e.v ? medal(e.place) : `${e.place}.`), avatar(e.p, Math.min(42, rowH - 9)), h('span.nm', { translate: 'no', style: { color: e.p.color } }, e.p.name),
      h('span.mv', { style: { color: up > 0 ? '#3ddc97' : '#ff7a90' } }, up ? (up > 0 ? `▲ ${up}` : `▼ ${-up}`) : ''), pts);
    if (!still()) row.animate([{ transform: `translateY(${(from - i) * rowH}px)` }, { transform: 'none' }], { duration: 800, delay: 1500, easing: 'cubic-bezier(.3,1.3,.5,1)', fill: 'backwards' });
    const d = e.v - old.v;
    if (d < 0) setTimeout(() => { if (pts.isConnected) { pts.textContent = String(e.v); pts.style.color = '#ff7a90'; sfx.bad(); } }, 700); // points perdus à cause d'un bonus
    for (let k = 1; k <= d; k++) setTimeout(() => { if (pts.isConnected) { pts.textContent = String(old.v + k); sfx.tick(); } }, 700 + k * Math.min(260, 1800 / d));
    return row;
  }));
  return [h('div.big-msg', { style: { fontSize: 'clamp(24px,3.4vw,40px)' } }, 'Classement de la soirée'), teams ? teamBar(teams) : '', h('div.fete-map', { style: boardH ? { maxWidth: `${boardW + 352}px` } : {} }, map, list), news ? h('div.fete-news.anim-rise', { style: { animationDelay: '2.2s' } }, news) : ''];
}

/** Entrée en scène de la manche finale : les joueurs en tête arrivent un par un, le premier en dernier. */
export function finalScene(ranked) {
  const top = ranked.some((e) => e.v) ? ranked.filter((e) => e.place <= 3) : [], shown = top.slice(0, top.length > 5 ? 0 : 5).reverse();
  const lead = top.filter((e) => e.place === 1).map((e) => e.p);
  return h('div.finale', h('i.ray.a'), h('i.ray.b'), h('i.ray.c'), h('i.drape.l'), h('i.drape.r'), h('i.planks'),
    h('div.slam', 'MANCHE FINALE'), h('div.double', 'Points doublés'),
    shown.length ? h('div.stars', { translate: 'no' }, shown.map((e, i) => h('div.star', { class: e.place === 1 ? 'first' : '', style: { animationDelay: `${1.5 + i * 0.7}s` } }, avatar(e.p, e.place === 1 ? 120 : 92), h('b', { style: { color: '#fff' } }, e.p.name), h('small', `${medal(e.place)} ${ptsTxt(e.v)}`))))
      : lead.length ? h('div.stars', h('div.star', { style: { animationDelay: '1.5s' } }, h('b', { translate: 'no' }, names(lead)))) : '');
}
