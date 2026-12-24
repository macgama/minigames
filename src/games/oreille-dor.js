import { AIRS } from '../data/airs.js';
import { BRUITS, pickDecoys } from '../data/bruits.js';
import { tuneSound, noiseSound, playSound, stopSound } from '../core/synth.js';
import { pickFresh } from '../core/fresh.js';
import { h } from '../core/dom.js';
import { sfx, vibrate } from '../core/sfx.js';

const QN = 10, TIME = 15;

export default {
  start(ctx) {
    const mode = ctx.mode || 'mix', R = ctx.rng;
    const airs = () => pickFresh(ctx, R, 'airs', AIRS, mode === 'airs' ? QN : QN / 2).map((a) => ({ air: a, name: a[0] }));
    const bruits = () => pickFresh(ctx, R, 'bruits', BRUITS, mode === 'bruits' ? QN : QN / 2).map((b) => ({ bruit: b, name: b[0] }));
    const qs = R.shuffle([...(mode === 'bruits' ? [] : airs()), ...(mode === 'airs' ? [] : bruits())]);
    let i = 0, score = 0, lives = 3, streak = 0, good = 0, fast = 0, replays = 0, t0 = 0, cur = null, locked = true, next = null;
    ctx.onCleanup(stopSound);
    const head = h('div.faint', { style: { fontSize: '12px', fontWeight: 700, letterSpacing: '.1em' } });
    const kind = h('div.chip');
    const disc = h('div', { style: { fontSize: 'clamp(56px,16vw,88px)', lineHeight: 1.25, textAlign: 'center' } });
    const timer = h('div.bar', { style: { width: 'min(86vw,420px)' } }, h('i', { style: { width: '100%' } }));
    const answers = h('div', { style: { display: 'grid', gap: '8px', width: 'min(92vw,460px)' } });
    const msg = h('div', { style: { minHeight: '46px', fontWeight: 800, fontSize: '18px', textAlign: 'center' } });
    const again = h('button.btn', { onclick: () => { if (sfx.muted) sfx.setMuted(false); if (!locked) { replays++; listen(); } } }, '🔁 Réécouter');
    ctx.stage.append(h('div.center-stage', { style: { gap: '12px' } }, head, kind, disc, timer, answers, msg, again));
    const pulse = disc.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }], { duration: 700, iterations: Infinity });
    const hud = () => ctx.hud({ pts: `${score} pts`, lives: '❤️'.repeat(lives) + '🖤'.repeat(3 - lives), streak: streak >= 2 ? `🔥 ×${(1 + Math.min(streak, 5) * 0.1).toFixed(1).replace('.', ',')}` : null });
    const prepare = (q) => (q ? (q.air ? tuneSound(q.air, TIME - 2) : noiseSound(q.bruit)) : null);
    const quiet = (txt) => { msg.textContent = txt; msg.style.color = ''; };
    async function listen() {
      const q = cur; pulse.play();
      const heard = await playSound(q.sound);
      if (q !== cur || locked) return;
      if (sfx.muted) quiet('🔇 Le son est coupé : touche « Réécouter » pour l’activer.');
      else if (!heard) quiet('🔈 Touche « Réécouter » pour lancer le son.');
      else quiet('');
    }
    const ask = async () => {
      if (i >= QN || lives <= 0) return finish();
      const q = qs[i], sound = next || prepare(q);
      const wrong = q.air ? R.shuffle(AIRS.filter((a) => a[2] === q.air[2] && a !== q.air)).slice(0, 3) : pickDecoys(q.bruit, (l) => R.shuffle(l));
      const opts = R.shuffle([q.name, ...wrong.map((x) => x[0])]);
      await sound; if (!ctx.alive) return;
      cur = { ...q, sound, btns: [] }; locked = false;
      next = prepare(qs[i + 1]);
      head.textContent = `SON ${i + 1}/${QN}`; kind.textContent = q.air ? '🎵 Quel est cet air ?' : '👂 Quel est ce bruit ?'; disc.textContent = q.air ? '🎵' : '👂';
      cur.btns = opts.map((o) => { const b = h('button.btn', { style: { minHeight: '52px', fontWeight: 700, fontSize: '16px', whiteSpace: 'normal', lineHeight: 1.2, padding: '6px 18px' }, onclick: () => pick(o) }, o); b.answer = o; return b; });
      answers.replaceChildren(...cur.btns); again.disabled = false; hud();
      t0 = performance.now(); listen();
    };
    const pick = (o) => {
      if (locked || !cur) return; locked = true; again.disabled = true;
      const sec = (performance.now() - t0) / 1000, ok = o === cur.name;
      cur.btns.forEach((b) => { b.style.pointerEvents = 'none'; if (b.answer === cur.name) b.style.background = 'var(--ok)'; else if (b.answer === o) b.style.background = 'var(--bad)'; else b.style.opacity = 0.45; });
      if (cur.bruit) disc.textContent = cur.bruit[1];
      if (ok) {
        streak++; good++; if (sec < 4) fast++;
        const speed = Math.max(0, Math.round(((TIME - sec) / TIME) * 60)), mult = 1 + Math.min(streak, 5) * 0.1;
        const pts = Math.round((100 + speed) * mult); score += pts;
        msg.replaceChildren(h('div', sec < 4 ? `⚡ Éclair ! +${pts}` : `Bien vu ! +${pts}`)); msg.style.color = 'var(--ok)';
        sfx.ok(); vibrate(10); if (streak >= 3) ctx.flash('rgba(61,220,151,.18)');
      } else {
        streak = 0; lives--; msg.replaceChildren(h('div', o ? 'Raté…' : '⏰ Trop tard !')); msg.style.color = 'var(--bad)';
        sfx.bad(); vibrate([30, 30, 30]); ctx.shake(5);
      }
      if (cur.air) msg.append(h('div', { style: { fontSize: '14px', fontWeight: 600, color: 'var(--text)' } }, cur.air[1]));
      hud(); i++; ctx.timeout(() => { stopSound(); ask(); }, ok ? 1800 : 2600);
    };
    ctx.interval(() => {
      if (!cur || locked) return;
      const k = 1 - (performance.now() - t0) / 1000 / TIME; timer.firstChild.style.width = Math.max(0, k * 100) + '%';
      timer.firstChild.style.background = k < 0.3 ? 'var(--bad)' : '';
      if (k <= 0) pick(null);
    }, 50);
    const finish = () => {
      cur = null; stopSound();
      ctx.end({
        score, display: `${score} pts`, emoji: '👂', board: mode === 'mix' ? null : mode,
        title: good === QN ? 'Oreille absolue' : score >= 1000 ? 'Oreille d’or' : score >= 500 ? 'Fine oreille' : 'Tends encore l’oreille',
        label: `${good}/${QN} sons trouvés · ${fast} éclair${fast > 1 ? 's' : ''}`,
        feats: [good === QN && 'parfait', fast >= 5 && 'eclair', !replays && score >= 1000 && 'uneFois'].filter(Boolean),
      });
    };
    next = prepare(qs[0]);
    head.textContent = '🔊 Monte le son !';
    ctx.countdown().then(() => ctx.alive && ask());
  },
};
