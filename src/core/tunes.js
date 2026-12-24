/** Lecture de la notation ABC simplifiée des airs (src/data/airs.js) : notes en MIDI et en secondes. */
const BASE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** Altérations à la clé : nombre de dièses (positif) ou de bémols (négatif). */
const KEYS = { C: 0, G: 1, D: 2, A: 3, E: 4, F: -1, Bb: -2, Eb: -3, Ab: -4, Db: -5 };
const SHARPS = 'FCGDAEB';
const TOKEN = /([_^=]?)([A-Ga-gz])([,']*)(\d*)(\/?)(\d*)|\|/g;

/** Mesures d'un air : [[{ midi (null = silence), len (en unités) }]]. */
export function parseBars(air) {
  const n = KEYS[air[6]], sig = {};
  for (let i = 0; i < Math.abs(n); i++) sig[n > 0 ? SHARPS[i] : SHARPS[6 - i]] = Math.sign(n);
  const bars = [[]]; let acc = {};
  for (const m of air[7].matchAll(TOKEN)) {
    if (m[0] === '|') { bars.push([]); acc = {}; continue; }
    const [, a, L, oct, num, slash, den] = m;
    const len = (num ? +num : 1) / (slash ? (den ? +den : 2) : 1);
    if (L === 'z') { bars.at(-1).push({ midi: null, len }); continue; }
    const up = L.toUpperCase(), key = L + oct;
    if (a) acc[key] = a === '^' ? 1 : a === '_' ? -1 : 0;
    const o = (L === up ? 0 : 12) + [...oct].reduce((s, c) => s + (c === ',' ? -12 : 12), 0);
    bars.at(-1).push({ midi: 60 + BASE[up] + o + (acc[key] ?? sig[up] ?? 0), len });
  }
  return bars;
}
/** Unités par mesure (pour la vérification et les temps forts). */
export const barUnits = (air) => { const [a, b] = air[3].split('/').map(Number); return (a / b) * air[4]; };
/** Notes d'un air : [{ midi, t, d }] en secondes, et la durée totale. Le tempo compte toujours en noires. */
export function notesOf(air) {
  const unit = (60 / air[5]) * 4 / air[4];
  let t = 0; const out = [];
  for (const bar of parseBars(air)) bar.forEach((n, i) => { if (n.midi != null) out.push({ midi: n.midi, t, d: n.len * unit, strong: i === 0 }); t += n.len * unit; });
  return { notes: out, dur: t };
}
