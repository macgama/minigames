/**
 * Partie à distance, côté invité : reconstruit le grand écran de l'organisateur à partir des messages de mirror.js.
 * La copie vit dans un cadre isolé, sans scripts : rien de ce qui arrive du réseau ne peut s'exécuter dans la page.
 */
import { h } from './dom.js';
import { sfx, audioCtx } from './sfx.js';
import { confetti, toast } from './fx.js';
import { tuneSound, noiseSound, playSound, stopSound } from './synth.js';
import { BRUITS, mixNoises } from '../data/bruits.js';
import { isImageData } from './blobs.js';
import { music, drumRoll, say, hush } from '../games/fete-son.js';
import { PIC_REF } from './mirror.js';

const SVG = 'http://www.w3.org/2000/svg';
const BANNED = /^(script|iframe|object|embed|link|meta|base|style|form|frame|frameset|portal)$/i;
const WIDE = 900, NARROW = 760; // en dessous de WIDE, la scène est dessinée à NARROW px de large puis réduite : le texte reste lisible
const SFX = ['tap', 'click', 'ok', 'bad', 'tick', 'go', 'count', 'pop', 'boom', 'win', 'lose', 'note', 'whoosh', 'combo'];

const unzip = async (bytes) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());

/**
 * Remet les messages dans l'ordre. onMsg(message) ; ask() : il manque quelque chose, il faut redemander toute la scène.
 * Les morceaux peuvent arriver en double (deux voies) ; tant que rien n'a été reçu en entier, on attend une scène complète.
 */
export function assembler(onMsg, ask) {
  let at = 0, busy = false, stuck = 0, chain = Promise.resolve(); const parts = new Map(), ready = new Map();
  function drain() {
    if (busy) return; busy = true;
    try {
      for (;;) {
        // une scène complète (ou un salon) permet de repartir d'où elle est
        const k = ready.has(at + 1) && at ? at + 1 : [...ready].filter(([x, m]) => x > at && (m.t === 'full' || m.t === 'lobby' || m.t === 'away')).map(([x]) => x).sort((a, b) => a - b)[0];
        if (!k) break;
        const m = ready.get(k); at = k; ready.forEach((x, j) => { if (j <= at) { if (x.t === 'pic' && j !== k) onMsg(x); ready.delete(j); } });
        stuck = 0; onMsg(m);
      }
      if (ready.size && !stuck) stuck = Date.now();
      if (!ready.size) stuck = 0;
    } finally { busy = false; }
  }
  const timer = setInterval(() => { if (stuck && Date.now() - stuck > 1200) { stuck = Date.now() + 1500; ask(); } }, 400);
  return {
    chunk(m) {
      const { n, i, c, z, d } = m || {};
      if (!Number.isInteger(n) || !Number.isInteger(i) || !Number.isInteger(c) || c < 1 || c > 600 || i < 0 || i >= c || !(d instanceof Uint8Array)) return;
      if (n < at - 200) { at = 0; parts.clear(); ready.clear(); ask(); return; } // l'organisateur a rechargé sa page : la numérotation repart de zéro
      if (n <= at || ready.has(n)) return;
      let p = parts.get(n); if (!p) parts.set(n, (p = { got: 0, list: [] }));
      if (p.list[i]) return; p.list[i] = d; if (++p.got < c) return;
      parts.delete(n); parts.forEach((_, k) => { if (k < n - 400) parts.delete(k); });
      // l'un après l'autre : une photo ne doit pas être prête après la scène qui l'affiche
      chain = chain.then(async () => {
        let all = new Uint8Array(await new Blob(p.list).arrayBuffer()); if (z) all = await unzip(all);
        ready.set(n, JSON.parse(new TextDecoder().decode(all))); drain();
      }).catch((e) => console.error(e));
    },
    restart() { at = 0; parts.clear(); ready.clear(); stuck = 0; },
    close() { clearInterval(timer); },
  };
}

/** Joue un son ou un effet demandé par l'écran de l'organisateur. */
const sounds = new Map();
const soundOf = (d) => {
  const k = JSON.stringify(d); if (sounds.has(k)) return sounds.get(k);
  const find = (name) => BRUITS.find((b) => b[0] === name);
  let s = null;
  if (d?.air) s = tuneSound(d.air, d.max);
  else if (d?.bruit) { const [a, b] = d.bruit.map(find); s = a && noiseSound(b ? mixNoises(a, b) : a); }
  s = Promise.resolve(s).catch(() => null);
  sounds.set(k, s); if (sounds.size > 6) sounds.delete(sounds.keys().next().value);
  return s;
};
async function effect(name, args = []) {
  if (name === 'sfx') { if (SFX.includes(args[0])) sfx[args[0]](...args.slice(1)); return; }
  if (name === 'confetti') confetti(); if (name === 'toast') toast(String(args[0] ?? ''), Number(args[1]) || undefined);
  if (name === 'music') music(args[0], args[1]); if (name === 'drum') drumRoll(args[0] ?? undefined);
  if (name === 'say') say((args[0] || []).map(String), args[1] || {}); if (name === 'hush') hush();
  if (name === 'prep') soundOf(args[0]);
  if (name === 'play') { const s = await soundOf(args[0]); if (s && audioCtx()) playSound(s); }
  if (name === 'stop') stopSound();
}

/** Scène recopiée. box : élément qui la contient et donne sa taille. */
export function mirrorView(box) {
  const frame = h('iframe.fd-frame', { title: 'Grand écran', tabIndex: -1, sandbox: 'allow-same-origin', srcdoc: '<!doctype html><html><head></head><body></body></html>' });
  box.append(frame);
  const nodes = new Map(), ids = new WeakMap(), pics = new Map();
  let doc = null, stage = null, size = null, grow = 1, queue = [];
  const boot = new Promise((res) => { frame.addEventListener('load', () => { doc = frame.contentDocument; res(); }, { once: true }); });
  boot.then(() => { styles(); const q = queue; queue = null; q.forEach(run); });
  /** Sans scripts, un canvas ne s'affiche pas : il devient une image, avec les mêmes styles. */
  const canvasRules = () => [...document.styleSheets].flatMap((s) => { try { return [...s.cssRules]; } catch { return []; } }).filter((r) => /\bcanvas\b/.test(r.selectorText || '')).map((r) => r.cssText.replace(/\bcanvas\b/g, 'img[data-canvas]')).join('\n');
  function styles() {
    doc.documentElement.lang = document.documentElement.lang;
    doc.head.replaceChildren(...[...document.querySelectorAll('link[rel="stylesheet"], style')].map((s) => {
      const c = doc.importNode(s, true); if (s.href) { c.href = s.href; c.onload = fit; } return c;
    }), Object.assign(doc.createElement('style'), { textContent: canvasRules() }), Object.assign(doc.createElement('style'), { textContent: 'video::-webkit-media-controls{display:none!important}html,body{overflow:hidden;height:100%}*{pointer-events:none!important}button,input{caret-color:transparent}' }));
  }
  const heavy = (v) => v.replace(/mg-pic:([a-z0-9]+)/g, (_, k) => pics.get(k) || 'data:,').replace(/url\((?!\s*["']?(?:data:|#))/gi, 'url(data:,');
  function setAttr(el, name, v) {
    if (/^on/i.test(name) || name === 'srcdoc') return;
    if (v == null) { el.removeAttribute(name); return; }
    v = heavy(String(v));
    // film d'exemple des règles : seulement ceux de ce site, relus à notre propre adresse
    if (el.localName === 'video' && name === 'src') { const m = v.match(/\/((?:assets|src\/exemples\/[a-z]{2})\/[\w-]+\.mp4)$/); if (m) { el.muted = true; el.src = new URL(m[1], location.origin + location.pathname).href; el.addEventListener('canplay', () => el.play().catch(() => {})); } return; } // ce cadre sans script ne lance pas une vidéo tout seul
    if (/^(src|href|xlink:href|srcset|poster|action|formaction)$/i.test(name) && !/^(data:image\/|#|\/logos\/)/.test(v)) return;
    try { el.setAttribute(name, v); } catch { /* nom refusé */ }
  }
  function build(x) {
    const [id, tag, svg, attrs, kids] = x; let el;
    if (x.length === 2) el = doc.createTextNode(String(tag));
    else {
      el = svg ? doc.createElementNS(SVG, tag) : doc.createElement(BANNED.test(tag) ? 'span' : tag === 'canvas' ? 'img' : tag);
      if (tag === 'canvas') el.setAttribute('data-canvas', '');
      if (/^(script|foreignobject)$/i.test(tag)) return doc.createTextNode('');
      for (const [k, v] of Object.entries(attrs)) setAttr(el, k, v);
      kids.forEach((k) => el.append(build(k)));
    }
    nodes.set(id, el); ids.set(el, id); return el;
  }
  const drop = (el) => { const id = ids.get(el); if (id && nodes.get(id) === el) nodes.delete(id); el.childNodes.forEach(drop); };
  const OPS = {
    c(el, list, gone) {
      const want = list.map((x) => (Array.isArray(x) ? build(x) : nodes.get(x))).filter(Boolean), keep = new Set(want);
      [...el.childNodes].forEach((x) => { if (!keep.has(x)) { x.remove(); gone.push(x); } });
      // un élément déjà à sa place n'est pas touché : ses animations continuent
      want.forEach((x, i) => { if (el.childNodes[i] !== x) el.insertBefore(x, el.childNodes[i] || null); });
      return true;
    },
    a: (el, name, v) => { setAttr(el, name, v); return name === 'class' || name === 'hidden'; },
    t: (el, v) => { el.data = String(v); return true; },
    n: (el, frames, opt, at) => { try { const a = el.animate(frames, opt); if (at > 60) a.currentTime = at; } catch { /* animation inconnue de ce navigateur */ } },
    k: (el, d) => { if (isImageData(d) && el.localName === 'img') el.src = d; },
    s: (el, top) => { el.scrollTop = top; },
  };
  function apply(list) {
    let dirty = false; const gone = [];
    for (const [op, id, ...a] of list) {
      if (op === 'f') { effect(id, a[0]).catch(() => {}); continue; }
      if (op === 'z') { size = id ? [id, a[0]] : null; if (stage) stage.parentNode.style.paddingTop = id ? `${a[1] || 0}px` : ''; dirty = true; continue; }
      const el = nodes.get(id); if (!el || !OPS[op]) continue;
      if (op === 'c' && el.classList?.contains('fete')) grow = 1; // nouvel affichage : on repart de la taille normale
      if (op === 'c') { if (OPS.c(el, a[0], gone)) dirty = true; } else if (OPS[op](el, ...a)) dirty = true;
    }
    gone.forEach((x) => { if (!x.isConnected) drop(x); });
    if (dirty) fit();
  }
  /** Taille de la scène : celle de la place disponible, en plus grand puis réduite si elle est petite ou si tout ne tient pas. */
  function fit() {
    const W = box.clientWidth, H = box.clientHeight; if (!W || !H || !stage) return;
    const lay = () => {
      const [w, hh] = size || (() => { const k = Math.max(1, W < WIDE ? NARROW / W : 1) * grow; return [Math.round(W * k), Math.round(H * k)]; })();
      const s = Math.min(W / w, H / hh);
      Object.assign(frame.style, { width: `${w}px`, height: `${hh}px`, transform: `translate(${(W - w * s) / 2}px, ${(H - hh * s) / 2}px) scale(${s})` });
    };
    lay(); if (size) return;
    const scene = stage.querySelector('.fete');
    while (scene && grow < 2 && (scene.scrollHeight > scene.clientHeight + 6 || scene.scrollWidth > scene.clientWidth + 6)) { grow *= 1.08; lay(); }
  }
  function run(m) {
    if (m.t === 'pic') { if (typeof m.k === 'string' && isImageData(m.d)) pics.set(m.k, m.d); return; }
    if (m.t === 'full') {
      styles(); nodes.clear(); size = null; grow = 1;
      const shell = doc.createElement('div'); shell.className = 'game-shell'; shell.setAttribute('style', heavy(String(m.vars || '')));
      stage = build(m.tree); shell.append(stage); doc.body.replaceChildren(shell); apply(m.o || []); fit();
    }
    if (m.t === 'ops' && stage) apply(m.o);
  }
  const ro = new ResizeObserver(() => { grow = 1; fit(); }); ro.observe(box);
  return {
    push(m) { if (queue) queue.push(m); else try { run(m); } catch (e) { console.error(e); } },
    pic: (ref) => pics.get(String(ref || '').slice(PIC_REF.length)) || null,
    quiet() { music(null); hush(); stopSound(); },
    close() { ro.disconnect(); music(null); hush(); stopSound(); frame.remove(); },
  };
}
