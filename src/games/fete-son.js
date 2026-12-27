/**
 * Mode Fête, ambiance sonore du grand écran : musique (salon, règles, podium) et voix d'animateur.
 * Musique jouée note par note avec les instruments de core/synth.js : aucun fichier audio, et la mélodie change sans cesse.
 * Aucune musique pendant une épreuve : elle gênerait celles d'écoute et de rythme, et les signaux sonores.
 * Voix : celle de l'appareil (speechSynthesis). Certaines voix envoient le texte sur Internet : elles ne disent jamais un prénom.
 */
import { audioCtx, sfx } from '../core/sfx.js';
import { note, hiss, voice } from '../core/synth.js';
import { store } from '../core/store.js';
import { cast } from '../core/cast-bus.js';
import { t, lang } from '../core/i18n.js';

let musicOn = store.get('fete:musique', true), voiceOn = store.get('fete:voix', true);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const hz = (m) => 440 * 2 ** ((m - 69) / 12);

// ——— Musique ———
const bass = (ac, out, m, at, d, vol) => voice(ac, out, at, d, { f: hz(m), type: 'triangle', vol, env: [[0, 0], [0.012, 1], [d * 0.6, 0.6], [d, 0]] });
const kick = (ac, out, at, vol) => voice(ac, out, at, 0.2, { f: [[0, 130], [0.09, 48], [0.2, 40]], vol, env: [[0, 0], [0.004, 1], [0.2, 0]] });
const shaker = (ac, out, at, vol) => hiss(ac, out, at, 0.05, { f: 6500, q: 0.8, vol });
const snap = (ac, out, at, vol) => hiss(ac, out, at, 0.12, { f: 1900, q: 0.9, vol });

/** Mélodie de deux mesures : notes de l'accord sur les temps forts, gamme pentatonique ailleurs. Renvoie [[pas, rang], …]. */
const MOTIFS = [[0, 3, 6, 12, 16, 19, 22], [0, 4, 6, 10, 16, 20], [2, 4, 8, 14, 18, 20, 24], [0, 6, 8, 14, 16, 22, 24]];
function motif() { let r = 3 + Math.floor(Math.random() * 3); return pick(MOTIFS).map((s) => { r = Math.max(0, Math.min(8, r + pick([-2, -1, -1, 1, 1, 2]))); return [s, r]; }); }
const nearest = (m, chord) => { for (let d = 0; d < 7; d++) for (const x of [m - d, m + d]) if (chord.some((c) => (x - c) % 12 === 0)) return x; return m; };

/**
 * Un morceau : tempo, accords (une mesure chacun) et play(outils, mesure, pas) appelé à chaque double croche.
 * vol : volume d'ensemble, réglé pour rester sous les bruitages.
 */
const TRACKS = {
  // Salon : bossa tranquille
  lobby: {
    bpm: 106, vol: 0.65, chords: [[53, 57, 60, 64], [50, 57, 60, 65], [55, 58, 62, 65], [48, 58, 60, 64], [53, 57, 60, 64], [57, 60, 64, 67], [58, 62, 65, 69], [48, 58, 60, 64]],
    scale: [65, 67, 69, 72, 74, 77, 79, 81, 84],
    play({ ac, out, at, sec, chord, state, scale }, bar, s) {
      if (s === 0 && bar % 4 === 0) state.m = motif();
      if ([0, 3, 6, 10, 12].includes(s)) chord.slice(1).forEach((m) => note(ac, out, 'guitare', m, at, 0.3, 0.05));
      if (s === 0 || s === 8) bass(ac, out, chord[0] - 12 + (s === 8 ? 7 : 0), at, sec * 6, 0.2);
      if (s % 2 === 0) shaker(ac, out, at, s % 4 ? 0.035 : 0.02);
      if (s === 0 || s === 8) kick(ac, out, at, 0.16);
      if (bar % 8 < 6) for (const [p, r] of state.m) if (p === (bar % 2) * 16 + s) note(ac, out, 'xylophone', (p % 8 ? scale[r] : nearest(scale[r], chord)) - 12, at, 0.3, 0.1);
    },
  },
  // Règles : arpège léger, sans percussion marquée, pour lire et écouter la voix
  rules: {
    bpm: 92, vol: 0.6, chords: [[48, 60, 64, 67], [45, 60, 64, 69], [53, 60, 65, 69], [55, 59, 62, 67]],
    scale: [72, 74, 76, 79, 81, 84, 86, 88, 91],
    play({ ac, out, at, sec, chord, state, scale }, bar, s) {
      if (s === 0 && bar % 4 === 0) state.m = motif();
      if (s % 2 === 0) note(ac, out, 'harpe', chord[1 + [0, 1, 2, 1, 0, 2, 1, 2][s / 2]], at, 0.4, 0.09);
      if (s === 0 || s === 10) bass(ac, out, chord[0] - (chord[0] > 50 ? 12 : 0), at, sec * 5, 0.16);
      if (s === 4 || s === 12) snap(ac, out, at, 0.022);
      if (bar % 4 > 1) for (const [p, r] of state.m) if (p === (bar % 2) * 16 + s) note(ac, out, 'boite', (p % 8 ? scale[r] : nearest(scale[r], chord)) - 12, at, 0.4, 0.06);
    },
  },
  // Podium : fanfare
  podium: {
    bpm: 126, vol: 0.75, chords: [[48, 60, 64, 67], [53, 60, 65, 69], [55, 59, 62, 67], [48, 60, 64, 67], [45, 60, 64, 69], [53, 60, 65, 69], [55, 59, 62, 67], [48, 60, 64, 67]],
    tune: [[[0, 67, 3], [3, 67, 1], [4, 72, 4], [8, 76, 4], [12, 79, 4]], [[0, 77, 6], [6, 76, 2], [8, 74, 4], [12, 72, 4]], [[0, 74, 6], [6, 72, 2], [8, 71, 4], [12, 67, 4]], [[0, 72, 8], [12, 67, 2], [14, 67, 2]],
      [[0, 72, 4], [4, 76, 4], [8, 81, 6], [14, 79, 2]], [[0, 77, 4], [4, 76, 4], [8, 74, 4], [12, 72, 4]], [[0, 71, 4], [4, 74, 4], [8, 79, 6], [14, 77, 2]], [[0, 76, 2], [2, 74, 2], [4, 72, 10]]],
    play({ ac, out, at, sec, chord, tune }, bar, s) {
      for (const [p, m, d] of tune[bar % 8]) if (p === s) note(ac, out, 'trompette', m, at, d * sec, 0.085);
      if (s % 8 === 4) chord.slice(1).forEach((m) => note(ac, out, 'cor', m, at, sec * 2.4, 0.045));
      if (s % 8 === 0) { bass(ac, out, chord[0] - (chord[0] > 50 ? 12 : 0) + (s && chord[0] < 50 ? 7 : 0), at, sec * 3.5, 0.2); kick(ac, out, at, 0.24); }
      if (s % 8 === 4) snap(ac, out, at, 0.09);
      if (s % 2 === 0) shaker(ac, out, at, 0.022);
    },
  },
};
/** Pose les pas d'un morceau à partir de l'instant t0. Renvoie step(k) : joue le k-ième pas. */
export function player(ac, out, name, t0) {
  const T = TRACKS[name], sec = 60 / T.bpm / 4, state = {};
  return { sec, step(k) { const bar = Math.floor(k / 16); T.play({ ac, out, at: t0 + k * sec, sec, chord: T.chords[bar % T.chords.length], state, scale: T.scale, tune: T.tune }, bar, k % 16); } };
}

let wanted = null, live = null, talking = false;
const level = (name) => TRACKS[name].vol * (talking ? 0.3 : 1);
function halt(fade) {
  if (!live) return;
  const { ac, out, timer } = live; live = null; clearInterval(timer);
  out.gain.setTargetAtTime(0, ac.currentTime, fade / 3); setTimeout(() => out.disconnect(), fade * 1000 + 200);
}
/** Met la musique en accord avec ce qui est demandé, les réglages et le son général. */
function sync(fade = 0.5) {
  const name = musicOn && !sfx.muted && !document.hidden ? wanted : null;
  if (live?.name === name) return;
  halt(fade); if (!name) return;
  // avant le premier geste, le navigateur interdit le son
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) { addEventListener('pointerdown', () => sync(), { once: true }); return; }
  const ac = audioCtx(); if (!ac) return;
  const out = ac.createGain(); out.gain.setValueAtTime(0, ac.currentTime); out.gain.setTargetAtTime(level(name), ac.currentTime, 0.25); out.connect(ac.destination);
  const t0 = ac.currentTime + 0.12, p = player(ac, out, name, t0); let k = 0;
  const fill = () => {
    const now = ac.currentTime;
    if (t0 + k * p.sec < now - 0.05) k = Math.ceil((now - t0) / p.sec); // page restée figée : on reprend en mesure, sans rattraper les notes manquées
    while (t0 + k * p.sec < now + 0.6) p.step(k++);
  };
  fill(); live = { name, ac, out, timer: setInterval(fill, 150) };
}
/** Musique voulue : 'lobby', 'rules', 'podium', ou null pour le silence. */
export function music(name, fade) { cast('music', name, fade); wanted = name; sync(fade); }
/** Roulement de caisse claire et grand coup : entrée de la manche finale. Suit le bouton du son, pas celui de la musique. */
export function drumRoll(secs = 0.8) {
  cast('drum', secs);
  if (sfx.muted) return; const ac = audioCtx(); if (!ac) return;
  const t0 = ac.currentTime + 0.03, n = Math.round(secs * 22);
  for (let i = 0; i < n; i++) hiss(ac, ac.destination, t0 + (i / n) * secs, 0.07, { f: 1500, q: 0.7, vol: 0.04 + 0.16 * (i / n) });
  [48, 55, 60, 64, 67].forEach((m) => note(ac, ac.destination, 'trompette', m, t0 + secs, 1.1, 0.07));
  kick(ac, ac.destination, t0 + secs, 0.5);
}

// ——— Voix ———
const synth = window.speechSynthesis;
const voices = () => (synth?.getVoices() || []).filter((v) => v.lang.toLowerCase().replace('_', '-').startsWith(lang));
/** Meilleure voix : du pays d'abord ; local : elle doit rester sur l'appareil. */
function bestVoice(local) {
  const home = { fr: 'fr-fr', en: 'en-gb', de: 'de-de', it: 'it-it', es: 'es-es' }[lang], rank = (v) => (v.localService ? 0 : 2) + (v.lang.toLowerCase().replace('_', '-') === home ? 0 : 1);
  return voices().filter((v) => !local || v.localService).sort((a, b) => rank(a) - rank(b))[0] || null;
}
/** L'appareil a-t-il une voix dans la langue du jeu ? */
export const hasVoice = () => voices().length > 0;
/** Prévient quand la liste des voix arrive (certains navigateurs la donnent en retard). Renvoie l'arrêt. */
export function onVoices(f) { synth?.addEventListener?.('voiceschanged', f); return () => synth?.removeEventListener?.('voiceschanged', f); }
const clean = (s) => s.replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '').replace(/…/g, ',').replace(/\s+/g, ' ').trim();
const duck = (on) => { talking = on; if (live) live.out.gain.setTargetAtTime(level(live.name), live.ac.currentTime, 0.15); };
let turn = 0;
/** Coupe la parole. */
export function hush() { cast('hush'); turn++; if (!synth) return; synth.cancel(); if (talking) duck(false); }
/** Dit des phrases à la suite. named : elles contiennent un prénom, donc seulement avec une voix qui reste sur l'appareil. */
export function say(lines, { named = false } = {}) {
  hush(); cast('say', lines, { named }); if (!synth || !voiceOn || sfx.muted) return;
  const v = bestVoice(named), list = lines.map((x) => clean(t(x))).filter(Boolean); if (!v || !list.length) return;
  const mine = turn, last = () => { if (mine === turn) duck(false); };
  // une phrase à la fois : Chrome se tait au milieu des longs textes
  list.forEach((x, i) => {
    const u = new SpeechSynthesisUtterance(x); u.voice = v; u.lang = v.lang; u.rate = 1.03;
    if (i === 0) u.onstart = () => { if (mine === turn) duck(true); };
    if (i === list.length - 1) u.onend = last;
    u.onerror = last; synth.speak(u);
  });
}

// ——— Réglages, gardés sur cet appareil ———
export const sound = {
  get music() { return musicOn; }, get voice() { return voiceOn; },
  setMusic(on) { musicOn = on; store.set('fete:musique', on); sync(); },
  setVoice(on) { voiceOn = on; store.set('fete:voix', on); if (!on) hush(); },
};
/** Branche l'ambiance sonore le temps d'une partie. Renvoie l'arrêt. */
export function openSound() {
  const update = () => { if (sfx.muted || document.hidden) hush(); sync(); };
  window.addEventListener('minigames:son', update); document.addEventListener('visibilitychange', update);
  return () => { window.removeEventListener('minigames:son', update); document.removeEventListener('visibilitychange', update); hush(); music(null, 0.4); };
}
