/**
 * Mode Fête : mini-jeux affichés sur le téléphone (secouer, garder à plat, taupes, lancer, flèches, guidon, dessin).
 * miniPad() les lance ; ils envoient leur avancement au grand écran avec send({ v }), send({ x, y }), send({ x }), send({ out: 1 }), send({ d }) (tourner) ou send({ s: [encre, x, y, x, y…] }) (trait).
 * Sans capteur de mouvement (refusé, absent), chaque jeu a une version au doigt.
 */
import { h } from '../core/dom.js';
import { sfx, vibrate } from '../core/sfx.js';
import { onMotion, hasMotion, askMotion, mustAsk } from '../core/motion.js';
import { moles, TAUPE, TAUPE_MS } from './fete-taupes.js';
import { ROUGE, BLEU, VERT, JAUNE } from '../data/encres.js';
import { oeufLevel, rollEgg } from './fete-oeuf.js';
import { arrows, arrowsMs, ARROW } from './fete-fleches.js';
import { capteursPad } from './fete-capteurs-manette.js';
import { askMic, micReady, canMic } from '../core/mic.js';

/** Pendant les règles : bouton d'autorisation du capteur sur iPhone, rien ailleurs ou si c'est déjà fait. */
export function motionBox() {
  const box = h('div.fete-motion');
  if (mustAsk()) hasMotion().then((ok) => {
    if (ok) return;
    const b = h('button.btn.btn-lg', { onclick: async () => { const yes = await askMotion(); box.replaceChildren(h('b', yes ? '✅ Mouvements autorisés' : '👆 Pas de souci : tu joueras au doigt')); } }, '📳 Autoriser les mouvements');
    box.replaceChildren(b, h('small.faint', 'Ton téléphone doit te demander l’accord avant de sentir les mouvements.'));
  });
  return box;
}

/** Pendant les règles des jeux où l'on souffle : bouton d'autorisation du micro, rien si c'est déjà fait. */
export function micBox() {
  const box = h('div.fete-motion');
  if (canMic()) micReady().then((ok) => {
    if (ok) return;
    const b = h('button.btn.btn-lg', { onclick: async () => { const yes = await askMic(); box.replaceChildren(h('b', yes ? '✅ Micro autorisé' : '👆 Pas de souci : tu joueras au doigt')); } }, '🎤 Autoriser le micro');
    box.replaceChildren(b, h('small.faint', 'Pour sentir ton souffle. Rien n’est enregistré ni envoyé.'));
  });
  return box;
}

export function miniPad(wrap, m, me, send) {
  let on = true, raf = 0, last = 0, wait = null; const offs = [];
  const stop = () => { on = false; cancelAnimationFrame(raf); clearTimeout(wait); offs.forEach((f) => f()); };
  const loop = (fn) => { let t0 = performance.now(); const f = (t) => { if (!on) return; const n = performance.now(); fn(n, Math.min(0.1, (n - t0) / 1000)); t0 = n; raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f); };
  /** Envoi limité à 6 messages par seconde ; le dernier état part toujours. */
  const push = (msg, now = false) => {
    clearTimeout(wait); const t = performance.now(), go = () => { last = performance.now(); if (on || now) send(msg); };
    if (now || t - last > 160) go(); else wait = setTimeout(go, 160 - (t - last));
  };
  ({ bouteille, oeuf, taupe, tarte, fleches, guidon, dessin, ...capteursPad({ wrap, m, me, push, stop, loop, offs, alive: () => on }) })[m.game]?.();
  return stop;

  async function bouteille() {
    let v = 0; const bar = h('i'), ic = h('div.fete-shake', '🍾'), title = h('div.big-msg', '🍾 SECOUE !');
    const add = (n) => { if (!on || v >= 100) return; v = Math.min(100, v + n * (me.help ? 1.4 : 1)); bar.style.height = `${v}%`; ic.style.transform = `rotate(${(Math.random() - 0.5) * 30}deg)`; push({ v: Math.round(v * 10) / 10 }, v >= 100); if (v >= 100) { title.textContent = '🍾 POP !'; ic.textContent = '💦'; sfx.boom(); vibrate([60, 40, 120]); } };
    wrap.replaceChildren(title, h('div.fete-shakebox', ic, h('div.bar', bar)), h('p.muted', 'Tiens bien ton téléphone !'));
    // la pesanteur est lissée puis retirée : il reste la force des secousses, plafonnée pour que la vitesse compte plus que la violence
    let g = null, seen = false;
    offs.push(onMotion((a) => { seen = true; g ||= { ...a }; const q = Math.min(1, a.dt * 2); for (const c of ['x', 'y', 'z']) g[c] += (a[c] - g[c]) * q; const f = Math.min(20, Math.hypot(a.x - g.x, a.y - g.y, a.z - g.z)) - 4; if (f > 0) add(f * a.dt); }));
    await new Promise((r) => setTimeout(r, 500));
    if (!on || seen) return;
    title.textContent = '🍾 TAPE VITE !';
    wrap.replaceChildren(title, h('button.fete-tap', { style: { '--pc': me.color }, 'aria-label': 'Tape ici', onpointerdown: (e) => { e.preventDefault(); add(1.7); vibrate(8); } }, ic), h('div.fete-shakebox.flat', h('div.bar', bar)));
  }

  async function oeuf() {
    const egg = h('span.egg', '🥚'), ring = h('div.fete-spoon', egg), title = h('div.big-msg', '🥚 Garde l’équilibre !'), hint = h('p.muted', 'Garde le téléphone à plat, écran vers le haut.');
    wrap.replaceChildren(title, ring, hint);
    const t0 = performance.now(), age = () => (performance.now() - t0) / 1000, level = () => oeufLevel(age(), { slow: !!m.slow, help: !!me.help });
    const smash = () => { if (!on) return; push({ out: 1 }, true); stop(); vibrate([80, 40, 160]); sfx.bad(); wrap.replaceChildren(h('div', { style: { fontSize: '110px' } }, '🍳'), h('div.big-msg', 'Cassé !'), h('p.muted', 'Regarde le grand écran.')); };
    const show = (x, y) => { egg.style.transform = `translate(${x * 95}px, ${y * 95}px)`; ring.classList.toggle('danger', Math.hypot(x, y) > 0.65); push({ x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 }); };
    if (await hasMotion(600)) {
      if (!on) return;
      let sx = null, still = 0, calm = 1; const roll = { x: 0, y: 0, vx: 0, vy: 0 };
      offs.push(onMotion((a) => {
        const s = a.z < 0 ? -1 : 1, g = Math.hypot(a.x, a.y, a.z) || 9.8; // iPhone et Android donnent des signes opposés
        const L = level(), far = rollEgg(roll, (-a.x * s) / g, (a.y * s) / g, a.dt, L);
        sx ||= { ...a }; for (const c of ['x', 'y', 'z']) sx[c] += (a[c] - sx[c]) * Math.min(1, a.dt * 4);
        const jolt = Math.hypot(a.x - sx.x, a.y - sx.y, a.z - sx.z);
        // posé sur une table, il ne tremble presque plus : on prévient, puis l'œuf roule (une main, même calme, bouge davantage)
        calm += (jolt - calm) * Math.min(1, a.dt * 2); still = calm < 0.02 ? still + a.dt : 0;
        hint.textContent = still > 1.5 ? '✋ Tiens-le dans ta main, pas sur la table !' : 'Garde le téléphone à plat, écran vers le haut.';
        if (age() < 2.5) { if (far > 0.9) { roll.x *= 0.9 / far; roll.y *= 0.9 / far; roll.vx = roll.vy = 0; } show(roll.x, roll.y); return; } // le temps de se mettre à plat
        if (far > 1 || jolt > L.jolt || still > 5) smash(); else show(roll.x, roll.y);
      }));
      return;
    }
    if (!on) return;
    // au doigt : l'œuf se promène, il faut garder le doigt dessus
    title.textContent = '🥚 Garde le doigt sur l’œuf !'; hint.textContent = 'Il bouge de plus en plus vite.';
    let fx = 0, fy = 0, down = false, bad = 0, a = 0;
    const box = h('div.fete-eggroom', { onpointerdown: (e) => { down = true; move(e); box.setPointerCapture(e.pointerId); }, onpointermove: (e) => move(e), onpointerup: () => { down = false; }, onpointercancel: () => { down = false; } }, egg);
    const move = (e) => { const r = box.getBoundingClientRect(); fx = e.clientX - r.left - r.width / 2; fy = e.clientY - r.top - r.height / 2; };
    ring.replaceWith(box);
    loop((n, dt) => {
      const L = level(), w = box.clientWidth / 2 - 45, hh = box.clientHeight / 2 - 45; a += dt * L.speed;
      const ex = Math.sin(a * 1.3) * w * 0.9, ey = Math.sin(a * 1.9 + 0.6) * hh * 0.9; egg.style.transform = `translate(${ex}px, ${ey}px)`;
      const d = down ? Math.hypot(fx - ex, fy - ey) : 999; bad = d > L.reach ? bad + dt : Math.max(0, bad - dt * L.mend); box.classList.toggle('danger', bad > 0.1);
      push({ x: Math.round(Math.min(1, bad / L.lapse) * 100) / 100, y: 0 });
      if (age() > 3 && bad > L.lapse) smash();
    });
  }

  function taupe() {
    let v = 0; const seq = moles(m.seed, m.slow).map((x) => ({ ...x, up: x.up * (me.help ? 1.4 : 1) })), t0 = performance.now();
    const score = h('div.big-msg', '0'), holes = Array.from({ length: 9 }, (_, i) => h('button.hole', { 'aria-label': `Trou ${i + 1}`, onpointerdown: (e) => { e.preventDefault(); hit(i); } }, h('span')));
    const hit = (i) => {
      const x = holes[i].mole; if (!x || x.hit) return;
      x.hit = true; const [, n] = TAUPE[x.kind]; v += n; score.textContent = String(v); push({ v });
      holes[i].firstChild.textContent = n > 0 ? '💥' : '🔥'; holes[i].classList.add(n > 0 ? 'ok' : 'ko'); n > 0 ? sfx.pop() : sfx.boom(); vibrate(n > 0 ? 15 : 150);
    };
    wrap.replaceChildren(h('p.muted', { style: { margin: 0 } }, '🐹 +1   👑 +3   💣 −2'), score, h('div.fete-holes', holes)); push({ v: 0 });
    loop((n) => {
      const e = n - t0;
      holes.forEach((el, i) => {
        const x = seq.find((y) => y.hole === i && e >= y.at && e < (y.hit ? Math.min(y.at + y.up, (y.gone ||= e + 220)) : y.at + y.up)) || null;
        if (x !== el.mole) { el.mole = x; el.classList.remove('ok', 'ko'); if (x) el.firstChild.textContent = TAUPE[x.kind][0]; }
        el.classList.toggle('up', !!x);
      });
      if (e > TAUPE_MS) { push({ v }, true); stop(); wrap.replaceChildren(h('div', { style: { fontSize: '90px' } }, '🔨'), h('div.big-msg', `Score : ${v}`), h('p.muted', 'Regarde le grand écran.')); }
    });
  }

  // la direction du geste compte, pas sa force : x = pente (0 tout droit, 1 à 45° vers la droite)
  function tarte() {
    const title = h('div.big-msg', '🥧 Glisse vers le haut !'), pie = h('div.pie', '🥧'); let from = null, busy = false;
    const back = () => { from = null; pie.style.transform = ''; };
    const move = (e) => { if (from) pie.style.transform = `translate(${e.clientX - from.x}px, ${Math.min(30, e.clientY - from.y)}px)`; };
    const up = (e) => {
      if (!from) return; const dx = e.clientX - from.x, dy = from.y - e.clientY; back(); if (busy || dy < 35) return;
      busy = true; const x = Math.max(-1.5, Math.min(1.5, dx / dy)); push({ x: Math.round(x * 100) / 100 }, true); vibrate(15); sfx.tick();
      pie.animate([{ transform: `translate(${dx}px, ${-dy}px)`, opacity: 1 }, { transform: `translate(${x * 420}px, -420px) scale(.4) rotate(300deg)`, opacity: 0 }], { duration: 300 });
      pie.classList.add('gone'); setTimeout(() => { busy = false; pie.classList.remove('gone'); }, 900);
    };
    wrap.replaceChildren(title, h('div.fete-throw', { onpointerdown: (e) => { e.preventDefault(); if (!busy) { from = { x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture?.(e.pointerId); } }, onpointermove: move, onpointerup: up, onpointercancel: back }, h('span.up', '⬆️'), pie), h('p.muted', { style: { margin: 0 } }, 'Regarde le grand écran et vise un peu en avance.'));
  }

  function fleches() {
    const seq = arrows(m.seed, m.slow), end = arrowsMs(seq), t0 = performance.now(), score = h('div.big-msg', '0'), arrow = h('div.fete-arrow', { html: ARROW });
    let v = 0, cur = -1, tries = 0, from = null;
    const answer = (dir) => {
      if (cur < 0 || !tries) return; const good = dir === seq[cur].want; tries = good ? 0 : tries - 1;
      if (good) { v++; score.textContent = String(v); push({ v }); sfx.pop(); vibrate(12); } else { sfx.bad(); vibrate(120); }
      if (!tries) arrow.classList.add(good ? 'ok' : 'ko');
    };
    const box = h('div.fete-throw', {
      onpointerdown: (e) => { e.preventDefault(); from = { x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture?.(e.pointerId); },
      onpointermove: (e) => { if (!from) return; const dx = e.clientX - from.x, dy = e.clientY - from.y; if (Math.hypot(dx, dy) < 36) return; from = null; answer(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0); },
      onpointerup: () => { from = null; }, onpointercancel: () => { from = null; },
    }, arrow);
    wrap.replaceChildren(h('p.muted', { style: { margin: 0 } }, 'Jaune : même sens. Rouge : sens inverse !'), score, box); push({ v: 0 });
    loop((n) => {
      const e = n - t0, i = seq.findIndex((x) => e >= x.at && e < x.at + x.up);
      if (i !== cur) { cur = i; arrow.classList.toggle('on', i >= 0); if (i >= 0) { arrow.classList.remove('ok', 'ko'); tries = me.help ? 2 : 1; arrow.classList.toggle('red', seq[i].red); arrow.style.setProperty('--r', `${seq[i].dir * 90}deg`); } } // coup de pouce : un deuxième essai
      if (e > end) { push({ v }, true); stop(); wrap.replaceChildren(h('div', { style: { fontSize: '90px' } }, '🔀'), h('div.big-msg', `Score : ${v}`), h('p.muted', 'Regarde le grand écran.')); }
    });
  }

  // Ligne rouge : deux grands boutons, envoyés tout de suite (la moto n'attend pas)
  function guidon() {
    const btn = (d, txt, name) => h('button', { style: { '--pc': me.color }, 'aria-label': name, onpointerdown: (e) => { e.preventDefault(); if (!on) return; send({ d }); vibrate(12); e.currentTarget.animate([{ transform: 'scale(.93)' }, { transform: 'none' }], { duration: 130 }); } }, txt);
    wrap.replaceChildren(h('div.big-msg', '🏍️ Tourne !'), h('div.fa-steer', btn(-1, '↰', 'Tourner à gauche'), btn(1, '↱', 'Tourner à droite')), h('p.muted', { style: { margin: 0 } }, 'Regarde le grand écran.'));
  }

  // Qui a dessiné ça ? : les traits partent au grand écran au fur et à mesure
  function dessin() {
    const INKD = ['#14172e', ROUGE, BLEU, VERT, JAUNE], c = h('canvas.fd-pad', { width: 320, height: 320 }), g = c.getContext('2d'), end = performance.now() + m.ms;
    const wipe = () => { g.fillStyle = '#fff'; g.fillRect(0, 0, 320, 320); }; wipe(); g.lineCap = g.lineJoin = 'round'; g.lineWidth = 9;
    let ink = 0, pts = null;
    const at = (e) => { const r = c.getBoundingClientRect(), q = (v) => Math.max(0, Math.min(320, Math.round(v * 320))); return [q((e.clientX - r.left) / r.width), q((e.clientY - r.top) / r.height)]; };
    const flush = () => { if (!pts || pts.length < 2) return; send({ s: [ink, ...pts] }); pts = pts.slice(-2); pts.sent = true; };
    const line = (e) => { const [x, y] = at(e), n = pts.length; if (Math.hypot(x - pts[n - 2], y - pts[n - 1]) < 4) return; g.strokeStyle = INKD[ink]; g.beginPath(); g.moveTo(pts[n - 2], pts[n - 1]); g.lineTo(x, y); g.stroke(); pts.push(x, y); pts.sent = false; if (pts.length > 120) flush(); };
    const up = () => { if (pts && !pts.sent) flush(); pts = null; };
    c.onpointerdown = (e) => { e.preventDefault(); c.setPointerCapture?.(e.pointerId); pts = at(e); g.strokeStyle = INKD[ink]; g.beginPath(); g.moveTo(...pts); g.lineTo(pts[0] + 0.1, pts[1]); g.stroke(); };
    c.onpointermove = (e) => { if (pts) line(e); }; c.onpointerup = up; c.onpointercancel = up;
    const beat = setInterval(() => { if (pts && !pts.sent) flush(); left.textContent = `${Math.max(0, Math.ceil((end - performance.now()) / 1000))} s`; }, 250); offs.push(() => clearInterval(beat));
    const left = h('b'), inks = h('div.fd-inks', INKD.map((col, i) => h('button', { style: { background: col }, 'aria-label': `Couleur ${i + 1}`, 'aria-pressed': String(!i), onclick: (e) => { ink = i; [...inks.children].forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget))); } })));
    wrap.replaceChildren(h('div.big-msg', { style: { fontSize: '24px' } }, m.t), c, inks, h('div', { style: { display: 'flex', gap: '18px', alignItems: 'center' } }, h('button.btn', { onclick: () => { wipe(); send({ x: 1 }); } }, 'Tout effacer'), left));
  }
}
