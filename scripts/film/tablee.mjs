/** Dans la page du grand écran : Tom, Mamie et Max jouent, et Léa est prévenue de ce qu'elle doit faire (canal « film »). */
export function tablee({ id: game, room, noms }) {
  const bc = new BroadcastChannel('mg-party-' + room), film = new BroadcastChannel('film-' + room), now = () => performance.now(), rnd = (a, b) => a + Math.random() * (b - a), int = (a, b) => Math.floor(rnd(a, b + 1));
  const bots = noms.map((name, i) => ({ i, id: 'c-film' + i, name })), send = (m) => bc.postMessage({ ...m, mid: Math.random().toString(36).slice(2) }), $ = (s) => document.querySelector('.fete ' + s), txt = () => document.querySelector('.fete')?.innerText || '';
  let S = null, turn = 0, good = null, choices = []; window.__ev = []; const lea = window.__lea = (m) => film.postMessage(m), tapLea = () => lea({ tap: 1 });
  const tap = (b) => send({ type: 'tap', id: b.id, q: S?.q }), later = (f, ms) => { const k = turn; setTimeout(() => { if (k === turn) f(); }, ms); };
  const every = (b, ms, n = 200) => { for (let k = 0; k < n; k++) later(() => tap(b), 100 + k * ms * rnd(0.96, 1.04)); };
  /** Guette l'écran à chaque image tant que la phase dure. */
  const watch = (f) => { const k = turn; const g = () => { if (k !== turn) return; if (f() === false) return; requestAnimationFrame(g); }; g(); };
  const all = (f) => bots.filter((b) => !S.out?.[b.id]).forEach(f);
  window.__ask = (m) => { good = m.good ?? window.__good ?? null; window.__good = null; choices = m.choices; film.postMessage({ good }); };
  const SPEED = { race: 125, corde: 110 };
  const PLAY = {
    race() { [150, 185, 215, 170, 200].forEach((ms, i) => bots[i] && every(bots[i], ms)); lea({ every: 118 }); },
    corde() { bots.forEach((b) => every(b, 250 + b.i * 12)); lea({ every: 118 }); },
    reflex(m) { if (/Attends/.test(m.label)) return; later(tapLea, 330); bots.forEach((b) => later(() => tap(b), 520 + b.i * 210)); },
    count() { const seen = new WeakSet(); watch(() => { [...document.querySelectorAll('.fete .fete-field span, .fete span')].forEach((e) => { if (e.textContent !== '🐑' || seen.has(e) || e.style.position !== 'absolute') return; seen.add(e); later(tapLea, 520); all((b) => Math.random() < 0.9 && later(() => tap(b), rnd(400, 900))); }); }); },
    bomb(m) { const b = bots.find((x) => m.per[x.id]); if (b) later(() => tap(b), rnd(450, 900)); else if (Object.keys(m.per).length) later(tapLea, 750); },
    chrono() { later(tapLea, 10030); bots.forEach((b) => later(() => tap(b), [9300, 10700, 9750, 10300, 9000][b.i])); },
    balloon() { if (this.on) return; this.on = 1; for (let k = 0; k < 13; k++) later(tapLea, 300 + k * 260); bots.forEach((b) => { for (let k = 0; k < [18, 8, 26, 12, 10][b.i]; k++) later(() => tap(b), 300 + k * [230, 330, 170, 250, 300][b.i]); }); },
    gauge() { const at = () => parseFloat($('.cur, .fete-gauge .cur')?.style.left); void at; const speed = 1.3 + (this.n = (this.n ?? -1) + 1) * 0.25; later(tapLea, (1.5 / speed) * 1000 - 30); bots.forEach((b) => later(() => tap(b), (0.5 / speed) * 1000 + [140, -190, 45, 100, 0][b.i] + (b.i % 2) * (1000 / speed))); },
    simon() { let was = ''; const T = window.__tr('TAPE !'); watch(() => { const s = txt().includes(T) ? 'go' : ''; if (s && !was) { later(tapLea, 330); all((b) => later(() => tap(b), rnd(300, 600))); } was = s; }); },
    rhythm() { if (this.on) return; this.on = 1; setTimeout(() => { for (let k = 0; k < 16; k++) { setTimeout(tapLea, k * 650 + 20); bots.forEach((b) => setTimeout(() => tap(b), k * 650 + rnd(-60, 90))); } }, 3000); },
    blind(m) { const n = +/\d+/.exec(m.label)[0]; lea({ every: 380, n }); bots.forEach((b) => { for (let k = 0; k < n + b.i - 1; k++) later(() => tap(b), 200 + k * (330 + b.i * 60)); }); },
    nerves() { bots.forEach((b) => b.i < 2 && later(() => tap(b), [3400, 5200][b.i])); later(tapLea, 5700); },
    soleil() { const seen = () => !!document.querySelector('.fete-doll.turn'); let n = 0; [130, 180, 210, 160, 190].forEach((ms, i) => { if (!bots[i]) return; const k = turn, f = () => { if (k !== turn) return; const look = seen(); if (!look || (i === 1 && n++ === 3)) tap(bots[i]); setTimeout(f, ms); }; f(); }); const k = turn, g = () => { if (k !== turn) return; if (!seen()) tapLea(); setTimeout(g, 150); }; setTimeout(g, 200); },
    saute() { let old = 0, n = 0; watch(() => { const d = $('.fete-field.saute path')?.getAttribute('d'), y = d ? +/C \d+ ([-\d.]+)/.exec(d)[1] : 0; if (y > 250 && old <= 250 && old) { n++; tapLea(); all((b) => { if (!(b.i === 1 && n > 3)) later(() => tap(b), rnd(0, 60)); }); } old = y; }); },
    tour() { const cols = () => [...document.querySelectorAll('.fete-towers .col')]; const last = new Map(); watch(() => { cols().forEach((c, i) => { const mv = c.querySelector('.mover'), l = [...c.querySelectorAll('.block:not(.mover)')].at(-1); if (!mv || !l || +mv.style.opacity === 0) return; const x = parseFloat(mv.style.left), t = parseFloat(l.style.left), d = x - t, was = last.get(i); last.set(i, d); if (was == null || now() - (c.at || 0) < 700) return; const err = i ? [0, 7, 3, 10, 5, 6][i] : 0; if ((was > err) !== (d > err)) { c.at = now(); i ? tap(bots[i - 1]) : tapLea(); } }); }); },
    chaises(m) { if (/🎶/.test(m.label)) return; later(tapLea, 420); all((b) => later(() => tap(b), 560 + b.i * 330)); },
    duel(m) { if (!/🔥/.test(m.label)) return; later(tapLea, 380); all((b) => later(() => tap(b), 620 + b.i * 90)); },
    peche() { watch(() => { if (!document.querySelector('.fete-field.dive')) return; later(tapLea, 330); bots.forEach((b) => b.i !== 1 && later(() => tap(b), 480 + b.i * 160)); return false; }); if (bots[1]) later(() => tap(bots[1]), 1500); },
  };
  /** Les sumos foncent quand la flèche vise un adversaire proche. */
  PLAY['dernier-debout'] = () => { const at = new Map(); watch(() => { const q = window.__sumo; if (!q) return; q.list.forEach((p, i) => { const o = q.S.get(p); if (q.out.includes(p) || now() - (at.get(p) ?? -1e9) < 900 + i * 500) return; const near = q.list.filter((r) => r !== p && !q.out.includes(r)).map((r) => q.S.get(r)).sort((a, b) => Math.hypot(a.x - o.x, a.y - o.y) - Math.hypot(b.x - o.x, b.y - o.y))[0]; if (!near) return; const d = Math.atan2(near.y - o.y, near.x - o.x) - o.a, e = Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); if (e > (i ? 0.35 : 0.12) || Math.hypot(near.x - o.x, near.y - o.y) > 0.95) return; at.set(p, now()); i ? tap(bots[i - 1]) : tapLea(); }); }); };
  const live = (b, x) => send({ type: 'live', id: b.id, r: S.r, ...x });
  const MINI = {
    bouteille() { all((b) => { for (let k = 1; k <= 10; k++) later(() => live(b, { v: k * 10 }), k * (560 + b.i * 90)); }); },
    oeuf() { all((b) => { let x = 0, y = 0; const k = turn, f = () => { if (k !== turn) return; x = Math.max(-0.8, Math.min(0.8, x + rnd(-0.25, 0.25))); y = Math.max(-0.8, Math.min(0.8, y + rnd(-0.25, 0.25))); live(b, { x, y }); setTimeout(f, 200); }; f(); if (b.i === 1) later(() => { turn === k && live(b, { out: 1 }); }, 5200); }); },
    tarte() { bots.forEach((b) => { for (let k = 0; k < 20; k++) later(() => { const c = document.querySelector('.fete-field .clown'); if (c) live(b, { x: (parseFloat(c.style.left) - 50) / 38 + rnd(-0.35, 0.35) }); }, 700 + b.i * 420 + k * 1500); }); const k = turn, f = () => { if (k !== turn) return; const c = document.querySelector('.fete-field .clown'), x = parseFloat(c?.style.left); if (c) { const v = (x - (this.x ?? x)) / 0.05; this.x = x; lea({ aim: (Math.max(12, Math.min(88, x + v * 0.75)) - 50) / 38 }); } setTimeout(f, 50); }; f(); },
    pincer() { const k = turn, f = () => { if (k !== turn) return; const g = parseFloat(document.querySelector('.fc-frame.look .fc-ball')?.style.getPropertyValue('--s')); if (g) lea({ goal: g }); setTimeout(f, 150); }; f(); },
    fantome() { const k = turn, f = () => { if (k !== turn) return; const g = [...document.querySelectorAll('.manoir .ghost')].map((e) => [parseFloat(e.style.left) / 50 - 1, parseFloat(e.style.top) / 50 - 1]); if (g.length) lea({ ghost: g[0] }); setTimeout(f, 120); }; f(); all((b) => { let x = 0, y = 0, tx = 0, ty = 0; const h = () => { if (k !== turn) return; if (Math.random() < 0.06) { tx = rnd(-0.9, 0.9); ty = rnd(-0.8, 0.8); } x += (tx - x) * 0.15; y += (ty - y) * 0.15; live(b, { x, y }); setTimeout(h, 100); }; h(); }); },
    escargot() { all((b) => { let x = 0; const k = turn, f = () => { if (k !== turn) return; x += 0.28 + b.i * 0.14; live(b, { x }); setTimeout(f, 300); }; setTimeout(f, 2500); }); },
    /** Chacun dessine son chat, à sa façon. */
    dessin() { bots.forEach((b) => { const j = () => rnd(-7, 7), arc = (cx, cy, r, a, z, n) => Array.from({ length: n + 1 }, (_, i) => { const t = a + ((z - a) * i) / n; return [cx + Math.cos(t) * r + j() / 3, cy + Math.sin(t) * r + j() / 3]; }), c = 160 + j(), y = 180 + j(), R = 84 + b.i * 7, S = [arc(c, y, R, 0, 6.3, 22), [[c - R * 0.8, y - R * 0.5], [c - R * 0.8, y - R * 1.4], [c - R * 0.2, y - R]], [[c + R * 0.8, y - R * 0.5], [c + R * 0.8, y - R * 1.4], [c + R * 0.2, y - R]], arc(c - 30, y - 15, 9, 0, 6.3, 7), arc(c + 30, y - 15, 9, 0, 6.3, 7), arc(c, y + 12, 32, 0.4, 2.7, 8), [[c + 40, y + 20], [c + 115, y + 8]], [[c - 40, y + 20], [c - 115, y + 8]]]; let at = 500 + b.i * 500; for (const s of S) for (let i = 1; i < s.length; i++) later(() => live(b, { s: [(b.i % 3) + 1, ...s[i - 1], ...s[i]].map(Math.round) }), at += 60 + (i === 1 ? 260 : 0)); }); },
    /** Les motos regardent devant elles et tournent du côté le plus libre. */
    guidon() { const k = turn, last = new Map(), f = () => { if (k !== turn) return; const q = window.__moto; if (q) [...q.B].forEach(([p, b], i) => { if (q.out.includes(p) || now() - (last.get(p) || 0) < 420) return; const free = (d) => { const [x, y] = q.DIR[(d + 4) % 4]; let n = 0, X = b.x + x, Y = b.y + y; while (n < 40 && X >= 0 && Y >= 0 && X < q.W && Y < q.H && !q.grid[Y * q.W + X]) { n++; X += x; Y += y; } return n; }; const L = free(b.d - 1), R = free(b.d + 1), near = free(b.d) < (i ? 3 : 7); if (!near && (Math.random() > 0.03 || Math.max(L, R) < 14)) return; last.set(p, now()); const right = R > L; i ? live(bots[i - 1], { d: right ? 1 : -1 }) : lea({ steer: right ? 1 : 0 }); }); setTimeout(f, 50); }; setTimeout(f, 1000); },
  };
  const NUM = { guess: [24, 31, 19, 27], price: [45, 90, 25, 60], measure: [4, 7, 12, 5], year: [1920, 1890, 1955, 1900], unique: [2, 2, 5, 1, 4], 'encheres-folles': [60, 80, 45, 70], 'nombre-mystere': [40, 62, 25, 70], 'menteur-express': [3, 4, 25, 5] };
  const leaRun = { v: null, t: '' };
  function act(m) {
    if (m.phase === 'choose') all((b) => {
      const cut = [...(m.cut?.['*'] || []), ...(m.cut?.[b.id] || [])], free = m.choices.map((c) => c.k).filter((k) => !cut.includes(k)); if (!free.length) return;
      const g = good, at = 1300 + b.i * rnd(450, 700); let k = g != null && !Array.isArray(g) && Math.random() < 0.6 ? g : free[int(0, free.length - 1)];
      if (['quatre-en-ligne', 'morpion-ultime', 'retournement', 'awale', 'points-carres', 'allumettes'].includes(game)) k = free[free.length >> 1];
      if (game === 'poll' || game === 'who') k = b.i === 2 ? free.at(-1) : free[0];
      if (m.count > 1) { const s = Array.isArray(g) && b.i ? g : Array.from({ length: m.count }, () => free[int(0, free.length - 1)]); s.forEach((x, i) => later(() => send({ type: 'pick', id: b.id, k: x, q: m.q, i }), at + 500 + i * 330)); return; }
      later(() => send({ type: 'pick', id: b.id, k, q: m.q }), at);
    });
    if (m.phase === 'number' && window.__num) { const t = window.__num; lea({ num: game === 'year' ? t + 6 : game === 'guess' ? t + 1 : t < 40 ? t : Number((t * 1.06).toPrecision(2)) }); }
    if (m.phase === 'number') all((b) => later(() => { const t = window.__num, l = NUM[game] || [10, 20, 30, 15]; send({ type: 'num', id: b.id, v: t && game === 'year' ? t + [19, -11, 54, -30, 8][b.i] : t && game !== 'unique' ? Math.max(1, Math.round(t * [1.3, 0.8, 1.6, 0.9, 1.1][b.i])) : l[b.i % l.length], q: m.q }); }, 1500 + b.i * 800));
    if (m.phase === 'play') PLAY[game]?.call(PLAY, m) ?? (PLAY[game] ? 0 : (lea({ every: 900 }), all((b) => every(b, rnd(700, 1300)))));
    if (m.phase === 'mini') { const f = MINI[m.game]; if (f) f.call(MINI, m); else all((b) => { let v = 0; const k = turn, g = () => { if (k !== turn) return; v += int(0, 1); live(b, { v, n: 0 }); setTimeout(g, rnd(900, 1600)); }; setTimeout(g, 2000 + b.i * 300); }); }
    if (m.phase === 'jeu') all((b) => { const k = turn, part = [0.8, 0.55, 0.9, 0.7, 0.6][b.i]; let v = 0; const g = () => { if (k !== turn) return; if (leaRun.v != null) { v = leaRun.v * Math.min(1.15, Math.max(0.2, part + rnd(-0.15, 0.2))); v = Number.isInteger(leaRun.v) ? Math.round(v) : Math.round(v * 10) / 10; const first = parseFloat(String(leaRun.t || '').replace(/\s/g, '').replace(',', '.').match(/\d+(\.\d+)?/)?.[0]); if (!Number.isNaN(first) && first !== leaRun.v) { live(b, { v: leaRun.v, t: leaRun.t }); return setTimeout(g, rnd(900, 1700)); } live(b, { v, t: /\d/.test(leaRun.t) ? leaRun.t.replace(/[\d.,]*\d/, String(v).replace('.', /,\d/.test(leaRun.t) ? ',' : '.')) : undefined }); } setTimeout(g, rnd(900, 1700)); }; setTimeout(g, 1500 + b.i * 300); });
  }
  bc.onmessage = ({ data: m }) => {
    if (m.type !== 'state' || m.to) return; S = m; turn++;
    window.__ev.push([Date.now(), `${m.phase} ${m.label || m.text || ''}`.trim()]); setTimeout(() => act(m), 0);
  };
  // le score de Léa part de son téléphone : les autres suivent à peu près
  const spy = new BroadcastChannel('mg-party-' + room); spy.onmessage = ({ data: m }) => { if (m.type === 'live' && !bots.some((b) => b.id === m.id) && Number.isFinite(m.v)) { leaRun.v = m.v; leaRun.t = String(m.t ?? m.v); } };
  void SPEED;
  return import('/src/core/i18n.js').then(({ t }) => { window.__tr = t; bots.forEach((b, i) => setTimeout(() => send({ type: 'join', id: b.id, name: b.name, dev: b.id }), i * 120)); setInterval(() => bots.forEach((b) => send({ type: 'alive', id: b.id, dev: b.id })), 4000); });
}
