/** Capteur de mouvement du téléphone (secousses, inclinaison). Sur iPhone, il faut une autorisation donnée par un toucher. */
export const mustAsk = () => typeof window.DeviceMotionEvent?.requestPermission === 'function';

/** iPhone et iPad : la pesanteur y est mesurée avec le signe opposé. (requestPermission existe aussi sur Chrome : il ne suffit pas à les reconnaître.) */
const APPLE = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** Écoute le capteur : fn({ x, y, z, dt, spin }), gravité comprise, écran vers le haut = z positif. spin : vitesse de rotation en degrés par seconde, null sans gyroscope. Renvoie la fonction d'arrêt. */
export function onMotion(fn) {
  let last = 0;
  const f = (e) => {
    const a = e.accelerationIncludingGravity;
    if (!a || a.x == null || a.z == null) return; // ordinateur : un événement vide
    const t = performance.now(), dt = last ? Math.min(0.1, (t - last) / 1000) : 0; last = t;
    const r = e.rotationRate, spin = r && r.alpha != null ? Math.hypot(r.alpha, r.beta || 0, r.gamma || 0) : null;
    fn({ x: a.x, y: a.y, z: a.z, dt, spin });
  };
  window.addEventListener('devicemotion', f);
  return () => window.removeEventListener('devicemotion', f);
}

/**
 * Inclinaison du téléphone, lissée. fn({ x, y, z, sx, sy, shake, spin, dt }) : direction du bas, de -1 à 1.
 *   x : côté droit vers le bas ; y : tenu debout (-1 : tête en bas) ; z : écran vers le plafond (-1 : face cachée)
 *   sx, sy : la même chose par rapport à l'image, si le navigateur l'a fait pivoter ; shake : force de la secousse en m/s².
 */
export function onTilt(fn) {
  const side = APPLE ? -1 : 1; let g = null, slow = null;
  return onMotion((a) => {
    g ||= { ...a }; slow ||= { ...a };
    for (const c of ['x', 'y', 'z']) { g[c] += (a[c] - g[c]) * Math.min(1, a.dt * 10); slow[c] += (a[c] - slow[c]) * Math.min(1, a.dt * 3); }
    const n = (Math.hypot(g.x, g.y, g.z) || 9.8) * side, x = -g.x / n, y = g.y / n, z = g.z / n;
    const t = ((screen.orientation?.angle ?? window.orientation ?? 0) * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t);
    fn({ x, y, z, sx: x * c + y * s, sy: y * c - x * s, shake: Math.hypot(a.x - slow.x, a.y - slow.y, a.z - slow.z), spin: a.spin, dt: a.dt });
  });
}

/** Le capteur donne-t-il déjà des mesures ? */
export const hasMotion = (ms = 700) => new Promise((res) => {
  const done = (ok) => { off(); clearTimeout(t); res(ok); };
  const off = onMotion(() => done(true)), t = setTimeout(() => done(false), ms);
});

/** À appeler pendant un toucher. Renvoie true si le capteur est autorisé. */
export async function askMotion() {
  try { return !mustAsk() || (await window.DeviceMotionEvent.requestPermission()) === 'granted'; } catch { return false; }
}
