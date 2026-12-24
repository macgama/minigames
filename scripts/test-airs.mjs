/** Vérifie les airs du Blind test : mesures justes, titres uniques, tessiture et durée raisonnables. */
import { AIRS, FAMILLES } from '../src/data/airs.js';
import { parseBars, barUnits, notesOf } from '../src/core/tunes.js';
let bad = 0; const err = (a, m) => { bad++; console.log(`✗ ${a[0]} : ${m}`); };
const seen = new Set();
for (const a of AIRS) {
  if (seen.has(a[0])) err(a, 'titre en double'); seen.add(a[0]);
  if (!FAMILLES[a[2]]) err(a, 'famille inconnue');
  if (/[^A-Ga-gz,'\d/|_^=]/.test(a[7])) err(a, 'caractère inconnu');
  const bars = parseBars(a), want = barUnits(a);
  bars.forEach((b, i) => { const s = b.reduce((x, n) => x + n.len, 0); if (Math.abs(s - want) > 1e-6 && !((i === 0 || i === bars.length - 1) && s < want)) err(a, `mesure ${i + 1} : ${s} au lieu de ${want}`); });
  const { notes, dur } = notesOf(a); const m = notes.map((n) => n.midi);
  if (Math.min(...m) < 50 || Math.max(...m) > 88) err(a, `tessiture ${Math.min(...m)}–${Math.max(...m)}`);
  if (dur < 3) err(a, `trop court : ${dur.toFixed(1)} s`);
}
console.log(`${AIRS.length} airs (${Object.keys(FAMILLES).map((f) => `${f} ${AIRS.filter((a) => a[2] === f).length}`).join(', ')}), ${bad} erreur(s)`);
process.exit(bad ? 1 : 0);
