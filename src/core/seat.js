/**
 * Place d'un joueur du Mode Fête sur son téléphone : permet de la reprendre après avoir quitté la page.
 * sessionStorage : même onglet rechargé. localStorage : page rouverte ou QR code rescanné sur le même téléphone.
 * On ne garde que le salon, l'identifiant de la place et le prénom, pendant 12 h.
 */
const KEY = 'manigames:fete-places', MAX_AGE = 12 * 3600_000;
const read = (s) => { try { return JSON.parse(s.getItem(KEY) || '[]').filter((x) => Date.now() - x.at < MAX_AGE); } catch { return []; } };
const write = (s, list) => { try { s.setItem(KEY, JSON.stringify(list.slice(-6))); } catch { /* stockage bloqué : le choix dans la liste des absents reste possible */ } };
const store = (name) => { try { return window[name]; } catch { return null; } };

export const tabSeat = (room) => read(store('sessionStorage')).find((x) => x.room === room) || null;
export const knownSeats = (room) => read(store('localStorage')).filter((x) => x.room === room);
export function saveSeat(room, id, name) {
  const seat = { room, id, name, at: Date.now() };
  write(store('sessionStorage'), [seat]);
  write(store('localStorage'), [...read(store('localStorage')).filter((x) => x.id !== id), seat]);
}
