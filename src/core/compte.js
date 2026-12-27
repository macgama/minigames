/**
 * Compte ManiGames : un seul compte pour tous les jeux ManiGames (Pixel Sports, LightHouse, Minigames…).
 *
 * - Sans compte : tout reste dans ce navigateur, comme avant.
 * - Connecté (ici ou dans un autre jeu *.manigames.online) : la progression de Minigames (XP, records, médailles,
 *   succès, séries, quêtes) est aussi gardée en ligne et se retrouve sur tous les appareils.
 *
 * Le module partagé https://manigames.online/compte/compte.js gère la connexion, la fenêtre du compte et l'envoi.
 * Ici on ne fait que le brancher sur le stockage local de Minigames (clés « mg:… »).
 */
import { lang } from './i18n.js';
import { onStoreChange, STORE_PREFIX } from './store.js';
import { GAMES, byId } from '../games/index.js';
import { levelInfo } from './progress.js';

const SCRIPT = 'https://manigames.online/compte/compte.js';
const GAME = 'minigames';
const K_SAVE = 'manigames.save.' + GAME; // sauvegarde lue par compte.js
const K_OWNER = 'manigames.owner.' + GAME; // compte à qui appartient la progression de cet appareil (vide : invité)
const K_ASIDE = 'manigames.aside.' + GAME + ':'; // + compte : progression mise de côté quand un autre compte se connecte ici
// Jamais envoyés : réglages propres à l'appareil (son, joueurs de la soirée, filtre, offres de démo) et parcours de
// Gravité Folle, trop lourds (le serveur refuse une sauvegarde de plus de 300 Ko, plus rien ne serait gardé en ligne).
const DEVICE_ONLY = /^(muted|playerCount|players|cat|premium|pass|shop|feteTrial|ghost:.*)$/;

const listeners = new Set();
/** fn() à chaque changement du compte (connexion, déconnexion, synchro). */
export const onAccountChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
const MG = () => window.ManiGames || null;
export const account = () => MG()?.account || null;
export const accountStatus = () => MG()?.status || '';
export const accountReady = () => !!MG();
export function openAccount() { MG()?.open(); }

/* ---------- Instantané du stockage local ---------- */
function snapshot() {
  const out = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith(STORE_PREFIX)) continue;
      const key = k.slice(STORE_PREFIX.length);
      if (DEVICE_ONLY.test(key)) continue;
      try { out[key] = JSON.parse(localStorage.getItem(k)); } catch { /* ignore */ }
    }
  } catch { /* stockage indisponible */ }
  return out;
}
function apply(data) {
  if (!data || typeof data !== 'object') return;
  for (const [key, v] of Object.entries(data)) {
    if (DEVICE_ONLY.test(key) || v === undefined) continue;
    try { localStorage.setItem(STORE_PREFIX + key, JSON.stringify(v)); } catch { /* ignore */ }
  }
}

/* ---------- Appareil partagé : chaque compte garde sa progression ---------- */
const owner = () => { try { return localStorage.getItem(K_OWNER) || null; } catch { return null; } };
const setOwner = (id) => { try { localStorage.setItem(K_OWNER, id); } catch { /* stockage indisponible */ } };
/** Un autre compte que celui de la progression présente vient de se connecter. */
const otherAccount = () => { const id = account()?.id, o = owner(); return !!(id && o && id !== o); };
/** Range la progression du compte précédent et rend celle que le compte connecté avait laissée ici (null : aucune). */
function changeOwner() {
  const id = account().id, old = snapshot();
  try {
    localStorage.setItem(K_ASIDE + owner(), JSON.stringify(old));
    for (const key of Object.keys(old)) localStorage.removeItem(STORE_PREFIX + key);
    for (const k of Object.keys(localStorage)) if (k.startsWith(STORE_PREFIX + 'ghost:')) localStorage.removeItem(k);
    const mine = JSON.parse(localStorage.getItem(K_ASIDE + id) || 'null');
    localStorage.removeItem(K_ASIDE + id); setOwner(id);
    return mine;
  } catch { return null; }
}

/* ---------- Fusion appareil + compte (rien ne se perd) ---------- */
const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);
const union = (a = [], b = []) => [...new Set([...a, ...b])];
function better(key, a, b) {
  const low = a.low || b.low || !!byId(key.slice(5).split(':')[0])?.lowerIsBetter;
  if (typeof a.score !== 'number') return b;
  if (typeof b.score !== 'number') return a;
  return (low ? b.score < a.score : b.score > a.score) ? b : a;
}
function mergeKey(key, a, b) {
  if (a === undefined) return b;
  if (b === undefined) return a;
  if (typeof a === 'number' && typeof b === 'number') return Math.max(a, b); // plays:, medal:
  if (!isObj(a) || !isObj(b)) return a;
  if (key === 'profile') {
    const [hi, lo] = (b.xp || 0) > (a.xp || 0) ? [b, a] : [a, b];
    return { ...lo, ...hi, name: hi.name || lo.name || '', created: Math.min(a.created || Infinity, b.created || Infinity) || Date.now() };
  }
  if (key.startsWith('best:')) return better(key, a, b);
  if (key === 'defi') { // parties et trophées du Défi du jour
    const played = { ...b.played, ...a.played };
    for (const d in played) if (b.played?.[d]?.done) played[d] = { ...played[d], done: true };
    return { played, won: { ...b.won, ...a.won } };
  }
  if (key === 'totals') return { games: Math.max(a.games || 0, b.games || 0), multi: Math.max(a.multi || 0, b.multi || 0), played: union(a.played, b.played) };
  if (key === 'ach') { const o = { ...b, ...a }; for (const k in b) if (a[k]) o[k] = Math.min(a[k], b[k]); return o; }
  if (key === 'domino' || key === 'pont') { const o = { ...b, ...a }; for (const k in b) o[k] = Math.max(a[k] || 0, b[k] || 0); return o; } // étoiles par tableau
  if (key === 'featdefs') return { ...b, ...a };
  if (key === 'fete') return { n: Math.max(a.n || 0, b.n || 0), ids: union(a.ids, b.ids).slice(-30), games: union(a.games, b.games) };
  if (key === 'online') return { wins: Math.max(a.wins || 0, b.wins || 0), run: Math.max(a.run || 0, b.run || 0) };
  if (key === 'gravite:prog') {
    const o = { ...b, ...a };
    for (const k in b) if (a[k]) o[k] = { stars: Math.max(a[k].stars || 0, b[k].stars || 0), time: Math.min(a[k].time ?? Infinity, b[k].time ?? Infinity) };
    return o;
  }
  if (key.startsWith('ghost:')) return (b.time ?? Infinity) < (a.time ?? Infinity) ? b : a;
  if (key === 'quests') {
    if (a.day !== b.day) return String(b.day) > String(a.day) ? b : a;
    const list = (a.list || []).map((it, i) => { const o = b.list?.[i]; return o && o.t === it.t ? { ...it, p: Math.max(it.p || 0, o.p || 0), done: !!(it.done || o.done) } : it; });
    return { ...a, list, seen: union(a.seen, b.seen) };
  }
  if ('last' in a && 'n' in a) { // séries de jours (streak, dailyStreak…)
    const [hi, lo] = String(b.last || '') > String(a.last || '') ? [b, a] : [a, b];
    return { ...hi, best: Math.max(hi.best || 0, lo.best || 0, hi.n || 0, lo.n || 0) };
  }
  return a;
}
export function mergeSaves(device, cloud) {
  const out = {};
  for (const key of union(Object.keys(device || {}), Object.keys(cloud || {}))) if (!DEVICE_ONLY.test(key)) out[key] = mergeKey(key, device?.[key], cloud?.[key]);
  return out;
}

/* ---------- Résumé affiché sur la page « Mon compte » de manigames.online ---------- */
function summary(d) {
  const t = d.totals || {}; const ach = Object.keys(d.ach || {}).length;
  let gold = 0; for (const k in d) if (k.startsWith('medal:') && d[k] >= 3) gold++;
  const xp = d.profile?.xp || 0;
  const s = {
    'Niveau': levelInfo(xp).lvl,
    'Parties jouées': t.games || 0,
    'Jeux essayés': `${(t.played || []).filter((id) => id !== 'mode-fete').length} / ${GAMES.length - 1}`, // sans l'entrée Mode Fête
    'Médailles d’or': gold,
    'Succès': ach,
  };
  if (d.streak?.best) s['Record de série'] = `${d.streak.best} j`;
  return s;
}

/* ---------- Branchement ---------- */
export function setupAccount(rerender) {
  if (typeof window === 'undefined' || window.__mgCompte) return;
  window.__mgCompte = true;
  // la progression d'un autre compte ne se mélange pas à celle du compte qui se connecte
  window.ManiGamesMerge = (device, cloud) => (otherAccount() ? mergeSaves({}, cloud) : mergeSaves(device, cloud));

  // La sauvegarde de l'appareil doit exister avant que compte.js la lise (première visite depuis l'ajout du compte).
  try {
    const snap = snapshot();
    const cur = JSON.parse(localStorage.getItem(K_SAVE) || 'null');
    if (Object.keys(snap).length && (!cur || JSON.stringify(cur.data) !== JSON.stringify(snap))) localStorage.setItem(K_SAVE, JSON.stringify({ data: snap, savedAt: Date.now() }));
  } catch { /* ignore */ }

  let timer = 0; let lastRev = 0; let lastAcc = '';
  const push = () => {
    const mg = MG(); if (!mg || otherAccount()) return;
    const d = snapshot();
    mg.save(d);
    if (mg.account) mg.stats(summary(d));
  };
  onStoreChange((key) => { if (DEVICE_ONLY.test(key)) return; clearTimeout(timer); timer = setTimeout(push, 600); });

  const s = document.createElement('script');
  s.src = SCRIPT; s.defer = true;
  s.dataset.game = GAME; s.dataset.lang = lang; s.dataset.button = 'none';
  s.onload = () => {
    const mg = MG(); if (!mg) return;
    lastRev = mg.rev;
    if (mg.account && !owner()) setOwner(mg.account.id);
    const inGame = () => /^#\/?(jeu|manette)\b/.test(location.hash);
    mg.onchange(() => {
      const acc = mg.account ? mg.account.id + ':' + mg.account.name : '';
      const fresh = mg.rev !== lastRev; lastRev = mg.rev; // données venues du compte (connexion, autre appareil)
      const swap = otherAccount();
      if (fresh || swap) {
        // autre compte : ce qui est arrivé du serveur (rien encore si !fresh), et ce qu'il avait laissé sur cet appareil.
        // même compte : une partie a pu finir pendant l'échange, on la garde.
        const mine = swap ? changeOwner() : snapshot(), next = mergeSaves(mine || {}, fresh ? mg.load() : {});
        apply(next);
        mg.save(next); // avant l'envoi en cours : c'est cette progression qui part
      }
      if (mg.account) setOwner(mg.account.id);
      if (fresh || swap) {
        if (!inGame()) rerender();
      } else if (acc !== lastAcc && !inGame()) rerender();
      lastAcc = acc;
      listeners.forEach((f) => { try { f(); } catch { /* ignore */ } });
    });
    mg.ready.then(() => { if (mg.account) mg.stats(summary(snapshot())); lastAcc = mg.account ? mg.account.id + ':' + mg.account.name : ''; if (!inGame()) rerender(); });
  };
  document.head.appendChild(s);
}
