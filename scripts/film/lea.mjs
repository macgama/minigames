/** Dans la page du téléphone de Léa : un doigt visible, des réponses justes, et les gestes du téléphone notés pour le montage. */
export function lea({ id: game, room }) {
  const now = () => performance.now(), wait = (ms) => new Promise((r) => setTimeout(r, ms)), rnd = (a, b) => a + Math.random() * (b - a);
  Element.prototype.setPointerCapture = Element.prototype.releasePointerCapture = () => {}; Element.prototype.hasPointerCapture = () => true;
  PointerEvent.prototype.getCoalescedEvents = function () { return [this]; }; // vide pour un geste simulé
  // ——— Le doigt ———
  let dot = null, pos = [180, 640], hide = 0; const fingers = new Map();
  const make = () => { const e = document.createElement('div'); e.innerHTML = '<i></i>👆'; e.style.cssText = 'position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;font-size:58px;line-height:1;opacity:0;transition:opacity .15s;filter:drop-shadow(0 3px 4px #000a)'; e.firstChild.style.cssText = 'position:absolute;left:3px;top:-22px;width:44px;height:44px;border-radius:50%;border:5px solid #fff;background:#fff6;opacity:0;transform:scale(.4)'; document.body.append(e); return e; };
  const place = (e, x, y) => { e.style.transform = `translate(${x - 26}px,${y - 2}px)`; };
  const press = (e, on) => { e.firstChild.style.transition = on ? 'none' : 'all .3s'; e.firstChild.style.opacity = on ? 1 : 0; e.firstChild.style.transform = on ? 'scale(1)' : 'scale(1.5)'; };
  const show = (x, y) => { dot ||= make(); dot.isConnected || document.body.append(dot); pos = [x, y]; dot.style.opacity = 1; place(dot, x, y); clearTimeout(hide); hide = setTimeout(() => { dot.style.opacity = 0; }, 1400); };
  addEventListener('pointerdown', (e) => { if (e.pointerId > 1 || fingers.size) { const f = make(); f.style.opacity = 1; place(f, e.clientX, e.clientY); press(f, true); fingers.set(e.pointerId, f); return; } show(e.clientX, e.clientY); press(dot, true); }, true);
  addEventListener('pointermove', (e) => { const f = fingers.get(e.pointerId); if (f) place(f, e.clientX, e.clientY); else if (dot && e.clientX) show(e.clientX, e.clientY); }, true);
  addEventListener('pointerup', (e) => { const f = fingers.get(e.pointerId); if (f) { f.remove(); fingers.delete(e.pointerId); } else if (dot) press(dot, false); }, true);
  const at = (x, y) => document.elementsFromPoint(x, y).find((e) => getComputedStyle(e).pointerEvents !== 'none') || document.body;
  let jeu = false; const fire = (type, x, y, t = at(x, y), id = 1) => { if (jeu) window.__debut ??= Date.now(); if (!t.isConnected) t = at(x, y); const o = { bubbles: true, cancelable: true, composed: true, pointerId: id, pointerType: 'touch', isPrimary: true, button: type === 'pointermove' ? -1 : 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y }; t.dispatchEvent(new PointerEvent(type, o)); if (type === 'pointerup' && dot) press(dot, false); };
  /** Le doigt glisse jusqu'au point, sans toucher. */
  async function go(x, y, ms = 260) { const [a, b] = pos, t0 = now(); for (;;) { const k = Math.min(1, (now() - t0) / ms), q = 1 - (1 - k) ** 3; show(a + (x - a) * q, b + (y - b) * q); if (k >= 1) return; await wait(16); } }
  const F = {
    now, wait, rnd, go, fire, pos: () => pos,
    /** Doigt posé, glissé, levé à la main. */
    down(x, y) { F.on = at(x, y); fire('pointerdown', x, y, F.on); }, move(x, y) { fire('pointermove', x, y, F.on || at(x, y)); }, up() { fire('pointerup', ...pos, F.on || at(...pos)); F.on = null; },
    center: (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; },
    /** Touche un point tout de suite, ou après avoir amené le doigt (ms). */
    async tapAt(x, y, ms = 0, hold = 70) { if (ms) await go(x, y, ms); const t = at(x, y); fire('pointerdown', x, y, t); await wait(hold); fire('pointerup', x, y, t); const c = at(x, y); (c === t ? c : t).dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: x, clientY: y })); },
    tap: (e, ms = 260) => { e.scrollIntoViewIfNeeded?.(); const [x, y] = F.center(e); return F.tapAt(x, y, ms); },
    /** Glisse le long de points [x, y], ms en tout. */
    async drag(pts, ms = 500, lead = 220) { await go(...pts[0], lead); const t = at(...pts[0]); fire('pointerdown', ...pts[0], t); const len = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1])), sum = len.reduce((a, b) => a + b, 0) || 1, t0 = now(); for (;;) { let d = Math.min(1, (now() - t0) / ms) * sum, i = 0; const end = d >= sum; while (i < len.length - 1 && d > len[i]) d -= len[i++]; const k = len[i] ? Math.min(1, d / len[i]) : 1, x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, y = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k; fire('pointermove', x, y, t); if (end) { await wait(40); fire('pointerup', x, y, t); return; } await wait(16); } },
    $: (s) => document.querySelector(s), $$: (s) => [...document.querySelectorAll(s)], stage: () => document.querySelector('.stage'), canvas: () => document.querySelector('.stage canvas'),
    /** Bouton du jeu dont le texte correspond. */
    btn: (re) => [...document.querySelectorAll('.stage button')].find((b) => re.test(b.textContent.trim()) && b.offsetParent && !b.disabled),
    get alive() { return !!document.querySelector('.stage') && !document.querySelector('.results'); },
  };
  window.__F = F;
  // ——— Ce que voit Léa ———
  let S = null, me = null, good = null, turn = 0, timer = 0;
  const pad = (s) => document.querySelector('.fete-pad ' + s), button = () => pad('.fete-tap'), later = (f, ms) => { const k = turn; setTimeout(() => { if (k === turn) f(); }, ms); };
  const hit = () => { const b = button(); if (b) { const [x, y] = F.center(b); F.tapAt(x + 14, y + 26, 0, 60); } };
  const film = new BroadcastChannel('film-' + room); film.onmessage = ({ data: m }) => {
    if ('good' in m) good = m.good; if (m.num) window.__num = m.num; if (m.tap) hit(); if (m.goal) window.__goal = m.goal; if (m.ghost) window.__ghost = m.ghost; if ('aim' in m) window.__aim = m.aim; if ('steer' in m) window.__steer = m.steer;
    if (m.every) { let n = m.n ?? 1e4; const k = turn, f = () => { if (k !== turn || n-- <= 0) return; hit(); setTimeout(f, m.every * rnd(0.95, 1.05)); }; setTimeout(f, 150); }
  };
  async function choose(m) {
    const k = turn, cut = [...(m.cut?.['*'] || []), ...(m.cut?.[me] || [])]; await wait(1000); if (k !== turn) return;
    const free = m.choices.map((c) => c.k).filter((x) => !cut.includes(x)), g = good, pick = m.count > 1 ? (Array.isArray(g) ? g : [0, 1, 2, 3, 4, 5].slice(0, m.count)) : [g != null && free.includes(g) ? g : window.__pick?.(m, free) ?? (['quatre-en-ligne', 'morpion-ultime', 'retournement', 'awale', 'points-carres', 'allumettes'].includes(game) ? free[free.length >> 1] : (game === 'loup-garou' && free[2]) || free[0])];
    for (const x of pick) { const b = document.querySelectorAll('.fete-pad-tiles button')[m.choices.findIndex((c) => c.k === x)]; if (!b || k !== turn) return; await F.tap(b, 420); await wait(90); }
  }
  async function number(m) {
    const k = turn; await wait(700); const v = String((window.__myNum?.(m) ?? (game !== 'unique' && window.__num)) || { guess: 25, unique: 3, year: 1912, 'nombre-mystere': 55, 'encheres-folles': 95 }[game] || 5);
    for (const d of [...v, 'OK']) { const b = [...document.querySelectorAll('.fete-keys button')].find((x) => x.textContent === d); if (!b || k !== turn) return; await F.tap(b, 240); await wait(60); }
  }
  // tarte et guidon, taupe, flèches, dessin, œuf, bouteille : jeux de fete-manette.js
  const MINI = {
    async tarte(k) { await wait(700); while (k === turn && pad('.pie')) { const [x, y] = F.center(pad('.pie')); await F.go(x, y, 250); const a = window.__aim ?? 0, h = 150; await F.drag([[x, y], [x + a * h, y - h]], 170, 30); await wait(1150); } },
    async taupe(k) { while (k === turn && pad('.fete-holes')) { const h = [...document.querySelectorAll('.fete-pad .hole.up')].find((e) => !e.classList.contains('ok') && e.textContent !== '💣' && e.textContent !== '💥'); if (h) { await F.tap(h, 150); } await wait(60); } },
    async fleches(k) { let was = ''; while (k === turn) { const a = pad('.fete-arrow'); if (!a) return; const on = a.classList.contains('on') ? a.style.getPropertyValue('--r') + a.classList.contains('red') : ''; if (on && on !== was) { await wait(300); const d = (parseFloat(on) / 90 + (a.classList.contains('red') ? 2 : 0)) % 4, [x, y] = F.center(a), v = [[0, -1], [1, 0], [0, 1], [-1, 0]][d]; await F.drag([[x - v[0] * 40, y - v[1] * 40], [x + v[0] * 70, y + v[1] * 70]], 200, 120); } was = on; await wait(40); } },
    async guidon(k) { await wait(1200); while (k === turn) { const b = document.querySelectorAll('.fa-steer button'); if (!b.length) return; const s = window.__steer; if (s !== 0 && s !== 1) { await wait(25); continue; } window.__steer = null; await F.tap(b[s], 90); await wait(260); } },
    async dessin(k) { await wait(500); const c = pad('canvas'), r = c.getBoundingClientRect(), P = (x, y) => [r.left + x * r.width, r.top + y * r.height], arc = (cx, cy, rad, a, b, n = 24) => Array.from({ length: n + 1 }, (_, i) => { const t = a + ((b - a) * i) / n; return P(cx + Math.cos(t) * rad, cy + Math.sin(t) * rad); }); for (const l of [arc(0.5, 0.55, 0.3, 0, 6.3), [P(0.28, 0.35), P(0.25, 0.1), P(0.45, 0.26)], [P(0.72, 0.35), P(0.75, 0.1), P(0.55, 0.26)], arc(0.4, 0.5, 0.03, 0, 6.3, 6), arc(0.6, 0.5, 0.03, 0, 6.3, 6), arc(0.5, 0.6, 0.12, 0.4, 2.7, 10)]) { if (k !== turn) return; await F.drag(l, l.length > 20 ? 900 : 420, 160); } },
  };
  const bc = new BroadcastChannel('mg-party-' + room); bc.onmessage = ({ data: m }) => {
    if (m.type === 'welcome' && !me) me = m.id; if (m.type !== 'state' || (m.to && m.to !== me)) return; S = m; turn++; clearInterval(timer);
    setTimeout(() => { // l'écran du téléphone est à jour
      if (m.phase === 'choose' && !m.out?.[me]) choose(m); if (m.phase === 'number') number(m);
      if (m.phase === 'mini') MINI[m.game]?.(turn);
      if (m.phase === 'play' && button()) { const [x, y] = F.center(button()); go(x + 14, y + 26, 200); timer = setInterval(() => dot && show(...pos), 900); }
      if (m.phase === 'jeu') { jeu = true; const k = turn, run = async () => { for (let i = 0; i < 60 && !document.querySelector('.stage')?.children.length; i++) await wait(100); try { await (window.__jeux?.[m.game] || window.__jeux?.autre)?.(F, () => k === turn && F.alive); } catch (e) { if (k === turn) setTimeout(() => { throw e; }); } }; run(); }
    }, 60);
  }; void S; void later;
  window.__go = async () => { const b = [...document.querySelectorAll('.fete-pad .btn-primary')].find((x) => !x.disabled); if (b) b.click(); else setTimeout(window.__go, 200); };
  // ——— Le téléphone dans la main : [instant, tourné à droite, penché, décalage x, y] ———
  window.__poses = []; let last = ''; setInterval(() => { const p = window.__pose?.(); if (!p) return; const mini = document.querySelector('.fete-pad')?.dataset.phase === 'mini', c = (v, m) => Math.max(-m, Math.min(m, v)), r = mini ? [Math.round(c(p.pose.x * 34 + p.spin * 0.045, 40)), Math.round(c((0.7 - p.pose.y) * 38, 55)), Math.round(c(p.shake[0] * 1.6, 26)), Math.round(c(-(p.shake[1] + p.shake[2]) * 1.9, 30))] : [0, 0, 0, 0]; if (r.join() !== last) { last = r.join(); window.__poses.push([Date.now(), ...r]); } }, 30);
  window.__poses.push([0, 0, 0, 0, 0]);
}
