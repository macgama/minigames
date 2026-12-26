/**
 * Lecteur sonore des jeux d'écoute : instruments et bruits synthétisés, sans fichier audio (donc hors ligne et libres de droits).
 * Un son est d'abord calculé (tuneSound, noiseSound), puis joué par playSound : une seule lecture à la fois.
 */
import { audioCtx, sfx } from './sfx.js';
import { notesOf } from './tunes.js';
import { cast } from './cast-bus.js';

/** Timbres : harmoniques [rang, volume], attaque, chute (s) ou tenue, vibrato. */
const TIMBRES = {
  piano: { h: [[1, 1], [2, .45], [3, .22], [4, .12], [5, .06]], att: .004, decay: 1.5 },
  clavecin: { h: [[1, .6], [2, .7], [3, .5], [4, .4], [6, .25], [8, .15]], att: .002, decay: .8 },
  boite: { h: [[1, 1], [3.01, .3], [6.2, .12]], att: .002, decay: 1.4, up: 12 },
  cloches: { h: [[1, 1], [2.76, .45], [5.4, .25], [8.9, .12]], att: .002, decay: 1.2, up: 12 },
  xylophone: { h: [[1, 1], [3.9, .35], [9.2, .1]], att: .002, decay: .35, up: 12 },
  koto: { h: [[1, 1], [2, .6], [3, .4], [4, .2], [5, .15]], att: .002, decay: .9 },
  banjo: { h: [[1, .7], [2, .8], [3, .6], [4, .5], [5, .3], [7, .15]], att: .002, decay: .35 },
  mandoline: { h: [[1, .8], [2, .7], [3, .4], [4, .3], [6, .1]], att: .002, decay: .5, trem: 11 },
  guitare: { h: [[1, 1], [2, .6], [3, .35], [4, .15]], att: .003, decay: 1.1 },
  harpe: { h: [[1, 1], [2, .35], [3, .15]], att: .003, decay: 1.6 },
  cordes: { h: [[1, .8], [2, .5], [3, .38], [4, .25], [5, .18], [6, .1]], att: .06, vib: 5, detune: 7 },
  violon: { h: [[1, .7], [2, .6], [3, .5], [4, .35], [5, .28], [6, .15], [7, .1]], att: .04, vib: 9 },
  violoncelle: { h: [[1, .8], [2, .7], [3, .45], [4, .35], [5, .2], [6, .1]], att: .05, vib: 7, up: -12 },
  flute: { h: [[1, 1], [2, .22], [3, .06]], att: .05, vib: 7, breath: .05 },
  hautbois: { h: [[1, .4], [2, .7], [3, .65], [4, .4], [5, .25], [6, .15]], att: .03, vib: 5 },
  basson: { h: [[1, .5], [2, .9], [3, .6], [4, .35], [5, .15]], att: .02, up: -12, short: .55 },
  trompette: { h: [[1, .6], [2, .7], [3, .6], [4, .45], [5, .35], [6, .25], [7, .15], [8, .08]], att: .025, vib: 3 },
  cor: { h: [[1, 1], [2, .55], [3, .25], [4, .1]], att: .05 },
  orgue: { h: [[.5, .4], [1, 1], [2, .7], [3, .25], [4, .45], [8, .15]], att: .015 },
  accordeon: { h: [[1, .7], [2, .55], [3, .5], [4, .25], [5, .25], [7, .1]], att: .03, detune: 14 },
  harmonica: { h: [[1, .6], [2, .8], [3, .45], [4, .3], [5, .2]], att: .03, vib: 8, trem: 5 },
  cornemuse: { h: [[1, .5], [2, .7], [3, .7], [4, .5], [5, .4], [6, .3], [7, .2]], att: .01, drone: true },
};
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
const waves = new WeakMap();
/** Onde périodique d'un timbre aux harmoniques entières ; null si le timbre est inharmonique. */
function waveOf(ac, name) {
  const T = TIMBRES[name]; if (T.h.some(([r]) => r % 1)) return null;
  let m = waves.get(ac); if (!m) waves.set(ac, (m = {}));
  if (!m[name]) { const im = new Float32Array(17); T.h.forEach(([r, v]) => { im[r] = v; }); m[name] = ac.createPeriodicWave(new Float32Array(17), im); }
  return m[name];
}
/** Joue une note d'un instrument. */
export function note(ac, out, name, midi, t, d, vol = .3) {
  const T = TIMBRES[name], f = hz(midi + (T.up || 0)), g = ac.createGain();
  const hold = T.decay ? Math.max(d, T.decay) : d * (T.short || .94), end = t + hold + (T.decay ? 0 : .06);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + T.att);
  if (T.decay) g.gain.exponentialRampToValueAtTime(.0008, end);
  else { g.gain.setValueAtTime(vol, Math.max(t + T.att, t + hold - .02)); g.gain.linearRampToValueAtTime(0, end); }
  g.connect(out);
  const w = waveOf(ac, name), osc = [];
  if (w) for (const c of T.detune ? [-T.detune, T.detune] : [0]) { const o = ac.createOscillator(); o.setPeriodicWave(w); o.frequency.value = f; o.detune.value = c; osc.push(o); o.connect(g); }
  else for (const [r, v] of T.h) { const o = ac.createOscillator(), q = ac.createGain(); o.frequency.value = f * r; q.gain.value = v * .6; o.connect(q).connect(g); osc.push(o); }
  if (T.vib && d > .25) { const l = ac.createOscillator(), a = ac.createGain(); l.frequency.value = 5.5; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(T.vib * 1.6, t + .3); osc.forEach((o) => l.connect(a).connect(o.detune)); l.start(t); l.stop(end); }
  if (T.trem) { const l = ac.createOscillator(), a = ac.createGain(), z = ac.createGain(); l.frequency.value = T.trem; a.gain.value = .3; z.gain.value = .7; l.connect(a).connect(z.gain); g.disconnect(); g.connect(z).connect(out); l.start(t); l.stop(end); }
  if (T.breath) hiss(ac, out, t, d, { f: f * 2, q: 2, vol: vol * T.breath });
  osc.forEach((o) => { o.start(t); o.stop(end + .02); });
}
const buffers = new WeakMap();
const whiteOf = (ac) => {
  if (!buffers.has(ac)) { const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; buffers.set(ac, b); }
  return buffers.get(ac);
};
/** Enveloppe [[instant relatif, volume], …] sur un gain. */
function shape(param, t, pts, k = 1) { param.setValueAtTime(pts[0][1] * k, t + pts[0][0]); for (const [x, v] of pts.slice(1)) param.linearRampToValueAtTime(v * k, t + x); }
/** Souffle filtré. f : fréquence ou [[instant, fréquence], …] ; env : enveloppe, sinon attaque et chute courtes. */
export function hiss(ac, out, t, d, { f = 1000, q = 1, type = 'bandpass', vol = .3, env, am, amDepth = .5 } = {}) {
  const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = whiteOf(ac); s.loop = true; b.type = type; b.Q.value = q;
  if (Array.isArray(f)) shape(b.frequency, t, f); else b.frequency.value = f;
  shape(g.gain, t, env || [[0, 0], [Math.min(.01, d / 4), 1], [d, 0]], vol);
  let last = s.connect(b).connect(g);
  if (am) last = wobble(ac, last, t, d, am, amDepth);
  last.connect(out); s.start(t, Math.random()); s.stop(t + d + .02);
}
/** Tremblement de volume. */
function wobble(ac, node, t, d, freq, depth) {
  const l = ac.createOscillator(), a = ac.createGain(), z = ac.createGain();
  l.frequency.value = freq; a.gain.value = depth / 2; z.gain.value = 1 - depth / 2;
  l.connect(a).connect(z.gain); l.start(t); l.stop(t + d + .02); return node.connect(z);
}
/** Son à hauteur variable. formants : [[fréquence ou courbe, q, volume], …] pour imiter une bouche ou une gueule. */
export function voice(ac, out, t, d, { f = 440, type = 'sine', vol = .3, env, vib, vibF = 6, am, amDepth = .8, formants } = {}) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type;
  if (Array.isArray(f)) shape(o.frequency, t, f); else o.frequency.value = f;
  if (vib) { const l = ac.createOscillator(), a = ac.createGain(); l.frequency.value = vibF; a.gain.value = vib; l.connect(a).connect(o.frequency); l.start(t); l.stop(t + d + .02); }
  shape(g.gain, t, env || [[0, 0], [Math.min(.02, d / 4), 1], [Math.max(d - .04, d * .6), .9], [d, 0]], vol);
  let last = o;
  if (formants) { const mix = ac.createGain(); for (const [ff, q, v] of formants) { const b = ac.createBiquadFilter(), x = ac.createGain(); b.type = 'bandpass'; b.Q.value = q; x.gain.value = v * 3; if (Array.isArray(ff)) shape(b.frequency, t, ff); else b.frequency.value = ff; o.connect(b).connect(x).connect(mix); } last = mix; }
  last = last.connect(g);
  if (am) last = wobble(ac, last, t, d, am, amDepth);
  last.connect(out); o.start(t); o.stop(t + d + .02);
}
/** Choc résonant (bois, métal, verre) : partiels [fréquence, volume, chute]. */
export const hit = (ac, out, t, parts, vol = .3) => parts.forEach(([f, v, d]) => voice(ac, out, t, d, { f, vol: vol * v, env: [[0, 0], [.002, 1], [d * .25, .35], [d, 0]] }));

const MAX_S = 14, OfflineAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
/** Calcule un son à l'avance puis l'amène au même volume que les autres. build(ac, out, t) → durée en s. */
export async function renderSound(build, rate = 44100) {
  const ac = new OfflineAC(1, Math.ceil(rate * MAX_S), rate), out = ac.createGain(); out.connect(ac.destination);
  const dur = build(ac, out, .03), buf = await ac.startRendering(), d = buf.getChannelData(0);
  let pk = 0, sum = 0, n = 0; for (const x of d) { const a = Math.abs(x); if (a > pk) pk = a; if (a > .01) { sum += x * x; n++; } }
  const k = Math.min(.2 / (Math.sqrt(sum / (n || 1)) || 1), 1.6 / (pk || 1));
  // Adoucit les pointes au lieu de les couper net.
  for (let i = 0; i < d.length; i++) d[i] = Math.tanh(d[i] * k * 1.1) * .9;
  return { buf, dur };
}
let current = null, turn = 0;
/** Coupe le son en cours. */
export function stopSound() { cast('stop'); turn++; const c = current; current = null; if (!c) return; c.g.gain.setTargetAtTime(0, c.ac.currentTime, .05); setTimeout(() => { try { c.s.stop(); } catch { /* déjà fini */ } }, 350); }
/** Joue un son calculé. Renvoie faux si le navigateur n'a pas encore autorisé le son (il faut toucher l'écran). */
export async function playSound(sound) {
  stopSound(); const mine = turn, ac = audioCtx(), snd = await sound; if (snd?.desc && mine === turn) cast('play', snd.desc); if (!ac || !snd || mine !== turn) return true;
  if (sfx.muted) return true;
  const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = snd.buf; s.connect(g).connect(ac.destination); s.start(); current = { ac, s, g };
  if (ac.state !== 'running') await new Promise((r) => setTimeout(r, 300));
  return ac.state === 'running';
}
/** Pose un air dans un contexte audio, en boucle si besoin, jusqu'à max secondes. Renvoie la durée. */
export function buildTune(ac, out, t0, air, max = 12) {
  const { notes, dur } = notesOf(air), name = air[8], gap = .5; let t = 0;
  do { for (const n of notes) if (t + n.t < max) note(ac, out, name, n.midi, t0 + t + n.t, Math.min(n.d, max - t - n.t), n.strong ? .34 : .28); t += dur + gap; } while (t < max - 1.5);
  const end = Math.min(max, t - gap);
  if (TIMBRES[name].drone) for (const m of [-24, -12]) voice(ac, out, t0, end, { f: hz(notes.at(-1).midi % 12 + 60 + m), type: 'sawtooth', vol: .05 });
  return end;
}
/** Son d'un air ou d'un bruit, prêt pour playSound. */
export const tuneSound = (air, max) => described({ air, max }, (ac, out, t) => buildTune(ac, out, t, air, max));
export const noiseSound = (bruit) => described({ bruit: (bruit.pair || [bruit]).map((b) => b[0]) }, bruit[4]);
/** desc : de quoi recalculer le même son chez les joueurs à distance, prévenus d'avance pour qu'il parte à temps. */
const described = async (desc, build) => { cast('prep', desc); const s = await renderSound(build); s.desc = desc; return s; };
