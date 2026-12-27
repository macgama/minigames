/**
 * Filet de sécurité : si la feuille de style manque ou est vide (ouverture pendant une mise en ligne,
 * copie abîmée gardée par le navigateur), on la redemande au serveur sous une adresse neuve.
 */
const styled = () => getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() !== '';
const DELAYS = [0, 2000, 5000, 10000, 20000, 40000];

export function ensureStyles(attempt = 0) {
  if (!import.meta.env.PROD || styled() || attempt >= DELAYS.length) return;
  const old = document.querySelector('link[rel="stylesheet"][href*="/index-"]');
  if (!old) return;
  setTimeout(() => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.crossOrigin = '';
    link.href = `${old.href.split('?')[0]}?r=${Date.now()}`;
    const next = () => { if (styled()) old.remove(); else { link.remove(); ensureStyles(attempt + 1); } };
    link.onload = next;
    link.onerror = next;
    old.after(link);
  }, DELAYS[attempt]);
}
