import { h } from '../core/dom.js';
import { createCanvas, loop } from '../core/canvas.js';
import { sfx, vibrate } from '../core/sfx.js';
import { joinOnline, offlineNotice } from '../core/online.js';
import { VERT, JAUNE } from '../data/encres.js';

const S = 20, DURATION = 90, MAXE = 10, REGEN = 5; // énergie : 5 cases / s
const TEAMS = [{ name: 'Bleus', c: '#4cc9f0' }, { name: 'Rouges', c: '#ff3d5a' }, { name: 'Verts', c: VERT }, { name: 'Jaunes', c: JAUNE }];

function largest(grid, team) {
  const seen = new Uint8Array(S * S); let best = 0;
  for (let i = 0; i < S * S; i++) {
    if (grid[i] !== team || seen[i]) continue;
    let n = 0; const st = [i]; seen[i] = 1;
    while (st.length) { const k = st.pop(); n++; const x = k % S, y = (k / S) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, j = ny * S + nx; if (nx >= 0 && ny >= 0 && nx < S && ny < S && !seen[j] && grid[j] === team) { seen[j] = 1; st.push(j); } } }
    best = Math.max(best, n);
  }
  return best;
}

export default {
  async start(ctx) {
    // En ligne : la grille vit sur le serveur Pixel Sports, 4 équipes de vrais joueurs (+ robots). Sinon, 3 équipes de robots.
    const net = ctx.mode === 'online' ? await joinOnline(ctx, 'mg-pixelwar', { msgs: ['team', 'd', 'g', 'me', 'bonus', 'boom', 'end'], title: 'Pixel War en ligne' }) : null;
    if (!ctx.alive) return;
    if (ctx.mode === 'online' && !net) offlineNotice(ctx);
    const rng = ctx.rng, hard = ctx.mode === 'difficile';
    let me = 0, serverLeft = DURATION, netStarted = false;
    const teamName = (k) => TEAMS[k].name + (k === me ? ' (toi)' : '');
    const grid = new Int8Array(S * S).fill(-1);
    const bonus = new Set(); let bombs = 0, armed = false, bombsUsed = 0, nextBonus = 5, frenzy = false, peak = 0;
    const flash = new Float32Array(S * S);
    [[0, 0], [S - 1, 0], [0, S - 1], [S - 1, S - 1]].forEach(([x, y], t) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < S && ny < S) grid[ny * S + nx] = t; } });
    const view = createCanvas(ctx.stage); ctx.onCleanup(view.destroy);
    const { g } = view;
    let energy = MAXE, t = 0, painting = false, last = -1, scores = [9, 9, 9, 9];
    const bar = h('div.bar', { style: { width: 'min(50vw,300px)' } }, h('i', { style: { width: '100%', background: '#4cc9f0' } }));
    const bombBtn = h('button.btn.btn-sm', { style: { pointerEvents: 'auto' }, onclick: () => { if (!bombs) return; armed = !armed; paintBomb(); } });
    const paintBomb = () => { bombBtn.textContent = bombs ? `💣 ×${bombs}${armed ? ' · touche une case' : ''}` : '💣 ramasse ✨'; bombBtn.disabled = !bombs; bombBtn.style.background = armed ? '#ff3d5a' : ''; };
    paintBomb();
    const legend = h('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'center' } });
    ctx.stage.append(h('div', { style: { position: 'absolute', left: 0, right: 0, bottom: '12px', display: 'grid', placeItems: 'center', gap: '8px', zIndex: 2, pointerEvents: 'none' } }, legend, h('div', { style: { display: 'flex', gap: '10px', alignItems: 'center' } }, bar, bombBtn)));
    const geo = () => { const size = Math.min(view.w - 24, view.h - 110); const c = size / S; return { c, ox: (view.w - size) / 2, oy: Math.max(10, (view.h - 90 - size) / 2) }; };
    const paint = (team, i) => {
      if (grid[i] === team) return false; grid[i] = team; flash[i] = 1;
      if (!net && bonus.has(i)) { bonus.delete(i); if (team === me) { bombs++; paintBomb(); sfx.ok(); vibrate(20); const { c, ox, oy } = geo(); ctx.pop('+1 💣', ox + (i % S) * c, oy + ((i / S) | 0) * c, '#ffd23f', 22); } else ctx.timeout(() => boom(team, i), 600); }
      return true;
    };
    const boom = (team, i) => { const x = i % S, y = (i / S) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < S && ny < S) paint(team, ny * S + nx); } if (team === me || Math.random() < 0.5) sfx.boom(); ctx.shake(team === me ? 6 : 3); };
    const at = (e) => { const p = view.pos(e), { c, ox, oy } = geo(); const x = Math.floor((p.x - ox) / c), y = Math.floor((p.y - oy) / c); return x >= 0 && y >= 0 && x < S && y < S ? y * S + x : -1; };
    const tryPaint = (e) => { if (net && !netStarted) return; const i = at(e); if (i < 0 || i === last) return; last = i; if (armed && bombs) { armed = false; bombs--; bombsUsed++; if (net) net.room.send('p', { i, bomb: true }); else boom(me, i); paintBomb(); vibrate(40); return; } if (energy >= 1 && paint(me, i)) { energy -= 1; net?.room.send('p', { i }); sfx.tick(); vibrate(5); } };
    ctx.on(view.canvas, 'pointerdown', (e) => { painting = true; last = -1; view.canvas.setPointerCapture(e.pointerId); tryPaint(e); });
    ctx.on(view.canvas, 'pointermove', (e) => painting && tryPaint(e));
    ctx.on(view.canvas, 'pointerup', () => (painting = false));

    // Bots : chaque équipe peint en bordure de son territoire, et attaque parfois
    const botMove = (team) => {
      const border = [];
      for (let i = 0; i < S * S; i++) { if (grid[i] === team) continue; const x = i % S, y = (i / S) | 0; if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => grid[(y + dy) * S + x + dx] === team && x + dx >= 0 && x + dx < S && y + dy >= 0 && y + dy < S)) border.push(i); }
      if (!border.length) { paint(team, rng.int(0, S * S - 1)); return; }
      const enemy = border.filter((i) => grid[i] >= 0), vsMe = border.filter((i) => grid[i] === 0), bon = border.filter((i) => bonus.has(i));
      if (bon.length && rng.chance(0.5)) return paint(team, rng.pick(bon));
      paint(team, rng.pick(hard && vsMe.length && rng.chance(0.5) ? vsMe : enemy.length && rng.chance(hard ? 0.5 : 0.35) ? enemy : border));
    };
    const rates = hard ? [1.3, 4.0, 3.8, 3.6] : [1.6, 3.2, 3.0, 2.8]; // équipe 0 : coéquipiers bots en plus du joueur
    const acc = [0, 0, 0, 0];
    if (net) {
      // le serveur envoie les cases changées 10 fois par seconde, la grille entière toutes les 3 s
      const { room } = net;
      const apply = (c) => { for (let k = 0; k < c.length; k += 2) { if (grid[c[k]] !== c[k + 1]) flash[c[k]] = 1; grid[c[k]] = c[k + 1]; } };
      const on = (type, fn) => { room.take(type).forEach(fn); room.onMessage(type, fn); };
      on('team', (m) => { me = m.team; ctx.pop(`Tu joues avec les ${TEAMS[me].name} !`, view.w / 2, 60, TEAMS[me].c, 24); bar.firstChild.style.background = TEAMS[me].c; });
      net.start.grid.forEach((v, i) => (grid[i] = v));
      on('d', (m) => { apply(m.c); serverLeft = m.left; bonus.clear(); m.bonus.forEach((i) => bonus.add(i)); if (m.scores) { scores = m.scores; peak = Math.max(peak, scores[me]); paintLegend(); } });
      on('g', (g2) => g2.forEach((v, i) => (grid[i] = v)));
      on('me', (m) => { energy = m.e; if (m.b !== bombs) { bombs = m.b; paintBomb(); } });
      on('bonus', (m) => { sfx.ok(); vibrate(20); const { c, ox, oy } = geo(); ctx.pop('+1 💣', ox + (m.i % S) * c, oy + ((m.i / S) | 0) * c, '#ffd23f', 22); });
      on('boom', (m) => { if (m.team === me || Math.random() < 0.5) sfx.boom(); ctx.shake(m.team === me ? 6 : 3); });
      on('end', (m) => { m.grid.forEach((v, i) => (grid[i] = v)); scores = m.scores; stopNet(); finish(); });
      room.onLeave(() => { if (ctx.alive) { stopNet(); finish(); } });
      ctx.countdown(3).then(() => (netStarted = true));
      const stopNet = loop((dt) => {
        t += dt;
        if (netStarted) { energy = Math.min(MAXE, energy + REGEN * (serverLeft <= 15 ? 2 : 1) * dt); }
        if (!frenzy && serverLeft <= 15) { frenzy = true; ctx.flash('rgba(255,210,63,.3)'); sfx.go(); ctx.pop('⚡ FRÉNÉSIE : recharge ×2 !', view.w / 2, 60, '#ffd23f', 26); }
        for (let i = 0; i < flash.length; i++) flash[i] = Math.max(0, flash[i] - dt * 3);
        bar.firstChild.style.width = (energy / MAXE * 100) + '%';
        ctx.hud({ time: `${Math.floor(serverLeft / 60)}:${String(Math.floor(serverLeft % 60)).padStart(2, '0')}` });
        draw();
      });
      ctx.onCleanup(stopNet);
      paintLegend();
      return;
    }
    const stop = loop((dt) => {
      t += dt; energy = Math.min(MAXE, energy + REGEN * (frenzy ? 2 : 1) * dt);
      nextBonus -= dt; if (nextBonus <= 0) { nextBonus = rng.float(5, 9); let i; do i = rng.int(0, S * S - 1); while (bonus.has(i)); bonus.add(i); }
      if (!frenzy && DURATION - t <= 15) { frenzy = true; ctx.flash('rgba(255,210,63,.3)'); sfx.go(); ctx.pop('⚡ FRÉNÉSIE : recharge ×2 !', view.w / 2, 60, '#ffd23f', 26); }
      acc.forEach((_, k) => { acc[k] += rates[k] * dt * (1 + t / DURATION); while (acc[k] >= 1) { acc[k]--; botMove(k); } });
      for (let i = 0; i < flash.length; i++) flash[i] = Math.max(0, flash[i] - dt * 3);
      if ((t * 4 | 0) !== ((t - dt) * 4 | 0)) { scores = TEAMS.map((_, k) => largest(grid, k)); peak = Math.max(peak, scores[0]); ctx.live(scores[0] * 10, `${scores[0] * 10} pts`); paintLegend(); }
      bar.firstChild.style.width = (energy / MAXE * 100) + '%';
      const left = Math.max(0, DURATION - t);
      ctx.hud({ time: `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}` });
      draw();
      if (left <= 0) { stop(); finish(); }
    });
    ctx.onCleanup(stop);
    function paintLegend() { legend.replaceChildren(...TEAMS.map((tm, k) => h('span.chip', { style: { borderColor: tm.c, color: '#fff', background: k === me ? tm.c + '44' : 'rgba(0,0,0,.35)' } }, `${tm.name}${k === me ? ' (toi)' : ''} ${scores[k]}`))); }
    function draw() {
      const { c, ox, oy } = geo();
      g.clearRect(0, 0, view.w, view.h);
      g.fillStyle = 'rgba(255,255,255,.04)'; g.beginPath(); g.roundRect(ox - 8, oy - 8, c * S + 16, c * S + 16, 16); g.fill();
      for (let i = 0; i < S * S; i++) {
        const x = i % S, y = (i / S) | 0, tm = grid[i];
        g.fillStyle = tm < 0 ? 'rgba(255,255,255,.06)' : TEAMS[tm].c;
        const pad = c * 0.06 * (1 - flash[i]);
        g.beginPath(); g.roundRect(ox + x * c + pad, oy + y * c + pad, c - pad * 2, c - pad * 2, c * 0.18); g.fill();
        if (flash[i] > 0) { g.fillStyle = `rgba(255,255,255,${flash[i] * 0.5})`; g.fill(); }
        if (bonus.has(i)) { g.font = `${c * 0.7}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('✨', ox + x * c + c / 2, oy + y * c + c / 2 + Math.sin(t * 6 + i) * c * 0.06); }
      }
    }
    function finish() {
      if (!net) scores = TEAMS.map((_, k) => largest(grid, k));
      const order = TEAMS.map((tm, k) => ({ ...tm, k, s: scores[k] })).sort((a, b) => b.s - a.s);
      const rank = order.findIndex((o) => o.k === me) + 1;
      const score = scores[me] * 10 + [300, 150, 50, 0][rank - 1];
      ctx.end({
        score, display: `${score} pts`, emoji: rank === 1 ? '🏆' : '🟦', win: rank === 1, online: net?.humans > 1 ? { win: rank === 1 } : undefined, board: hard ? 'difficile' : null,
        title: rank === 1 ? `Les ${TEAMS[me].name} dominent !` : `Les ${order[0].name} gagnent`,
        label: `${net ? 'En ligne · ' : ''}Zone finale ${scores[me]} cases × 10 · ${rank}e sur 4 (+${[300, 150, 50, 0][rank - 1]})${bombsUsed ? ` · ${bombsUsed} 💣` : ''}`,
        feats: [rank === 1 && 'victoire', scores[me] >= 140 && 'empire', bombsUsed >= 3 && 'artificier', hard && rank === 1 && 'general'].filter(Boolean),
        extra: h('div.btn-row', order.map((o) => h('span.chip', { style: { borderColor: o.c } }, `${teamName(o.k)} : ${o.s}`))),
      });
    }
  },
};
