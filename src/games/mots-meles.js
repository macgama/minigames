import { h } from '../core/dom.js';
import { sfx, vibrate, tone } from '../core/sfx.js';
import { makeRng } from '../core/rng.js';
import { daySeed } from './kit.js';
import { L, local } from '../core/i18n.js';

const THEMES_FR = {
  'Fruits': ['POMME', 'POIRE', 'CERISE', 'FRAISE', 'BANANE', 'ORANGE', 'CITRON', 'MANGUE', 'KIWI', 'PRUNE', 'ABRICOT', 'MELON', 'RAISIN', 'PECHE', 'FIGUE', 'ANANAS', 'MYRTILLE', 'GOYAVE'],
  'Animaux': ['CHAT', 'CHIEN', 'LAPIN', 'TIGRE', 'ZEBRE', 'GIRAFE', 'LION', 'OURS', 'LOUP', 'RENARD', 'CASTOR', 'HIBOU', 'PANDA', 'COBRA', 'KOALA', 'HERISSON', 'MARMOTTE', 'GORILLE'],
  'Sports': ['SKI', 'JUDO', 'TENNIS', 'RUGBY', 'BOXE', 'GOLF', 'VOILE', 'KARATE', 'HOCKEY', 'ESCRIME', 'NATATION', 'CYCLISME', 'AVIRON', 'SURF', 'LUGE', 'CURLING', 'HANDBALL', 'ESCALADE'],
  'Météo': ['PLUIE', 'NEIGE', 'VENT', 'ORAGE', 'SOLEIL', 'NUAGE', 'GRELE', 'BRUME', 'ECLAIR', 'TONNERRE', 'BISE', 'FOEHN', 'GIVRE', 'ROSEE', 'TEMPETE', 'CANICULE', 'BROUILLARD', 'ARCENCIEL'],
  'Cuisine': ['FOUR', 'POELE', 'SAUCE', 'FARINE', 'SUCRE', 'BEURRE', 'OEUF', 'FONDUE', 'RACLETTE', 'GATEAU', 'CREPE', 'SOUPE', 'TARTE', 'PATES', 'RIZ', 'FROMAGE', 'CASSEROLE', 'FOUET'],
  'École': ['CRAIE', 'CAHIER', 'STYLO', 'GOMME', 'REGLE', 'LIVRE', 'CLASSE', 'PUPITRE', 'TABLEAU', 'DICTEE', 'CALCUL', 'RECREE', 'CARTABLE', 'COMPAS', 'EQUERRE', 'TROUSSE', 'CISEAUX', 'COLLE'],
  'Mer': ['VAGUE', 'PLAGE', 'SABLE', 'CRABE', 'PHARE', 'BATEAU', 'ANCRE', 'MAREE', 'REQUIN', 'DAUPHIN', 'MOUETTE', 'ALGUE', 'CORAIL', 'BALEINE', 'PIEUVRE', 'COQUILLE', 'MOUSSE', 'ILE'],
  'Espace': ['LUNE', 'MARS', 'ETOILE', 'COMETE', 'FUSEE', 'GALAXIE', 'ORBITE', 'SATURNE', 'VENUS', 'JUPITER', 'ASTRE', 'NEBULEUSE', 'METEORE', 'COSMOS', 'NEPTUNE', 'URANUS', 'SOLEIL', 'ECLIPSE'],
  'Musique': ['PIANO', 'GUITARE', 'VIOLON', 'FLUTE', 'TAMBOUR', 'HARPE', 'TROMPETTE', 'NOTE', 'RYTHME', 'CHORALE', 'OPERA', 'ACCORD', 'BASSE', 'CYMBALE', 'TUBA', 'ORGUE', 'XYLOPHONE', 'BANJO'],
};
const THEMES_EN = {
  'Fruits': ['APPLE', 'PEAR', 'CHERRY', 'BANANA', 'ORANGE', 'LEMON', 'MANGO', 'KIWI', 'PLUM', 'APRICOT', 'MELON', 'GRAPE', 'PEACH', 'FIG', 'PINEAPPLE', 'BLUEBERRY', 'GUAVA', 'LIME'],
  'Animals': ['CAT', 'DOG', 'RABBIT', 'TIGER', 'ZEBRA', 'GIRAFFE', 'LION', 'BEAR', 'WOLF', 'FOX', 'BEAVER', 'OWL', 'PANDA', 'COBRA', 'KOALA', 'HEDGEHOG', 'MARMOT', 'GORILLA'],
  'Sports': ['SKI', 'JUDO', 'TENNIS', 'RUGBY', 'BOXING', 'GOLF', 'SAILING', 'KARATE', 'HOCKEY', 'FENCING', 'SWIMMING', 'CYCLING', 'ROWING', 'SURF', 'LUGE', 'CURLING', 'HANDBALL', 'CLIMBING'],
  'Weather': ['RAIN', 'SNOW', 'WIND', 'STORM', 'SUN', 'CLOUD', 'HAIL', 'MIST', 'LIGHTNING', 'THUNDER', 'BREEZE', 'GALE', 'FROST', 'DEW', 'TEMPEST', 'HEATWAVE', 'FOG', 'RAINBOW'],
  'Kitchen': ['OVEN', 'PAN', 'SAUCE', 'FLOUR', 'SUGAR', 'BUTTER', 'EGG', 'FONDUE', 'RACLETTE', 'CAKE', 'PANCAKE', 'SOUP', 'TART', 'PASTA', 'RICE', 'CHEESE', 'SAUCEPAN', 'WHISK'],
  'School': ['CHALK', 'NOTEBOOK', 'PEN', 'ERASER', 'RULER', 'BOOK', 'CLASS', 'DESK', 'BOARD', 'SPELLING', 'MATHS', 'RECESS', 'SCHOOLBAG', 'COMPASS', 'PENCIL', 'TEACHER', 'SCISSORS', 'GLUE'],
  'Sea': ['WAVE', 'BEACH', 'SAND', 'CRAB', 'LIGHTHOUSE', 'BOAT', 'ANCHOR', 'TIDE', 'SHARK', 'DOLPHIN', 'SEAGULL', 'SEAWEED', 'CORAL', 'WHALE', 'OCTOPUS', 'SHELL', 'FOAM', 'ISLAND'],
  'Space': ['MOON', 'MARS', 'STAR', 'COMET', 'ROCKET', 'GALAXY', 'ORBIT', 'SATURN', 'VENUS', 'JUPITER', 'PLANET', 'NEBULA', 'METEOR', 'COSMOS', 'NEPTUNE', 'URANUS', 'SUN', 'ECLIPSE'],
  'Music': ['PIANO', 'GUITAR', 'VIOLIN', 'FLUTE', 'DRUM', 'HARP', 'TRUMPET', 'NOTE', 'RHYTHM', 'CHOIR', 'OPERA', 'CHORD', 'BASS', 'CYMBAL', 'TUBA', 'ORGAN', 'XYLOPHONE', 'BANJO'],
};
const THEMES = local('meles', L({ fr: THEMES_FR, en: THEMES_EN }));
const DIRS = [[0, 1], [1, 0], [1, 1], [-1, 1], [0, -1], [-1, 0], [-1, -1], [1, -1]];
const ALPHA = L({ fr: 'AAAEEEEIIILLNNOORRSSTTUUBCDFGHJMPQVXYZK', en: 'AAAEEEEIIILNNOORRSSTTUBCDFGHKLMPRWYV', de: 'EEEEEENNNNIIIRRSSTTAADDHHUULLGGCCMMOOBWFKZPV', it: 'AAAAEEEEIIIIOOOONNNRRTTLLSSCCDDUPMVGHFBQZ', es: 'AAAAAEEEEEIIIOOOOUUNNNRRRSSSTTLLDDCCMMPBGVHFJZQY' });

function build(R, size, count, theme) {
  for (let attempt = 0; attempt < 40; attempt++) {
    const grid = Array.from({ length: size }, () => Array(size).fill('')), placed = [];
    const words = R.shuffle(THEMES[theme].filter((w) => w.length <= size));
    for (const w of words) {
      if (placed.length >= count) break;
      const dirs = R.shuffle(DIRS.map((d, k) => [...d, k >= 4]));
      let ok = false;
      for (const [dr, dc, rev] of dirs) {
        for (let tries = 0; tries < 30 && !ok; tries++) {
          const r0 = R.int(0, size - 1), c0 = R.int(0, size - 1), r1 = r0 + dr * (w.length - 1), c1 = c0 + dc * (w.length - 1);
          if (r1 < 0 || r1 >= size || c1 < 0 || c1 >= size) continue;
          let fits = true; for (let k = 0; k < w.length; k++) { const ch = grid[r0 + dr * k][c0 + dc * k]; if (ch && ch !== w[k]) { fits = false; break; } }
          if (!fits) continue;
          for (let k = 0; k < w.length; k++) grid[r0 + dr * k][c0 + dc * k] = w[k];
          placed.push({ w, r0, c0, r1, c1, rev, found: false }); ok = true;
        }
        if (ok) break;
      }
    }
    if (placed.length < count) continue;
    for (const row of grid) for (let c = 0; c < size; c++) if (!row[c]) row[c] = ALPHA[R.int(0, ALPHA.length - 1)];
    return { grid, placed };
  }
  return null;
}

export default {
  start(ctx) {
    const mode = ctx.mode || 'classic', big = mode === 'grand';
    const R = mode === 'jour' ? makeRng(daySeed('mots-meles')) : ctx.rng;
    const size = big ? 12 : 9, count = big ? 11 : 7, TIME = big ? 240 : 150;
    const themes = R.shuffle(Object.keys(THEMES)).slice(0, 3);
    let gi = 0, cur, score = 0, timeLeft = TIME, sel = null, firstTap = null, foundAll = 0, rev = 0, recent = [], quick = false, over = false;
    const head = h('div', { style: { fontWeight: 900, fontSize: '18px' } });
    const gridEl = h('div', { style: { position: 'relative', display: 'grid', width: `min(94vw, calc(100dvh - ${big ? 330 : 310}px), ${big ? 520 : 460}px)`, aspectRatio: '1', touchAction: 'none', userSelect: 'none', background: 'rgba(255,255,255,.05)', borderRadius: '14px', padding: '4px', boxSizing: 'border-box' } });
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', `0 0 ${size} ${size}`); svg.setAttribute('preserveAspectRatio', 'none'); Object.assign(svg.style, { position: 'absolute', inset: '4px', width: 'calc(100% - 8px)', height: 'calc(100% - 8px)', pointerEvents: 'none' });
    const list = h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '6px', justifyContent: 'center', maxWidth: '520px' } });
    ctx.stage.append(h('div.center-stage', { style: { gap: '10px' } }, head, gridEl, list));
    const cellAt = (e) => { const r = gridEl.getBoundingClientRect(), x = (e.clientX - r.left - 4) / ((r.width - 8) / size), y = (e.clientY - r.top - 4) / ((r.height - 8) / size); return [Math.floor(y), Math.floor(x)]; };
    const line = (a, b) => {
      const dr = b[0] - a[0], dc = b[1] - a[1], len = Math.max(Math.abs(dr), Math.abs(dc));
      if (!len) return [a, a]; if (dr && dc && Math.abs(dr) !== Math.abs(dc)) { // aimanter sur la direction la plus proche
        const ang = Math.atan2(dr, dc), k = Math.round(ang / (Math.PI / 4)), sr = Math.round(Math.sin(k * Math.PI / 4)), sc = Math.round(Math.cos(k * Math.PI / 4));
        return [a, [a[0] + sr * len, a[1] + sc * len]];
      }
      return [a, b];
    };
    const stroke = (a, b, col, w = 0.78) => { const l = document.createElementNS('http://www.w3.org/2000/svg', 'line'); l.setAttribute('x1', a[1] + 0.5); l.setAttribute('y1', a[0] + 0.5); l.setAttribute('x2', b[1] + 0.5); l.setAttribute('y2', b[0] + 0.5); l.setAttribute('stroke', col); l.setAttribute('stroke-width', w); l.setAttribute('stroke-linecap', 'round'); svg.append(l); };
    const COLS = ['rgba(255,79,163,.45)', 'rgba(0,194,255,.45)', 'rgba(61,220,151,.45)', 'rgba(255,210,63,.5)', 'rgba(179,136,255,.5)', 'rgba(255,159,67,.5)'];
    const paintSvg = () => { svg.replaceChildren(); cur.placed.forEach((p, i) => p.found && stroke([p.r0, p.c0], [p.r1, p.c1], COLS[i % COLS.length])); if (sel) stroke(sel[0], sel[1], 'rgba(255,255,255,.4)'); if (firstTap) stroke(firstTap, firstTap, 'rgba(255,255,255,.4)'); };
    const paintList = () => list.replaceChildren(...cur.placed.map((p) => h('span.chip', { style: { textDecoration: p.found ? 'line-through' : 'none', opacity: p.found ? 0.45 : 1, fontWeight: 800 } }, p.w)));
    const tryWord = (a, b) => {
      const p = cur.placed.find((q) => !q.found && ((q.r0 === a[0] && q.c0 === a[1] && q.r1 === b[0] && q.c1 === b[1]) || (q.r1 === a[0] && q.c1 === a[1] && q.r0 === b[0] && q.c0 === b[1])));
      if (!p) { if (a[0] !== b[0] || a[1] !== b[1]) { tone(200, 0.08, { type: 'square', vol: 0.05 }); } return false; }
      p.found = true; score += p.w.length * 10; if (p.rev) rev++;
      const now = performance.now(); recent = recent.filter((t) => now - t < 10000); recent.push(now); if (recent.length >= 3) quick = true;
      sfx.ok(); vibrate(10); paintList(); paintSvg(); ctx.hud({ pts: `${score} pts` });
      if (cur.placed.every((q) => q.found)) { foundAll++; score += 100; sfx.win(); ctx.flash('rgba(61,220,151,.2)'); ctx.timeout(() => { gi++; if (gi >= 3) finish(); else load(); }, 900); }
      return true;
    };
    gridEl.addEventListener('pointerdown', (e) => { e.preventDefault(); if (over) return; gridEl.setPointerCapture(e.pointerId); const c = cellAt(e); sel = [c, c]; paintSvg(); });
    gridEl.addEventListener('pointermove', (e) => { if (!sel) return; sel = line(sel[0], cellAt(e)); paintSvg(); });
    gridEl.addEventListener('pointerup', () => {
      if (!sel) return; const [a, b] = sel; sel = null;
      if (a[0] === b[0] && a[1] === b[1]) { // mode deux touches
        if (firstTap) { const l = line(firstTap, a); firstTap = null; tryWord(l[0], l[1]); } else firstTap = a;
      } else { firstTap = null; tryWord(a, b); }
      paintSvg();
    });
    const load = () => {
      cur = build(R, size, count, themes[gi]) || build(R, size, count - 3, themes[gi]);
      head.textContent = `${themes[gi]} · grille ${gi + 1}/3`;
      gridEl.style.gridTemplateColumns = `repeat(${size},1fr)`;
      gridEl.replaceChildren(...cur.grid.flat().map((ch) => h('div', { style: { display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: big ? 'clamp(12px,3.4vw,22px)' : 'clamp(15px,4.6vw,26px)' } }, ch)), svg);
      paintList(); paintSvg();
    };
    const finish = () => {
      if (over) return; over = true; score += Math.max(0, Math.round(timeLeft)) * 2;
      ctx.end({ score, display: `${score} pts`, emoji: '🔎', board: mode === 'classic' ? null : mode, title: foundAll === 3 ? 'Rien ne t’échappe !' : 'Le chrono a gagné', label: `${foundAll}/3 grilles complètes`,
        feats: [quick && 'rapide', foundAll === 3 && 'complet', rev >= 5 && 'envers'].filter(Boolean) });
    };
    ctx.interval(() => { if (over) return; timeLeft -= 1; ctx.hud({ t: `⏱️ ${timeLeft} s` }); if (timeLeft <= 0) finish(); }, 1000);
    ctx.hud({ pts: '0 pts', t: `⏱️ ${TIME} s` });
    load();
  },
};
