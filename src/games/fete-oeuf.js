/**
 * L'œuf sur la cuillère (Mode Fête) : difficulté et mouvement de l'œuf, sans affichage.
 * L'œuf roule avec de l'élan : un geste brusque le fait dépasser puis revenir. La cuillère devient de plus en plus plate.
 * Le rythme Tranquille garde une cuillère bien creuse et un œuf sage ; le coup de pouce élargit toutes les marges.
 */
const mix = (a, b, k) => a + (b - a) * Math.max(0, Math.min(1, k));

/** Marges après t secondes : tilt = inclinaison permise (degrés), jolt = secousse permise (m/s²) ; au doigt : speed, reach = distance permise (px), lapse = temps permis loin de l'œuf (s), mend = vitesse à laquelle ce retard s'efface une fois revenu dessus. */
export function oeufLevel(t, { slow = false, help = false } = {}) {
  const e = help ? 1.6 : 1;
  if (slow) return { tilt: mix(26, 8, t / 40) * 1.5 * e, jolt: mix(7, 3, t / 40) * 1.5 * e, damp: 1, speed: (0.7 + t * 0.055) / 1.5 / e, reach: 62, lapse: 0.9 * e, mend: 99 };
  return {
    tilt: (t < 25 ? mix(16, 6, t / 25) : mix(6, 3, (t - 25) / 20)) * e, // les 20 dernières secondes départagent les meilleurs
    jolt: mix(4.5, 2, t / 25) * e, damp: help ? 0.8 : 0.4,
    speed: (0.75 + t * 0.06) / e, reach: mix(60, 50, t / 25), lapse: 0.5 * e, mend: 1,
  };
}

const PULL = 7; // vivacité de l'œuf (rad/s)
/** Fait rouler l'œuf pendant dt vers le côté penché. egg = { x, y, vx, vy } en fraction de la cuillère (1 = le bord) ; sx, sy = sinus de l'inclinaison. */
export function rollEgg(egg, sx, sy, dt, { tilt, damp }) {
  const lim = Math.sin((Math.min(tilt, 80) * Math.PI) / 180), n = Math.max(1, Math.ceil(dt / 0.02)), d = dt / n;
  for (let i = 0; i < n; i++) {
    egg.vx += (PULL * PULL * (sx / lim - egg.x) - 2 * damp * PULL * egg.vx) * d; egg.vy += (PULL * PULL * (sy / lim - egg.y) - 2 * damp * PULL * egg.vy) * d;
    egg.x += egg.vx * d; egg.y += egg.vy * d;
  }
  return Math.hypot(egg.x, egg.y);
}
