/** Micro du téléphone, pour souffler. Le son est mesuré sur place : rien n'est enregistré ni envoyé. */
import { audioCtx } from './sfx.js';

let stream = null, wanted = false;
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
export function closeMic() { wanted = false; stream?.getTracks().forEach((t) => t.stop()); stream = null; }

/** Renvoie une fonction level() de 0 à 1 (force du souffle), ou null sans micro. Ne demande jamais l'autorisation. */
export async function openMic() {
  if (!await micReady()) return null;
  if (!live() && !await Promise.race([askMic(), new Promise((r) => setTimeout(() => r(false), 1500))])) return null;
  const ac = audioCtx(); if (!ac || !live()) return null;
  const an = ac.createAnalyser(), buf = new Float32Array(1024); an.fftSize = 1024; ac.createMediaStreamSource(stream).connect(an);
  // chaque micro a son volume : le bruit de fond et le souffle le plus fort servent de repères
  let floor = null, peak = 0.1;
  return () => {
    an.getFloatTimeDomainData(buf); let s = 0; for (const x of buf) s += x * x; const v = Math.sqrt(s / buf.length);
    floor = floor == null ? Math.min(v, 0.05) : Math.min(v, floor * 1.002 + 1e-6); peak = Math.max(peak * 0.9995, v, 0.1);
    return Math.max(0, Math.min(1, (v - floor * 2.5 - 0.02) / (peak * 0.6)));
  };
}
