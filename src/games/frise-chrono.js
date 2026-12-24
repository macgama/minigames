import { FRISE_PLUS } from '../data/fete-plus.js';
import { pickFresh, freshDeck } from '../core/fresh.js';
import { h } from '../core/dom.js';
import { sfx, vibrate, tone } from '../core/sfx.js';
import { makeRng } from '../core/rng.js';
import { daySeed, passTo } from './kit.js';
import { keyHint } from '../core/keys.js';

const FRISES = 8;
export const EVENTS = `-17000|Peintures de la grotte de Lascaux|🦬
-3300|Invention de l’écriture en Mésopotamie|✍️
-2560|Construction de la pyramide de Khéops|🔺
-1332|Toutânkhamon devient pharaon|👑
-776|Premiers Jeux olympiques antiques|🏛️
-753|Fondation de Rome (selon la légende)|🐺
-323|Mort d’Alexandre le Grand|⚔️
-221|Qin Shi Huang unifie la Chine|🏯
-44|Assassinat de Jules César|🗡️
79|Le Vésuve ensevelit Pompéi|🌋
476|Chute de l’Empire romain d’Occident|🏚️
800|Charlemagne est couronné empereur|👑
1000|Les Vikings atteignent l’Amérique|⛵
1066|Bataille de Hastings|🛡️
1163|Début de la construction de Notre-Dame de Paris|⛪
1271|Marco Polo part pour la Chine|🐫
1291|Pacte fédéral : naissance de la Suisse|🇨🇭
1347|La peste noire arrive en Europe|🐀
1429|Jeanne d’Arc libère Orléans|⚜️
1455|Gutenberg imprime sa Bible|📖
1492|Christophe Colomb atteint l’Amérique|🧭
1503|Léonard de Vinci commence la Joconde|🖼️
1522|Fin du premier tour du monde (expédition Magellan)|🌍
1610|Galilée découvre les lunes de Jupiter|🔭
1682|Louis XIV s’installe à Versailles|🏰
1687|Newton publie sa loi de la gravitation|🍎
1756|Naissance de Mozart|🎼
1769|Machine à vapeur de James Watt|🚂
1776|Indépendance des États-Unis|🗽
1783|Premier vol en montgolfière|🎈
1789|Prise de la Bastille|🇫🇷
1793|Louis XVI est guillotiné|⚖️
1804|Napoléon est sacré empereur|🦅
1815|Bataille de Waterloo|💂
1848|Abolition de l’esclavage en France|⛓️
1859|Darwin publie L’Origine des espèces|🐢
1862|Victor Hugo publie Les Misérables|📚
1863|Fondation de la Croix-Rouge à Genève|➕
1876|Graham Bell invente le téléphone|☎️
1879|Edison présente son ampoule électrique|💡
1885|Pasteur soigne la rage avec un vaccin|💉
1886|Première automobile à essence (Benz)|🚗
1889|Inauguration de la tour Eiffel|🗼
1895|Première projection des frères Lumière|🎞️
1896|Premiers Jeux olympiques modernes à Athènes|🥇
1903|Premier vol motorisé des frères Wright|✈️
1905|Einstein publie la relativité restreinte|🧠
1912|Naufrage du Titanic|🚢
1914|Début de la Première Guerre mondiale|💣
1922|Découverte du tombeau de Toutânkhamon|⚱️
1928|Découverte de la pénicilline|🧫
1930|Première Coupe du monde de football|⚽
1939|Début de la Seconde Guerre mondiale|✈️
1945|Fin de la Seconde Guerre mondiale|🕊️
1953|Découverte de la structure de l’ADN|🧬
1957|Lancement de Spoutnik, premier satellite|🛰️
1961|Gagarine, premier homme dans l’espace|👨‍🚀
1969|Premiers pas sur la Lune|🌕
1972|Sortie du jeu vidéo Pong|🏓
1973|Premier appel avec un téléphone portable|📱
1985|Sortie de Super Mario Bros.|🍄
1989|Chute du mur de Berlin|🧱
1990|Mise en orbite du télescope Hubble|🔭
1991|Premier site web mis en ligne|🌐
1994|Ouverture du tunnel sous la Manche|🚇
1997|Sortie du premier Harry Potter|🧙
1998|La France gagne sa première Coupe du monde|🏆
2001|Création de Wikipédia|📘
2002|L’euro arrive en pièces et en billets|💶
2005|Lancement de YouTube|▶️
2007|Présentation du premier iPhone|📲
2016|Ouverture du tunnel de base du Gothard|⛰️
2020|Le monde se confine (Covid-19)|😷`.split('\n').map((l) => { const [y, t, e] = l.split('|'); return { y: Number(y), t, e }; });

const fmtY = (y) => (y < 0 ? `${-y} av. J.-C.` : String(y));

for (const l of FRISE_PLUS.split('\n')) { const [y, t, e] = l.split('|'); if (!EVENTS.some((x) => x.t === t)) EVENTS.push({ y: Number(y), t, e }); }

/** 4 événements bien séparés dans le temps (écart minimal qui diminue au fil des frises). */
export function pickFrise(R, round, pool = EVENTS) {
  const gap = [300, 150, 80, 50, 30, 20, 12, 8][Math.min(7, round)];
  // On complète la frise au fur et à mesure ; si c'est impossible, on resserre l'écart (jamais deux fois la même année).
  for (let g = gap; ; g = Math.max(1, Math.floor(g / 2))) {
    for (let t = 0; t < 60; t++) {
      const set = [];
      for (const e of R.shuffle(pool.slice())) {
        if (set.every((x) => Math.abs(x.y - e.y) >= g && (round < 4 || Math.abs(x.y - e.y) < 400))) set.push(e);
        if (set.length === 4) return set;
      }
    }
    if (g === 1) break;
  }
  return R.shuffle(EVENTS.slice()).slice(0, 4);
}

export default {
  async start(ctx) {
    const mode = ctx.mode || 'solo', duo = mode === 'duo';
    const R = mode === 'jour' ? makeRng(daySeed('frise')) : ctx.rng;
    // Anti-répétition : on pioche d'abord dans les dates jamais vues (s'il en reste assez).
    const fd = freshDeck(ctx, R, 'frise', EVENTS);
    const pool = fd.unseen >= 40 ? fd.deck.slice(0, fd.unseen) : EVENTS;
    const frises = Array.from({ length: FRISES }, (_, i) => pickFrise(R, i, pool));
    frises.flat().forEach(fd.mark);
    const area = h('div.center-stage', { style: { gap: '12px' } }); ctx.stage.append(area);
    let keyH = null; ctx.on(window, 'keydown', (e) => keyH?.(e));

    /** Une frise : résout { pts, perfect, secs }. */
    const play = (set, head) => new Promise((resolve) => {
      const picked = [], t0 = performance.now(); let done = false;
      const slots = h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px', width: 'min(92vw,520px)' } });
      const list = h('div', { style: { display: 'grid', gap: '8px', width: 'min(92vw,520px)' } });
      const msg = h('div', { style: { fontWeight: 800, minHeight: '24px' } }, 'Touche du plus ancien au plus récent');
      const render = () => {
        slots.replaceChildren(...[0, 1, 2, 3].map((i) => h('div', { style: { height: '46px', borderRadius: '12px', display: 'grid', placeItems: 'center', fontSize: '24px', background: picked[i] != null ? 'rgba(124,92,255,.35)' : 'rgba(255,255,255,.06)', border: '2px dashed rgba(255,255,255,.15)' } }, picked[i] != null ? set[picked[i]].e : String(i + 1))));
        list.replaceChildren(...set.map((ev, i) => {
          const pos = picked.indexOf(i);
          return h('button.btn', { style: { justifyContent: 'flex-start', textAlign: 'left', gap: '10px', minHeight: '58px', whiteSpace: 'normal', lineHeight: 1.2, padding: '8px 12px', background: pos >= 0 ? 'rgba(124,92,255,.3)' : '' }, onclick: () => tap(i) },
            h('span', { style: { fontSize: '26px' } }, ev.e), h('span', { style: { flex: 1, fontWeight: 700 } }, ev.t), h('b', { style: { minWidth: '20px', color: '#ffd23f' } }, pos >= 0 ? String(pos + 1) : ''));
        }));
      };
      const tap = (i) => {
        if (done) return; const pos = picked.indexOf(i);
        if (pos >= 0) { picked.splice(pos); tone(400, 0.03, { vol: 0.05 }); } else { picked.push(i); tone(500 + picked.length * 80, 0.04, { type: 'triangle', vol: 0.08 }); }
        render(); if (picked.length === 4) check();
      };
      const check = () => {
        done = true; keyH = null; const secs = (performance.now() - t0) / 1000;
        const sorted = set.map((e, i) => i).sort((a, b) => set[a].y - set[b].y);
        const good = picked.filter((k, p) => sorted[p] === k).length, perfect = good === 4;
        const pts = good * 50 + (perfect ? 100 + Math.max(0, Math.round(30 - secs * 2)) : 0);
        perfect ? sfx.win() : good >= 2 ? sfx.ok() : sfx.bad(); vibrate(perfect ? 30 : 10);
        msg.textContent = perfect ? `Parfait ! +${pts} pts` : `${good}/4 bien placés · +${pts} pts`;
        list.replaceChildren(...sorted.map((k, p) => { const ok = picked[p] === k; return h('div', { style: { display: 'flex', alignItems: 'center', gap: '10px', padding: '8px 12px', borderRadius: '14px', background: ok ? 'rgba(61,220,151,.2)' : 'rgba(255,61,90,.18)' } },
          h('b', { style: { minWidth: '92px', color: '#ffd23f', textAlign: 'right' } }, fmtY(set[k].y)), h('span', { style: { fontSize: '22px' } }, set[k].e), h('span', { style: { flex: 1, textAlign: 'left' } }, set[k].t), h('span', ok ? '✅' : '❌')); }));
        area.append(h('button.btn.btn-primary.btn-lg', { onclick: () => resolve({ pts, perfect, secs }) }, 'Suite'));
        keyH = (e) => { if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); resolve({ pts, perfect, secs }); } };
      };
      keyH = (e) => { const k = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Numpad1', 'Numpad2', 'Numpad3', 'Numpad4'].indexOf(e.code); if (k >= 0) tap(k % 4); else if (e.code === 'Backspace') { picked.pop(); render(); } };
      area.replaceChildren(h('div.faint', { style: { fontWeight: 800, letterSpacing: '.08em', fontSize: '13px' } }, head), msg, slots, list, keyHint(h('span', 'Touches 1 à 4 · ⌫ pour annuler')));
      render();
    });

    if (duo) {
      const pts = [0, 0];
      for (let f = 0; f < 5; f++) for (let p = 0; p < 2; p++) {
        ctx.hud({ a: `🔵 ${pts[0]}`, b: `🔴 ${pts[1]}`, f: `📜 ${f + 1}/5` });
        await passTo(area, { name: `Joueur ${p + 1}`, color: p ? '#ff5c7a' : '#4cc9f0', emoji: p ? '🔴' : '🔵' }, 'Même frise pour les deux !', 'Prêt'); if (!ctx.alive) return;
        const r = await play(frises[f], `${p ? '🔴' : '🔵'} JOUEUR ${p + 1} · FRISE ${f + 1}/5`); if (!ctx.alive) return; pts[p] += r.pts;
      }
      return ctx.end({ multi: true, win: true, emoji: '📜', display: `${pts[0]} – ${pts[1]}`, title: pts[0] === pts[1] ? 'Égalité !' : `Joueur ${pts[0] > pts[1] ? 1 : 2} gagne !`, label: '5 frises chacun' });
    }
    let score = 0, perfects = 0, run = 0, bestRun = 0, quick = false;
    for (let f = 0; f < FRISES; f++) {
      ctx.hud({ s: `${score} pts`, f: `📜 ${f + 1}/${FRISES}` });
      const r = await play(frises[f], `FRISE ${f + 1}/${FRISES}`); if (!ctx.alive) return;
      score += r.pts; if (r.perfect) { perfects++; run++; bestRun = Math.max(bestRun, run); if (r.secs < 6) quick = true; } else run = 0;
    }
    ctx.end({ score, display: `${score} pts`, emoji: '📜', board: mode === 'solo' ? null : mode, title: perfects === FRISES ? 'Historien !' : perfects >= 5 ? 'Belle culture' : 'L’histoire, ça se révise', label: `${perfects}/${FRISES} frises parfaites`,
      feats: [perfects === FRISES && 'parfait', quick && 'eclair', bestRun >= 5 && 'cinq'].filter(Boolean) });
  },
};
