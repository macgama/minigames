/**
 * Envoi d'une image par petits morceaux sur la liaison Mode Fête (le relais refuse les messages de plus de 2000 caractères).
 * L'émetteur garde l'image pour renvoyer les morceaux perdus ; rien n'est stocké en route.
 *
 * Messages : part {key, i, n, d, from} et need {key, miss: [index]}.
 */
const PART = 1600;
const MAX = 400_000;

export function blobSender(send, extra = {}) {
  const sent = new Map(); // clé -> morceaux
  let queue = [], timer = null;
  const pump = () => {
    const m = queue.shift();
    if (!m) { timer = null; return; }
    const parts = sent.get(m.key);
    if (parts) send({ type: 'part', ...extra, key: m.key, i: m.i, n: parts.length, d: parts[m.i] });
    timer = setTimeout(pump, 25);
  };
  const push = (list) => { queue.push(...list); if (!timer) pump(); };
  return {
    send(key, text) {
      const parts = []; for (let i = 0; i < text.length; i += PART) parts.push(text.slice(i, i + PART));
      sent.set(key, parts); push(parts.map((_, i) => ({ key, i })));
    },
    /** Réponse à un message need : renvoie les morceaux manquants. */
    onNeed(m) {
      const parts = sent.get(m.key); if (!parts || !Array.isArray(m.miss)) return;
      const todo = new Set(queue.filter((q) => q.key === m.key).map((q) => q.i));
      push([...new Set(m.miss)].filter((i) => Number.isInteger(i) && i >= 0 && i < parts.length && !todo.has(i)).map((i) => ({ key: m.key, i })));
    },
    clear() { sent.clear(); queue = []; clearTimeout(timer); timer = null; },
  };
}

/** Récepteur : onDone(message, texte) quand tout est arrivé ; ask({key, miss}, message) redemande les morceaux perdus. */
export function blobReceiver(onDone, ask) {
  const open = new Map();
  const id = (m) => `${m.from || ''}/${m.key}`;
  const watch = (k) => {
    const b = open.get(k); if (!b) return;
    clearTimeout(b.timer);
    b.timer = setTimeout(() => {
      if (++b.tries > 5) { open.delete(k); return; }
      const miss = []; for (let i = 0; i < b.n && miss.length < 60; i++) if (b.parts[i] == null) miss.push(i);
      ask({ key: b.last.key, miss }, b.last); watch(k);
    }, 1500);
  };
  const recent = new Set();
  return {
    part(m) {
      if (typeof m.key !== 'string' || typeof m.d !== 'string' || !Number.isInteger(m.n) || !Number.isInteger(m.i) || m.n < 1 || m.n * PART > MAX || m.i < 0 || m.i >= m.n || m.d.length > PART) return;
      const k = id(m); if (recent.has(k)) return;
      let b = open.get(k);
      if (!b || b.n !== m.n) { clearTimeout(b?.timer); b = { n: m.n, parts: [], got: 0, tries: 0 }; open.set(k, b); }
      b.last = m;
      if (b.parts[m.i] == null) { b.parts[m.i] = m.d; b.got++; b.tries = 0; }
      if (b.got === b.n) { clearTimeout(b.timer); open.delete(k); recent.add(k); onDone(m, b.parts.join('')); } else watch(k);
    },
    clear() { open.forEach((b) => clearTimeout(b.timer)); open.clear(); },
  };
}

/** N'accepte que de vraies images en base64 (jamais une adresse extérieure). */
export const isImageData = (s) => typeof s === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(s);
