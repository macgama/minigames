/** Coquille commune d'un jeu : en-tête, intro, compte à rebours, résultats, progression, défis. */
import { savedParty, stopParty } from './core/party-save.js';
import { setGame, leaveGame, askLeave, closeAsk } from './core/leave.js';
import { decorOf } from './core/decor.js';
import { h, clear, sleep } from './core/dom.js';
import { sfx, vibrate } from './core/sfx.js';
import { confetti, toast } from './core/fx.js';
import { getBest, submitScore } from './core/store.js';
import { achList } from './core/ach-list.js';
import { startTicket, worldLine, worldPanels, worldRecord } from './core/worldboard.js';
import { boardOfMode, recordOfMode, GROUP_ONLY } from './core/world-catalog.js';
import { defiDuJour, noteDefi } from './core/defi-jour.js';
import { share } from './core/share.js';
import { canParty, canPartyNow, trialState, trialLeft, startTrial, TRIAL_MS, OFFERS } from './core/premium.js';
import { makeRng, todayKey } from './core/rng.js';
import { MEDALS, medalFor, nextMedal, bestMedal, recordGame, profile, saveProfile, noteChallengeSent } from './core/progress.js';
import { GAMES } from './games/index.js';
import { icon } from './icons.js';

const fmtOf = (meta) => meta.fmt || ((s) => String(s));
const medalsOf = (meta, board) => (Array.isArray(meta.medals) ? (board ? null : meta.medals) : meta.medals?.[board || 'default'] || null);

/** Rangée de médailles : allumées jusqu'à `got`, avec les seuils. */
export function medalRow(meta, board, got, compact = false) {
  const th = medalsOf(meta, board); if (!th) return null;
  const f = fmtOf(meta);
  return h('div.medal-row', MEDALS.map((m, i) => h('div.medal', { class: i < got ? 'on' : '', style: { '--mc': m.color }, title: `${m.name} : ${f(th[i], board)}` },
    h('span.mi', m.icon), !compact && h('small', f(th[i], board)))));
}

/** Score en cours d'après l'en-tête du jeu, pour le grand écran du Mode Fête : [nombre, texte] ou null. */
const HUD_SCORE = ['pts', 'score', 'total', 's', 'stars', 'n', 'km', 'exits', 'len', 'mass', 'm', 'time'];
export function hudScore(items) {
  for (const k of HUD_SCORE) {
    const txt = items[k]; if (txt == null || /⏱|%| – |\/|:|\ds$|\d s$/.test(txt)) continue;
    if ((k === 'm' || k === 'time') && !/\d m$/.test(txt)) continue;
    const n = /-?\d+(\.\d+)?/.exec(String(txt).replace(/[\s\u202f\u00a0’']/g, '').replace(',', '.'));
    if (n) return [Number(n[0]), String(txt)];
  }
  return null;
}

/**
 * party (Mode Fête, jeu joué sur une manette) : { seed, deal, mode, onEnd(res, lowerIsBetter), onQuit, onLive(n, texte) }.
 * Mode et graine imposés (même partie pour tous), pas de défi ni de « Rejouer » : le jeu démarre tout de suite, les règles ont été lues
 * sur le grand écran, et le score en cours y part au fur et à mesure (en-tête du jeu, ou ctx.live(n, texte) quand il n'y figure pas).
 */
export function mountGame(root, meta, party = null) {
  let cleanups = [];
  let destroyed = false;
  const params = new URLSearchParams(location.hash.split('?')[1] || '');
  const challenge = !party && params.has('v') ? { score: Number(params.get('v')), display: params.get('d') || params.get('v'), name: (params.get('n') || 'Un·e ami·e').slice(0, 16), seed: Number(params.get('s')) || undefined, mode: params.get('m') || undefined, board: params.get('b') || undefined } : null;
  const hudEl = h('div.hud');
  const muteBtn = h('button.btn.btn-icon.btn-ghost', { 'aria-label': 'Couper le son', onclick: () => { sfx.setMuted(!sfx.muted); paintMute(); } });
  const paintMute = () => { muteBtn.innerHTML = icon(sfx.muted ? 'mute' : 'sound'); muteBtn.setAttribute('aria-label', sfx.muted ? 'Activer le son' : 'Couper le son'); };
  window.addEventListener('minigames:son', paintMute);
  paintMute();
  const stage = h('main.stage');
  // essai gratuit du Mode Fête : minuteur visible, la partie s'arrête à la fin des 10 minutes
  const isParty = meta.premium === 'pass';
  const trialChip = h('span.chip.trial-chip', { title: 'Essai gratuit du Mode Fête', style: { display: 'none' } });
  const showChip = (on) => { trialChip.style.display = on ? '' : 'none'; };
  let trialTimer = 0;
  function watchTrial() {
    if (!isParty || trialTimer) return;
    const tick = () => {
      if (canParty() || destroyed) { showChip(false); clearInterval(trialTimer); trialTimer = 0; return; }
      const left = trialLeft();
      showChip(true);
      trialChip.textContent = `Essai ${Math.floor(left / 60000)}:${String(Math.floor(left / 1000) % 60).padStart(2, '0')}`;
      if (left <= 0) { clearInterval(trialTimer); trialTimer = 0; showChip(false); stop(); clear(stage); locked(true); sfx.click?.(); }
    };
    trialTimer = setInterval(tick, 1000); tick();
  }
  const shell = h('div.game-shell', { style: { '--c1': meta.c1, '--c2': meta.c2, '--c1-a': meta.c1 + '40', '--c2-a': meta.c2 + '30' } },
    h('header.game-header',
      party ? h('button.btn.btn-icon.btn-ghost', { 'aria-label': 'Abandonner', html: icon('back'), onclick: () => askLeave({ title: 'Êtes-vous sûr de vouloir abandonner ?', text: 'La course continue pour les autres joueurs.', leave: 'Abandonner' }, () => party.onQuit?.()) }) : h('a.btn.btn-icon.btn-ghost', { href: '#/', 'aria-label': 'Retour à l’accueil', html: icon('back') }),
      h('div.title', h('span.emoji', meta.emoji), h('h1', meta.title)),
      trialChip, hudEl, muteBtn,
      !party && h('button.btn.btn-icon.btn-ghost', { 'aria-label': 'Règles', html: icon('help'), onclick: () => leaveGame(() => { stop(); intro(); }) })),
    stage);
  const decor = decorOf(meta.id);
  if (decor) { shell.classList.add('with-decor'); shell.style.setProperty('--key', decor.key); shell.prepend(decor.el); }
  clear(root).append(shell);
  document.title = `${meta.title} · Minigames`;

  function stop() { cleanups.forEach((f) => { try { f(); } catch (e) { console.error(e); } }); cleanups = []; hudEl.replaceChildren(); clear(stage); if (party) closeAsk(); else setGame(null); }

  function intro() {
    if (isParty && !canParty()) {
      const t = trialState();
      if (t === 'unused') return trialOffer();
      if (t === 'over') return locked(true);
      watchTrial();
    }
    const saved = isParty && savedParty();
    // écran dans un cadre (tout sur un téléphone) : il s'ouvre tout seul, le salon est déjà prêt
    if (isParty && params.has('auto') && canPartyNow() && (!saved || saved.stage === 'lobby')) { start(null); return; }
    if (saved && saved.stage !== 'lobby') return resumeOffer(saved);
    // lien d'invitation à un salon en ligne (#/jeu/<id>?duel=ABCD ou ?salon=ABCD) : mode « En ligne » d'office
    const defi = !party && params.has('defi') && defiDuJour().game.id === meta.id;
    const invited = !party && (params.has('duel') || params.has('salon')) && meta.modes?.some((m) => m.id === 'online');
    let mode = challenge?.mode || (defi ? 'jour' : null) || (invited ? 'online' : meta.modes?.[0]?.id);
    const seg = meta.modes && !challenge && !defi && h('div.seg', { role: 'group', 'aria-label': 'Mode de jeu' }, meta.modes.map((m) => h('button', {
      'aria-pressed': String(m.id === mode), onclick: (e) => { mode = m.id; [...seg.children].forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget))); sfx.click(); paintModeDesc(); },
    }, m.label)));
    const world = h('p.world-line');
    const modeDesc = h('p.faint', { style: { fontSize: '14px', minHeight: '1.2em' } });
    const paintModeDesc = () => { modeDesc.textContent = meta.modes?.find((m) => m.id === mode)?.desc || ''; paintBoards(); };
    // médailles, record personnel et classements du mode choisi
    const mine = h('div.mine'), panels = h('div.boards');
    const paintBoards = () => {
      const board = boardOfMode(meta, mode), f = fmtOf(meta);
      const own = recordOfMode(meta, mode); // undefined : mode à plusieurs, sans record
      const best = own === undefined ? null : getBest(own ? `${meta.id}:${own}` : meta.id), th = medalsOf(meta, own);
      const row = own !== undefined && medalRow(meta, own, best && th ? medalFor({ medals: th, lowerIsBetter: best.low ?? meta.lowerIsBetter }, best.score) : 0);
      mine.replaceChildren(...[row, best && h('p.faint', `Ton record : ${best.display}`)].filter(Boolean));
      worldLine(world, meta, board, (v) => f(v, board));
      worldPanels(panels, meta, mode, f);
    };
    const card = h('div.card.intro-card',
      h('div.tile', meta.emoji), h('h2', meta.title), h('p.muted', meta.tagline),
      h('div.facts', h('span.chip', '⏱ ' + meta.duration), h('span.chip', '👤 ' + meta.players), meta.modes?.some((m) => m.id === 'online') && h('span.chip', '🛰️ En ligne')),
      world,
      challenge && h('div.challenge-banner', h('span', '⚔️'), h('div', h('b', `${challenge.name} te défie !`), h('div', `Score à battre : ${challenge.display}`))),
      defi && h('div.challenge-banner', h('span', '📅'), h('div', h('b', 'Défi du jour'), h('div', 'Ta première partie compte pour le classement.'))),
      invited && h('div.challenge-banner', h('span', '👥'), h('div', h('b', 'Un ami t’invite à jouer !'), h('div', 'Touche « Jouer » pour entrer dans son salon.'))),
      h('ol.rules', meta.rules.map((r, i) => h('li', h('span', i + 1), h('span', r)))),
      seg, meta.modes && modeDesc,
      mine,
      h('button.btn.btn-primary.btn-lg.btn-block', { onclick: () => { if (isParty && !canPartyNow()) { stop(); clear(stage); return intro(); } sfx.unlock(); sfx.go(); start(mode); } }, challenge ? 'Relever le défi' : 'Jouer'),
      panels,
      meta.online && h('p.note', meta.online),
      GROUP_ONLY.has(meta.id) && !isParty && h('p.note', '🎉 Avec un téléphone par joueur : ', h('a', { href: '#/jeu/mode-fete' }, 'choisis ce jeu dans le Mode Fête')));
    paintModeDesc();
    stage.append(h('div.overlay', card));
  }

  /** Mode Fête : la page a été rechargée ou quittée en pleine partie. */
  function resumeOffer(saved) {
    const n = saved.game?.done.length || 0;
    const card = h('div.card.intro-card'); stage.append(h('div.overlay', card));
    const offer = () => card.replaceChildren(h('div.tile', meta.emoji), h('h2', 'Une partie est en cours'),
      h('p', { translate: 'no' }, saved.players.map((p) => `${p.emoji} ${p.name}`).join(' · ')),
      h('p.muted', saved.stage === 'over' ? 'Il ne reste que le podium !' : n ? `${n} épreuve${n > 1 ? 's' : ''} déjà jouée${n > 1 ? 's' : ''}. Les points et les bonus sont gardés.` : 'La partie venait de commencer.'),
      h('button.btn.btn-primary.btn-lg.btn-block', { onclick: () => { sfx.unlock(); sfx.go(); start(null, null, saved); } }, '▶ Reprendre la partie'),
      h('button.btn.btn-ghost', { onclick: sure }, 'Arrêter la partie'));
    const sure = () => card.replaceChildren(h('div.tile', '⚠️'), h('h2', 'Arrêter la partie ?'), h('p.muted', 'Les points et les bonus de cette partie seront perdus. Les joueurs restent dans le salon.'),
      h('button.btn.btn-primary.btn-lg.btn-block', { onclick: offer }, 'Annuler'),
      h('button.btn.btn-danger', { onclick: () => { stopParty(saved); sfx.unlock(); start(null); } }, 'Oui, arrêter la partie'));
    offer();
  }

  function trialOffer() {
    stage.append(h('div.overlay', h('div.card.intro-card',
      h('div.tile', meta.emoji), h('h2', meta.title), h('p.muted', meta.tagline),
      h('ol.rules', meta.rules.map((r, i) => h('li', h('span', i + 1), h('span', r)))),
      h('p', `Essaie-le gratuitement pendant ${TRIAL_MS / 60000} minutes, avec tes invités. Ensuite, le Pass Soirée (${OFFERS.pass.price}, 24 h) ou Premium le débloquent.`),
      h('button.btn.btn-primary.btn-lg.btn-block', { onclick: () => { startTrial(); stop(); clear(stage); intro(); } }, `Essayer gratuitement ${TRIAL_MS / 60000} min`),
      h('a.btn.btn-block', { href: '#/premium' }, `Pass Soirée · ${OFFERS.pass.price}`))));
  }

  function locked(trialOver = false) {
    stage.append(h('div.overlay', h('div.card',
      h('div.tile', trialOver ? '⏱️' : '🔒'), h('h2', trialOver ? 'Fin de l’essai gratuit' : 'Pass Soirée requis'),
      h('p.muted', trialOver
        ? `Ces ${TRIAL_MS / 60000} minutes vous ont plu ? Le Pass Soirée (${OFFERS.pass.price}) débloque le Mode Fête pendant 24 h, pour toi et tous tes invités. Premium l’inclut à vie.`
        : 'Le Mode Fête transforme les téléphones de tes invités en manettes. Il se débloque avec le Pass Soirée (paiement unique, 24 h) ou Premium.'),
      h('a.btn.btn-primary.btn-lg.btn-block', { href: '#/premium' }, 'Voir les offres'),
      h('a.btn.btn-block', { href: '#/' }, 'Retour aux jeux'))));
  }

  function start(mode, seed, resume = null) {
    stop();
    const fixed = seed ?? challenge?.seed;
    const ctx = makeCtx(mode, fixed ?? ((Math.random() * 2 ** 31) | 0));
    ctx.resume = resume; // Mode Fête : partie à reprendre
    ctx.fresh = fixed == null; // tirage libre : l'anti-répétition peut jouer
    ctx.deal = party?.deal || null; // Mode Fête : mêmes questions pour tous, sans redite d'une partie à l'autre
    if (!party) startTicket(meta);
    if (!party) setGame({ net: () => isParty || !!ctx.net, text: isParty ? 'La partie est gardée sur cet appareil : vous pourrez la reprendre.' : '' });
    meta.load().then((mod) => { if (!destroyed && ctx.alive) mod.default.start(ctx); }).catch((e) => { console.error(e); toast('Impossible de charger le jeu'); });
  }

  function makeCtx(mode, seed) {
    let ownLive = false; const shown = {}, day = todayKey(), replay = challenge != null && seed === challenge.seed; // Mode Fête : ce qu'affiche l'en-tête, pour en tirer le score en cours
    const ctx = {
      meta, mode, stage, alive: true, seed, rng: makeRng(seed), challenge, party: !!party,
      /** Mode Fête : score en cours (plus grand = mieux), affiché sur le grand écran. */
      live(n, text = null) { if (party && ctx.alive) { ownLive = true; party.onLive?.(n, text); } },
      level: profile().lvl,
      onCleanup: (f) => cleanups.push(f),
      timeout(fn, ms) { const id = setTimeout(() => ctx.alive && fn(), ms); cleanups.push(() => clearTimeout(id)); return id; },
      interval(fn, ms) { const id = setInterval(() => ctx.alive && fn(), ms); cleanups.push(() => clearInterval(id)); return id; },
      on(target, type, fn, opts) { target.addEventListener(type, fn, opts); cleanups.push(() => target.removeEventListener(type, fn, opts)); },
      wait: (ms) => new Promise((r) => ctx.timeout(r, ms)),
      hud(items) {
        for (const [k, v] of Object.entries(items)) {
          let c = hudEl.querySelector(`[data-k="${k}"]`);
          if (v == null) { c?.remove(); continue; }
          if (!c) { c = h('span.chip', { 'data-k': k }); hudEl.append(c); }
          if (c.textContent !== String(v)) c.textContent = v;
        }
        if (party && !ownLive) { Object.assign(shown, items); const s = hudScore(shown); if (s) party.onLive?.(...s); }
      },
      overlay(...kids) { const o = h('div.overlay', h('div.card', ...kids)); stage.append(o); return o; },
      /** Petit texte qui jaillit (ex. « +50 », « COMBO ×3 ») à une position de la scène. */
      pop(text, x, y, color = '#fff', size = 28) {
        const el = h('div.pop-text', { style: { left: x + 'px', top: y + 'px', color, fontSize: size + 'px' } }, text);
        stage.append(el); setTimeout(() => el.remove(), 900);
      },
      flash(color = 'rgba(255,255,255,.35)') { const el = h('div.flash', { style: { background: color } }); stage.append(el); setTimeout(() => el.remove(), 350); },
      shake(px = 8) { stage.animate([{ transform: 'translate(0,0)' }, { transform: `translate(${-px}px,${px / 2}px)` }, { transform: `translate(${px}px,${-px / 2}px)` }, { transform: 'translate(0,0)' }], { duration: 260 }); },
      async countdown(n = 3) {
        const el = h('div.center-stage', { style: { zIndex: 15, pointerEvents: 'none' } }); stage.append(el);
        for (let i = n; i > 0; i--) { if (!ctx.alive) return; el.replaceChildren(h('div.countdown', i)); sfx.count(); await sleep(650); }
        if (ctx.alive) { el.replaceChildren(h('div.countdown.grad-text', 'GO')); sfx.go(); vibrate(30); }
        await sleep(350); el.remove();
      },
      /**
       * Fin de partie.
       * res : { score, display, title, label, emoji, win, lowerIsBetter, board, feats: [], multi, extra, share, record:false }
       */
      end(res) {
        if (!ctx.alive) return; ctx.alive = false;
        if (party) { stop(); partyDone(res); return; }
        const board = res.board || null;
        const key = board ? `${meta.id}:${board}` : meta.id;
        const lower = res.lowerIsBetter ?? meta.lowerIsBetter;
        const rec = res.score != null && res.record !== false ? submitScore(key, res.score, res.display ?? String(res.score), lower, replay) : null;
        const beat = challenge && res.score != null && (challenge.board || null) === board && (lower ? res.score < challenge.score : res.score > challenge.score);
        const prog = recordGame({ ...meta, medals: medalsOf(meta, board), lowerIsBetter: lower }, { score: res.score, multi: res.multi, feats: res.feats, isRecord: rec?.isRecord, beatChallenge: beat, online: res.online, feteUid: res.feteUid }, GAMES);
        const defi = noteDefi(meta, board, day, res);
        stop();
        results({ ...res, defi }, rec, mode, seed, prog, beat, board, key, lower, day, replay);
      },
      restart: (resume = null) => start(mode, party?.seed, resume),
    };
    cleanups.push(() => { ctx.alive = false; });
    return ctx;
  }

  function partyDone(res) {
    party.onEnd(res, !!(res.lowerIsBetter ?? meta.lowerIsBetter));
    sfx.win(); vibrate([20, 40, 20]);
    stage.append(h('div.overlay', h('div.card.results',
      h('div.tile', res.emoji || meta.emoji), res.title && h('h2', res.title),
      res.display != null && h('div.score-big.grad-text', res.display), res.label && h('p.score-label', res.label),
      h('p.muted', '📺 Score envoyé ! Regarde le grand écran.'))));
  }

  function results(res, rec, mode, seed, prog, beat, board, key, lower, day, replay) {
    const best = getBest(key);
    const celebrate = res.win ?? (rec?.isRecord || prog.newMedal > 0);
    if (celebrate) { confetti(); sfx.win(); vibrate([20, 40, 20]); } else if (res.win === false) sfx.lose();
    const th = medalsOf(meta, board);
    const got = res.score != null ? medalFor({ medals: th, lowerIsBetter: lower }, res.score) : 0;
    const nxt = res.score != null && th ? nextMedal({ medals: th, lowerIsBetter: lower }, res.score) : null;
    const f = fmtOf(meta);
    const xpBar = h('div.bar.xp-bar', h('i', { style: { width: (prog.before.pct * 100) + '%' } }));
    requestAnimationFrame(() => setTimeout(() => { xpBar.firstChild.style.transition = 'width 1s cubic-bezier(.2,.8,.2,1)'; xpBar.firstChild.style.width = (prog.levelUp ? 100 : prog.after.pct * 100) + '%'; }, 200));

    // Défi : lien vers la même partie (même graine) avec le score à battre
    const canChallenge = res.score != null && res.challenge !== false;
    const nameInput = h('input.input', { placeholder: 'Ton pseudo', maxLength: 16, value: profile().name, style: { height: '40px', fontSize: '15px', flex: 1, minWidth: 0 }, 'aria-label': 'Ton pseudo pour les défis' });
    const sendChallenge = () => {
      const name = nameInput.value.trim(); if (name) saveProfile({ name });
      const q = new URLSearchParams({ s: seed, v: res.score, d: res.display ?? res.score, n: name || 'Un·e ami·e' });
      if (mode) q.set('m', mode); if (board) q.set('b', board);
      const url = `https://minigames.manigames.online/#/jeu/${meta.id}?${q}`;
      const r = noteChallengeSent(GAMES); if (r.xp) toast(`Quête accomplie : +${r.xp} XP`);
      share(`${meta.emoji} ${meta.title} : ${res.display}. ${res.shareTail || 'Même partie pour toi. Tu me bats ?'}\n${url}`);
    };

    const card = h('div.card.results',
      h('div.tile', res.emoji || meta.emoji),
      res.title && h('h2', res.title),
      res.display != null && h('div.score-big.grad-text', res.display),
      res.label && h('p.score-label', res.label),
      rec?.isRecord && h('p.new-record', '★ Nouveau record ★'),
      challenge && res.score != null && h('div.challenge-banner', { class: beat ? 'won' : 'lost' }, h('span', beat ? '🏆' : '😤'), h('div', h('b', beat ? `Défi relevé ! Tu bats ${challenge.name}` : `${challenge.name} reste devant`), h('div', `Son score : ${challenge.display}`))),
      th && h('div.medal-block',
        medalRow(meta, board, got),
        nxt ? h('p.next-medal', `Encore ${(meta.fmtGap || f)(Math.abs(nxt.delta), board)} pour ${nxt.medal.icon} ${nxt.medal.name}`) : got === 4 ? h('p.next-medal', 'Platine ! Le sommet est atteint 💎') : null),
      best && res.score != null && h('div.best-line', h('span.chip', `Record : ${best.display}`), h('span.chip', `Parties : ${rec?.plays ?? '-'}`)),
      res.extra,
      !res.multi && res.score != null && res.record !== false && worldRecord(meta, board, { score: res.score, best, lower, fmt: (v) => f(v, board), day, replay }),
      res.defi && h('a.btn.btn-block', { href: '#/defi' }, '📅 Voir le classement du défi'),
      h('div.xp-block',
        h('div.xp-head', h('b', `+${prog.xp} XP`), h('span.faint', prog.levelUp ? `Niveau ${prog.levelUp.to} atteint !` : `Niveau ${prog.after.lvl} · ${prog.after.title}`)),
        xpBar,
        h('div.xp-lines', prog.lines.slice(0, 4).map(([t, x]) => h('span', t, ` +${x}`)))),
      prog.levelUp && h('div.levelup.anim-pop', `⬆️ Niveau ${prog.levelUp.to} !`, prog.levelUp.avatars.length ? ` Nouvel avatar : ${prog.levelUp.avatars.join(' ')}` : ''),
      achList(prog.achievements),
      prog.quests.length > 0 && h('p.quest-done', `📜 Quête du jour accomplie ×${prog.quests.length}`),
      canChallenge && h('div.challenge-send', nameInput, h('button.btn', { onclick: sendChallenge, html: '⚔️ Défier un ami' })),
      h('div.btn-row',
        h('button.btn.btn-primary.btn-lg', { onclick: () => start(mode) }, 'Rejouer'),
        challenge && res.score != null && !beat && h('button.btn.btn-lg', { onclick: () => start(mode, challenge.seed) }, 'Retenter le défi')),
      h('a.btn.btn-ghost', { href: '#/' }, 'Autres jeux'));
    if (prog.levelUp) setTimeout(() => { sfx.win(); confetti({ count: 80 }); }, 700);
    stage.append(h('div.overlay', card));
  }

  if (party) { sfx.unlock(); start(party.mode, party.seed); } else intro();
  return () => { destroyed = true; window.removeEventListener('minigames:son', paintMute); clearInterval(trialTimer); stop(); };
}
