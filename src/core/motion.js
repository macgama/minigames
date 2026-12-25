/** Capteur de mouvement du téléphone (secousses, inclinaison). Sur iPhone, il faut une autorisation donnée par un toucher. */
export const mustAsk = () => typeof window.DeviceMotionEvent?.requestPermission === 'function';

/** Écoute le capteur : fn({ x, y, z, dt }), gravité comprise, écran vers le haut = z positif. Renvoie la fonction d'arrêt. */
export function onMotion(fn) {
  let last = 0;
  const f = (e) => {
    const a = e.accelerationIncludingGravity;
    if (!a || a.x == null || a.z == null) return; // ordinateur : un événement vide
    const t = performance.now(), dt = last ? Math.min(0.1, (t - last) / 1000) : 0; last = t;
    fn({ x: a.x, y: a.y, z: a.z, dt });
  };
  window.addEventListener('devicemotion', f);
  return () => window.removeEventListener('devicemotion', f);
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
