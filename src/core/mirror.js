/**
 * Partie à distance, côté organisateur : recopie en direct du grand écran vers les autres foyers.
 * On n'envoie pas une vidéo mais les changements de la page (éléments, textes, styles, animations, sons) : l'image reste nette,
 * s'adapte à chaque écran, et pèse quelques ko par seconde. mirror-view.js la reconstruit de l'autre côté.
 *
 * Messages, numérotés à la suite (n) pour repérer un trou :
 *   {t:'lobby', …}   salon : joueurs présents, pas encore de jeu à montrer
 *   {t:'full', …}    toute la scène, à l'arrivée d'un écran ou après un trou
 *   {t:'ops', o}     changements : ['c', id, enfants] ['a', id, nom, valeur] ['t', id, texte] ['n', id, images, options, instant]
 *                    ['k', id, image d'un canvas] ['s', id, défilement] ['f', nom, arguments] (son ou effet) ['z', l, h, haut] (taille imposée et place de l'en-tête, 0 : libre)
 *   {t:'pic', k, d}  image (photo d'un joueur), envoyée une fois puis citée par son nom
 *   {t:'away', over}  l'organisateur a quitté le Mode Fête (ou il est entre deux parties : le message suivant arrive aussitôt)
 *   {t:'end'}        la soirée est finie, la dernière image reste ; {t:'beat'} signe de vie
 * Chaque message est compressé puis coupé en morceaux : le relais refuse ce qui dépasse 4 ko.
 */
import { castTo } from './cast-bus.js';

const TICK = 40, CANVAS_MS = 160, CHUNK = 3000, GONE_MS = 16_000;
const PIC = /data:image\/[a-z+]+;base64,[A-Za-z0-9+/=]{200,}/g;
export const PIC_REF = 'mg-pic:';
const SVG = 'http://www.w3.org/2000/svg';

const zip = async (bytes) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());

/** sendChunk({n, i, c, z, d}) : envoie un morceau ; onCount(n) : nombre d'écrans distants connectés. */
export function screenCaster(sendChunk, onCount = () => {}) {
  const viewers = new Map(); // écran distant -> dernier signe de vie
  let n = Date.now(), chain = Promise.resolve(); // l'heure : après un rechargement, les numéros continuent de monter chez ceux qui regardent
  let lobby = null, root = null, size = null, ended = false, away = null;
  let ids = new WeakMap(), nodes = new Map(), next = 1;
  const pics = new Map(); let sentPics = new Set();
  let ops = [], anims = [], kids = new Set(), attrs = new Map(), texts = new Set(), scrolls = new Set(), drawn = new Map();
  let obs = null, tick = null, drawTick = null, timer = null, beat = null, fullTimer = null, count = 0;

  function post(msg) {
    const k = ++n;
    chain = chain.then(async () => {
      let bytes = new TextEncoder().encode(JSON.stringify(msg)), z = 0;
      if (bytes.length > 700 && 'CompressionStream' in window) try { bytes = await zip(bytes); z = 1; } catch { /* envoyé tel quel */ }
      const c = Math.max(1, Math.ceil(bytes.length / CHUNK));
      for (let i = 0; i < c; i++) sendChunk({ n: k, i, c, z, d: bytes.slice(i * CHUNK, (i + 1) * CHUNK) });
    }).catch((e) => console.error(e));
  }
  /** Remplace les images lourdes par un nom ; chacune ne voyage qu'une fois. */
  const light = (v) => (v.length < 260 || !v.includes('data:image') ? v : v.replace(PIC, (d) => {
    if (!pics.has(d)) pics.set(d, 'p' + pics.size + Math.random().toString(36).slice(2, 6));
    const k = pics.get(d); if (!sentPics.has(k)) { sentPics.add(k); post({ t: 'pic', k, d }); }
    return PIC_REF + k;
  }));

  // ——— Description des éléments ———
  function pack(node) {
    if (node.nodeType !== 1 && node.nodeType !== 3) return null;
    const id = next++; ids.set(node, id); nodes.set(id, node);
    if (node.nodeType === 3) return [id, node.data];
    const a = {}; for (const { name, value } of node.attributes) if (!name.startsWith('on')) a[name] = light(value);
    return [id, node.localName, node.namespaceURI === SVG ? 1 : 0, a, [...node.childNodes].map(pack).filter(Boolean)];
  }
  function forget(node) {
    const id = ids.get(node); if (!id) return;
    ids.delete(node); nodes.delete(id); drawn.delete(id); node.childNodes.forEach(forget);
  }
  const reset = () => { ids = new WeakMap(); nodes = new Map(); drawn = new Map(); clearWork(); };
  const clearWork = () => { ops = []; anims = []; kids = new Set(); attrs = new Map(); texts = new Set(); scrolls = new Set(); };

  function note(list) {
    for (const m of list) {
      if (m.type === 'childList') kids.add(m.target);
      else if (m.type === 'characterData') texts.add(m.target);
      else { let s = attrs.get(m.target); if (!s) attrs.set(m.target, (s = new Set())); s.add(m.attributeName); }
    }
    wake();
  }
  const wake = () => { tick ||= setTimeout(flush, TICK); };
  function flush() {
    clearTimeout(tick); tick = null; if (!root) return;
    if (obs) { const rest = obs.takeRecords(); if (rest.length) { note(rest); clearTimeout(tick); tick = null; } }
    const out = [], first = next; // un élément numéroté à partir d'ici vient d'être décrit en entier
    const old = (node) => { const id = ids.get(node); return id && id < first && root.contains(node) ? id : 0; };
    // éléments sortis de la page : oubliés d'abord, pour être décrits à nouveau s'ils reviennent plus tard
    const parents = [...kids].filter((p) => old(p));
    [...nodes.values()].forEach((x) => { if (kids.size && !root.contains(x)) forget(x); });
    for (const p of parents) out.push(['c', ids.get(p), [...p.childNodes].map((x) => old(x) || pack(x)).filter(Boolean)]);
    texts.forEach((x) => { const id = old(x); if (id) out.push(['t', id, x.data]); });
    attrs.forEach((names, x) => { const id = old(x); if (id) names.forEach((name) => { if (!name.startsWith('on')) { const v = x.getAttribute(name); out.push(['a', id, name, v == null ? null : light(v)]); } }); });
    const later = [], now = performance.now();
    anims.forEach((a) => { const id = root.contains(a.el) && ids.get(a.el); if (id) out.push(['n', id, a.frames, a.opt, Math.round(now - a.at)]); else if (now - a.at < 2000) later.push(a); });
    scrolls.forEach((x) => { const id = ids.get(x); if (id) out.push(['s', id, x.scrollTop]); });
    out.push(...ops); clearWork(); anims = later;
    if (out.length) post({ t: 'ops', o: out });
  }
  /** Les canvas ne préviennent pas quand on dessine dessus : on compare leur image. */
  function canvases() {
    root?.querySelectorAll('canvas').forEach((c) => {
      const id = ids.get(c); if (!id || !c.width || !c.height) return;
      let d; try { d = c.toDataURL('image/webp', 0.7); } catch { return; }
      if (drawn.get(id) !== d) { drawn.set(id, d); ops.push(['k', id, d]); wake(); }
    });
  }
  function full() {
    clearTimeout(fullTimer); fullTimer = null;
    if (!viewers.size) return;
    sentPics = new Set();
    if (!root) { if (lobby) post({ t: 'lobby', ...lobby, players: lobby.players.map((p) => ({ ...p, photo: p.photo ? light(p.photo) : null })) }); if (ended) post({ t: 'end' }); if (away) post(away); return; }
    reset(); obs?.takeRecords();
    const tree = pack(root);
    const run = root.getAnimations({ subtree: true }).filter((a) => a.constructor.name === 'Animation' && ids.has(a.effect?.target)).map((a) => ['n', ids.get(a.effect.target), a.effect.getKeyframes().map(({ computedOffset, composite, ...f }) => f), a.effect.getTiming(), Math.round(a.currentTime || 0)]);
    const sc = [...nodes.values()].filter((x) => x.scrollTop > 0).map((x) => ['s', ids.get(x), x.scrollTop]);
    const vars = root.closest('.game-shell')?.getAttribute('style') || '';
    post({ t: 'full', tree, o: [...run, ...sc, ['z', ...(size || [0, 0])]], vars });
    canvases();
  }
  const askFull = () => { fullTimer ||= setTimeout(full, 250); }; // plusieurs écrans arrivent souvent ensemble

  // ——— Branchement : seulement tant qu'un écran distant regarde ———
  const animate = Element.prototype.animate;
  const onScroll = (e) => { if (ids.has(e.target)) { scrolls.add(e.target); wake(); } };
  function plug() {
    if (obs || !root || !viewers.size) return;
    obs = new MutationObserver(note); obs.observe(root, { subtree: true, childList: true, characterData: true, attributes: true });
    Element.prototype.animate = function (frames, opt) { anims.push({ el: this, frames, opt, at: performance.now() }); wake(); return animate.call(this, frames, opt); };
    root.addEventListener('scroll', onScroll, true);
    drawTick = setInterval(canvases, CANVAS_MS);
    castTo((name, args) => { ops.push(['f', name, args]); wake(); });
  }
  function unplug() {
    if (!obs) return;
    obs.disconnect(); obs = null; Element.prototype.animate = animate; root?.removeEventListener('scroll', onScroll, true);
    clearInterval(drawTick); clearTimeout(tick); tick = null; castTo(null);
  }
  const tally = () => { if (viewers.size !== count) onCount((count = viewers.size)); };
  beat = setInterval(() => { if (viewers.size) post({ t: 'beat' }); }, 3000);
  timer = setInterval(() => {
    viewers.forEach((at, id) => { if (Date.now() - at > GONE_MS) viewers.delete(id); });
    if (!viewers.size) unplug(); tally();
  }, 4000);

  return {
    get count() { return viewers.size; },
    /** Message d'un écran distant : {type:'view', v, ask, bye}. */
    onMessage(m) {
      if (typeof m.v !== 'string') return;
      if (m.bye) { viewers.delete(m.v); if (!viewers.size) unplug(); tally(); return; }
      const fresh = !viewers.has(m.v); if (fresh && viewers.size >= 40) return;
      viewers.set(m.v, Date.now()); plug();
      if (fresh || m.ask) askFull();
      tally();
    },
    /** Salon ouvert : info décrit les joueurs présents. */
    lobby(info) {
      const same = !root && !ended && !away && JSON.stringify(info) === JSON.stringify(lobby);
      if (root) { unplug(); root = null; reset(); } ended = false; away = null; lobby = info;
      if (!same && viewers.size) askFull();
    },
    /** La partie commence ou reprend : tout ce qui est dans el est recopié. */
    show(el) { if (root === el) return; unplug(); root = el; ended = false; away = null; plug(); askFull(); },
    /** Jeu dont les positions sont en pixels : les autres écrans prennent la même taille, puis mettent à l'échelle. */
    exact(on) { size = on && root ? [innerWidth, innerHeight, Math.round(root.getBoundingClientRect().top)] : null; if (obs) { ops.push(['z', ...(size || [0, 0])]); wake(); } },
    end() { if (!root) return; if (obs) { flush(); post({ t: 'end' }); } unplug(); root = null; ended = true; lobby = null; reset(); },
    /** L'organisateur a quitté le Mode Fête ; over : la soirée était finie, le podium reste affiché. */
    leave(over) { away = { t: 'away', over: over ? 1 : 0 }; lobby = null; if (viewers.size) post(away); },
    close() { unplug(); root = null; clearInterval(beat); clearInterval(timer); clearTimeout(fullTimer); viewers.clear(); },
  };
}
