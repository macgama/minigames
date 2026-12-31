/**
 * Mode Fête : les 15 jeux qui se jouent avec le téléphone lui-même (inclinaison, secousses, rotation, micro, plusieurs doigts).
 * capteursPad(k) renvoie { jeu: fonction } pour miniPad() (fete-manette.js), qui fournit :
 *   push(msg, now) : envoi au grand écran, freiné ; loop(fn) : à chaque image ; offs : à arrêter à la fin ; alive() : le jeu tourne encore.
 * Chaque jeu a une version au doigt quand le capteur ou le micro manque.
 */
import '../styles/fete-capteurs.css';
import { h } from '../core/dom.js';
import { sfx, vibrate } from '../core/sfx.js';
import { onTilt, hasMotion } from '../core/motion.js';
import { openMic, closeMic, askMic, micReady, canMic } from '../core/mic.js';
import { GATEAUX, BOUGIES, BILLE, plateauBille, VERRES, niveaux, verrePts, temps, tempsMs, FEU, duels, danses, TICKETS, tickets, ticketPts, doigtes, tailles, taille0, TAILLE_MS, ORDRES, ordres, ordresMs } from './fete-capteurs-suites.js';
import { DESSINS, balle } from './fete-capteurs-dessins.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const r1 = (v) => Math.round(v * 10) / 10, r2 = (v) => Math.round(v * 100) / 100;

export function capteursPad({ wrap, m, me, push, stop, loop, offs, alive }) {
  const ease = (m.slow ? 1.4 : 1) * (me.help ? 1.3 : 1), t0 = performance.now() - (m.late || 0), age = () => performance.now() - t0; // late : retard du message de départ, pour jouer en même temps que le grand écran
  const big = (t) => h('div.big-msg', t), hint = (t) => h('p.muted', { style: { margin: 0, minHeight: '1.4em' } }, t);
  const art = (name, cls = '') => h('div.fc-art', { class: cls, html: DESSINS[name] });
  /** Fin sur ce téléphone : dernier message, puis on regarde le grand écran. */
  const end = (icon, text, msg) => { if (!alive()) return; push(msg, true); stop(); vibrate([40, 40, 80]); wrap.replaceChildren(h('div', { style: { fontSize: '90px' } }, icon), big(text), h('p.muted', 'Regarde le grand écran.')); };
  /** Zone tactile : on(type, x, y, e) avec x, y en px depuis le coin haut gauche ; type : down, move, up. */
  const zone = (cls, on, ...kids) => {
    const f = (type) => (e) => { if (type === 'down') { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch { /* pointeur déjà relâché */ } } const r = el.getBoundingClientRect(); on(type, e.clientX - r.left, e.clientY - r.top, e); };
    const el = h('div.fc-zone', { class: cls, onpointerdown: f('down'), onpointermove: f('move'), onpointerup: f('up'), onpointercancel: f('up') }, ...kids); return el;
  };
  const motion = () => hasMotion(600);
  const tilt = (fn) => offs.push(onTilt((a) => { if (alive()) fn(a); }));
  /** Frottement du doigt, en px par seconde, pour remplacer une secousse ou un souffle. */
  const rub = () => { let px = 0, at = null, v = 0; return { on: (type, x, y) => { if (type === 'move' && at) px += Math.hypot(x - at[0], y - at[1]); at = type === 'up' ? null : [x, y]; }, get: (dt) => { v += (px / Math.max(dt, 0.008) - v) * Math.min(1, dt * 8); px = 0; return v; } }; };
  const pop = (el, k = 1.25) => el.animate([{ transform: `scale(${k})` }, { transform: 'none' }], { duration: 200 });

  // 🎂 Souffle les bougies : si on s'arrête de souffler, elles se rallument
  async function bougies() {
    const title = big('🎂 SOUFFLE !'), sub = hint('Souffle sur le bas du téléphone, là où tu parles.'), cake = h('div.fc-cake');
    let n = 0, before = 0, lit = [], p = 0, calm = 0, hold = 0;
    const serve = () => { lit = Array.from({ length: GATEAUX[n] }, () => { const el = h('i.candle', h('b')); return { el, on: true }; }); cake.replaceChildren(h('div.candles', lit.map((c) => c.el)), art('gateau')); };
    // le doigt marche dès le départ sans micro, et prend le relais si le micro n'entend rien
    const r = rub(), box = zone('', r.on, cake), ask = h('div.fete-motion'), hand = h('span.fc-rubhand', '👆');
    let mic = null, finger = false, deaf = 0, rubbed = 0;
    /** Le souffle ne marche pas : on dit pourquoi, et une main montre le geste jusqu'à ce que le joueur frotte. */
    const swap = (why) => { finger = true; rubbed = 0; title.textContent = '👆 FROTTE LE GÂTEAU !'; sub.replaceChildren(h('b', why), h('span', 'Frotte vite le gâteau avec ton doigt : les bougies s’éteignent aussi.')); sub.classList.add('fc-swap'); box.append(hand); pop(title); };
    const blow = () => { finger = false; deaf = 0; hand.remove(); sub.classList.remove('fc-swap'); title.textContent = '🎂 SOUFFLE !'; sub.textContent = 'Souffle sur le bas du téléphone, là où tu parles.'; };
    const plug = async () => { const f = await openMic(); if (!alive()) { closeMic(); return; } if (!f) return; mic = f; ask.replaceChildren(); blow(); };
    const force = (dt) => {
      const f = mic ? mic(dt) : 0, g = clamp((r.get(dt) - 250) / 1500, 0, 1);
      deaf = f > 0.2 ? Math.max(0, deaf - dt * 2) : deaf + dt;
      if (!finger && deaf > 3) { swap('🎤 Ton téléphone n’entend pas ton souffle'); vibrate([120, 60, 120]); }
      if (finger && g > 0.2 && (rubbed += dt) > 0.6) hand.remove();
      return finger ? Math.max(f, g) : f;
    };
    wrap.replaceChildren(title, box, sub, ask); serve(); offs.push(closeMic);
    const ready = await micReady(); if (!alive()) return;
    if (ready) plug();
    else {
      swap('🎤 Ton téléphone n’a pas accès au micro');
      if (canMic()) ask.replaceChildren(h('button.btn', { onclick: async () => { if (await askMic()) plug(); else ask.replaceChildren(); } }, '🎤 Autoriser le micro'));
    }
    const turn = (c, on) => { c.on = on; c.el.classList.toggle('out', !on); };
    loop((t, dt) => {
      const f = force(dt); cake.style.setProperty('--w', f.toFixed(2)); if (t < hold) return;
      if (f > 0.2) { p += f * dt * 3 * ease; calm = 0; } else { calm += dt; if (calm > 1.5 * ease) { const c = lit.find((x) => !x.on); if (c) { turn(c, true); sfx.tick(); } calm = 0.8; } }
      while (p >= 1) { p -= 1; const c = lit.filter((x) => x.on).pop(); if (c) { turn(c, false); sfx.pop(); vibrate(12); } }
      const out = lit.filter((c) => !c.on).length; push({ v: before + out });
      if (out < lit.length) return;
      before += out; n++; p = 0; sfx.ok(); if (n >= GATEAUX.length) return end('🎂', 'Toutes éteintes !', { v: BOUGIES });
      hold = t + 700; setTimeout(() => { if (alive()) serve(); }, 600);
    });
  }

  // 🎱 La bille : on incline, elle roule
  async function bille() {
    const { holes, stars } = plateauBille(m.seed, m.slow), at = (el, s) => { el.style.left = `${s.x}%`; el.style.top = `${(s.y / BILLE.h) * 100}%`; return el; };
    const ball = h('i.ball', { style: { '--pc': me.color } }), star = h('span.star', '⭐'), pits = holes.map((o) => at(h('i.pit'), o)), score = big('0');
    let v = 0, x = 50, y = 65, vx = 0, vy = 0, fall = 0, ax = 0, ay = 0, home = null, from = null;
    const board = zone('fc-board', (type, px, py) => { if (home) return; if (type === 'down') from = [px, py]; if (type === 'up' || !from) { from = null; ax = ay = 0; } else { ax = clamp((px - from[0]) / 150, -0.45, 0.45); ay = clamp((py - from[1]) / 150, -0.45, 0.45); } }, pits, star, ball);
    const sub = hint('Incline ton téléphone pour faire rouler la bille.'); at(star, stars[0]);
    wrap.replaceChildren(score, board, sub);
    const ok = await motion(); if (!alive()) return;
    // la position de départ de chacun sert de zéro : inutile de tenir le téléphone parfaitement à plat
    if (ok) tilt((a) => { home ||= { x: a.sx, y: a.sy, n: 0 }; if (home.n < 25) { home.n++; home.x += (a.sx - home.x) / home.n; home.y += (a.sy - home.y) / home.n; } ax = clamp(a.sx - home.x, -0.5, 0.5); ay = clamp(a.sy - home.y, -0.5, 0.5); });
    else sub.textContent = 'Pose le doigt et tire dans la direction où la bille doit rouler.';
    loop((t, dt) => {
      const e = age(); holes.forEach((o, i) => pits[i].classList.toggle('open', e >= o.at));
      if (e > m.ms) return end('🎱', `Score : ${v}`, { v, x: r1(x), y: r1(y) });
      if (fall) { if (t < fall) return; fall = 0; x = 50; y = 65; vx = vy = 0; ball.classList.remove('gone'); }
      const drag = Math.exp(-1.3 * dt); vx = (vx + ax * 300 * dt) * drag; vy = (vy + ay * 300 * dt) * drag; x += vx * dt; y += vy * dt;
      if (x < 5 || x > 95) { x = clamp(x, 5, 95); vx *= -0.4; } if (y < 5 || y > 125) { y = clamp(y, 5, 125); vy *= -0.4; }
      at(ball, { x, y });
      if (Math.hypot(x - stars[v].x, y - stars[v].y) < 9) { v++; score.textContent = String(v); at(star, stars[v]); sfx.ok(); vibrate(15); pop(score); }
      const pit = holes.find((o) => e >= o.at + 900 && Math.hypot(x - o.x, y - o.y) < BILLE.hole - (ease > 1 ? 2 : 1)); // un trou qui s'ouvre prévient d'abord
      if (pit) { fall = t + 1300; ball.classList.add('gone'); sfx.bad(); vibrate(180); }
      push({ v, x: r1(x), y: r1(y), o: fall ? 1 : 0 });
    });
  }

  // 🥞 La crêpe : un coup vers le haut, puis bien à plat pour la rattraper
  async function crepe() {
    const cake = h('div.crepe'), pan = h('div.fc-pan', h('i.grip'), cake), score = big('0'), sub = hint('Un petit coup vers le haut, puis bien à plat !');
    let v = 0, row = 0, up = 0, busy = 0, z = 1, jolt = 0, finger = false;
    wrap.replaceChildren(score, pan, sub);
    const toss = () => {
      const t = performance.now(); if (up || t < busy) return; const air = Math.max(820, 1150 - v * 14) * (m.slow ? 1.3 : 1);
      up = t + air; sfx.whoosh(); push({ v, u: 1 }, true);
      cake.animate([{ transform: 'none' }, { transform: 'translateY(-62%) scale(1.5) rotateX(180deg)', easing: 'ease-in' }, { transform: 'rotateX(360deg)' }], { duration: air, easing: 'ease-out' });
      if (finger) sub.textContent = 'Attrape-la quand elle retombe !';
    };
    const land = (ok) => {
      up = 0; row = ok ? row + 1 : 0; const n = ok ? (row >= 3 ? 2 : 1) : 0; v += n; score.textContent = String(v); push({ v, k: ok ? 1 : 2 }, true); // deux points à partir de la troisième d'affilée
      if (ok) { sfx.pop(); vibrate(20); pop(score); sub.textContent = n > 1 ? '🔥 +2' : '+1'; busy = performance.now() + 350; return; }
      sfx.bad(); vibrate(160); sub.textContent = '💥 Par terre ! Garde la poêle à plat.'; busy = performance.now() + 1300; cake.animate([{ transform: 'none', opacity: 1 }, { transform: 'translate(70%,120%) rotate(70deg)', opacity: 0, offset: 0.4 }, { transform: 'none', opacity: 0, offset: 0.95 }, { opacity: 1 }], { duration: 1300 });
    };
    const ok = await motion(); if (!alive()) return;
    if (ok) tilt((a) => { z = a.z; jolt += (a.shake - jolt) * Math.min(1, a.dt * 9); if (a.shake > 6.5 / ease && a.z > 0.55) toss(); });
    else {
      finger = true; sub.textContent = 'Glisse vers le haut pour la lancer, puis touche la poêle pile quand elle retombe.'; let from = null, caught = 0;
      const box = zone('fc-kitchen', (type, x, y) => { if (type === 'down') { if (up) caught ||= performance.now(); else from = y; } if (type === 'move' && from != null && from - y > 50) { from = null; caught = 0; toss(); } if (type === 'up') from = null; });
      pan.replaceWith(box); box.append(pan);
      loop((t) => { if (up && t > up + 170 * ease) land(caught && Math.abs(caught - up) < 190 * ease); if (age() > m.ms) end('🥞', `Score : ${v}`, { v }); }); return;
    }
    loop((t) => {
      pan.style.transform = `rotate(${clamp((1 - z) * 60, 0, 40)}deg)`;
      if (up && t > up) land(z > 1 - 0.1 * ease && jolt < 5 * ease);
      if (age() > m.ms) end('🥞', `Score : ${v}`, { v });
    });
  }

  // 🥤 Au ras du verre : plus on penche, plus ça coule
  async function verre() {
    const goals = niveaux(m.seed), water = h('i.water'), line = h('i.line'), jet = h('i.jet'), glass = h('div.fc-glass', water, line), score = big('0'), sub = hint('Penche ton téléphone sur le côté pour verser, redresse-le pour arrêter.');
    let n = 0, v = 0, level = 0, want = 0, flow = 0, dry = 0, hold = 0;
    const next = () => { level = flow = dry = 0; line.style.bottom = `${goals[n]}%`; water.style.height = '0'; glass.classList.remove('spill'); };
    wrap.replaceChildren(score, h('div.fc-pour', jet, glass), sub); next();
    const ok = await motion(); if (!alive()) return;
    if (ok) tilt((a) => { want = clamp((Math.abs(a.x) - 0.3) / 0.5, 0, 1); });
    else { sub.textContent = 'Garde le doigt appuyé pour verser, lâche pour arrêter.'; const box = zone('fc-kitchen', (type) => { if (type === 'down') want = 0.6; if (type === 'up') want = 0; }); wrap.children[1].replaceWith(box); box.append(h('div.fc-pour', jet, glass)); }
    const close = (t) => {
      const pts = verrePts(level, goals[n]); v += pts; n++; score.textContent = String(v); sub.textContent = level >= 100 ? '💦 Ça déborde ! 0' : `+${pts}`; pts > 70 ? sfx.ok() : pts ? sfx.pop() : sfx.bad(); vibrate(pts ? 20 : 160); pop(score); push({ v, n, l: Math.round(level) }, true);
      hold = t + 1300; jet.style.opacity = 0; if (level >= 100) glass.classList.add('spill');
      setTimeout(() => { if (!alive()) return; if (n >= VERRES) end('🥤', `Score : ${v}`, { v, n, l: 0 }); else next(); }, 1200);
    };
    loop((t, dt) => {
      if (age() > m.ms) return end('🥤', `Score : ${v}`, { v, n, l: 0 }); if (t < hold || n >= VERRES) return;
      flow += (want - flow) * Math.min(1, dt * 6); if (want === 0 && flow < 0.03) flow = 0; // le filet met un instant à s'arrêter
      level = Math.min(100, level + (flow * 48 * dt) / ease); water.style.height = `${level}%`; jet.style.opacity = flow > 0.02 ? 1 : 0; jet.style.width = `${4 + flow * 16}px`;
      if (level > 0) push({ v, n, l: Math.round(level) });
      dry = level > 4 && !flow ? dry + dt : 0;
      if (level >= 100 || dry > 0.7) close(t);
    });
  }

  // 🪇 Maracas : une secousse sur chaque temps, rien sur les silences
  async function maracas() {
    const seq = temps(m.seed, m.slow).map((b) => ({ ...b, el: h('span.beat', { class: b.hit ? '' : 'rest' }, b.hit ? '🪇' : '🤫') })), total = tempsMs(seq), ring = h('i.ring'), score = big('0'), sub = hint('Secoue quand 🪇 arrive dans le rond, pas sur 🤫 !');
    let v = 0;
    const hit = () => {
      const t = age() - 45, b = seq.filter((x) => !x.done).sort((p, q) => Math.abs(p.at - t) - Math.abs(q.at - t))[0], d = b ? Math.abs(b.at - t) : 1e9; if (d > Math.min(215, 175 * ease)) return;
      const n = b.hit ? (d < 90 * ease ? 2 : 1) : -2; b.done = true; v += n; score.textContent = String(v); b.el.classList.add(n > 0 ? 'ok' : 'ko'); sub.textContent = n > 1 ? '🎯 Pile ! +2' : n > 0 ? '👍 +1' : '🤫 Silence ! −2';
      n > 0 ? sfx.pop() : sfx.bad(); vibrate(n > 0 ? 15 : 140); ring.animate([{ transform: 'scale(1.3)' }, { transform: 'none' }], { duration: 160 }); push({ v });
    };
    const lane = h('div.fc-lane', ring, seq.map((b) => b.el)); wrap.replaceChildren(score, lane, sub); push({ v });
    loop(() => {
      const t = age(); seq.forEach((b) => { const x = (b.at - t) / 1000; b.el.style.transform = `translateX(${x * 170}px)`; b.el.style.visibility = x > 3 || x < -0.7 ? 'hidden' : ''; if (!b.tick && t >= b.at) { b.tick = true; if (b.hit) sfx.tick(); } });
      if (t > total) end('🪇', `Score : ${v}`, { v });
    });
    const ok = await motion(); if (!alive()) return;
    if (!ok) { sub.textContent = 'Tape quand 🪇 arrive dans le rond, pas sur 🤫 !'; wrap.append(h('button.fete-tap.fc-tap', { style: { '--pc': me.color }, 'aria-label': 'Tape ici', onpointerdown: (e) => { e.preventDefault(); hit(); } }, '🪇')); return; }
    let ready = true, last = 0; tilt((a) => { const t = performance.now(); if (a.shake < 4) ready = true; if (ready && a.shake > 7.5 && t - last > 250) { ready = false; last = t; hit(); } });
  }

  // 🤠 Dégaine : téléphone vers le sol, on le relève au signal
  async function degaine() {
    const seq = duels(m.seed, m.slow), title = big('🤠'), pic = h('div.fc-gun', '⬇️'), sub = hint('');
    let down = false, n = -1, st = 'wait';
    wrap.replaceChildren(title, pic, sub);
    const ok = await motion(); if (!alive()) return;
    if (ok) tilt((a) => { down = a.y < (down ? -0.12 : -0.5); }); // baissé : le haut du téléphone vers le sol ; dégainé : à l'horizontale
    else { const box = zone('fc-kitchen', (type) => { if (type === 'down') down = true; if (type === 'up') down = false; }); pic.replaceWith(box); box.append(pic); }
    const say = (a, b, c) => { title.textContent = a; pic.textContent = b; sub.textContent = c; };
    const over = (state, msg, ...txt) => { st = state; push({ n, ...msg }, true); say(...txt); };
    loop(() => {
      const t = age(), i = seq.findIndex((r) => t >= r.from && t < r.end); if (i < 0) { if (t > seq[seq.length - 1].end) end('🤠', 'Rangez les revolvers !', {}); return; }
      const r = seq[i]; if (i !== n) { n = i; st = 'wait'; }
      if (st === 'wait') {
        const pose = ok ? 'Le haut du téléphone vers le sol, écran vers toi.' : 'Pose le doigt ici et garde-le appuyé.';
        if (t < r.lock) { say(down ? '👍 En place' : '⬇️ Vise le sol', down ? '🔫' : '⬇️', down ? 'Attends le mot « FEU ! »' : pose); return; }
        if (!down) return over('done', { o: 2 }, '🙈 Pas en place', '💤', 'Attends la manche suivante.');
        st = 'armed'; vibrate(20);
      }
      if (st !== 'armed') return;
      const w = r.words.filter((x) => t >= x.at).pop(); title.textContent = w?.t || '🤫 …';
      if (down) return; const ms = t - r.fire;
      if (ms < 80) { sfx.bad(); vibrate(200); return over('done', { o: 1 }, '💥 Trop tôt !', '🫣', 'Ce n’était pas le bon mot.'); }
      sfx.boom(); vibrate(60); over('done', { t: Math.round(ms * (me.help ? 0.65 : 1)) }, `💥 ${(ms / 1000).toFixed(2).replace('.', ',')} s`, '🔫', 'Regarde le grand écran.');
    });
  }

  // 🗿 Danse ou statue : le téléphone sent si on danse et si on se fige
  async function statue() {
    const seq = danses(m.seed, m.slow), title = big('💃 DANSE !'), bar = h('i'), pic = h('div.fc-dancer', '💃'), sub = hint('');
    let v = 0, n = -1, sum = 0, secs = 0, bad = 0, moved = false, now = 0, done = false, weak = false, rang = 0;
    const meter = h('div.fc-meter', bar); wrap.replaceChildren(title, pic, meter, sub);
    const ok = await motion(); if (!alive()) return;
    let sense;
    if (ok) { let k = 0; tilt((a) => { k += (a.shake - k) * Math.min(1, a.dt * 8); }); sense = () => k; }
    else { const r = rub(), box = zone('fc-kitchen', r.on); pic.replaceWith(box); box.append(pic); sense = (dt) => r.get(dt) / 180; }
    loop((t, dt) => {
      now = sense(dt); const e = age(), i = seq.findIndex((s) => e >= s.at && e < s.end); if (i < 0) { if (e > seq[seq.length - 1].end) end('🗿', `Score : ${v}`, { v, l: 0 }); return; }
      const s = seq[i]; if (i !== n) { n = i; sum = secs = bad = 0; moved = done = weak = false; }
      if (e < s.stop) {
        const goal = 2 / ease; sum += Math.min(6, now) * dt; secs += dt; const need = Math.min(1, sum / ((s.stop - s.at) / 1000) / goal), full = need >= 1;
        // à ce rythme la barre ne sera pas pleine : on prévient tant qu'il est encore temps
        weak = !full && secs > 1 && sum < goal * secs * (weak ? 1.1 : 1);
        if (weak && t - rang > 2200) { rang = t; sfx.bad(); vibrate([90, 60, 90]); }
        meter.classList.toggle('weak', weak); title.textContent = weak ? '⚠️ DANSE PLUS FORT !' : '💃 DANSE !'; pic.textContent = e % 700 < 350 ? '💃' : '🕺'; bar.style.width = `${need * 100}%`; sub.textContent = full ? '✅ Barre pleine ! Prépare-toi à te figer.' : weak ? 'Si la barre n’est pas pleine à la fin de la musique : 0 point.' : ok ? 'Danse avec le téléphone en main jusqu’à remplir la barre.' : 'Frotte l’écran en rythme jusqu’à remplir la barre.';
        push({ v, l: Math.round(clamp(now, 0, 9)), w: weak ? 1 : 0 }); s.ok = full; return;
      }
      if (e - s.stop < 60 && !s.told) { s.told = true; vibrate(80); }
      meter.classList.toggle('weak', !s.ok);
      if (!s.ok) { title.textContent = '😴 Pas assez dansé…'; pic.textContent = '😴'; sub.textContent = '0 point pour cette manche.'; push({ v, l: 0, w: 1 }); return; }
      title.textContent = moved ? '😱 Tu as bougé !' : '🗿 STATUE !'; pic.textContent = moved ? '😱' : '🗿'; sub.textContent = moved ? '+1' : 'Plus un geste !';
      if (e - s.stop > 800 * ease && now > (ok ? 1.9 : 0.6) * ease) { bad += dt; if (bad > 0.12 && !moved) { moved = true; sfx.bad(); vibrate(200); } } else bad = 0;
      push({ v, l: 0, b: moved ? 1 : 0 });
      if (!done && e > s.end - 250) { done = true; const g = moved ? 1 : 3; v += g; sub.textContent = `+${g}`; if (g > 1) sfx.ok(); push({ v, l: 0, b: moved ? 1 : 0 }, true); }
    });
  }

  // 🪛 Le tournevis : gauche, droite, puis on s'arrête dans le vert
  async function tournevis() {
    const LEN = 1100, Z = [88, 88 + 16 * ease], cur = h('i.cur'), zoneBar = h('i.good', { style: { left: `${Z[0] / 1.25}%`, width: `${(Z[1] - Z[0]) / 1.25}%` } }), screw = art('vis', 'fc-screw'), score = big('0'), sub = hint('Tourne le téléphone à gauche et à droite, d’un coup de poignet.');
    let v = 0, f = 0, rate = 0, turn = 0, rest = 0, hold = 0, deg = 0, finger = null, seen = false;
    wrap.replaceChildren(score, screw, h('div.fc-gauge', zoneBar, cur), sub);
    const ok = await motion(); if (!alive()) return;
    if (ok) tilt((a) => { if (a.spin == null) return; seen = true; rate = Math.min(700, a.spin); deg += rate * a.dt; });
    await new Promise((r) => setTimeout(r, 250)); if (!alive()) return;
    if (!seen) {
      sub.textContent = 'Fais tourner ton doigt autour de la vis.';
      const box = zone('fc-kitchen', (type, x, y) => { const a = (Math.atan2(y - box.clientHeight / 2, x - box.clientWidth / 2) * 180) / Math.PI; if (type === 'move' && finger != null) { const d = Math.abs(((a - finger + 540) % 360) - 180); deg += Math.min(60, d); } finger = type === 'up' ? null : a; });
      screw.replaceWith(box); box.append(screw);
    }
    const LIM = 125, next = (t, wait) => { hold = t + wait; f = 0; rest = 0; };
    loop((t, dt) => {
      if (age() > m.ms) return end('🪛', `Score : ${v}`, { v, f: 0 }); const d = deg; deg = 0; if (t < hold) return;
      turn += d; f += (Math.max(0, d - 25 * dt) / LEN) * 100; const v2 = d / Math.max(dt, 0.008); rate += (v2 - rate) * Math.min(1, dt * 12);
      screw.style.setProperty('--turn', `${turn}deg`); screw.style.setProperty('--in', Math.min(1, f / 100).toFixed(3)); cur.style.left = `${Math.min(100, (f / LIM) * 100)}%`; push({ v, f: Math.round(f) });
      if (f > Z[1] + 9) { sfx.bad(); vibrate(200); sub.textContent = '💥 Trop serré, la vis casse !'; push({ v, f: 0, k: 2 }, true); return next(t, 1100); }
      rest = f >= Z[0] && rate < 60 ? rest + dt : 0; if (f >= Z[0] && f <= Z[1]) sub.textContent = '🟢 Stop !';
      if (rest > 0.4) { v++; score.textContent = String(v); pop(score); sfx.ok(); vibrate(30); sub.textContent = 'Vis suivante !'; push({ v, f: 0, k: 1 }, true); next(t, 500); }
    });
  }

  // 🎟️ Le ticket à gratter : deviner l'image en grattant le moins possible
  function grattage() {
    const seq = tickets(m.seed), G = 14, SIZE = 280, score = big('0'), pic = h('span.pic', { translate: 'no' }), c = h('canvas', { width: SIZE, height: SIZE }), g = c.getContext('2d'), row = h('div.fc-picks', { translate: 'no' }), sub = hint('Gratte un peu, puis touche la bonne image.');
    let n = 0, v = 0, seen = new Set(), at = null, busy = false;
    const part = () => seen.size / (G * G);
    const next = () => {
      busy = false; seen = new Set(); at = null; pic.textContent = seq[n].list[seq[n].good]; g.globalCompositeOperation = 'source-over'; g.fillStyle = '#b9c0d4'; g.fillRect(0, 0, SIZE, SIZE); g.fillStyle = '#9aa3bd'; g.font = '900 30px sans-serif'; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) g.fillText('?', x * 38 + (y % 2) * 16, y * 38 + 28);
      row.replaceChildren(...seq[n].list.map((e, i) => h('button', { 'aria-label': e, onclick: () => pick(i) }, e))); sub.textContent = 'Gratte un peu, puis touche la bonne image.';
    };
    const pick = (i) => {
      if (busy) return; if (!seen.size) { sub.textContent = 'Gratte d’abord !'; return; } busy = true; const ok = i === seq[n].good, pts = ok ? ticketPts(part()) : 0; v += pts; n++; score.textContent = String(v); pop(score);
      row.children[i].classList.add(ok ? 'ok' : 'ko'); g.clearRect(0, 0, SIZE, SIZE); ok ? sfx.ok() : sfx.bad(); vibrate(ok ? 20 : 160); sub.textContent = ok ? `+${pts}` : 'Raté !'; push({ v, n, g: 0 }, true);
      setTimeout(() => { if (alive()) n >= TICKETS ? end('🎟️', `Score : ${v}`, { v, n, g: 0 }) : next(); }, 1100);
    };
    const scratch = (x, y) => { g.globalCompositeOperation = 'destination-out'; g.lineWidth = 34; g.lineCap = 'round'; g.beginPath(); g.moveTo(...(at || [x, y])); g.lineTo(x + 0.1, y); g.stroke(); const [a, b] = at || [x, y], k = Math.ceil(Math.hypot(x - a, y - b) / 8) || 1; for (let i = 0; i <= k; i++) { const px = a + ((x - a) * i) / k, py = b + ((y - b) * i) / k; for (let cy = 0; cy < G; cy++) for (let cx = 0; cx < G; cx++) if (Math.hypot((cx + 0.5) * 20 - px, (cy + 0.5) * 20 - py) < 18) seen.add(cy * G + cx); } at = [x, y]; };
    const card = zone('fc-ticket', (type, x, y) => { if (type === 'up' || busy) { at = null; return; } if (type === 'move' && !at) return; const k = SIZE / card.clientWidth; scratch(x * k, y * k); if (type === 'move') push({ v, n, g: Math.round(part() * 100) }); }, pic, c);
    wrap.replaceChildren(score, card, row, sub); next(); push({ v, n, g: 0 });
    loop(() => { if (age() > m.ms) end('🎟️', `Score : ${v}`, { v, n, g: 0 }); });
  }

  // 🖐️ Doigts emmêlés : tous les ronds allumés touchés en même temps
  function doigts() {
    const seq = doigtes(m.seed), one = navigator.maxTouchPoints < 2, on = new Map(), score = big('0'), sub = hint(one ? 'Clique sur tous les ronds allumés.' : 'Pose un doigt sur chaque rond allumé et garde-les tous.');
    let v = 0, held = 0, wait = 0; const toggled = new Set(), dots = Array.from({ length: 12 }, () => h('i.dot'));
    const spot = (x, y) => dots.findIndex((d) => { const w = d.offsetWidth / 2; return Math.hypot(d.offsetLeft + w - x, d.offsetTop + w - y) < w * 1.2; });
    const pad = zone('fc-dots', (type, x, y, e) => { if (one) { if (type === 'down') { const i = spot(x, y); toggled.has(i) ? toggled.delete(i) : toggled.add(i); } return; } if (type === 'up') on.delete(e.pointerId); else if (type === 'down' || on.has(e.pointerId)) on.set(e.pointerId, spot(x, y)); }, dots);
    const paint = () => dots.forEach((d, i) => d.classList.toggle('want', seq[v].includes(i)));
    wrap.replaceChildren(score, pad, h('div.fc-meter', h('i')), sub); paint(); const bar = wrap.querySelector('.fc-meter i'), need = 0.65 / (me.help ? 1.4 : 1);
    loop((t, dt) => {
      if (age() > m.ms) return end('🖐️', `Score : ${v}`, { v, f: 0 });
      const have = new Set(one ? toggled : on.values()); have.delete(-1); dots.forEach((d, i) => { d.classList.toggle('on', have.has(i)); });
      const good = seq[v].filter((i) => have.has(i)).length, extra = [...have].some((i) => !seq[v].includes(i)); push({ v, f: good });
      if (t < wait) return; held = good === seq[v].length && !extra ? held + dt : 0; bar.style.width = `${Math.min(1, held / need) * 100}%`;
      if (held < need) return; v++; held = 0; wait = t + 200; toggled.clear(); score.textContent = String(v); sfx.combo(Math.min(8, v)); vibrate(25); pop(score); paint();
    });
  }

  // 🤏 Taille pile : la taille vue sur le grand écran, refaite de mémoire avec deux doigts
  function pincer() {
    const seq = tailles(m.seed), T = TAILLE_MS(m.slow), L = T.show + T.play + T.end, pts = new Map(), one = navigator.maxTouchPoints < 2, title = big(''), sub = hint(''), ball = h('div.fc-ball', { html: balle(0) });
    let n = -1, s = 50, base = 0, step = '', used = false;
    const gap = () => { const [a, b] = [...pts.values()]; return b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0; };
    const frame = zone('fc-frame', (type, x, y, e) => {
      if (type === 'up') pts.delete(e.pointerId); else if (type === 'down' || pts.has(e.pointerId)) { const old = pts.get(e.pointerId); pts.set(e.pointerId, [x, y]); if (one && old && step === 'play') s = clamp(s + ((old[1] - y) / frame.clientHeight) * 100, 10, 98); }
      const d = gap(); if (type === 'move' && d && base && step === 'play') s = clamp(s + ((d - base) / frame.clientHeight) * 100, 10, 98); base = d; // l'écart entre les doigts gagne ou perd la même chose que la balle
      ball.style.setProperty('--s', s.toFixed(1)); if (step === 'play') used = true;
    }, ball);
    wrap.replaceChildren(title, frame, sub);
    loop(() => {
      const e = age(), i = Math.floor(e / L), k = e % L; if (i >= seq.length) return end('🤏', 'C’est fini !', {});
      const now = k < T.show ? 'look' : k < T.show + T.play ? 'play' : 'end';
      if (i !== n) { n = i; used = false; s = taille0(i); ball.innerHTML = balle(i); ball.style.setProperty('--s', s); }
      if (now === 'play' && used) push({ n, s: r1(s) });
      if (now === step) return; step = now; frame.classList.toggle('hide', now === 'look');
      title.textContent = now === 'look' ? '👀 Regarde le grand écran' : now === 'play' ? '🤏 Refais la même taille !' : '✋ Stop !'; sub.textContent = now === 'look' ? 'Retiens la taille de la balle dans son cadre.' : now === 'play' ? (one ? 'Glisse vers le haut pour agrandir, vers le bas pour réduire.' : 'Écarte ou rapproche deux doigts.') : 'Regarde le grand écran.';
      if (now === 'play') vibrate(20); if (now === 'end' && used) push({ n, s: r1(s) }, true);
    });
  }

  // 🔦 Chasse aux fantômes : on penche le téléphone, la lumière va du même côté sur le grand écran
  async function fantome() {
    const title = big('🔦 Prêt ?'), sub = hint(''), dirs = ['l', 'r', 'u', 'd'].map((d) => h('i.dir', { class: d, translate: 'no' }, { l: '◀', r: '▶', u: '▲', d: '▼' }[d])), light = h('i.light'), tel = h('i.tel', h('b')), did = {};
    const aim = h('div.fc-aim', h('div.tv', light, dirs), tel), btn = h('button.btn.btn-lg', { onclick: () => { home = null; } }, '🎯 Remettre ma lumière au milieu');
    let home = null, x = 0, y = 0, mx = 0, my = 0, still = performance.now(); wrap.replaceChildren(title, aim, sub, btn);
    const show = () => { light.style.left = `${50 + x * 42}%`; light.style.top = `${50 + y * 40}%`; tel.style.transform = `perspective(300px) rotateZ(${x * 32}deg) rotateX(${y * 40}deg)`; };
    // une consigne à la fois : les flèches passent au vert quand la lumière est allée de ce côté
    // mine : notre texte dans le titre. On compare le nœud, pas les mots, car la traduction change les mots.
    let said = '', mine = null, hold = 0; const say = (a, b) => { if (said === a && title.firstChild === mine) return; said = a; title.textContent = a; mine = title.firstChild; sub.textContent = b; };
    const coach = (t) => {
      if (Math.hypot((x - mx) * 500, (y - my) * 220) > 26) { mx = x; my = y; still = t; } // même mesure que le grand écran pour la lampe qui s'endort
      if (x < -0.5) did.l = true; if (x > 0.5) did.r = true; if (y < -0.5) did.u = true; if (y > 0.5) did.d = true;
      if (mine && title.firstChild !== mine) { if (!hold) hold = t + 1100; if (t < hold) return; did.l = did.r = did.u = did.d = true; } hold = 0; // « Attrapé ! » reste affiché un instant, et le geste est compris
      const step = !did.l || !did.r ? 1 : !did.u || !did.d ? 2 : 3; dirs.forEach((el, i) => { const d = 'lrud'[i]; el.classList.toggle('ok', !!did[d]); el.classList.toggle('want', !did[d] && step === (i < 2 ? 1 : 2)); }); aim.classList.toggle('asleep', t - still > 1700);
      if (step === 1) say('Penche à gauche, puis à droite', 'Ta lumière va du même côté sur le grand écran.');
      else if (step === 2) say('Relève le haut, puis baisse-le', 'Ta lumière monte et descend.');
      else if (t - still > 1700) say('😴 Ta lampe s’éteint : bouge !', 'Continue de pencher le téléphone pour la rallumer.');
      else say('👻 Cherche partout !', 'Les fantômes sont invisibles. Garde-les dans ta lumière pour les attraper.');
    };
    let ready = false; loop((t) => { if (age() > m.ms) return end('👻', 'Fin de la chasse !', {}); if (ready) coach(t); });
    const ok = await motion(); if (!alive()) return;
    if (ok) {
      ready = true; still = performance.now();
      tilt((a) => {
        const p = Math.atan2(a.sy, a.z), r = Math.asin(clamp(a.sx, -1, 1)); home ||= { p, r }; const wrapA = Math.atan2(Math.sin(p - home.p), Math.cos(p - home.p)), R = 0.42;
        x = clamp((r - home.r) / R, -1, 1); y = clamp(-wrapA / R, -1, 1); show(); push({ x: r2(x), y: r2(y) });
      }); return;
    }
    btn.remove(); say('👆 Glisse le doigt ici', 'Ta lumière suit ton doigt sur le grand écran. Cherche les fantômes invisibles et garde-les dedans.'); let from = null;
    const box = zone('fc-kitchen', (type, px, py) => { if (type === 'move' && from) { x = clamp(x + ((px - from[0]) / box.clientWidth) * 2.2, -1, 1); y = clamp(y + ((py - from[1]) / box.clientHeight) * 2.2, -1, 1); show(); push({ x: r2(x), y: r2(y) }); } from = type === 'up' ? null : [px, py]; }); aim.replaceWith(box); tel.remove(); dirs.forEach((d) => d.remove()); box.append(aim); push({ x: 0, y: 0 });
  }

  // 🫡 Les ordres du téléphone : la même suite partout, au même moment
  async function lesOrdres() {
    const seq = ordres(m.seed, m.slow), total = ordresMs(seq), title = big('🫡 Prêt ?'), pic = h('div.fc-order', '🫡'), bar = h('i'), score = h('b.fc-score', { translate: 'no' }, '0');
    let v = 0, n = -1, st = '', bad = 0, g = null, path = 0, dir = '', from = null, touched = false, acted = false;
    const box = zone('fc-kitchen', (type, x, y) => { if (type === 'down') { touched = true; from = [x, y]; } if (type === 'move' && from) { path += Math.hypot(x - from[0], y - from[1]); const dx = x - (from[2] ?? from[0]), dy = y - (from[3] ?? from[1]); if (Math.hypot(dx, dy) > 40) dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'droite' : 'gauche') : dy > 0 ? 'cache' : 'tete'; from = [x, y, from[2] ?? from[0], from[3] ?? from[1]]; } if (type === 'up') from = null; }, pic);
    wrap.replaceChildren(title, box, h('div.fc-meter', bar), score);
    const ok = await motion(); if (!alive()) return; if (ok) tilt((a) => { g = a; });
    const met = (o) => (o === 'tape' ? touched : !ok ? (o === 'secoue' ? path > 420 : dir === o) : !g ? false : o === 'secoue' ? g.shake > 11 : o === 'gauche' ? g.x < -0.55 : o === 'droite' ? g.x > 0.55 : o === 'cache' ? g.z < -0.6 : g.y < -0.55);
    const win = () => { st = 'ok'; if (seq[n].o !== 'statue') acted = true; else if (!acted) return; else acted = false; /* un téléphone oublié sur la table ne marque rien */ v++; score.textContent = String(v); sfx.pop(); vibrate(15); box.classList.add('ok'); push({ v, n, k: 1 }, true); };
    const lose = () => { st = 'ko'; sfx.bad(); vibrate(120); box.classList.add('ko'); push({ v, n, k: 2 }, true); };
    loop((t, dt) => {
      const e = age(), i = seq.findIndex((x) => e >= x.at && e < x.at + x.up);
      if (i !== n && n >= 0 && !st) seq[n].o === 'statue' ? win() : lose();
      if (e > total) return end('🫡', `Score : ${v}`, { v });
      if (i !== n) { if (i < 0) { if (n >= 0) { n = -1; bar.style.width = '0'; } return; } n = i; st = ''; bad = path = 0; dir = ''; touched = false; box.classList.remove('ok', 'ko'); const O = ORDRES[seq[i].o]; title.textContent = ok ? O.t : O.f; pic.textContent = O.e; }
      if (n < 0 || st) return; const x = seq[n], k = (e - x.at) / x.up; bar.style.width = `${(1 - k) * 100}%`;
      if (x.o !== 'statue') { if (met(x.o)) win(); return; }
      if (e - x.at < 650 * ease) { touched = false; return; } bad = (ok ? g?.shake > 2.6 * ease || touched : touched || from) ? bad + dt : 0; if (bad > 0.1) lose();
    });
  }

  // 👶 Endors le bébé : un balancement lent et régulier
  async function bebe() {
    const crib = h('div.fc-crib', art('berceau')), bar = h('i'), title = big('👶 Berce doucement'), sub = hint('Balance le téléphone de gauche à droite, comme un berceau.');
    let x = 0, mean = null, side = 0, peak = 0, at = 0, sleep = 0, cry = 0, rough = 0, from = null;
    wrap.replaceChildren(title, crib, h('div.fc-meter', bar), sub);
    const ok = await motion(); if (!alive()) return;
    if (ok) tilt((a) => { mean = mean == null ? a.sx : mean + (a.sx - mean) * Math.min(1, a.dt * 0.4); x = a.sx - mean; rough = Math.max(rough * 0.9, a.shake); });
    else { sub.textContent = 'Balance le berceau avec ton doigt, de gauche à droite, lentement.'; const box = zone('fc-kitchen', (type, px) => { if (type === 'down') from = px - x * 400; if (type === 'move' && from != null) x = clamp((px - from) / 400, -0.5, 0.5); if (type === 'up') from = null; }); crib.replaceWith(box); box.append(crib); }
    const wake = (t) => { sleep = Math.max(0, sleep - 14 / ease); cry = t + 1300; side = 0; title.textContent = '😭 Trop fort !'; sfx.bad(); vibrate(160); push({ v: Math.round(sleep), c: 1 }, true); };
    loop((t, dt) => {
      if (age() > m.ms) return end('👶', `Endormi à ${Math.round(sleep)} %`, { v: Math.round(sleep) });
      crib.style.transform = `rotate(${clamp(x * 60, -32, 32)}deg)`; bar.style.width = `${sleep}%`;
      if (t < cry) { rough = 0; return; } if (rough > 7 * ease) { rough = 0; return wake(t); }
      peak = Math.max(peak, Math.abs(x)); const s = x > 0.05 ? 1 : x < -0.05 ? -1 : side;
      if (s !== side) { // le berceau passe par le milieu : durée et ampleur de ce demi-tour
        const half = t - at; if (side && half < 330 / ease && peak > 0.12) return wake(t);
        if (side && half < 2000 && peak > 0.1) { const q = clamp(1.25 - Math.abs(half - 900) / 900, 0.15, 1); sleep = Math.min(100, sleep + (half / 1000) * 8.5 * q * ease); title.textContent = q > 0.7 ? '😴 Parfait…' : half < 900 ? '🐢 Plus lentement…' : '👶 Un peu plus vite…'; push({ v: Math.round(sleep) }); }
        side = s; at = t; peak = 0;
      }
      if (t - at > 2600 && sleep > 0) { sleep = Math.max(0, sleep - dt * 3); push({ v: Math.round(sleep) }); }
      if (sleep >= 100) end('😴', 'Chut… il dort !', { v: 100 });
    });
  }

  // 🐌 La course d'escargots : avancer le moins possible, sans jamais s'arrêter
  function escargot() {
    const snail = art('escargot', 'fc-snail'), bar = h('i'), title = big('🐌 Pose le doigt sur l’escargot'), sub = hint('Et ne le lève plus jusqu’à la fin !');
    const START = 3500, WAIT = 950 * ease; let x = 0, y0 = null, mark = 0, at = 0, on = false, over = false, said = 0, x1 = 0, t1 = 0, fast = false;
    const out = (txt) => { if (over) return; over = true; sfx.bad(); end('💤', txt, { x: r1(x), o: 1 }); };
    const put = (el, txt) => { if (el.dataset.txt !== txt) { el.dataset.txt = txt; el.textContent = txt; } };
    /** Conseil du moment ; une alerte passe tout de suite et reste lisible un instant. */
    const coach = (t, txt, alert) => { if (!alert && t - said < 600) return; if (alert) said = t; put(title, txt); };
    const H = () => track.clientHeight - 90, track = zone('fc-track', (type, px, py) => {
      if (type === 'down') { y0 = py + (x / 100) * H(); if (!on) { on = true; at = Math.max(performance.now(), t0 + START); } }
      if (type === 'move' && age() < START) { y0 = py; return; } // rien ne compte avant le départ
      if (type === 'move' && y0 != null) { x = clamp(Math.max(x, ((y0 - py) / H()) * 100), 0, 100); snail.style.bottom = `${10 + (x / 100) * H()}px`; }
      if (type === 'up' && on) { if (age() > START) out('Tu as levé le doigt !'); else { on = false; y0 = null; } }
    }, h('div.toofar', 'Trop loin : éliminé'), h('i.up', '⬆️'), h('div.fc-snailbox', snail));
    wrap.replaceChildren(title, h('div.fc-awake', h('span', '💤 Jauge vide : il s’endort'), h('div.fc-meter', bar)), track, sub); bar.style.width = '100%';
    loop((t) => {
      if (age() > m.ms) { if (!over) { over = true; end('🐌', 'Quel escargot !', { x: r1(x) }); } return; }
      if (age() < START) { put(title, on ? '☝️ Garde le doigt posé' : '🐌 Pose le doigt sur l’escargot'); put(sub, `Départ dans ${Math.ceil((START - age()) / 1000)}…`); return; }
      if (!on) return out('Pas de doigt au départ !'); if (x - mark >= 0.5) { mark = x; at = t; }
      if (!t1) t1 = t; if (t - t1 > 1000) { fast = (x - x1) * (m.ms - START) > 100 * (t - t1); x1 = x; t1 = t; } // à cette allure, il finirait tout en haut
      const k = clamp(1 - (t - at) / WAIT, 0, 1), low = k < 0.45; bar.style.width = `${k * 100}%`; track.classList.toggle('go', x > 3); track.parentNode?.classList.toggle('fc-low', low); track.classList.toggle('danger', low);
      if (low) coach(t, '⚠️ Avance un peu !', true); else if (fast) coach(t, '✋ Trop vite, ralentis !', true); else coach(t, '🐌 Glisse tout doucement');
      put(sub, `Encore ${Math.ceil((m.ms - age()) / 1000)} s à tenir`); push({ x: r1(x), w: low ? 1 : 0 });
      if (x >= 100) return out('Trop loin, trop vite !'); if (k <= 0) out('Endormi : ton doigt s’est arrêté !');
    });
  }

  return { bougies, bille, crepe, verre, maracas, degaine, statue, tournevis, grattage, doigts, pincer, fantome, ordres: lesOrdres, bebe, escargot };
}
