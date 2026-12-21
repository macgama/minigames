/**
 * Jeux de soirée en équipes (Mime Express, Mots Interdits) :
 * deux équipes, des tours de 60 secondes, un écran que tient celui qui fait deviner.
 */
import { h } from '../core/dom.js';
import { sfx, vibrate } from '../core/sfx.js';
import { keyHint } from '../core/keys.js';

const TEAM = [{ name: 'Équipe Bleue', color: '#4cc9f0', emoji: '🔵' }, { name: 'Équipe Rouge', color: '#ff5c7a', emoji: '🔴' }];

/**
 * opts : { deck: [...], secs, turns, emoji, intro, render(card) → élément, passes, penalty (bouton 🚫), feats(turnStats) → [ids] }
 */
export async function teamGame(ctx, opts) {
  const { deck, secs = 60, turns = 3, passes = 3, penalty = false } = opts;
  const area = h('div.center-stage', { style: { gap: '12px' } }); ctx.stage.append(area);
  const teams = TEAM.map((t) => ({ ...t, pts: 0 }));
  let di = 0, keyH = null; const feats = new Set();
  ctx.on(window, 'keydown', (e) => keyH?.(e));
  const draw = () => { const c = deck[di++ % deck.length]; opts.mark?.(c); return c; };
  const hud = () => ctx.hud({ a: `🔵 ${teams[0].pts}`, b: `🔴 ${teams[1].pts}` });

  const ready = (t, n) => new Promise((res) => {
    keyH = (e) => { if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); res(); } };
    area.replaceChildren(h('div.card', { style: { textAlign: 'center', maxWidth: '440px' } },
      h('div.tile', { style: { background: t.color, margin: '0 auto' } }, opts.emoji),
      h('h2', `${t.emoji} ${t.name} · tour ${n}/${turns}`), h('p.muted', opts.intro),
      h('button.btn.btn-primary.btn-lg.btn-block', { onclick: res }, 'Je suis prêt, go !')));
  });

  const turn = (t) => new Promise((resolve) => {
    let card = draw(), found = [], skipped = [], fouls = 0, passLeft = passes, done = false;
    const t0 = performance.now();
    const bar = h('div.bar', { style: { width: 'min(92vw,520px)' } }, h('i', { style: { width: '100%' } }));
    const cardBox = h('div', { style: { width: 'min(92vw,520px)', minHeight: '200px', display: 'grid', placeItems: 'center', padding: '18px', borderRadius: '24px', background: 'rgba(255,255,255,.07)', border: `3px solid ${t.color}` } });
    const stat = h('div', { style: { fontWeight: 800, fontSize: '18px' } });
    const passBtn = h('button.btn.btn-lg', { style: { padding: '12px 6px', whiteSpace: 'normal', lineHeight: 1.15 }, onclick: () => act('pass') });
    const show = () => { cardBox.replaceChildren(opts.render(card)); cardBox.animate([{ transform: 'scale(.94)', opacity: 0.4 }, { transform: 'none', opacity: 1 }], { duration: 160 }); };
    const paint = () => { stat.textContent = `${t.emoji} ${found.length} trouvé${found.length > 1 ? 's' : ''}${fouls ? ` · 🚫 ${fouls}` : ''}`; passBtn.textContent = `⏭️ Passer · ${passLeft}`; passBtn.disabled = passLeft <= 0; };
    const act = (k) => {
      if (done) return;
      if (k === 'ok') { found.push(card); t.pts++; sfx.ok(); vibrate(15); }
      else if (k === 'foul') { fouls++; t.pts--; sfx.bad(); vibrate([40, 30, 40]); ctx.shake(5); }
      else { if (passLeft <= 0) return; passLeft--; skipped.push(card); sfx.whoosh(); }
      card = draw(); show(); paint(); hud();
    };
    keyH = (e) => { if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); act('ok'); } else if (e.code === 'ArrowRight' || e.code === 'KeyP') act('pass'); else if (penalty && (e.code === 'Backspace' || e.code === 'KeyX')) act('foul'); };
    area.replaceChildren(bar, stat, cardBox,
      h('div', { style: { display: 'grid', gridTemplateColumns: penalty ? 'repeat(3, minmax(0,1fr))' : 'repeat(2, minmax(0,1fr))', gap: '8px', width: 'min(92vw,520px)' } },
        passBtn, penalty && h('button.btn.btn-lg', { style: { background: 'rgba(255,61,90,.35)', padding: '12px 6px', whiteSpace: 'normal', lineHeight: 1.15 }, onclick: () => act('foul') }, '🚫 Interdit'),
        h('button.btn.btn-primary.btn-lg', { style: { padding: '12px 6px', whiteSpace: 'normal', lineHeight: 1.15 }, onclick: () => act('ok') }, '✅ Trouvé')),
      keyHint(h('span', `Espace : trouvé · → : passer${penalty ? ' · ⌫ : mot interdit' : ''}`)));
    show(); paint();
    let lastS = secs;
    const iv = ctx.interval(() => {
      const left = secs - (performance.now() - t0) / 1000; bar.firstChild.style.width = `${Math.max(0, left / secs) * 100}%`;
      const s = Math.ceil(left); if (s !== lastS) { lastS = s; if (s <= 5 && s > 0) sfx.tick(); }
      if (left <= 0) { clearInterval(iv); done = true; keyH = null; sfx.lose(); vibrate([80, 40, 80]); resolve({ found, skipped, fouls, passes: passes - passLeft }); }
    }, 100);
  });

  const recap = (t, r) => new Promise((res) => {
    keyH = (e) => { if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); res(); } };
    const word = (c) => (typeof c === 'string' ? c : c.w);
    area.replaceChildren(h('div.card', { style: { textAlign: 'center', maxWidth: '460px' } },
      h('h2', `⏰ Temps écoulé ! ${t.emoji} +${r.found.length - r.fouls}`),
      h('p', { style: { fontWeight: 700 } }, r.found.length ? `✅ ${r.found.map(word).join(' · ')}` : 'Aucun mot trouvé cette fois…'),
      r.skipped.length ? h('p.faint', `⏭️ ${r.skipped.map(word).join(' · ')}`) : null,
      h('button.btn.btn-primary.btn-lg.btn-block', { onclick: res }, 'Suite')));
  });

  hud();
  for (let n = 1; n <= turns; n++) for (const t of teams) {
    await ready(t, n); if (!ctx.alive) return;
    const r = await turn(t); if (!ctx.alive) return;
    for (const f of opts.feats?.(r) || []) feats.add(f);
    await recap(t, r); if (!ctx.alive) return;
  }
  const [a, b] = teams;
  sfx.win();
  ctx.end({ multi: true, win: true, emoji: opts.emoji, display: `${a.pts} – ${b.pts}`, title: a.pts === b.pts ? 'Égalité parfaite !' : `${a.pts > b.pts ? a.name : b.name} gagne !`, label: `${turns} tours par équipe`, feats: [...feats] });
}
