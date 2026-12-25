// Robot arbitre du Mode Fête : 4 joueurs robots jouent les épreuves, recomptent les points de leur côté
// et comparent avec ce que l'écran attribue à chaque joueur (place, points de l'épreuve, total, bonus).
// Usage : npx vite --port 5173 &  puis  node scripts/test-points-fete.mjs [épreuve,épreuve…] [tours]
// Le temps de la page est accéléré. Chaque ligne ✗ est une attribution fausse.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
const require = createRequire(import.meta.url);
const pw = (() => { try { return require('playwright'); } catch { return require(execSync('npm root -g').toString().trim() + '/playwright'); } })();
const BASE = process.env.BASE || 'http://localhost:5173/';
const ALL = ['race', 'reflex', 'count', 'quiz', 'fake', 'stroop', 'calc', 'poll', 'guess', 'memo', 'bomb', 'chrono', 'balloon', 'gauge', 'simon', 'rhythm', 'blind', 'nerves', 'higher', 'capital', 'film', 'compare', 'odd', 'zoom', 'airs', 'bruit', 'missing', 'price', 'measure', 'year', 'unique', 'who', 'mine', 'solo:couleur-piege', 'solo:dix-secondes'];
const wanted = process.argv[2] && process.argv[2] !== 'all' ? [...new Set(process.argv[2].split(','))] : ALL;
const TURNS = Number(process.argv[3] || 1), SPEED = 4;

/** Dans la page : horloge accélérée. */
function fastClock(k) {
  const st = window.setTimeout.bind(window), si = window.setInterval.bind(window), pn = performance.now.bind(performance), dn = Date.now, d0 = dn();
  window.setTimeout = (f, ms = 0, ...a) => st(f, ms / k, ...a); window.setInterval = (f, ms = 0, ...a) => si(f, ms / k, ...a);
  performance.now = () => pn() * k; Date.now = () => d0 + (dn() - d0) * k;
}

/** Dans la page : joue une soirée et renvoie { checks, errors }. */
function referee({ ids, opt }) {
  return new Promise((done) => {
    const room = document.querySelector('.fete .mono').textContent.trim(), bc = new BroadcastChannel('mg-party-' + room);
    const scene = () => document.querySelector('.fete'), text = () => scene().innerText, now = () => performance.now(), rnd = (n) => Math.floor(Math.random() * n);
    const NAMES = ['Ana', 'Bob', 'Cleo', 'Dan'], bots = NAMES.map((name, i) => ({ i, id: 'c-robot' + i, name, total: 0, hand: [] })), ghost = { id: 'c-absent', name: 'Eve' };
    const send = (m) => bc.postMessage({ ...m, mid: Math.random().toString(36).slice(2) });
    const tap = (b) => send({ type: 'tap', id: b.id, q: S?.q }), errors = [], log = [];
    let S = null, ep = -1, E = null, checks = 0, beat = 0, over = false;
    const say = (t) => errors.push(`${ids[ep]} : ${t}`);
    const add = (b, n) => { E.sc[b.i] = (E.sc[b.i] || 0) + n; };
    const later = (f, ms) => { const e = E; setTimeout(() => { if (e === E) f(); }, ms); };
    const every = (b, ms, n, f = () => tap(b)) => { for (let k = 0; k < n; k++) later(f, 60 + k * ms); };
    const slow = opt.slow, MS = { quiz: 14000, fake: 10000, calc: 9000, capital: 10000, film: 12000, compare: 10000, zoom: 12000, airs: 15000, bruit: 11000, missing: 10000 };
    const right = (good) => [...E.picks].filter(([, a]) => a.k === good).sort((x, y) => x[1].t - y[1].t);
    const eco = () => scene().querySelector('.big-msg')?.textContent || '';

    // réponse à une question, une fois révélée : recompte des points
    function reveal(m) {
      const id = E.id, C = m.choices;
      if (id === 'poll' || id === 'who') { const v = C.map((_, k) => [...E.picks.values()].filter((a) => a.k === k).length), top = Math.max(...v); if (top) E.picks.forEach((a, b) => { if (v[a.k] === top) add(b, 1); }); return; }
      if (id === 'mine') return;
      if (id === 'memo') { const seq = [...text()].map((c) => '▲◆●■'.indexOf(c)).filter((k) => k >= 0); right(seq.join('')).forEach(([b], i) => add(b, seq.length + (i || slow ? 0 : 2))); return; }
      if (id === 'higher') { const good = text().includes('Plus haut !') ? 0 : 1; E.round++; E.alive.slice().forEach((b) => { if (E.picks.get(b)?.k !== good) { E.out.set(b, E.round); E.alive.splice(E.alive.indexOf(b), 1); } }); return; }
      let good = [...scene().querySelectorAll('.fete-tile')].findIndex((x) => x.classList.contains('good'));
      if (id === 'stroop') good = C.findIndex((c) => eco().includes(`C’était ${c.t} `));
      if (id === 'odd') good = C.findIndex((c) => text().includes(`${c.s} C’était`));
      if (['zoom', 'airs', 'bruit'].includes(id)) good = C.findIndex((c) => eco() === c.t);
      if (id === 'missing') good = C.findIndex((c) => eco() === `${c.t} avait disparu`);
      if (good < 0) { say('bonne réponse introuvable à l’écran : ' + text().slice(0, 80)); return; }
      const ok = right(good);
      if (id === 'stroop') { ok.forEach(([b], i) => add(b, i || slow ? 2 : 3)); E.picks.forEach((a, b) => { if (a.k !== good) add(b, -1); }); }
      else if (id === 'odd') ok.forEach(([b], i) => add(b, i || slow ? 2 : 3));
      else ok.forEach(([b, a]) => add(b, slow ? 1000 : 500 + 500 * Math.max(0, 1 - a.t / (MS[id] * 1.35))));
    }
    /** Estimations : à égale distance, mêmes points. */
    function estimate(answer) {
      const m = /De (\d+) à (\d+) CHF/.exec(text()), [lo, hi] = E.id === 'measure' ? [Math.ceil(answer * 0.98), Math.floor(answer * 1.02)] : m ? [+m[1], +m[2]] : [answer, answer]; // marge acceptée
      const d = (b) => { const v = E.nums.get(b); return v >= lo && v <= hi ? 0 : Math.abs(v - answer); }, all = [...E.nums.keys()];
      all.forEach((b) => add(b, Math.max(0, 3 - all.filter((c) => d(c) < d(b)).length) + (d(b) ? 0 : 2)));
    }
    function numbers() {
      const t = text();
      if (E.id === 'unique') { const v = [...E.nums], u = v.filter(([, n]) => v.filter(([, m]) => m === n).length === 1).sort((a, b) => a[1] - b[1])[0]; if (u) add(u[0], 3); return; }
      const m = E.id === 'guess' ? /Il y en avait (\d+)/.exec(t) : /Réponse : (\d+)/.exec(t);
      m ? estimate(+m[1]) : say('réponse introuvable');
    }

    function play(m) {
      const L = m.label;
      if (m.phase === 'choose') {
        E.picks = new Map(); const t0 = now(), slots = [0, 1, 2, 3].sort(() => Math.random() - 0.5);
        bots.forEach((b) => {
          if (Math.random() < 0.08) return;
          const at = 250 + slots[b.i] * 450;
          let k = rnd(m.choices.length);
          if (E.id === 'mine') k = b.i === 0 ? 1 : Math.random() < 0.3 ? 1 : 0;
          if (E.id === 'memo') { const s = E.seen.slice(-m.count); if (rnd(3) === 0) s[0] = (s[0] + 1) % 4; k = s.join(''); s.forEach((x, i) => later(() => send({ type: 'pick', id: b.id, k: x, q: m.q, i }), at + i * 20)); }
          else later(() => send({ type: 'pick', id: b.id, k, q: m.q }), at);
          later(() => E.picks.set(b, { k, t: now() - t0 }), at + (E.id === 'memo' ? m.count * 20 : 0));
        });
        // manette restée sur la question d'avant (réseau lent) : sa réponse en retard ne doit pas compter pour celle-ci
        const prev = E.last; if (prev && m.q) later(() => send({ type: 'pick', id: bots[3].id, k: rnd(m.choices.length), q: prev }), 30);
        E.last = m.q;
        // une manette se reconnecte en pleine question, une autre avait commencé sa suite de couleurs avant de se reconnecter
        later(() => send({ type: 'join', id: bots[1].id, name: 'Bob', dev: bots[1].id, auto: true }), 700);
        if (E.id === 'memo') [0, 1].forEach((i) => later(() => send({ type: 'pick', id: bots[2].id, k: 3, q: m.q, i }), 40 + i * 20));
      }
      if (m.phase === 'number') {
        E.nums = new Map(); E.waitNum = true; const base = { unique: [1, 2, 2, 3], guess: [20, 26, 26, 32], price: [20, 90, 90, 900], measure: [20, 90, 90, 900], year: [1700, 1900, 1900, 1950] }[E.id].sort(() => Math.random() - 0.5);
        bots.forEach((b) => later(() => { send({ type: 'num', id: b.id, v: base[b.i], q: m.q }); E.nums.set(b, base[b.i]); }, 200 + b.i * 150));
      }
      if (m.phase === 'solo') {
        const low = m.game === 'dix-secondes', v = [30, 10, 30, 20].sort(() => Math.random() - 0.5);
        bots.forEach((b) => { if (b.i === 3) return later(() => send({ type: 'score', id: b.id, round: m.round, quit: true }), 300); E.sc[b.i] = low ? 1000 - v[b.i] : v[b.i]; later(() => send({ type: 'score', id: b.id, round: m.round, score: v[b.i], display: String(v[b.i]), lower: low }), 300 + b.i * 100); });
        later(() => send({ type: 'score', id: bots[0].id, round: 'ancien', score: low ? 0 : 9999, display: 'x' }), 50);
      }
      if (m.phase !== 'play') return;
      const cnt = (c, ms) => bots.forEach((b) => { every(b, ms, c[b.i]); E.cnt = c; });
      const mix = (a) => a.sort(() => Math.random() - 0.5);
      if (E.id === 'race') { const r = mix([100, 150, 210, 300]); bots.forEach((b) => { E.sc[b.i] = 1000 - r[b.i]; every(b, r[b.i], 90); }); }
      if (E.id === 'count') cnt(mix([5, 11, 11, 17]), 90);
      if (E.id === 'blind') { const n = +/\d+/.exec(L)[0], d = mix([0, 2, 2, 5]); cnt(d.map((x) => n - x), 120); bots.forEach((b) => { E.sc[b.i] = 100 - d[b.i]; }); }
      if (E.id === 'balloon' && !E.blow) { E.blow = true; cnt(mix([6, 10, 10, 30]), 150); } // l'état « play » est renvoyé à chaque ballon noué
      if (E.id === 'chrono' || E.id === 'nerves') { const at = E.id === 'chrono' ? mix([9800, 10500, 8700, 0]) : mix([1500, 3500, 5500, 0]); bots.forEach((b) => { if (!at[b.i]) return; E.sc[b.i] = E.id === 'chrono' ? 5000 - Math.abs(at[b.i] - 10000) : at[b.i]; later(() => tap(b), at[b.i]); }); }
      if (E.id === 'reflex') {
        if (L.includes('Attends')) { E.burnt = rnd(4); E.won = false; later(() => tap(bots[E.burnt]), 400); }
        else { const o = mix([0, 1, 2, 3]).filter((i) => i !== E.burnt); add(bots[o[0]], 1); tap(bots[E.burnt]); o.forEach((i, n) => later(() => tap(bots[i]), 150 + n * 200)); }
      }
      if (E.id === 'gauge') bots.forEach((b) => later(() => tap(b), 100 + rnd(1500)));
      if (E.id === 'rhythm') { E.beat = mix([20, 120, 240, -1]); bots.forEach((b) => { const e = E.beat[b.i]; E.sc[b.i] = e < 0 ? 1 : 1000 - e; if (e < 0) every(b, 100, 112); }); } // un joueur tape sans arrêt
      if (E.id === 'bomb') { const who = bots.find((b) => m.per[b.id]); E.hold = who; const mine = m; if (who && who.i) later(() => { if (S === mine) tap(who); }, 200 + rnd(500)); if (!who) say('bombe donnée à un absent'); }
    }
    /** Fin d'épreuve : valeur attendue par joueur (plus grand = mieux, null = rien). */
    function expected() {
      const t = text(), id = E.id, v = bots.map((b) => (E.sc[b.i] > 0 ? E.sc[b.i] : null));
      if (id === 'count') return E.gap.map((g) => 1000 - g);
      if (id === 'bomb') return bots.map((b) => (E.boom.includes(b) ? E.boom.indexOf(b) + 1 : 100));
      if (id === 'higher') return bots.map((b) => (E.out.has(b) ? E.out.get(b) - 1 || null : 100));
      if (id === 'simon') return bots.map((b) => E.out.get(b) ?? 100);
      if (id === 'mine') return bots.map((b) => E.bank[b.i] || null);
      return v;
    }
    function result(m) {
      if (m.b !== undefined || E.done) { // bonus révélés : le total suit exactement l'écart annoncé
        bots.forEach((b) => { const r = m.rows.find((x) => x[0] === b.id), want = Math.max(0, b.total + (m.b?.[b.id] || 0)); checks++; if (r[3] !== want) say(`${b.name} total ${r[3]} après bonus, attendu ${want}`); b.total = r[3]; });
        return;
      }
      E.done = true;
      const v = expected(), dbl = ep === ids.length - 1 && ids.length > 1 ? 2 : 1, near = MS[E.id] && !slow ? 45 : 0;
      const rows = bots.map((b) => m.rows.find((r) => r[0] === b.id));
      const dump = () => ` (attendu ${v.map((x) => x && Math.round(x))}, places ${rows.map((r) => r[1])}, points ${rows.map((r) => r[2])})`;
      bots.forEach((b, i) => {
        const [, place, gain, pts] = rows[i]; checks += 3;
        if ((v[i] == null) !== !place) return say(`${b.name} ${place ? 'classé à tort' : 'oublié'}${dump()}`);
        if (gain !== (place ? Math.max(0, 4 - place) * dbl : 0)) say(`${b.name} place ${place} mais +${gain}`);
        if (pts !== b.total + gain) say(`${b.name} total ${pts}, attendu ${b.total + gain}`);
        bots.forEach((c, j) => { if (j <= i || v[i] == null || v[j] == null) return; const d = v[i] - v[j], p = rows[j][1] - place; if (Math.abs(d) <= near && d) return; checks++; if (Math.sign(d) !== Math.sign(p)) say(`${b.name} / ${c.name} mal classés${dump()}`); });
        b.total = pts;
      });
      const g = m.rows.find((r) => r[0] === ghost.id); if (g) { checks++; if (g[2]) say(`l’absente marque ${g[2]} point(s)`); }
      log.push(ids[ep]);
    }
    const phase = (m) => {
      const old = S; S = m;
      if (m.phase === 'ready') {
        if (!E || E.done) { ep++; E = { id: ids[ep], sc: {}, picks: new Map(), seen: [], boom: [], out: new Map(), alive: [...bots], round: 0, bank: [0, 0, 0, 0], bag: 0, next: 0, inside: null }; }
        if (opt.ghost && ep === 0) send({ type: 'leave', id: ghost.id });
        const boss = m.boss === '*' ? bots[0].id : m.boss;
        setTimeout(() => { if (opt.bonus) bots.forEach((b) => { const h = b.hand; if (!h?.open || !h.hand.length || Math.random() < 0.3) return; const ok = h.hand.filter((x) => !h.no.includes(x)); const c = ok[rnd(ok.length)]; const foes = h.who.filter((w) => w[4]); if (c) send({ type: 'bonus', id: b.id, b: c, to: foes[rnd(foes.length)]?.[0] }); }); }, 400);
        setTimeout(() => { if (S === m) send({ type: 'go', id: boss }); }, 900); return;
      }
      if (m.phase === 'result') { setTimeout(() => { if (S === m) result(m); }, 30); clearInterval(beat); beat = setInterval(() => (S === m ? send({ type: 'go', id: m.boss }) : clearInterval(beat)), 700); return; }
      if (m.phase === 'end') {
        const best = Math.max(...bots.map((b) => b.total)), won = bots.filter((b) => b.total === best).map((b) => b.id); checks++;
        if (won.join() !== m.won.filter((x) => x !== ghost.id).join() ) { ep = ids.length - 1; say(`vainqueurs de la soirée ${m.won}, attendu ${won}`); }
        m.rows.forEach((r) => { const b = bots.find((x) => x.id === r[0]); if (b) { checks++; if (r[4] !== b.total) say(`podium : ${b.name} ${r[4]}, attendu ${b.total}`); } });
        over = true; done({ checks, errors, log }); return;
      }
      if (!E || E.done) return;
      if (E.id === 'mine') mine(m, old);
      if (m.phase === 'pause') {
        if (m.text.startsWith('💥') && E.id === 'bomb') E.boom.push(bots.find((b) => m.text.includes(` ${b.name} `)));
        if (old?.phase === 'choose') setTimeout(() => reveal(old), 20);
        if (old?.phase === 'number') setTimeout(numbers, 20);
        if (old?.phase === 'play' && E.id === 'balloon') { E.blow = false; const lim = +/limite était de (\d+)/.exec(text())[1]; E.cnt.forEach((c, i) => add(bots[i], c > lim ? 0 : Math.round((c / lim) * 100))); }
        if (old?.phase === 'play' && E.id === 'count') { const n = +/Il y avait (\d+)/.exec(text())[1]; E.gap = E.cnt.map((c, i) => (E.gap?.[i] || 0) + Math.abs(c - n)); }
        if (old?.phase === 'play' && E.id === 'gauge') { const z = (0.22 - E.round++ * 0.035) / 2; bots.forEach((b) => { const s = [...scene().querySelectorAll('span')].find((x) => x.style.left && x.textContent === b.emoji); if (!s) return; const d = Math.abs(parseFloat(s.style.left) / 100 - 0.5); if (d <= z) add(b, d < z / 3 ? 5 : 3); }); }
        return;
      }
      play(m);
    };
    // lecture de l'écran en continu : suite de couleurs, panneaux « tape »
    let lastTxt = '';
    new MutationObserver(() => {
      if (!E || E.done || !scene()) return; const t = scene().textContent; if (t === lastTxt) return; const old = lastTxt; lastTxt = t;
      if (E.id === 'memo' && S?.phase === 'pause') { const c = '▲◆●■'.indexOf(t.slice(-1)); if (c >= 0 && t.includes('Mémorisez')) E.seen.push(c); }
      // 9e temps : le son se coupe, chacun continue avec son décalage
      if (E.id === 'rhythm' && t.includes('Continuez sans') && !old.includes('Continuez sans')) bots.forEach((b) => { for (let k = 0; k < 8 && E.beat[b.i] > 0; k++) later(() => tap(b), k * (slow ? 845 : 650) + E.beat[b.i]); });
      if (E.id === 'simon') {
        const sg = (s) => (/TAPE PAS !/.test(s.replace('Ne tape PAS !', '')) ? 'no' : /TAPE !/.test(s) ? 'go' : ''), a = sg(old), b = sg(t);
        if (b && b !== a) { E.round++; E.sign = b; E.tapped = new Set(); E.alive.forEach((x) => { const err = Math.random() < 0.15; if ((b === 'go') !== err) { E.tapped.add(x); later(() => tap(x), 60 + rnd(200)); } }); }
        if (!b && a) { const bad = E.alive.filter((x) => (E.sign === 'go') !== E.tapped.has(x)); if (bad.length < E.alive.length) bad.forEach((x) => { E.out.set(x, E.round); E.alive = E.alive.filter((y) => y !== x); }); }
      }
    }).observe(document.querySelector('.stage'), { childList: true, subtree: true, characterData: true });
    // mine : l'or annoncé au fond de la galerie rejoint chaque sac, sauf si tout s'écroule ; sans réponse, on rentre
    function mine(m, old) {
      if (old?.phase === 'choose') E.inside.forEach((b) => { if (E.picks.get(b)?.k !== 0) { E.bank[b.i] += E.bag; E.inside.delete(b); } });
      if (m.phase === 'choose') { E.bag += E.next; if (m.choices[1].t !== `Rentrer avec ${E.bag} 🪙`) say(`bouton « ${m.choices[1].t} », attendu ${E.bag}`); }
      if (m.phase !== 'pause') return;
      if (Object.values(m.per || {}).some((x) => x.includes('écroulé'))) E.inside.clear();
      if (!m.text.startsWith('⛏️')) return;
      const r = /Manche (\d)/.exec(text())[1];
      if (r !== E.manche) { E.manche = r; E.inside = new Set(bots); E.bag = 0; }
      E.next = +/\d+/.exec(scene().querySelector('.mine-vein b').textContent)[0];
    }
    bc.onmessage = ({ data: m }) => {
      if (over) return;
      if (m.type === 'welcome') { const b = bots.find((x) => x.id === m.id); if (b) b.emoji = m.emoji; }
      if (m.type === 'hand') { const b = bots.find((x) => x.id === m.to); if (b) b.hand = m; }
      if (m.type !== 'state' || m.to) return; // m.to : écran renvoyé à une seule manette qui se reconnecte
      phase(m);
    };
    setInterval(() => bots.forEach((b) => send({ type: 'alive', id: b.id, dev: b.id })), 4000);
    bots.forEach((b, i) => setTimeout(() => send({ type: 'join', id: b.id, name: b.name, dev: b.id }), i * 100));
    if (opt.ghost) setTimeout(() => send({ type: 'join', id: ghost.id, name: ghost.name, dev: ghost.id }), 600);
    const press = (re) => { const b = [...document.querySelectorAll('.fete button')].find((x) => re.test(x.textContent.trim())); if (!b) { over = true; done({ checks, errors: ['bouton introuvable ' + re], log }); return; } b.click(); };
    setTimeout(async () => {
      const { EPREUVES } = await import('/src/games/mode-fete.js'), { byId } = await import('/src/games/index.js');
      press(opt.slow ? /Tranquille/ : /Normal/); press(opt.bonus ? /🎁 Avec/ : /^Sans$/);
      for (const id of ids) { const n = id.startsWith('solo:') ? byId(id.slice(5)).title : EPREUVES.find((x) => x.id === id).name; [...document.querySelectorAll('.fete-pick')].find((x) => x.querySelector('span').textContent.endsWith(' ' + n)).click(); }
      if (ids.length > 1) press(/Tout, dans l’ordre/);
      press(/Lancer/);
    }, 1200);
    setTimeout(() => { if (!over) { errors.push(`bloqué pendant ${ids[ep]} (${S?.phase}) : ${scene()?.innerText.slice(0, 120)}`); done({ checks, errors, log }); } }, 1_500_000);
  });
}

const OPTS = [{}, { bonus: true }, { ghost: true }, { slow: true }];
const jobs = [];
for (let t = 0; t < TURNS; t++) for (let i = 0; i < wanted.length; i += 5) jobs.push({ ids: wanted.slice(i, i + 5), opt: process.env.OPT ? JSON.parse(process.env.OPT) : OPTS[(t + i / 5) % OPTS.length] });
const browser = await pw.chromium.launch();
let bad = 0, total = 0;
await Promise.all(Array.from({ length: Number(process.env.JOBS || 7) }, async () => {
  for (let job; (job = jobs.shift());) {
    const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, locale: 'fr-FR' }), page = await context.newPage();
    const js = []; page.on('pageerror', (e) => js.push(e.stack || e.message));
    await page.addInitScript(fastClock, SPEED);
    await page.goto(BASE + '?relay=off&peer=off#/jeu/mode-fete');
    await page.locator('.intro-card button.btn-primary').first().click(); await page.waitForSelector('.fete .mono');
    const r = await page.evaluate(referee, job).catch((e) => ({ checks: 0, errors: [e.message], log: [] }));
    r.errors.push(...js.map((x) => 'JavaScript : ' + x)); bad += r.errors.length; total += r.checks;
    console.log(`${r.errors.length ? '✗' : '✓'} ${JSON.stringify(job.opt)} ${r.log.join(', ')} : ${r.checks} vérifications`); r.errors.forEach((e) => console.log('   ✗ ' + e));
    await context.close();
  }
}));
await browser.close();
console.log(`${total} vérifications, ${bad} erreur${bad > 1 ? 's' : ''}`);
process.exit(bad ? 1 : 0);
