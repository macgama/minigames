/**
 * Heure des touchers en Mode Fête. Un message met 20 à 200 ms pour aller du téléphone au grand écran :
 * le téléphone apprend donc l'heure de l'écran et la joint à chaque toucher.
 *
 * Mesure : aller-retour, en supposant les deux trajets égaux. L'essai le plus rapide est le plus juste.
 * Date.now() et non performance.now() : la mesure reste valable si le grand écran recharge sa page.
 */
/** Temps laissé aux touchers déjà partis pour arriver, avant de départager les joueurs. */
export const LATE = 250;
const KEEP = 8, FIRST = 5, MAX_AGE = 1000;

/** Côté téléphone. ask(sent) envoie la question à l'écran, qui répond { sent, host }. */
export function padClock(ask) {
  let tries = [], timer = null, n = 0;
  const next = () => { ask(Date.now()); timer = setTimeout(next, ++n < FIRST ? 300 : 12000); };
  const gap = () => tries.reduce((a, b) => (b.trip < a.trip ? b : a)).gap;
  return {
    /** Millisecondes écoulées depuis l'heure `at` donnée par l'écran, 0 si rien n'est mesuré ou si ce n'est pas crédible. */
    since(at) { const age = tries.length ? Date.now() + gap() - at : 0; return age > 0 && age < MAX_AGE ? age : 0; },
    start() { if (!timer) next(); },
    reply({ sent, host }) {
      const now = Date.now(), trip = now - sent;
      if (!Number.isFinite(host) || !(trip >= 0 && trip < 3000)) return;
      tries = [...tries, { trip, gap: host - (sent + now) / 2 }].slice(-KEEP);
    },
    /** Heure de l'écran au moment du toucher, ou undefined tant que rien n'est mesuré. */
    at(e) {
      if (!tries.length) return undefined;
      const late = performance.now() - e.timeStamp; // téléphone occupé : le toucher date d'avant cet appel
      return Math.round(Date.now() - (late > 0 && late < MAX_AGE ? late : 0) + gap());
    },
    stop() { clearTimeout(timer); timer = null; },
  };
}

/** Côté écran : millisecondes écoulées depuis le toucher, 0 si l'heure manque ou n'est pas crédible. */
export function tapAge(at) {
  const age = Date.now() - at;
  return age > 0 && age < MAX_AGE ? age : 0;
}
