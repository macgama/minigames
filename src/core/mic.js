/** Micro du téléphone, pour souffler. Le son est mesuré sur place : rien n'est enregistré ni envoyé. */

let stream = null, wanted = false, ear = null;
const live = () => !!stream?.getAudioTracks().some((t) => t.readyState === 'live');
export const canMic = () => !!navigator.mediaDevices?.getUserMedia;
const granted = async () => { try { return (await navigator.permissions.query({ name: 'microphone' })).state === 'granted'; } catch { return false; } };
/** Le micro est-il déjà autorisé ? */
export const micReady = async () => canMic() && (live() || granted());

/** À appeler pendant un toucher. Renvoie true si le micro est ouvert. */
export async function askMic() {
  wanted = true; if (live()) return true;
  try {
    const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    if (!wanted) { s.getTracks().forEach((t) => t.stop()); return false; } // réponse arrivée après la fin du jeu
    stream = s; return true;
  } catch { return false; }
}
export function closeMic() { wanted = false; stream?.getTracks().forEach((t) => t.stop()); stream = null; ear?.close().catch(() => {}); ear = null; }

const LOW = 60, HIGH = 1200; // Hz : un souffle est surtout grave et étalé
const MARGIN = 7, RANGE = 14; // dB au-dessus du bruit de la pièce : début du souffle, puis plein souffle
/**
 * Renvoie une fonction level(dt) de 0 à 1 (force du souffle), ou null sans micro. Ne demande jamais l'autorisation.
 * Le souffle est comparé au bruit de la pièce, en décibels : le volume du micro, très différent d'un téléphone à l'autre, ne compte pas.
 */
export async function openMic() {
  if (!await micReady() || !await askMic()) return null;
  // contexte audio à part, créé après l'ouverture du micro : celui des bruitages peut être suspendu, interrompu (iPhone) ou à une autre fréquence
  const C = window.AudioContext || window.webkitAudioContext; if (!C || !live()) return null;
  ear?.close().catch(() => {}); const ac = ear = new C(), an = ac.createAnalyser(); an.fftSize = 1024; an.smoothingTimeConstant = 0.5;
  const src = ac.createMediaStreamSource(stream); src.connect(an);
  const buf = new Float32Array(an.frequencyBinCount), hz = ac.sampleRate / an.fftSize, a = Math.max(1, Math.round(LOW / hz)), b = Math.ceil(HIGH / hz);
  let floor = null, retry = 0;
  return (dt = 0.016) => {
    void src; // gardé en vie : certains navigateurs coupent une source que plus rien ne retient
    if (ac.state !== 'running') { if (ac.state !== 'closed' && (retry -= dt) <= 0) { retry = 0.5; ac.resume().catch(() => {}); } return 0; }
    an.getFloatFrequencyData(buf); let s = 0; for (let i = a; i <= b; i++) s += 10 ** (buf[i] / 10);
    const db = 10 * Math.log10(s); if (!(db > -120)) return 0; // micro pas encore démarré, ou muet
    // bruit de la pièce : descend vite, remonte lentement pour ne pas s'habituer au souffle ; plafonné si l'on souffle déjà au départ
    floor = floor == null ? Math.min(db, -38) : db < floor ? floor + (db - floor) * Math.min(1, dt * 4) : Math.min(db, floor + dt);
    return Math.max(0, Math.min(1, (db - Math.max(floor, -65) - MARGIN) / RANGE));
  };
}
