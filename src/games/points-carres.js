import { h } from '../core/dom.js';
import { sfx, vibrate, tone } from '../core/sfx.js';
import { createCanvas, loop } from '../core/canvas.js';
import { fitField } from './kit.js';
import { playerSetup } from '../core/players.js';
import { joinDuel, duelEnd, opponentLeft } from '../core/duel-net.js';

/** Plateau de n × n carrés. Traits : horizontaux H[y][x] (y ≤ n), verticaux V[y][x] (x ≤ n). */
export function makeBoard(n) {
  const lines = [];
  for (let y = 0; y <= n; y++) for (let x = 0; x < n; x++) lines.push({ h: true, x, y });
  for (let y = 0; y < n; y++) for (let x = 0; x <= n; x++) lines.push({ h: false, x, y });
  lines.forEach((l, i) => { l.i = i; l.by = 0; });
  // carrés touchés par chaque trait
  const boxOf = (x, y) => (x >= 0 && y >= 0 && x < n && y < n ? y * n + x : -1);
  for (const l of lines) l.boxes = (l.h ? [boxOf(l.x, l.y - 1), boxOf(l.x, l.y)] : [boxOf(l.x - 1, l.y), boxOf(l.x, l.y)]).filter((b) => b >= 0);
  const sides = Array.from({ length: n * n }, () => []);
  for (const l of lines) for (const b of l.boxes) sides[b].push(l.i);
  return { n, lines, sides, owner: Array(n * n).fill(0) };
}
const drawn = (B, b) => B.sides[b].filter((i) => B.lines[i].by).length;

/** Combien de carrés l'adversaire pourrait enchaîner si on trace `li` (simulation gourmande). */
function giveaway(B, li) {
  const by = B.lines.map((l) => l.by); by[li] = 9;
  const cnt = (b) => B.sides[b].filter((i) => by[i]).length;
  let taken = 0, again = true;
  while (again) {
    again = false;
    for (let b = 0; b < B.sides.length; b++) if (cnt(b) === 3) { const free = B.sides[b].find((i) => !by[i]); by[free] = 9; taken++; again = true; }
  }
  return taken;
}
export function botLine(B, rnd) {
  const free = B.lines.filter((l) => !l.by);
  const grab = free.find((l) => l.boxes.some((b) => drawn(B, b) === 3)); if (grab) return grab.i;
  const safe = free.filter((l) => l.boxes.every((b) => drawn(B, b) < 2));
  if (safe.length) return safe[Math.floor(rnd() * safe.length)].i;
  let best = 1e9, pick = free[0].i;
  for (const l of free) { const g = giveaway(B, l.i) + rnd() * 0.5; if (g < best) { best = g; pick = l.i; } }
  return pick;
}

export default {
  async start(ctx) {
    let mode = ctx.mode || 'bot';
    const net = mode === 'online' ? await joinDuel(ctx) : null;
    if (!ctx.alive) return;
    if (mode === 'online' && !net) mode = 'bot';
    const multi = mode === 'tour', vsBot = !multi && !net;
    let players;
    if (net) players = net.names.map((name, i) => ({ name: name + (i === net.side ? ' (toi)' : ''), color: ['#4cc9f0', '#ff5c7a'][i], emoji: ['🔵', '🔴'][i] }));
    else if (multi) { players = await playerSetup(ctx.stage, { min: 2, max: 4, title: 'Qui joue ?' }); if (!ctx.alive) return; }
    else players = [{ name: 'Toi', color: '#4cc9f0', emoji: '🙂' }, { name: 'Ordi', color: '#ff5c7a', emoji: '🤖' }];
    players.forEach((p) => (p.pts = 0));
    const n = mode === 'grand' || (multi && players.length > 2) ? 5 : 4;
    const B = makeBoard(n);
    const view = createCanvas(ctx.stage); ctx.onCleanup(view.destroy);
    const { g } = view; const S = 60, M = 30, L = n * S + M * 2; const F = fitField(view, L, L + 50);
    let turn = 0, busy = false, over = false, chainNow = 0, bestChain = 0, hoverI = -1, flash = [];
    const paint = () => ctx.hud(Object.fromEntries(players.map((p, i) => [`p${i}`, `${p.emoji} ${p.pts}`])));
    const lineXY = (l) => (l.h ? [M + l.x * S, M + l.y * S, M + (l.x + 1) * S, M + l.y * S] : [M + l.x * S, M + l.y * S, M + l.x * S, M + (l.y + 1) * S]);
    const nearest = (p) => {
      let best = 18, pick = -1;
      for (const l of B.lines) { if (l.by) continue; const [x1, y1, x2, y2] = lineXY(l), mx = (x1 + x2) / 2, my = (y1 + y2) / 2; const d = l.h ? Math.hypot((p.x - mx) * 0.55, p.y - my) : Math.hypot(p.x - mx, (p.y - my) * 0.55); if (d < best) { best = d; pick = l.i; } }
      return pick;
    };
    const play = (li, remote = false) => {
      if (net && !remote) net.send({ li });
      const l = B.lines[li]; l.by = turn + 1; let got = 0;
      for (const b of l.boxes) if (drawn(B, b) === 4) { B.owner[b] = turn + 1; got++; players[turn].pts++; flash.push({ b, t: 0.5 }); }
      if (got) { chainNow += got; if (turn === 0) bestChain = Math.max(bestChain, chainNow); sfx.combo(Math.min(8, chainNow)); vibrate(12); }
      else { tone(500 + turn * 60, 0.04, { type: 'triangle', vol: 0.08 }); chainNow = 0; turn = (turn + 1) % players.length; }
      paint();
      if (B.lines.every((x) => x.by)) { finish(); return; }
      if (vsBot && turn === 1) { busy = true; ctx.timeout(() => { busy = false; play(botLine(B, ctx.rng.float)); }, got ? 420 : 520); }
    };
    const finish = () => {
      over = true; busy = true;
      if (net) { const me = players[net.side].pts, op = players[1 - net.side].pts; return ctx.timeout(() => duelEnd(ctx, net, { win: me > op, draw: me === op, emoji: '🔲', display: `${me} – ${op}`, label: 'carrés' }), 1000); }
      if (multi) { const top = [...players].sort((a, b) => b.pts - a.pts); return ctx.timeout(() => ctx.end({ multi: true, win: true, emoji: '🔲', display: players.map((p) => `${p.emoji} ${p.pts}`).join(' · '), title: top[0].pts === top[1].pts ? 'Égalité !' : `${top[0].name} gagne !`, label: `${n * n} carrés` }), 1000); }
      const diff = players[0].pts - players[1].pts, won = diff > 0; won ? sfx.win() : sfx.lose();
      ctx.timeout(() => ctx.end({ score: diff, display: `${players[0].pts} – ${players[1].pts}`, emoji: won ? '🏆' : '🔲', win: won, record: won, board: mode === 'grand' ? 'grand' : null,
        title: won ? 'Carré gagnant !' : diff === 0 ? 'Égalité' : 'L’ordi a fermé plus de carrés', label: won ? `+${diff} carré${diff > 1 ? 's' : ''}` : 'Évite de tracer le 3e côté d’un carré !',
        feats: [bestChain >= 4 && 'chaine', won && players[1].pts <= 2 && 'blanc', won && mode === 'grand' && 'grand'].filter(Boolean) }), 1000);
    };
    ctx.on(view.canvas, 'pointermove', (e) => { hoverI = nearest(F.local(e)); });
    ctx.on(view.canvas, 'pointerdown', (e) => { if (busy || over || (vsBot && turn === 1) || (net && turn !== net.side)) return; const i = nearest(F.local(e)); if (i >= 0) play(i); });
    const draw = (dt) => {
      g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); g.clearRect(0, 0, view.w, view.h); F.begin(g);
      flash = flash.filter((f) => (f.t -= dt) > 0);
      for (let b = 0; b < n * n; b++) {
        const o = B.owner[b]; if (!o) continue; const p = players[o - 1], x = M + (b % n) * S, y = M + Math.floor(b / n) * S, f = flash.find((q) => q.b === b);
        g.fillStyle = p.color; g.globalAlpha = f ? 0.4 + f.t : 0.35; g.fillRect(x + 3, y + 3, S - 6, S - 6); g.globalAlpha = 1;
        g.font = `${S * 0.45}px system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(p.emoji, x + S / 2, y + S / 2 + 2);
      }
      for (const l of B.lines) {
        const [x1, y1, x2, y2] = lineXY(l);
        if (l.by) { g.strokeStyle = players[l.by - 1].color; g.lineWidth = 6; }
        else if (l.i === hoverI && !busy && !over) { g.strokeStyle = players[turn].color; g.globalAlpha = 0.5; g.lineWidth = 6; }
        else { g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 3; }
        g.lineCap = 'round'; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.globalAlpha = 1;
      }
      g.fillStyle = '#fff'; for (let y = 0; y <= n; y++) for (let x = 0; x <= n; x++) { g.beginPath(); g.arc(M + x * S, M + y * S, 5, 0, 7); g.fill(); }
      if (!over) { const p = players[turn]; g.fillStyle = p.color; g.font = '800 18px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(`${p.emoji} ${net ? (turn === net.side ? 'À toi !' : `${net.opp} réfléchit…`) : multi ? p.name : turn ? 'L’ordi réfléchit…' : 'À toi !'}${chainNow ? ' · rejoue !' : ''}`, L / 2, L + 22); }
      F.end(g);
    };
    if (net) {
      net.onMove((m) => { if (!over && B.lines[m.li] && !B.lines[m.li].by) play(m.li, true); });
      net.onLeft((m) => { if (!over && ctx.alive) { over = true; opponentLeft(ctx, m.name, () => duelEnd(ctx, net, { win: true, label: 'forfait' })); } });
    }
    paint(); const stop = loop(draw); ctx.onCleanup(stop);
  },
};
