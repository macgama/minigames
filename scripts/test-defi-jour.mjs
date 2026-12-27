// Défi du jour : chaque jeu du tour a un mode « jour » classé, aucun ne revient avant la fin du tour,
// et les récompenses tombent aux bons joueurs, une seule fois. Usage : node scripts/test-defi-jour.mjs
import assert from 'node:assert/strict';
const mem = new Map();
const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k), key: (i) => [...mem.keys()][i], get length() { return mem.size; } };
Object.assign(globalThis, { localStorage: storage, sessionStorage: storage, location: { search: '', hash: '' }, window: globalThis });
Object.defineProperty(globalThis, 'navigator', { value: { onLine: true, language: 'fr' }, configurable: true });
const boards = {}; let down = false;
globalThis.fetch = async (url) => { if (down) throw new Error('hors ligne'); const id = /board\/([^?]+)/.exec(url)[1]; return { ok: true, json: async () => boards[id] || { total: 0, top: [], me: null } }; };

const D = await import('../src/core/defi-jour.js');
const { GAMES } = await import('../src/games/index.js');
const { worldOf } = await import('../src/core/world-catalog.js');
const { profile } = await import('../src/core/progress.js');

assert.equal(new Set(D.ROTATION).size, D.ROTATION.length, 'jeu en double');
const daily = GAMES.filter((g) => worldOf(g)?.daily).map((g) => g.id);
assert.deepEqual([...D.ROTATION].sort(), [...daily].sort(), 'le tour doit contenir tous les jeux qui ont un classement du jour');
for (const id of D.ROTATION) assert.ok(GAMES.find((g) => g.id === id).modes.some((m) => m.id === 'jour'), id);
const seq = Array.from({ length: 400 }, (_, i) => D.defiGame(new Date(2026, 11, 27 + i)).id);
seq.forEach((id, i) => assert.ok(!seq.slice(Math.max(0, i - D.ROTATION.length + 1), i).includes(id), `${id} revient trop tôt`));

const at = (i) => new Date(2026, 11, 1 + i), key = (i) => `2026-12-${String(1 + i).padStart(2, '0')}`;
const realNow = Date.now; Date.now = () => Date.UTC(2026, 11, 5, 12);
const play = (i, me) => { const g = D.defiGame(at(i)); assert.ok(D.noteDefi(g, 'jour', key(i), { score: 10, display: '10 pts' })); boards[D.defiBoard(g, key(i))] = { total: 9, top: [], me }; };
play(0, { rank: 1, value: 10 }); play(1, { rank: 4, value: 10 }); play(2, { rank: 3, value: 10 }); play(4, { rank: 1, value: 10 });
{ const g = D.defiGame(at(6)), r = (score) => D.noteDefi(g, 'jour', key(6), { score, display: String(score) }); r(0); r(5); r(9); assert.equal(JSON.parse(mem.get('mg:defi')).played[key(6)].score, 5, 'la première partie classée compte'); }
assert.equal(D.noteDefi(D.defiGame(at(0)), 'jour', key(1), { score: 1 }), false, 'un autre jeu du jour n’est pas le défi');
assert.equal(D.noteDefi(D.defiGame(at(1)), null, key(1), { score: 1 }), false, 'un autre mode n’est pas le défi');
const xp = profile().xp;
down = true; assert.equal((await D.claimDefi()).length, 0); down = false;
const got = await D.claimDefi();
assert.deepEqual(got.map((x) => x.rank), [1, 3]);
assert.equal(profile().xp - xp, 210);
assert.deepEqual(D.trophies().counts, [1, 0, 1]);
assert.equal(D.crown(), 1);
assert.equal((await D.claimDefi()).length, 0, 'récompense donnée deux fois');
Date.now = () => Date.UTC(2026, 11, 6, 10, 59); assert.equal((await D.claimDefi()).length, 0, 'journée pas encore finie partout');
Date.now = () => Date.UTC(2026, 11, 6, 11, 1); assert.equal((await D.claimDefi()).length, 1);
Date.now = () => Date.UTC(2026, 11, 8); assert.equal(D.crown(), 0);
assert.ok(D.defiAvatarOpen(D.DEFI_AVATARS[0]) && !D.defiAvatarOpen(D.DEFI_AVATARS[2]));
Date.now = realNow;
console.log(`OK : ${D.ROTATION.length} jeux à tour de rôle, récompenses vérifiées. Aujourd'hui : ${D.defiGame().title}, demain : ${D.defiGame(new Date(realNow() + 864e5)).title}`);
