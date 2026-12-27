/**
 * Morceaux communs aux salons privés (duels et jeux à plusieurs en ligne) : lien, code et QR code à montrer aux amis,
 * et la case « J'ai un code ».
 */
import qrcode from 'qrcode-generator';
import { h } from './dom.js';

/** Adresse d'invitation : #/jeu/<id>?salon=ABCD (ou ?duel=ABCD). */
export const inviteUrl = (game, param, code) => `${location.href.split('#')[0]}#/jeu/${game}?${param}=${code}`;
export const hashCode = (param) => { const c = (new URLSearchParams(location.hash.split('?')[1] || '').get(param) || '').toUpperCase(); return /^[A-Z]{4}$/.test(c) ? c : ''; };

/** QR code et code côte à côte, puis le bouton d'envoi du lien. */
export function invite(ctx, { url, code, text, label = '📤 Envoyer le lien à un ami' }) {
  const q = qrcode(0, 'M'); q.addData(url); q.make();
  const copied = async () => { try { await navigator.clipboard.writeText(url); btn.textContent = '✅ Lien copié'; } catch { window.prompt('Copie ce lien :', url); } };
  const btn = h('button.btn.btn-primary.btn-block', { onclick: async () => {
    if (!navigator.share) return copied();
    try { await navigator.share({ title: ctx.meta.title, text, url }); } catch (e) { if (e?.name !== 'AbortError') copied(); }
  } }, label);
  return h('div.salon-invite',
    h('div.salon-codes', h('div.salon-qr', { role: 'img', 'aria-label': 'QR code du salon', html: q.createSvgTag({ scalable: true, margin: 0 }) }),
      h('div', h('p.faint', 'Code du salon'), h('div.salon-code', { translate: 'no' }, code), h('p.faint', 'Scanne, ou tape ce code'))),
    btn);
}

/** « J'ai un code : [ABCD] Rejoindre » */
export function codeEntry(onCode) {
  const input = h('input.salon-input', { maxlength: 4, placeholder: 'CODE', autocapitalize: 'characters', autocomplete: 'off', 'aria-label': 'Code du salon' });
  const join = () => { const c = input.value.toUpperCase().replace(/[^A-Z]/g, ''); if (c.length === 4) onCode(c); else input.animate([{ transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'none' }], { duration: 200 }); };
  input.addEventListener('keydown', (e) => e.key === 'Enter' && join());
  return h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap' } }, h('span.muted', 'J’ai un code :'), input, h('button.btn', { onclick: join }, 'Rejoindre'));
}
