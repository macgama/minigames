import { h } from '../core/dom.js';
import { sfx, vibrate, tone } from '../core/sfx.js';
import { makeRng } from '../core/rng.js';
import { daySeed, passTo } from './kit.js';
import { L, local, t } from '../core/i18n.js';

const WORDS_FR = {
  'Animal': ['ELEPHANT', 'CROCODILE', 'PAPILLON', 'KANGOUROU', 'PINGOUIN', 'ECUREUIL', 'HIPPOPOTAME', 'TORTUE', 'CHAMEAU', 'FLAMANT', 'DROMADAIRE', 'GRENOUILLE', 'MOUSTIQUE', 'RHINOCEROS'],
  'Objet de la maison': ['ASPIRATEUR', 'FRIGO', 'CANAPE', 'OREILLER', 'TELEVISION', 'LAMPADAIRE', 'ARMOIRE', 'BAIGNOIRE', 'RIDEAU', 'TABOURET', 'ETAGERE', 'MICROONDES', 'COUVERTURE', 'PLACARD'],
  'Métier': ['BOULANGER', 'POMPIER', 'DENTISTE', 'JARDINIER', 'ASTRONAUTE', 'PLOMBIER', 'FACTEUR', 'PILOTE', 'INFIRMIER', 'CUISINIER', 'MENUISIER', 'VETERINAIRE', 'ARCHITECTE', 'COIFFEUR'],
  'Nourriture': ['CHOCOLAT', 'SPAGHETTI', 'CROISSANT', 'FROMAGE', 'RACLETTE', 'SANDWICH', 'OMELETTE', 'BROCOLI', 'CONFITURE', 'YAOURT', 'POPCORN', 'TARTIFLETTE', 'MERINGUE', 'CORNICHON'],
  'Pays': ['SUISSE', 'JAPON', 'BRESIL', 'CANADA', 'NORVEGE', 'AUSTRALIE', 'MEXIQUE', 'EGYPTE', 'PORTUGAL', 'ISLANDE', 'ARGENTINE', 'MAROC', 'FINLANDE', 'INDONESIE'],
  'Sport': ['BADMINTON', 'ESCALADE', 'PLONGEON', 'MARATHON', 'TRAMPOLINE', 'SNOWBOARD', 'EQUITATION', 'BASKETBALL', 'GYMNASTIQUE', 'PATINAGE', 'PARAPENTE', 'KAYAK', 'TRIATHLON', 'BOBSLEIGH'],
  'Instrument': ['ACCORDEON', 'SAXOPHONE', 'VIOLONCELLE', 'CLARINETTE', 'HARMONICA', 'BATTERIE', 'TROMBONE', 'UKULELE', 'XYLOPHONE', 'CORNEMUSE', 'TAMBOURIN', 'MANDOLINE', 'CONTREBASSE', 'GUITARE'],
  'Nature': ['VOLCAN', 'CASCADE', 'GLACIER', 'PRAIRIE', 'TOURBILLON', 'AVALANCHE', 'MONTAGNE', 'ARCHIPEL', 'DESERT', 'FORET', 'MARECAGE', 'FALAISE', 'COLLINE', 'RIVIERE'],
};
const WORDS_EN = {
  'Animal': ['ELEPHANT', 'CROCODILE', 'BUTTERFLY', 'KANGAROO', 'PENGUIN', 'SQUIRREL', 'HIPPOPOTAMUS', 'TORTOISE', 'CAMEL', 'FLAMINGO', 'DROMEDARY', 'FROG', 'MOSQUITO', 'RHINOCEROS'],
  'Household object': ['VACUUM', 'FRIDGE', 'SOFA', 'PILLOW', 'TELEVISION', 'LAMPSHADE', 'WARDROBE', 'BATHTUB', 'CURTAIN', 'STOOL', 'BOOKSHELF', 'MICROWAVE', 'BLANKET', 'CUPBOARD'],
  'Job': ['BAKER', 'FIREFIGHTER', 'DENTIST', 'GARDENER', 'ASTRONAUT', 'PLUMBER', 'POSTMAN', 'PILOT', 'NURSE', 'CHEF', 'CARPENTER', 'VETERINARIAN', 'ARCHITECT', 'HAIRDRESSER'],
  'Food': ['CHOCOLATE', 'SPAGHETTI', 'CROISSANT', 'CHEESE', 'RACLETTE', 'SANDWICH', 'OMELETTE', 'BROCCOLI', 'JAM', 'YOGURT', 'POPCORN', 'PANCAKE', 'MERINGUE', 'PICKLE'],
  'Country': ['SWITZERLAND', 'JAPAN', 'BRAZIL', 'CANADA', 'NORWAY', 'AUSTRALIA', 'MEXICO', 'EGYPT', 'PORTUGAL', 'ICELAND', 'ARGENTINA', 'MOROCCO', 'FINLAND', 'INDONESIA'],
  'Sport': ['BADMINTON', 'CLIMBING', 'DIVING', 'MARATHON', 'TRAMPOLINE', 'SNOWBOARD', 'HORSERIDING', 'BASKETBALL', 'GYMNASTICS', 'SKATING', 'PARAGLIDING', 'KAYAK', 'TRIATHLON', 'BOBSLEIGH'],
  'Instrument': ['ACCORDION', 'SAXOPHONE', 'CELLO', 'CLARINET', 'HARMONICA', 'DRUMS', 'TROMBONE', 'UKULELE', 'XYLOPHONE', 'BAGPIPES', 'TAMBOURINE', 'MANDOLIN', 'DOUBLEBASS', 'GUITAR'],
  'Nature': ['VOLCANO', 'WATERFALL', 'GLACIER', 'MEADOW', 'WHIRLPOOL', 'AVALANCHE', 'MOUNTAIN', 'ARCHIPELAGO', 'DESERT', 'FOREST', 'SWAMP', 'CLIFF', 'HILL', 'RIVER'],
};
const WORDS = local('cache', L({ fr: WORDS_FR, en: WORDS_EN }));
const ROWS = L({ fr: ['AZERTYUIOP', 'QSDFGHJKLM', 'WXCVBN'], en: ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'], de: ['QWERTZUIOP', 'ASDFGHJKL', 'YXCVBNM'], it: ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'], es: ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'] });
const VOWELS = new Set('AEIOUY');
const MAXERR = 6;
const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z]/g, '');

export default {
  async start(ctx) {
    const mode = ctx.mode || 'solo', duo = mode === 'duo';
    const R = mode === 'jour' ? makeRng(daySeed('mot-cache')) : ctx.rng;
    const solo = R.shuffle(Object.keys(WORDS)).slice(0, 5).map((th) => ({ th, w: R.pick(WORDS[th]) }));
    let wi = 0, word, theme, guessed, errors, total = 0, found = 0, perfect = false, noVowel = false, vowelUsed = false, busy = false, duoRes = [];
    const wrap = h('div.center-stage', { style: { gap: '14px' } });
    ctx.stage.append(wrap);
    const candle = h('div', { style: { position: 'relative', width: '60px', height: '150px', flexShrink: 0 } });
    const themeEl = h('div.faint', { style: { fontWeight: 800, letterSpacing: '.06em', fontSize: '14px' } });
    const slots = h('div', { style: { display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '6px', maxWidth: '94vw' } });
    const msg = h('div', { style: { minHeight: '22px', fontWeight: 800 } });
    const kb = h('div', { style: { display: 'grid', gap: '6px', width: 'min(96vw, 560px)' } });
    const paintCandle = () => {
      const left = MAXERR - errors, hgt = 30 + left * 13;
      candle.replaceChildren(
        h('div', { style: { position: 'absolute', bottom: 0, left: '15px', width: '30px', height: hgt + 'px', background: 'linear-gradient(90deg,#f5e6c8,#fff8e8,#e8d2a8)', borderRadius: '6px 6px 4px 4px', transition: 'height .3s' } }),
        h('div', { style: { position: 'absolute', bottom: hgt + 'px', left: '29px', width: '2px', height: '10px', background: '#333' } }),
        left > 0 ? h('div', { style: { position: 'absolute', bottom: hgt + 8 + 'px', left: '21px', width: '18px', height: '26px', borderRadius: '50% 50% 50% 50% / 60% 60% 40% 40%', background: 'radial-gradient(circle at 50% 70%, #fff6a0, #ffb547 55%, rgba(255,90,30,.2) 75%)', animation: 'none', filter: 'blur(.3px)' } }) : '');
    };
    const paint = () => {
      themeEl.textContent = duo ? 'MOT SECRET' : `THÈME : ${t(theme).toUpperCase()} · MOT ${wi + 1}/5`;
      slots.replaceChildren(...[...word].map((ch) => h('div', { style: { width: 'clamp(22px,7vw,40px)', height: 'clamp(32px,9vw,52px)', borderBottom: '3px solid rgba(255,255,255,.6)', display: 'grid', placeItems: 'center', fontSize: 'clamp(20px,6vw,32px)', fontWeight: 900, color: guessed.has(ch) ? '#fff' : busy ? '#ff5c7a' : 'transparent' } }, ch)));
      kb.replaceChildren(...ROWS.map((row) => h('div', { style: { display: 'flex', gap: '5px', justifyContent: 'center' } }, [...row].map((ch) => {
        const used = guessed.has(ch), good = used && word.includes(ch);
        return h('button.btn', { disabled: used || busy, style: { flex: '1', maxWidth: '50px', minWidth: 0, height: '46px', padding: 0, fontWeight: 900, fontSize: '17px', background: good ? 'rgba(61,220,151,.35)' : used ? 'rgba(255,61,90,.18)' : '', opacity: used && !good ? 0.5 : 1 }, onclick: () => guess(ch) }, ch);
      }))));
      paintCandle();
      ctx.hud({ pts: duo ? null : `${total} pts`, err: `🕯️ ${MAXERR - errors}` });
    };
    const guess = (ch) => {
      if (busy || guessed.has(ch)) return; guessed.add(ch); if (VOWELS.has(ch)) vowelUsed = true;
      if (word.includes(ch)) { tone(660 + [...word].filter((c) => c === ch).length * 80, 0.08, { type: 'triangle', vol: 0.14 }); vibrate(6); }
      else { errors++; sfx.bad(); vibrate(25); ctx.shake(3); }
      const win = [...word].every((c) => guessed.has(c)), lose = errors >= MAXERR;
      if (win || lose) { busy = true; paint(); return done(win); }
      paint();
    };
    const done = (win) => {
      if (win) { sfx.win(); msg.textContent = errors === 0 ? 'Sans faute ! 🎯' : 'Trouvé !'; if (errors === 0) perfect = true; if (!vowelUsed) noVowel = true; }
      else { sfx.lose(); msg.textContent = `La bougie s’est éteinte… c’était ${word}`; }
      if (duo) { duoRes.push({ win, errors }); return ctx.timeout(nextDuo, 2200); }
      if (win) { found++; const pts = 100 + (MAXERR - errors) * 20 + word.length * 5; total += pts; msg.textContent += ` +${pts} pts`; }
      ctx.timeout(() => { wi++; if (wi >= solo.length) finish(); else loadSolo(); }, 2000);
    };
    const setWord = (w) => { word = w; guessed = new Set(); errors = 0; busy = false; vowelUsed = false; msg.textContent = ''; };
    const loadSolo = () => { theme = solo[wi].th; setWord(solo[wi].w); paint(); };
    const players = [{ name: 'Joueur 1', emoji: '🦊', color: '#4cc9f0' }, { name: 'Joueur 2', emoji: '🐼', color: '#ff5c7a' }];
    const askWord = (setter) => new Promise((res) => {
      const inp = h('input.input', { maxLength: 14, placeholder: 'Ton mot secret', autocomplete: 'off', style: { textTransform: 'uppercase', textAlign: 'center', fontSize: '22px' } });
      const err = h('p.faint', '4 à 14 lettres, sans espace.');
      const go = () => { const w = norm(inp.value); if (w.length < 4) { err.textContent = 'Au moins 4 lettres !'; return; } res(w); };
      wrap.replaceChildren(h('div.card', { style: { textAlign: 'center', display: 'grid', gap: '12px' } }, h('h2', `${setter.emoji} ${setter.name}, écris un mot`), h('p.muted', 'L’autre ne regarde pas 👀'), inp, err, h('button.btn.btn-primary.btn-lg', { onclick: go }, 'Valider')));
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); e.stopPropagation(); }); setTimeout(() => inp.focus(), 50);
    });
    const layout = () => wrap.replaceChildren(themeEl, candle, slots, msg, kb);
    const nextDuo = async () => {
      const k = duoRes.length; if (k >= 2) return finishDuo();
      const setter = players[k], guesser = players[1 - k];
      const w = await askWord(setter); if (!ctx.alive) return;
      await passTo(wrap, guesser, 'À toi de deviner !', 'Je devine'); if (!ctx.alive) return;
      layout(); setWord(w); paint();
    };
    const finishDuo = () => {
      const [a, b] = duoRes; // a : mot du J1 deviné par J2
      const s2 = a.win ? MAXERR - a.errors + 1 : 0, s1 = b.win ? MAXERR - b.errors + 1 : 0;
      ctx.end({ multi: true, win: true, emoji: '🕵️', display: `${s1} – ${s2}`, title: s1 === s2 ? 'Égalité !' : `${s1 > s2 ? players[0].emoji + ' Joueur 1' : players[1].emoji + ' Joueur 2'} gagne !`, label: 'Points = bougies restantes' });
    };
    const finish = () => ctx.end({ score: total, display: `${total} pts`, emoji: '🕵️', board: mode === 'jour' ? 'jour' : null, title: found === 5 ? 'Détective de génie' : found >= 3 ? 'Bonne enquête' : 'Les mots ont filé', label: `${found}/5 mots trouvés`,
      feats: [perfect && 'parfait', found === 5 && 'cinq', noVowel && 'voyelles'].filter(Boolean) });
    ctx.on(window, 'keydown', (e) => { if (/^Key[A-Z]$/.test(e.code) && word && !busy && kb.isConnected) guess(e.key.length === 1 ? norm(e.key) || e.code.slice(3) : e.code.slice(3)); });
    if (duo) nextDuo(); else { layout(); loadSolo(); }
  },
};
