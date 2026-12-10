/* Breach & Clear — top-down tactical shooter. Plain canvas, no libraries, works offline. */
(() => {
'use strict';
const T = 32, TAU = Math.PI * 2;
const $ = id => document.getElementById(id);
const cv = $('cv'), ctx = cv.getContext('2d');
const fog = document.createElement('canvas'), fctx = fog.getContext('2d');
let W = 0, H = 0, DPR = 1, ZOOM = 1;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[(Math.random() * a.length) | 0];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const fmtT = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const fmtN = n => Math.round(n).toLocaleString();
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const today = () => { const d = new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ============================================================
   CATALOG: guns, ammo, gear, perks, achievements
   ============================================================ */
const WEAPONS = {
  ar:     { name: 'Vanguard AR', cls: 'Rifle', slot: 1, price: 0, rate: .1, dmg: 34, mag: 30, res: 120, spread: .035, reload: 2.0, speed: 1500, noise: 15, kick: 2.5, gun: 20, desc: 'Accurate all-rounder.' },
  burst:  { name: 'Tri-Burst', cls: 'Rifle', slot: 1, price: 900, rate: .34, burst: 3, bd: .06, dmg: 38, mag: 30, res: 120, spread: .022, reload: 2.1, speed: 1600, noise: 15, kick: 2.5, gun: 21, desc: 'Three-round bursts, very accurate.' },
  br:     { name: 'Warden BR', cls: 'Rifle', slot: 1, price: 1600, rate: .16, dmg: 58, mag: 20, res: 100, spread: .025, reload: 2.3, speed: 1700, noise: 17, kick: 4, move: .93, gun: 23, desc: 'Heavy rounds, slow and brutal.' },
  smg:    { name: 'Viper SMG', cls: 'SMG', slot: 1, price: 0, rate: .066, dmg: 23, mag: 32, res: 160, spread: .075, reload: 1.6, range: 650, noise: 13, kick: 1.6, move: 1.1, gun: 15, desc: 'Fast fire, light, best up close.' },
  mp:     { name: 'Hornet MP', cls: 'SMG', slot: 1, price: 700, rate: .045, dmg: 18, mag: 30, res: 180, spread: .11, reload: 1.4, range: 550, noise: 12, kick: 1.3, move: 1.13, gun: 12, desc: 'Compact machine pistol. Insane fire rate.' },
  ssmg:   { name: 'Whisper SMG', cls: 'SMG', slot: 1, price: 1300, rate: .075, dmg: 22, mag: 30, res: 150, spread: .06, reload: 1.7, range: 700, noise: 13, kick: 1.2, move: 1.08, gun: 19, sup: true, desc: 'Built-in suppressor. Stealth runs.' },
  sg:     { name: 'Breacher 12', cls: 'Shotgun', slot: 1, price: 600, rate: .8, pellets: 8, dmg: 17, mag: 6, res: 30, spread: .2, reload: 2.6, speed: 1200, range: 300, noise: 16, kick: 6, move: .95, gun: 18, desc: 'Pump action. Clears a doorway.' },
  asg:    { name: 'Riot Auto-12', cls: 'Shotgun', slot: 1, price: 1800, rate: .28, pellets: 7, dmg: 14, mag: 10, res: 50, spread: .2, reload: 3, speed: 1200, range: 290, noise: 16, kick: 4, move: .93, gun: 20, desc: 'Full-auto shotgun.' },
  db:     { name: 'Coach Double', cls: 'Shotgun', slot: 1, price: 1100, rate: .22, pellets: 10, dmg: 20, mag: 2, res: 30, spread: .24, reload: 1.9, speed: 1150, range: 260, noise: 17, kick: 8, gun: 19, desc: 'Two massive shots, then reload.' },
  dmr:    { name: 'Longshot DMR', cls: 'Sniper', slot: 1, price: 1500, rate: .3, dmg: 80, mag: 10, res: 50, spread: .012, reload: 2.2, speed: 2000, range: 1400, noise: 17, kick: 4, move: .95, gun: 25, pierce: 1, desc: 'Semi-auto marksman. Hits two targets.' },
  sniper: { name: 'Hammer .50', cls: 'Sniper', slot: 1, price: 2600, rate: 1.2, dmg: 220, mag: 5, res: 25, spread: .004, reload: 3, speed: 2600, range: 1800, noise: 20, kick: 9, move: .88, gun: 28, pierce: 3, desc: 'Bolt action. One shot, goes through.' },
  lmg:    { name: 'Bulldog LMG', cls: 'LMG', slot: 1, price: 2400, rate: .085, dmg: 32, mag: 100, res: 300, spread: .06, reload: 4.2, noise: 17, kick: 2.5, move: .84, gun: 24, desc: '100 rounds. Hold the line.' },
  xbow:   { name: 'Silent Bolt', cls: 'Special', slot: 1, price: 1200, rate: .5, dmg: 160, mag: 1, res: 20, spread: .005, reload: .9, speed: 950, range: 1200, noise: 1.5, kick: 2, gun: 18, proj: 'bolt', desc: 'Silent. Pick your bolts back up.' },
  gl:     { name: 'Thumper GL', cls: 'Special', slot: 1, price: 3000, rate: .7, dmg: 0, mag: 4, res: 12, spread: .02, reload: 3, speed: 560, range: 620, noise: 18, kick: 6, move: .92, gun: 20, proj: 'gren', desc: 'Grenade launcher. Explodes on impact.' },
  pistol: { name: 'P9 Pistol', cls: 'Pistol', slot: 2, price: 0, rate: .22, dmg: 30, mag: 15, res: 60, spread: .03, reload: 1.3, noise: 12, kick: 1.5, move: 1.08, gun: 9, desc: 'Reliable sidearm.' },
  rev:    { name: 'Magnum', cls: 'Pistol', slot: 2, price: 700, rate: .45, dmg: 80, mag: 6, res: 36, spread: .02, reload: 2.1, speed: 1700, noise: 15, kick: 5, move: 1.06, gun: 11, pierce: 1, desc: 'Hand cannon.' },
  apistol:{ name: 'Stinger Auto', cls: 'Pistol', slot: 2, price: 900, rate: .07, dmg: 19, mag: 20, res: 100, spread: .08, reload: 1.5, range: 600, noise: 12, kick: 1.2, move: 1.08, gun: 10, desc: 'Full-auto pistol.' }
};
const GUN_ORDER = ['ar', 'burst', 'br', 'smg', 'mp', 'ssmg', 'sg', 'asg', 'db', 'dmr', 'sniper', 'lmg', 'xbow', 'gl', 'pistol', 'rev', 'apistol'];
const UPGRADES = [['Damage', '+10% damage'], ['Fire rate', '+6% speed'], ['Reload', '8% faster'], ['Magazine', '+12% rounds']];
const ATTACH = {
  sup: { name: 'Suppressor', price: 400, desc: 'Enemies barely hear you. -10% damage.' },
  las: { name: 'Laser sight', price: 250, desc: 'Brighter laser, 15% tighter spread.' },
  ext: { name: 'Extended mag', price: 350, desc: '+30% magazine.' },
  grip: { name: 'Grip', price: 300, desc: 'Less recoil, steady while moving.' }
};
const SKINS = [['', 'Standard', 0, '#121416'], ['tiger', 'Tiger', 25, '#b8741f'], ['digital', 'Digital', 75, '#4b6e8c'], ['gold', 'Gold', 200, '#e0b43a']];
const AMMO = {
  std: { name: 'Standard', price: 0, desc: 'Regular rounds.' },
  hp: { name: 'Hollow point', price: 500, desc: '+25% damage to unarmored enemies, -20% to armored.' },
  ap: { name: 'Armor-piercing', price: 600, desc: 'Ignores armor and shields, punches through doors.' },
  inc: { name: 'Incendiary', price: 900, desc: 'Sets enemies on fire.' },
  exp: { name: 'Explosive', price: 1500, desc: 'Small blast on every hit.' }
};
const TACT = { flash: { name: 'Flashbang', price: 0 }, smoke: { name: 'Smoke', price: 300 } };
const LETH = { frag: { name: 'Frag', price: 0 }, clay: { name: 'Claymore', price: 400 } };
const ARMOR = { light: { name: 'Light', ar: 50, spd: 1, price: 0 }, medium: { name: 'Medium', ar: 100, spd: .94, price: 600 }, heavy: { name: 'Heavy', ar: 150, spd: .86, price: 1400 } };
const PERKS = {
  hands: { name: 'Fast hands', price: 500, desc: '30% faster reload and swap.' },
  ghost: { name: 'Ghost', price: 600, desc: 'Enemies hear your shots from half as far.' },
  tough: { name: 'Tough', price: 700, desc: '+25 max health.' },
  bounty: { name: 'Bounty', price: 800, desc: '+25% coins from everything.' }
};
const GEAR_UP = {
  tacSlot: { name: 'Tactical pouch', desc: '+1 tactical grenade', prices: [500, 1000] },
  lethSlot: { name: 'Lethal pouch', desc: '+1 lethal grenade', prices: [700, 1400] },
  medPouch: { name: 'Medkit pouch', desc: 'Start with +1 medkit', prices: [400, 800, 1600] }
};
const ACH = [
  { id: 'first', name: 'First blood', desc: 'Get your first kill', reward: 50, test: s => s.kills >= 1 },
  { id: 'k100', name: 'Centurion', desc: '100 kills', reward: 300, test: s => s.kills >= 100 },
  { id: 'k500', name: 'Warlord', desc: '500 kills', reward: 1000, test: s => s.kills >= 500 },
  { id: 'stun', name: 'Shock and awe', desc: '25 kills on stunned enemies', reward: 300, test: s => s.stunKills >= 25 },
  { id: 'knife', name: 'Silent blade', desc: '10 knife kills', reward: 300, test: s => s.knifeKills >= 10 },
  { id: 'boom', name: 'Demolition', desc: '30 explosive kills', reward: 400, test: s => s.boomKills >= 30 },
  { id: 'boss', name: 'Giant slayer', desc: 'Kill 3 bosses', reward: 600, test: s => s.bosses >= 3 },
  { id: 'wave10', name: 'Holdout', desc: 'Reach wave 10 in Defend', reward: 500, test: s => s.bestWave >= 10 },
  { id: 'floor10', name: 'Skyscraper', desc: 'Reach floor 10 in Assault', reward: 500, test: s => s.bestFloor >= 10 },
  { id: 'arsenal', name: 'Arsenal', desc: 'Own 8 guns', reward: 500, test: () => GUN_ORDER.filter(owns).length >= 8 },
  { id: 'stars', name: 'Perfectionist', desc: 'All 9 campaign stars', reward: 1000, test: () => totalStars() >= 9 },
  { id: 'spend', name: 'Big spender', desc: 'Spend 5,000 coins', reward: 500, test: s => s.spent >= 5000 },
  { id: 'head', name: 'Sharpshooter', desc: '50 headshot kills', reward: 500, test: s => (s.headshots || 0) >= 50 }
];
const RANKS = [[0, 'Recruit'], [25, 'Private'], [75, 'Corporal'], [150, 'Sergeant'], [300, 'Staff Sergeant'], [500, 'Lieutenant'], [800, 'Captain'], [1200, 'Major'], [1800, 'Colonel'], [2500, 'General']];
const DIFF = { react: [.8, .5, .32], spread: [.15, .1, .065], dmg: [6, 10, 15], hear: [.8, 1, 1.2] };

/* ============================================================
   SAVE
   ============================================================ */
const SAVE_KEY = 'breach-save-v1';
function loadSave() { try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch (e) { return {}; } }
const save = Object.assign({ stars: [0, 0, 0], best: [0, 0, 0], diff: 1, aim: 1, snd: 1, mission: 0, ctl: 0, bsz: 1, lefty: 0, view: 0, look: 1, fbMode: 0 }, loadSave());
function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} }
function gunSave(id) { save.guns = save.guns || {}; return save.guns[id] || (save.guns[id] = { own: false, up: [0, 0, 0, 0], att: {}, skin: '', kills: 0 }); }
const owns = id => gunSave(id).own;
const totalStars = () => save.stars.reduce((a, b) => a + b, 0);
(function migrate() {
  if (save.v === 2) return;
  const oldW = save.weapon, oldSup = save.sup, stars = totalStars();
  save.v = 2; save.coins = save.coins || 0; save.guns = {};
  ['ar', 'smg', 'pistol'].forEach(id => gunSave(id).own = true);
  if (stars >= 3) gunSave('sg').own = true;
  save.prim = oldW && gunSave(oldW).own ? oldW : 'ar'; save.sec = 'pistol';
  if (oldSup && stars >= 5) gunSave(save.prim).att.sup = 2;
  save.ammo = 'std'; save.ammoOwn = { std: 1 };
  save.tac = 'flash'; save.leth = 'frag'; save.gearOwn = { flash: 1, frag: 1, light: 1 };
  save.armor = 'light'; save.perksOwn = {}; save.perks = [];
  save.ups = { tacSlot: 0, lethSlot: 0, medPouch: 0 };
  save.stats = { kills: 0, stunKills: 0, knifeKills: 0, boomKills: 0, bosses: 0, bestWave: 0, bestFloor: 0, spent: 0 };
  save.ach = {}; save.inf = { assault: { best: 0 }, defend: { best: 0 }, daily: { date: 0, best: 0 } };
  save.lastLogin = 0;
  delete save.weapon; delete save.sup;
  persist();
})();
const xp = () => save.stats.kills + totalStars() * 20;
const rankName = (v = xp()) => { let r = RANKS[0][1]; for (const [n, name] of RANKS) if (v >= n) r = name; return r; };
const perk = k => save.perks.includes(k);

/* ---------- effective weapon stats ---------- */
function ws(id) {
  const b = Object.assign({ pellets: 1, speed: 1400, range: 900, noise: 14, kick: 2, move: 1, gun: 18, burst: 0, bd: .06, pierce: 0, proj: '' }, WEAPONS[id]);
  const g = gunSave(id), u = g.up, a = g.att;
  b.dmg *= 1 + .1 * u[0]; b.rate *= 1 - .06 * u[1]; b.reload *= (1 - .08 * u[2]) * (perk('hands') ? .7 : 1);
  if (WEAPONS[id].mag > 2) { b.mag = Math.round(b.mag * (1 + .12 * u[3]) * (a.ext === 2 ? 1.3 : 1)); b.res = Math.round(b.res * (1 + .12 * u[3])); }
  b.supp = !!b.sup || a.sup === 2; if (b.supp) { b.noise *= .3; if (!b.sup) b.dmg *= .9; }
  if (a.las === 2) { b.spread *= .85; b.laser = true; }
  if (a.grip === 2) b.grip = true;
  b.skin = (SKINS.find(s => s[0] === g.skin) || SKINS[0])[3];
  return b;
}
const canAttach = (id, k) => !(k === 'sup' && (WEAPONS[id].sup || WEAPONS[id].proj)) && !(k === 'ext' && WEAPONS[id].mag <= 2);
const upCost = (id, i) => Math.round(120 * (gunSave(id).up[i] + 1) * (1 + WEAPONS[id].price / 2500) / 10) * 10;

/* ---------- coins & achievements ---------- */
let toastTO = 0;
function toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastTO); toastTO = setTimeout(() => e.classList.remove('on'), 2400); }
function addCoins(n) { save.coins = Math.max(0, save.coins + Math.round(n)); updCoinPill(); }
function spend(cost, fn) {
  if (save.coins < cost) { toast('Not enough coins'); return false; }
  save.coins -= cost; save.stats.spent += cost; fn(); persist(); snd('buy'); checkAch(); updCoinPill(); return true;
}
function updCoinPill() { $('coinVal').textContent = fmtN(save.coins); }
function checkAch() {
  for (const a of ACH) if (!save.ach[a.id] && a.test(save.stats)) {
    save.ach[a.id] = 1; save.coins += a.reward; toast('Achievement: ' + a.name + '  +' + a.reward);
    if (G) G.achGot.push(a.name);
  }
  persist(); updCoinPill();
}

/* ============================================================
   MAPS
   ============================================================ */
function makeMap(w, h, draw) {
  const g = []; for (let y = 0; y < h; y++) { g.push([]); for (let x = 0; x < w; x++) g[y].push(x === 0 || y === 0 || x === w - 1 || y === h - 1 ? '#' : ','); }
  const ents = [];
  const a = {
    room(x1, y1, x2, y2) { for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) g[y][x] = (x === x1 || x === x2 || y === y1 || y === y2) ? '#' : '.'; },
    wh(y, x1, x2) { for (let x = x1; x <= x2; x++) g[y][x] = '#'; },
    wv(x, y1, y2) { for (let y = y1; y <= y2; y++) g[y][x] = '#'; },
    d(x, y) { g[y][x] = 'D'; },
    s(x, y, c) { g[y][x] = c; },
    get(x, y) { return (x < 0 || y < 0 || x >= w || y >= h) ? '#' : g[y][x]; },
    e(t, x, y) { ents.push({ t, x, y }); }
  };
  draw(a);
  return { w, h, g, ents, a };
}
const MISSIONS = [
  { name: 'Safehouse', code: 'Op. Silent Dawn', type: 'rescue', par: 150,
    brief: 'Three hostages held in a walled safehouse. Clear every room. Do not hit the hostages.',
    build: () => makeMap(40, 22, a => {
      a.room(8, 4, 32, 19); a.wv(17, 4, 19); a.wh(9, 8, 17); a.wh(14, 8, 17); a.wh(10, 17, 32); a.wv(25, 10, 19); a.wh(15, 17, 25);
      [[25, 4], [8, 11], [32, 14], [17, 7], [12, 9], [12, 14], [20, 10], [28, 10], [17, 17], [21, 15], [25, 13]].forEach(p => a.d(...p));
      [[22, 7], [23, 7], [14, 2], [29, 2], [3, 6], [35, 12], [36, 12]].forEach(p => a.s(p[0], p[1], 'c'));
      a.e('P', 3, 2);
      [[12, 6], [23, 5], [29, 8], [13, 12], [28, 12], [23, 17], [13, 17], [36, 17]].forEach(p => a.e('grunt', ...p));
      a.e('heavy', 22, 13); a.e('C', 19, 12); a.e('C', 30, 17); a.e('C', 19, 17);
      a.e('+', 10, 16); a.e('a', 10, 6);
    }) },
  { name: 'Warehouse', code: 'Op. Iron Veil', type: 'hvt', par: 200,
    brief: 'An arms dealer is hiding in a dockside warehouse. Take him down, then get to the extraction point.',
    build: () => makeMap(46, 30, a => {
      a.room(4, 4, 41, 25); a.wh(10, 4, 16); a.wv(16, 4, 10); a.wv(10, 4, 10); a.wv(32, 4, 11); a.wh(11, 32, 41);
      [[7, 10], [13, 10], [10, 7], [16, 7], [36, 11], [32, 7], [4, 18], [22, 25], [41, 20]].forEach(p => a.d(...p));
      for (let x = 20; x <= 34; x++) if (x !== 26 && x !== 27) { a.s(x, 14, 'c'); a.s(x, 18, 'c'); }
      for (let x = 8; x <= 18; x++) if (x !== 12) a.s(x, 22, 'c');
      [[6, 14], [7, 14], [6, 15], [38, 14], [38, 15]].forEach(p => a.s(p[0], p[1], 'c'));
      for (let y = 26; y <= 28; y++) for (let x = 42; x <= 44; x++) a.s(x, y, 'z');
      a.e('P', 2, 15);
      [[7, 7], [13, 6], [20, 8], [27, 12], [35, 16], [25, 20], [14, 20], [30, 23], [34, 9], [20, 27], [44, 10]].forEach(p => a.e('grunt', ...p));
      a.e('heavy', 37, 22); a.e('hvt', 37, 7);
      a.e('+', 39, 17); a.e('a', 6, 21); a.e('+', 24, 16);
    }) },
  { name: 'Embassy', code: 'Op. Last Light', type: 'bomb', par: 120, timer: 180,
    brief: 'A bomb is armed somewhere in the embassy. Find it and defuse it before the timer runs out.',
    build: () => makeMap(44, 30, a => {
      a.room(3, 3, 40, 26); a.wh(10, 3, 40); a.wh(19, 3, 40); a.wv(14, 3, 10); a.wv(27, 3, 10); a.wv(12, 10, 19); a.wv(31, 10, 19); a.wv(16, 19, 26); a.wv(28, 19, 26);
      [[21, 26], [3, 14], [9, 10], [20, 10], [34, 10], [14, 6], [27, 6], [12, 14], [31, 14], [31, 12], [9, 19], [22, 19], [34, 19], [16, 23], [28, 23]].forEach(p => a.d(...p));
      [[17, 12], [18, 12], [25, 13], [25, 14], [24, 17]].forEach(p => a.s(p[0], p[1], 'c'));
      a.e('P', 21, 28); a.e('X', 37, 5);
      [[18, 15], [26, 16], [7, 13], [35, 13], [37, 17], [8, 6], [20, 5], [31, 5], [10, 22], [22, 23], [34, 22]].forEach(p => a.e('grunt', ...p));
      a.e('heavy', 21, 12); a.e('heavy', 36, 8);
      a.e('C', 5, 24); a.e('C', 16, 7);
      a.e('+', 5, 12); a.e('a', 38, 24); a.e('+', 20, 22);
    }) }
];

/* ---------- procedural levels for Infinity ---------- */
function chooseKind(lvl, r) {
  const x = r();
  if (lvl >= 4 && x < .08) return 'sniper';
  if (lvl >= 3 && x < .2) return 'rusher';
  if (lvl >= 3 && x < .32) return 'shield';
  if (lvl >= 2 && x < .47) return 'heavy';
  return 'grunt';
}
function genLevel(mode, lvl, seed) {
  for (let attempt = 0; attempt < 120; attempt++) {
    const m = tryGen(mode, lvl, mulberry((seed * 7919 + attempt * 104729 + lvl * 3571) | 0));
    if (m) return m;
  }
  throw new Error('level generation failed');
}
function tryGen(mode, lvl, rng) {
  const ri = (a, b) => a + Math.floor(rng() * (b - a + 1));
  const assault = mode === 'assault';
  const w = assault ? Math.min(60, 32 + lvl * 2) : 46, h = assault ? Math.min(42, 24 + lvl) : 34;
  const B = assault ? [4, 3, w - 5, h - 6] : [12, 8, w - 13, h - 9];
  const minR = assault ? 5 : 6;
  const leaves = [], used = new Set();
  const m = makeMap(w, h, a => {
    a.room(...B);
    const split = (x1, y1, x2, y2, d) => {
      const Wd = x2 - x1, Hd = y2 - y1, cvv = Wd >= minR * 2, chh = Hd >= minR * 2;
      if ((!cvv && !chh) || (d >= 2 && rng() < .2)) { leaves.push({ x1, y1, x2, y2 }); return; }
      const vert = cvv && (!chh || (Wd >= Hd ? rng() < .75 : rng() < .25));
      for (let k = 0; k < 12; k++) {
        if (vert) {
          const sx = ri(x1 + minR, x2 - minR); if (a.get(sx, y1) === 'D' || a.get(sx, y2) === 'D') continue;
          for (let y = y1 + 1; y < y2; y++) a.s(sx, y, '#'); a.d(sx, ri(y1 + 2, y2 - 2));
          split(x1, y1, sx, y2, d + 1); split(sx, y1, x2, y2, d + 1); return;
        } else {
          const sy = ri(y1 + minR, y2 - minR); if (a.get(x1, sy) === 'D' || a.get(x2, sy) === 'D') continue;
          for (let x = x1 + 1; x < x2; x++) a.s(x, sy, '#'); a.d(ri(x1 + 2, x2 - 2), sy);
          split(x1, y1, x2, sy, d + 1); split(x1, sy, x2, y2, d + 1); return;
        }
      }
      leaves.push({ x1, y1, x2, y2 });
    };
    split(...B, 0);
  });
  const a = m.a, g = m.g;
  const sideDoor = side => {
    const cand = leaves.filter(l => side === 'b' ? l.y2 === B[3] : side === 't' ? l.y1 === B[1] : side === 'l' ? l.x1 === B[0] : l.x2 === B[2]);
    if (!cand.length) return null;
    const l = cand[(rng() * cand.length) | 0];
    if (side === 'b' || side === 't') { const x = ri(l.x1 + 2, l.x2 - 2), y = side === 'b' ? B[3] : B[1]; a.d(x, y); return { x, y, l }; }
    const y = ri(l.y1 + 2, l.y2 - 2), x = side === 'l' ? B[0] : B[2]; a.d(x, y); return { x, y, l };
  };
  const ent = sideDoor('b'); if (!ent) return null;
  if (!assault) { if (!sideDoor('t') || !sideDoor('l') || !sideDoor('r')) return null; }
  else if (rng() < .5) sideDoor(rng() < .5 ? 'l' : 'r');
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (g[y][x] === 'D') {
    const fl = c => c === '.' || c === ',';
    const hz = a.get(x - 1, y) === '#' && a.get(x + 1, y) === '#' && fl(a.get(x, y - 1)) && fl(a.get(x, y + 1));
    const vt = a.get(x, y - 1) === '#' && a.get(x, y + 1) === '#' && fl(a.get(x - 1, y)) && fl(a.get(x + 1, y));
    if (!hz && !vt) return null;
  }
  const nearDoor = (x, y) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (a.get(x + dx, y + dy) === 'D') return true; return false; };
  const open8 = (x, y, c) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (a.get(x + dx, y + dy) !== c) return false; return true; };
  const cellIn = (l, pad = 1) => {
    for (let k = 0; k < 40; k++) { const x = ri(l.x1 + pad, l.x2 - pad), y = ri(l.y1 + pad, l.y2 - pad), key = y * w + x; if (g[y][x] === '.' && !nearDoor(x, y) && !used.has(key)) { used.add(key); return [x, y]; } }
    return null;
  };
  const bfs = (sx, sy) => { const D = new Int32Array(w * h).fill(-1), q = [sy * w + sx]; D[q[0]] = 0;
    for (let qi = 0; qi < q.length; qi++) { const c = q[qi], x = c % w, y = (c / w) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, ch = a.get(nx, ny); if (ch === '#' || ch === 'c') continue; const n = ny * w + nx; if (D[n] < 0) { D[n] = D[c] + 1; q.push(n); } } }
    return D; };
  for (const l of leaves) { const area = (l.x2 - l.x1 - 1) * (l.y2 - l.y1 - 1); const n = area >= 30 ? ri(0, 2) : area >= 20 ? ri(0, 1) : 0;
    for (let i = 0; i < n; i++) { const c = cellIn(l, 2); if (c && open8(c[0], c[1], '.')) a.s(c[0], c[1], 'c'); } }
  for (let i = 0, n = assault ? 7 : 14; i < n; i++) { const x = ri(2, w - 3), y = ri(2, h - 3); if (open8(x, y, ',') && !(x >= B[0] - 2 && x <= B[2] + 2 && y >= B[1] - 2 && y <= B[3] + 2)) { a.s(x, y, 'c'); if (rng() < .4 && a.get(x + 1, y) === ',') a.s(x + 1, y, 'c'); } }
  let P, stairs = null, bossLeaf = null;
  if (assault) {
    P = [ent.x, Math.min(h - 2, B[3] + 2)];
    const D = bfs(ent.x, ent.y - 1);
    let far = null, fd = -1;
    for (const l of leaves) { const cx = (l.x1 + l.x2) >> 1, cy = (l.y1 + l.y2) >> 1; const d = D[cy * w + cx]; if (l !== ent.l && d > fd && g[cy][cx] === '.') { fd = d; far = l; } }
    if (!far) return null;
    stairs = [(far.x1 + far.x2) >> 1, (far.y1 + far.y2) >> 1]; a.s(stairs[0], stairs[1], 'S'); used.add(stairs[1] * w + stairs[0]); bossLeaf = far;
  } else {
    const cx = (B[0] + B[2]) >> 1, cy = (B[1] + B[3]) >> 1;
    const l = leaves.slice().sort((p, q) => Math.hypot((p.x1 + p.x2) / 2 - cx, (p.y1 + p.y2) / 2 - cy) - Math.hypot((q.x1 + q.x2) / 2 - cx, (q.y1 + q.y2) / 2 - cy))[0];
    const c = cellIn(l, 1); if (!c) return null; P = c;
  }
  const D = bfs(P[0], P[1]);
  for (const l of leaves) { let ok = false; for (let y = l.y1 + 1; y < l.y2 && !ok; y++) for (let x = l.x1 + 1; x < l.x2; x++) if (D[y * w + x] >= 0) { ok = true; break; } if (!ok) return null; }
  if (stairs && D[stairs[1] * w + stairs[0]] < 0) return null;
  a.e('P', P[0], P[1]);
  if (assault) {
    const n = Math.min(30, 5 + Math.round(lvl * 1.6));
    const pool = leaves.filter(l => l !== ent.l);
    for (let i = 0; i < n; i++) { const c = cellIn(pool[(rng() * pool.length) | 0]); if (c) a.e(chooseKind(lvl, rng), c[0], c[1]); }
    if (lvl % 5 === 0) { const c = cellIn(bossLeaf); if (c) a.e('boss', c[0], c[1]); }
    if (rng() < .55) for (let i = 0, k = ri(1, 2); i < k; i++) { const c = cellIn(pool[(rng() * pool.length) | 0]); if (c) a.e('C', c[0], c[1]); }
    for (const t of ['a', ...(lvl > 3 ? ['a'] : []), ...(rng() < .7 ? ['+'] : []), 'p', ...(rng() < .5 ? ['p'] : [])]) { const c = cellIn(leaves[(rng() * leaves.length) | 0]); if (c) a.e(t, c[0], c[1]); }
  } else {
    for (const t of ['a', 'a', '+', 'p']) { const c = cellIn(leaves[(rng() * leaves.length) | 0]); if (c) a.e(t, c[0], c[1]); }
  }
  m.spawns = [];
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) if (g[y][x] === ',' && (x < 4 || y < 4 || x > w - 5 || y > h - 5)) m.spawns.push([x, y]);
  return m;
}

/* ============================================================
   AUDIO (all synthesized)
   ============================================================ */
let AC = null, master = null, noiseBuf = null, ringGain = null;
function initAudio() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
  AC = new C();
  master = AC.createGain(); master.gain.value = .7;
  const comp = AC.createDynamicsCompressor(); master.connect(comp); comp.connect(AC.destination);
  noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const ro = AC.createOscillator(); ro.frequency.value = 3300; ringGain = AC.createGain(); ringGain.gain.value = 0; ro.connect(ringGain); ringGain.connect(master); ro.start();
}
function out(vol, pan) {
  const g = AC.createGain(); g.gain.value = vol;
  if (AC.createStereoPanner) { const p = AC.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(master); } else g.connect(master);
  return g;
}
function nz(dest, t, dur, type, f0, f1, v) {
  const s = AC.createBufferSource(); s.buffer = noiseBuf; s.playbackRate.value = rand(.8, 1.2);
  const f = AC.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = AC.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  s.connect(f); f.connect(g); g.connect(dest); s.start(t, rand(0, .5)); s.stop(t + dur + .05);
}
function tone(dest, t, dur, type, f0, f1, v) {
  const o = AC.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = AC.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + .05);
}
function snd(kind, x, y, vol = 1) {
  if (!AC || !save.snd || AC.state !== 'running') return;
  let pan = 0;
  if (G && G.p && x !== undefined) { const d = Math.hypot(x - G.p.x, y - G.p.y); vol *= clamp(1 - d / (28 * T), .06, 1); pan = clamp((x - G.p.x) / (12 * T), -.9, .9); }
  const o = out(vol, pan), t = AC.currentTime;
  switch (kind) {
    case 'shot': nz(o, t, .16, 'lowpass', 4000, 500, .9); tone(o, t, .12, 'sine', 140, 45, .8); break;
    case 'heavyshot': nz(o, t, .3, 'lowpass', 3000, 300, 1); tone(o, t, .2, 'sine', 110, 35, 1); break;
    case 'sup': nz(o, t, .07, 'bandpass', 2600, 1200, .45); break;
    case 'pistol': nz(o, t, .1, 'lowpass', 4500, 700, .7); tone(o, t, .08, 'sine', 180, 60, .5); break;
    case 'sg': nz(o, t, .3, 'lowpass', 2500, 250, 1); tone(o, t, .2, 'sine', 100, 35, 1); break;
    case 'bow': nz(o, t, .08, 'bandpass', 900, 400, .3); tone(o, t, .06, 'triangle', 300, 120, .2); break;
    case 'gl': tone(o, t, .12, 'sine', 160, 60, .9); nz(o, t, .1, 'lowpass', 900, 200, .5); break;
    case 'eshot': nz(o, t, .14, 'lowpass', 2400, 400, .7); tone(o, t, .1, 'sine', 120, 45, .5); break;
    case 'kick': tone(o, t, .22, 'sine', 95, 38, 1); nz(o, t, .18, 'lowpass', 1400, 200, .9); nz(o, t + .03, .25, 'bandpass', 600, 300, .4); break;
    case 'boom': nz(o, t, 1.3, 'lowpass', 900, 60, 1); tone(o, t, .8, 'sine', 70, 25, 1); break;
    case 'pop': nz(o, t, .2, 'lowpass', 1500, 200, .5); break;
    case 'flash': nz(o, t, .35, 'highpass', 1500, 4000, 1); tone(o, t, .25, 'sine', 90, 40, .8); break;
    case 'smoke': nz(o, t, 1.2, 'bandpass', 1200, 400, .4); break;
    case 'reload': tone(o, t, .04, 'square', 900, 600, .15); tone(o, t + .28, .05, 'square', 1200, 700, .18); break;
    case 'empty': tone(o, t, .03, 'square', 1500, 1400, .12); break;
    case 'hit': tone(o, t, .04, 'square', 2200, 1800, .1); break;
    case 'ting': tone(o, t, .08, 'triangle', 2600, 2200, .2); break;
    case 'head': tone(o, t, .09, 'triangle', 1900, 1900, .28); tone(o, t + .05, .12, 'triangle', 2850, 2850, .22); break;
    case 'kill': tone(o, t, .06, 'square', 1300, 900, .14); break;
    case 'hurt': tone(o, t, .15, 'sine', 120, 60, .6); nz(o, t, .08, 'lowpass', 800, 300, .4); break;
    case 'door': nz(o, t, .2, 'bandpass', 500, 300, .35); break;
    case 'pick': tone(o, t, .12, 'sine', 600, 1200, .25); break;
    case 'buy': tone(o, t, .08, 'triangle', 800, 800, .2); tone(o, t + .08, .14, 'triangle', 1200, 1200, .2); break;
    case 'beep': tone(o, t, .07, 'sine', 1300, 1300, .18); break;
    case 'throw': nz(o, t, .12, 'bandpass', 900, 1600, .2); break;
    case 'swish': nz(o, t, .12, 'bandpass', 2500, 900, .35); break;
    case 'bounce': tone(o, t, .05, 'triangle', 700, 500, .2); break;
    case 'jet': nz(o, t, 1.4, 'bandpass', 300, 1800, .6); break;
    case 'radar': tone(o, t, .3, 'sine', 600, 1400, .2); tone(o, t + .3, .3, 'sine', 600, 1400, .15); break;
    case 'power': [700, 900, 1200].forEach((f, i) => tone(o, t + i * .07, .12, 'triangle', f, f, .2)); break;
    case 'win': [523, 659, 784, 1046].forEach((f, i) => tone(o, t + i * .12, .3, 'triangle', f, f, .25)); break;
    case 'lose': [400, 300, 200].forEach((f, i) => tone(o, t + i * .18, .35, 'triangle', f, f * .9, .25)); break;
  }
}

/* ============================================================
   GAME STATE
   ============================================================ */
let G = null, RUN = null, running = false, paused = false;
const inp = { lookDX: 0, adsOn: false, mx: 0, my: 0, aim: 0, aiming: false, fire: false, interact: false, interactPress: false, keys: {}, mouse: { x: 0, y: 0, down: false, on: false } };

function tile(x, y) { return (x < 0 || y < 0 || x >= G.w || y >= G.h) ? '#' : G.g[y][x]; }
function doorAt(x, y) { return G.doors.get(y * G.w + x); }
function solidMove(x, y) { const c = tile(x, y); if (c === '#' || c === 'c') return true; if (c === 'D') return !doorAt(x, y).open; return false; }
function blocksSight(x, y) { const c = tile(x, y); if (c === '#') return true; if (c === 'D') return !doorAt(x, y).open; return false; }
const blocksBullet = solidMove;
function passable(x, y) { const c = tile(x, y); return c !== '#' && c !== 'c'; }

function ray(x, y, dx, dy, max, blk) {
  let mx = Math.floor(x / T), my = Math.floor(y / T);
  const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1;
  const tdx = dx !== 0 ? Math.abs(T / dx) : Infinity, tdy = dy !== 0 ? Math.abs(T / dy) : Infinity;
  let tmx = dx > 0 ? ((mx + 1) * T - x) / dx : dx < 0 ? (mx * T - x) / dx : Infinity;
  let tmy = dy > 0 ? ((my + 1) * T - y) / dy : dy < 0 ? (my * T - y) / dy : Infinity;
  let t = 0;
  for (let i = 0; i < 400; i++) {
    if (tmx < tmy) { t = tmx; tmx += tdx; mx += sx; } else { t = tmy; tmy += tdy; my += sy; }
    if (t >= max) return max;
    if (blk(mx, my)) return t;
  }
  return max;
}
function smokeBlocks(x1, y1, x2, y2) {
  for (const s of G.smokes) {
    if (s.t <= 0) continue;
    const dx = x2 - x1, dy = y2 - y1, L = dx * dx + dy * dy || 1;
    const u = clamp(((s.x - x1) * dx + (s.y - y1) * dy) / L, 0, 1);
    if (Math.hypot(x1 + dx * u - s.x, y1 + dy * u - s.y) < s.r * Math.min(1, s.t / 2) * .8) return true;
  }
  return false;
}
function losXY(x1, y1, x2, y2) { const d = Math.hypot(x2 - x1, y2 - y1); if (d < 1) return true; return ray(x1, y1, (x2 - x1) / d, (y2 - y1) / d, d, blocksSight) >= d - .5; }
const eyesXY = (x1, y1, x2, y2) => losXY(x1, y1, x2, y2) && !smokeBlocks(x1, y1, x2, y2);

function collide(o) {
  const r = o.r;
  for (let pass = 0; pass < 2; pass++) {
    const x0 = Math.floor((o.x - r) / T), x1 = Math.floor((o.x + r) / T), y0 = Math.floor((o.y - r) / T), y1 = Math.floor((o.y + r) / T);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      if (!solidMove(tx, ty)) continue;
      const cx = clamp(o.x, tx * T, tx * T + T), cy = clamp(o.y, ty * T, ty * T + T);
      const dx = o.x - cx, dy = o.y - cy, d2 = dx * dx + dy * dy;
      if (d2 >= r * r) continue;
      if (d2 > 0.0001) { const d = Math.sqrt(d2); o.x += dx / d * (r - d); o.y += dy / d * (r - d); }
      else { const l = o.x - tx * T, rr = tx * T + T - o.x, u = o.y - ty * T, b = ty * T + T - o.y, m = Math.min(l, rr, u, b);
        if (m === l) o.x = tx * T - r; else if (m === rr) o.x = tx * T + T + r; else if (m === u) o.y = ty * T - r; else o.y = ty * T + T + r; }
    }
  }
}
function move(o, dx, dy) { o.x += dx; o.y += dy; collide(o); }

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
function findPath(sx, sy, tx, ty) {
  if (!passable(tx, ty)) return null;
  const w = G.w, prev = G.prev, q = G.q; prev.fill(-1);
  const s = sy * w + sx, goal = ty * w + tx; let h = 0, t = 0; prev[s] = s; q[t++] = s;
  while (h < t) {
    const c = q[h++]; if (c === goal) break;
    const cx = c % w, cy = (c / w) | 0;
    for (const [dx, dy] of DIRS) {
      const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= w || ny >= G.h) continue;
      const n = ny * w + nx; if (prev[n] !== -1 || !passable(nx, ny)) continue; prev[n] = c; q[t++] = n;
    }
  }
  if (prev[goal] === -1) return null;
  const path = []; let c = goal;
  while (c !== s) { const x = c % w, y = (c / w) | 0; path.push({ x: x * T + T / 2, y: y * T + T / 2, tx: x, ty: y }); c = prev[c]; }
  return path.reverse();
}

/* ============================================================
   SETUP
   ============================================================ */
const ENEMY = {
  grunt:  { hp: 100, r: 11, spd: 92, col: '#7a5236', vest: '#3f2b1d', head: '#a8392d', gun: 18, wpn: 'rifle', coin: 10 },
  heavy:  { hp: 240, r: 13.5, spd: 66, col: '#50545a', vest: '#2a2c30', head: '#17181a', gun: 20, wpn: 'shotgun', coin: 20, armor: .65 },
  hvt:    { hp: 200, r: 11, spd: 120, col: '#ddd6c6', vest: '#8a8478', head: '#2a2420', gun: 10, wpn: 'pistol', coin: 100 },
  shield: { hp: 150, r: 12, spd: 70, col: '#3c4a5a', vest: '#222c36', head: '#111418', gun: 10, wpn: 'pistol', coin: 20 },
  sniper: { hp: 90, r: 11, spd: 80, col: '#5b6b45', vest: '#38432b', head: '#2c3322', gun: 26, wpn: 'sniper', coin: 20 },
  rusher: { hp: 70, r: 11, spd: 168, col: '#8a2a2a', vest: '#c9a33a', head: '#1b1b1b', gun: 0, wpn: 'none', coin: 15 },
  boss:   { hp: 1500, r: 17, spd: 55, col: '#2b2b2b', vest: '#151515', head: '#7a1515', gun: 26, wpn: 'lmg', coin: 250, armor: .6 }
};
function newPlayer() {
  const ar = ARMOR[save.armor] || ARMOR.light, maxhp = 100 + (perk('tough') ? 25 : 0);
  const mk = id => { const st = ws(id); return { id, st, mag: st.mag, res: st.res }; };
  if (!owns(save.prim) || WEAPONS[save.prim].slot !== 1) save.prim = 'ar';
  if (!owns(save.sec) || WEAPONS[save.sec].slot !== 2) save.sec = 'pistol';
  return { x: 0, y: 0, r: 11, ang: 0, hp: maxhp, maxhp, ar: ar.ar, maxar: ar.ar, spd: ar.spd, wi: 0, cd: 0, reloadT: 0, flashT: 0, mf: 0, moving: false,
    w: [mk(save.prim), mk(save.sec)], tac: save.tac, tacN: 2 + save.ups.tacSlot, leth: save.leth, lethN: 1 + save.ups.lethSlot,
    meds: save.ups.medPouch, uav: 0, air: 0, knifeCd: 0, knifeT: 0, burstLeft: 0, burstT: 0 };
}
function startCampaign(i) {
  save.mission = i; persist();
  RUN = { mode: 'campaign', i, kills: 0, coins: 0, p: newPlayer(), level: 1 };
  setupLevel(MISSIONS[i].build());
  msg(MISSIONS[i].name, 2.2);
  setTimeout(() => radio(MISSIONS[i].code + ': ' + { rescue: 'rescue the hostages', hvt: 'eliminate the HVT', bomb: 'find and defuse the bomb' }[MISSIONS[i].type]), 400);
}
function startInfinity(mode, daily) {
  const seed = daily ? today() : (Math.random() * 1e9) | 0;
  RUN = { mode, daily, seed, level: 1, kills: 0, coins: 0, p: newPlayer() };
  if (mode === 'assault') { setupLevel(genLevel('assault', 1, seed)); msg(daily ? 'Daily · floor 1' : 'Floor 1', 2); radio('Clear the floor, then take the stairs'); }
  else { setupLevel(genLevel('defend', 1, seed)); beginWave(); }
}
function setupLevel(map) {
  const M = RUN.mode === 'campaign' ? MISSIONS[RUN.i] : { type: RUN.mode };
  G = { M, w: map.w, h: map.h, g: map.g, doors: new Map(), enemies: [], civs: [], bullets: [], nades: [], parts: [], picks: [], smokes: [], mines: [], strikes: [],
    time: 0, real: 0, slowT: 0, ts: 1, shake: 0, kick: 0, hurt: 0, ended: false, endT: 0, win: false, reason: '',
    shots: 0, hits: 0, hitIds: new Set(), sid: 0, kills: 0, dmg: 0, civLost: 0, timer: M.timer || 0, defuse: 0, hvtDead: false,
    bomb: null, stairs: null, cleared: false, hitT: 0, killT: 0, contact: false, beepT: 0, vis: [], cam: { x: 0, y: 0 },
    chain: 0, chainT: 0, mult: 1, ads: 0, dmgDirs: [], pw: { dd: 0, inf: 0, spd: 0 }, uavT: 0, boss: null, achGot: [], coins: 0,
    spawns: map.spawns || [], spawnQ: [], spawnT: 0, intermission: false,
    prev: new Int32Array(map.w * map.h), q: new Int32Array(map.w * map.h) };
  for (let y = 0; y < G.h; y++) for (let x = 0; x < G.w; x++) {
    if (G.g[y][x] === 'D') G.doors.set(y * G.w + x, { x, y, horiz: tile(x - 1, y) === '#' || tile(x + 1, y) === '#', open: false, kicked: false, side: 1, swing: 0, rot: 0, off: 18 });
    if (G.g[y][x] === 'S') G.stairs = { x: x * T + T / 2, y: y * T + T / 2, tx: x, ty: y };
  }
  const P = RUN.p; G.p = P;
  P.reloadT = 0; P.burstLeft = 0; P.flashT = 0;
  for (const e of map.ents) {
    const px = e.x * T + T / 2, py = e.y * T + T / 2;
    if (e.t === 'P') { P.x = px; P.y = py; }
    else if (ENEMY[e.t]) G.enemies.push(mkEnemy(e.t, px, py, RUN.level));
    else if (e.t === 'C') G.civs.push({ x: px, y: py, r: 10, hp: 50, dead: false, ang: rand(0, TAU) });
    else if (e.t === 'X') G.bomb = { x: px, y: py };
    else G.picks.push({ kind: e.t, x: px, y: py, taken: false });
  }
  P.ang = Math.atan2(G.h * T / 2 - P.y, G.w * T / 2 - P.x); inp.aim = P.ang;
  G.cam.x = P.x; G.cam.y = P.y;
  G.boss = G.enemies.find(e => e.kind === 'boss') || null;
  G.mapImg = prerender();
  G.decal = document.createElement('canvas'); G.decal.width = G.w * T; G.decal.height = G.h * T; G.dctx = G.decal.getContext('2d');
  inp.adsOn = false; inp.lookDX = 0;
  if (FPV()) {
    const d = G.dctx; for (const m of ['fill', 'fillRect', 'stroke', 'drawImage']) { const f = d[m].bind(d); d[m] = (...a) => { G.dd = 1; return f(...a); }; }
    r3Build(); R3.canvas.style.display = 'block'; document.body.classList.add('fpv');
  } else { if (R3.canvas) R3.canvas.style.display = 'none'; document.body.classList.remove('fpv'); }
  showScreen(null); running = true; paused = false;
  $('hud').classList.remove('hide'); $('touch').classList.remove('hide'); $('rot').classList.add('need'); $('coinPill').classList.add('hide');
  hudCache = {};
}
function mkEnemy(kind, x, y, lvl = 1) {
  const b = ENEMY[kind], inf = RUN.mode !== 'campaign', sc = inf ? 1 + .09 * (lvl - 1) : 1;
  return Object.assign({ kind, x, y, home: { x: (x / T) | 0, y: (y / T) | 0 }, ang: rand(0, TAU), state: 'idle', timer: rand(1, 4), path: null, goalK: -1,
    pathT: 0, seeT: 0, burst: 0, fireCd: rand(.3, 1), stun: 0, alert: false, last: null, inv: null, dead: false, strafe: 0, strafeT: 0, mark: 0, mf: 0, ppath: false, flee: null,
    burn: 0, aimT: 0, dmgMul: inf ? 1 + .04 * (lvl - 1) : 1, knowT: 0 }, b, { hp: b.hp * sc, maxhp: b.hp * sc });
}

/* ---------- infinity flow ---------- */
function waveList(n) {
  const list = [], total = Math.min(34, 3 + n * 2);
  for (let i = 0; i < total; i++) list.push(chooseKind(n, Math.random));
  if (n % 5 === 0) list.push('boss');
  return list;
}
function beginWave() {
  G.spawnQ = waveList(RUN.level); G.spawnT = 1.5; G.cleared = false; G.intermission = false;
  msg('Wave ' + RUN.level, 2); radio(RUN.level % 5 === 0 ? 'Boss inbound!' : 'Hostiles inbound. Hold the building');
}
function levelCleared() {
  if (G.cleared) return; G.cleared = true;
  const bonus = (RUN.mode === 'defend' ? 25 : 40) * RUN.level;
  const saved = G.civs.filter(c => !c.dead).length;
  earn(bonus + saved * 50, null);
  if (RUN.mode === 'defend') {
    save.stats.bestWave = Math.max(save.stats.bestWave, RUN.level); checkAch();
    msg('Wave ' + RUN.level + ' cleared', 2); radio('Wave clear  +' + bonus + ' coins');
    G.intermission = true; setTimeout(() => { if (G && !G.ended && running) openShop(); }, 1600);
  } else {
    msg('Floor clear', 2); radio('Floor clear  +' + (bonus + saved * 50) + ' coins. Get to the stairs');
  }
}
function nextLevel() {
  RUN.level++;
  if (RUN.mode === 'assault') {
    save.stats.bestFloor = Math.max(save.stats.bestFloor, RUN.level); checkAch();
    RUN.kills += G.kills; RUN.coins += G.coins;
    setupLevel(genLevel('assault', RUN.level, RUN.seed));
    msg('Floor ' + RUN.level + (RUN.level % 5 === 0 ? ' · Boss' : ''), 2);
  } else {
    showScreen(null); running = true; last = performance.now();
    const P = G.p; let added = 0;
    for (let i = 0; i < 80 && added < 2; i++) { const x = (rand(1, G.w - 1)) | 0, y = (rand(1, G.h - 1)) | 0; if (tile(x, y) === '.' && Math.hypot(x * T - P.x, y * T - P.y) > 3 * T) { G.picks.push({ kind: added ? 'p' : 'a', x: x * T + T / 2, y: y * T + T / 2, taken: false }); added++; } }
    beginWave();
  }
}
function openShop() {
  running = false;
  $('shopT').textContent = (RUN.mode === 'defend' ? 'Wave ' : 'Floor ') + RUN.level + ' cleared';
  $('shopSub').textContent = 'Resupply before ' + (RUN.mode === 'defend' ? 'wave ' : 'floor ') + (RUN.level + 1) + (((RUN.level + 1) % 5 === 0) ? '. A boss is coming.' : '.');
  renderShop(); showScreen('sShop');
}
const SHOP = [
  { id: 'ammo', name: 'Ammo refill', price: 60, desc: 'Both guns full', ok: P => P.w.some(w => w.res < w.st.res || w.mag < w.st.mag), buy: P => P.w.forEach(w => { w.res = w.st.res; w.mag = w.st.mag; }) },
  { id: 'heal', name: 'Field dressing', price: 70, desc: '+50 health', ok: P => P.hp < P.maxhp, buy: P => P.hp = Math.min(P.maxhp, P.hp + 50) },
  { id: 'armor', name: 'Armor plates', price: 80, desc: 'Armor full', ok: P => P.ar < P.maxar, buy: P => P.ar = P.maxar },
  { id: 'med', name: 'Medkit', price: 90, desc: 'Carry +1 medkit (max 5)', ok: P => P.meds < 5, buy: P => P.meds++ },
  { id: 'tac', name: 'Tactical grenade', price: 70, desc: '+1 ' + 'tactical', ok: P => P.tacN < 6, buy: P => P.tacN++ },
  { id: 'leth', name: 'Lethal grenade', price: 90, desc: '+1 lethal', ok: P => P.lethN < 5, buy: P => P.lethN++ },
  { id: 'uav', name: 'UAV', price: 150, desc: 'Reveals all enemies for 12s', ok: () => true, buy: P => P.uav++ },
  { id: 'air', name: 'Airstrike', price: 300, desc: '5 bombs where you aim', ok: () => true, buy: P => P.air++ }
];
function renderShop() {
  const P = RUN.p;
  $('shopCards').innerHTML = SHOP.map(s => `<button class="card ${s.ok(P) ? '' : 'lock'}" data-s="${s.id}" ${s.ok(P) ? '' : 'disabled'}>
    <span class="k"><i class="cn"></i> ${s.price}</span><b>${s.name}</b><p>${s.desc}</p></button>`).join('');
  $('shopCards').querySelectorAll('.card').forEach(c => c.onclick = () => { const s = SHOP.find(x => x.id === c.dataset.s); spend(s.price, () => s.buy(P)); renderShop(); });
}

/* ============================================================
   PRERENDER
   ============================================================ */
function prerender() {
  const c = document.createElement('canvas'); c.width = G.w * T; c.height = G.h * T; const x = c.getContext('2d');
  let seed = 7 + G.w * 13 + G.h; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const isOut = (tx, ty) => { const ch = tile(tx, ty); if (ch === ',' || ch === 'z') return true; if (ch === '.' || ch === 'S') return false;
    return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => tile(tx + a, ty + b) === ','); };
  for (let ty = 0; ty < G.h; ty++) for (let tx = 0; tx < G.w; tx++) {
    const ch = tile(tx, ty), px = tx * T, py = ty * T;
    if (ch === '#') continue;
    if (isOut(tx, ty)) {
      x.fillStyle = '#26302a'; x.fillRect(px, py, T, T);
      for (let i = 0; i < 5; i++) { x.fillStyle = rnd() < .5 ? '#2d3830' : '#202823'; x.fillRect(px + rnd() * T, py + rnd() * T, 2 + rnd() * 3, 2 + rnd() * 3); }
    } else {
      x.fillStyle = (tx + ty) % 2 ? '#3e444b' : '#3a4047'; x.fillRect(px, py, T, T);
      x.fillStyle = 'rgba(0,0,0,.16)'; x.fillRect(px, py, T, 1); x.fillRect(px, py, 1, T);
    }
    if (ch === 'z') { x.fillStyle = 'rgba(70,195,123,.22)'; x.fillRect(px, py, T, T); x.strokeStyle = 'rgba(70,195,123,.5)'; x.setLineDash([4, 4]); x.strokeRect(px + .5, py + .5, T - 1, T - 1); x.setLineDash([]); }
    if (ch === 'S') { x.fillStyle = '#23282e'; x.fillRect(px, py, T, T); for (let i = 0; i < 5; i++) { x.fillStyle = `rgb(${60 + i * 14},${66 + i * 14},${74 + i * 14})`; x.fillRect(px + 2, py + 2 + i * 5.6, T - 4, 4.4); } }
  }
  x.fillStyle = 'rgba(0,0,0,.3)';
  for (let ty = 0; ty < G.h; ty++) for (let tx = 0; tx < G.w; tx++) if (tile(tx, ty) === '#' || tile(tx, ty) === 'c') {
    if (tile(tx + 1, ty) !== '#') x.fillRect((tx + 1) * T, ty * T + 5, 6, T);
    if (tile(tx, ty + 1) !== '#') x.fillRect(tx * T + 5, (ty + 1) * T, T - 5, 6);
  }
  for (let ty = 0; ty < G.h; ty++) for (let tx = 0; tx < G.w; tx++) {
    const ch = tile(tx, ty), px = tx * T, py = ty * T;
    if (ch === '#') {
      x.fillStyle = '#6b737c'; x.fillRect(px, py, T, T);
      x.fillStyle = '#7f8891'; x.fillRect(px + 2, py + 2, T - 4, T - 4);
      x.fillStyle = '#2a2f35';
      if (tile(tx, ty - 1) !== '#') x.fillRect(px, py, T, 2);
      if (tile(tx, ty + 1) !== '#') x.fillRect(px, py + T - 2, T, 2);
      if (tile(tx - 1, ty) !== '#') x.fillRect(px, py, 2, T);
      if (tile(tx + 1, ty) !== '#') x.fillRect(px + T - 2, py, 2, T);
    } else if (ch === 'c') {
      x.fillStyle = '#5a3f22'; x.fillRect(px + 2, py + 2, T - 4, T - 4);
      x.fillStyle = '#86633a'; x.fillRect(px + 4, py + 4, T - 8, T - 8);
      x.strokeStyle = '#5a3f22'; x.lineWidth = 2; x.beginPath(); x.moveTo(px + 5, py + 5); x.lineTo(px + T - 5, py + T - 5); x.moveTo(px + T - 5, py + 5); x.lineTo(px + 5, py + T - 5); x.stroke();
    }
  }
  return c;
}

/* ============================================================
   EFFECTS
   ============================================================ */
function part(p) { if (G.parts.length < 600) G.parts.push(p); }
function blood(x, y, a, n) {
  for (let i = 0; i < n; i++) { const s = rand(40, 200), aa = a + rand(-.6, .6); part({ k: 'b', x, y, vx: Math.cos(aa) * s, vy: Math.sin(aa) * s, life: rand(.2, .5), max: .5, size: rand(1.5, 3.5) }); }
  const d = G.dctx; d.fillStyle = 'rgba(110,12,14,.55)';
  for (let i = 0; i < 3; i++) { d.beginPath(); d.arc(x + Math.cos(a) * rand(4, 22) + rand(-5, 5), y + Math.sin(a) * rand(4, 22) + rand(-5, 5), rand(1.5, 4.5), 0, TAU); d.fill(); }
}
function sparks(x, y, a, n, col) { for (let i = 0; i < n; i++) { const s = rand(60, 260), aa = a + rand(-1, 1); part({ k: 's', x, y, vx: Math.cos(aa) * s, vy: Math.sin(aa) * s, life: rand(.08, .25), max: .25, col }); } }
function smoke(x, y, n, sz) { for (let i = 0; i < n; i++) part({ k: 'm', x: x + rand(-10, 10), y: y + rand(-10, 10), vx: rand(-25, 25), vy: rand(-25, 25), life: rand(.8, 1.8), max: 1.8, size: sz * rand(.6, 1.2) }); }
function floatText(x, y, t, col = '#f2b632') { part({ k: 't', x, y: y - 14, vx: 0, vy: -34, life: 1.1, max: 1.1, t, col }); }
let msgTO = 0, radioTO = 0;
function msg(t, dur = 1.4) { const m = $('msg'); m.textContent = t; m.classList.add('on'); clearTimeout(msgTO); msgTO = setTimeout(() => m.classList.remove('on'), dur * 1000); }
function radio(t) { const r = $('radio'); r.textContent = '▸ ' + t; r.classList.add('on'); clearTimeout(radioTO); radioTO = setTimeout(() => r.classList.remove('on'), 2600); }

/* ============================================================
   NOISE / ALERT
   ============================================================ */
function noise(x, y, rT) {
  for (const e of G.enemies) {
    if (e.dead || e.stun > 0 || e.state === 'combat') continue;
    let R = rT * T * DIFF.hear[save.diff]; if (!losXY(e.x, e.y, x, y)) R *= .55;
    if (Math.hypot(e.x - x, e.y - y) < R) { e.state = 'investigate'; e.alert = true; e.inv = { x: x + rand(-24, 24), y: y + rand(-24, 24) }; e.path = null; e.mark = 1.5; }
  }
}
function alertNear(src) {
  for (const e of G.enemies) {
    if (e === src || e.dead || e.state === 'combat' || e.stun > 0) continue;
    const d = dist(e, src);
    if (d < 4 * T || (d < 8 * T && losXY(e.x, e.y, src.x, src.y))) { e.state = 'hunt'; e.alert = true; e.last = { x: G.p.x, y: G.p.y }; e.path = null; e.mark = 1.2; }
  }
}

/* ============================================================
   COINS / KILLS
   ============================================================ */
function earn(n, at) {
  const v = Math.round(n * (perk('bounty') ? 1.25 : 1));
  G.coins += v; addCoins(v);
  if (at) floatText(at.x, at.y, '+' + v);
}
function allClearCheck() {
  const alive = G.enemies.filter(x => !x.dead).length;
  if (alive === 0 && !(RUN.mode === 'defend' && G.spawnQ.length)) {
    if (RUN.mode === 'campaign') { if (!G.secure) { G.secure = true; msg('Area secure', 2); if (G.M.type === 'rescue') endMission(true, 'Hostages rescued'); } }
    else levelCleared();
  } else if (alive === 1 && RUN.mode === 'campaign' && !G.oneLeft) { G.oneLeft = true; radio('One hostile left'); }
}
function killEnemy(e, ang, src, wid) {
  e.dead = true; G.kills++; G.killT = .3; snd('kill');
  const st = save.stats; st.kills++;
  let bonus = 0, tag = '';
  if (e.stun > 0) { bonus += 10; st.stunKills++; tag = 'Tactical'; }
  if (src === 'knife') { bonus += 15; st.knifeKills++; tag = 'Knife'; }
  if (src === 'gun' && e.lastTag === 'head') { bonus += 15; st.headshots = (st.headshots || 0) + 1; tag = 'Headshot'; snd('head'); }
  else if (src === 'gun' && e.lastTag === 'crit') { bonus += 5; tag = tag || 'Critical'; }
  if (src === 'boom') { bonus += 5; st.boomKills++; }
  if (e.kind === 'boss') st.bosses++;
  if (wid && src === 'gun') gunSave(wid).kills++;
  G.chain++; G.chainT = 4.5;
  G.mult = G.chain >= 6 ? 3 : G.chain >= 3 ? 2 : 1;
  if (G.chain === 3) { G.p.uav++; radio('Kill streak: UAV ready'); snd('radar'); }
  if (G.chain === 5) { G.p.air++; radio('Kill streak: airstrike ready'); snd('radar'); }
  earn((e.coin + bonus) * G.mult, e);
  if (tag) floatText(e.x, e.y - 14, tag, '#9fe0b4');
  drawBody(G.dctx, e.x + Math.cos(ang) * 6, e.y + Math.sin(ang) * 6, ang, e.col, e.vest, e.head, e.r, true);
  const d = G.dctx; d.fillStyle = 'rgba(100,10,12,.5)'; d.beginPath(); d.arc(e.x + Math.cos(ang) * 6, e.y + Math.sin(ang) * 6, rand(10, 15), 0, TAU); d.fill();
  if (e.kind === 'rusher') { const ex = e.x, ey = e.y, g0 = G; setTimeout(() => { if (G === g0) explode(ex, ey, 2.6 * T, 140, { self: 1 }); }, 120); }
  if (RUN.mode !== 'campaign') {
    const r = Math.random();
    if (r < .06) G.picks.push({ kind: 'p', x: e.x, y: e.y, taken: false });
    else if (r < .3) G.picks.push({ kind: 'm', x: e.x, y: e.y, taken: false });
  }
  if (e.kind === 'hvt') { G.hvtDead = true; msg('HVT down', 2); radio('Jackpot. HVT eliminated, get to extraction.'); }
  else if (e.kind === 'boss') { msg('Boss down', 2); radio('Boss eliminated  +' + e.coin); }
  else if (Math.random() < .5) radio(pick(['Tango down', 'Hostile down', 'Got him', 'Target neutralized']));
  allClearCheck();
  checkAch();
}

/* ============================================================
   COMBAT
   ============================================================ */
function shoot(o, team, ang, dmg, speed, range, extra) {
  G.bullets.push(Object.assign({ x: o.x + Math.cos(ang) * 16 + Math.cos(ang + 1.57) * 4, y: o.y + Math.sin(ang) * 16 + Math.sin(ang + 1.57) * 4,
    vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, life: range / speed, dmg, team, dead: false }, extra));
}
const curW = () => G.p.w[G.p.wi];
function fireOne() {
  const P = G.p, w = curW(), st = w.st;
  if (!(G.pw.inf > 0)) w.mag--;
  G.shots++; const sid = ++G.sid;
  const spr = st.spread * (P.moving ? (st.grip ? 1.15 : 1.5) : 1) * (FPV() ? .8 - .45 * G.ads : 1);
  const dmg = st.dmg * (G.pw.dd > 0 ? 2 : 1), am = save.ammo;
  for (let i = 0; i < st.pellets; i++) {
    const extra = { sid, wid: w.id, pierce: st.pierce, proj: st.proj, ap: am === 'ap', hp: am === 'hp', inc: am === 'inc', xp: am === 'exp' && !st.proj, hitSet: null, pel: st.pellets > 1, critC: WEAPONS[w.id].cls === 'Sniper' ? .15 : .07 };
    shoot(P, 'p', P.ang + rand(-spr, spr) + (st.pellets > 1 ? rand(-.03, .03) : 0), dmg, st.speed * rand(.95, 1.05), st.range * (st.pellets > 1 ? rand(.8, 1.1) : 1), extra);
  }
  P.mf = st.proj === 'bolt' ? 0 : .05; G.kick = st.kick * (st.grip ? .6 : 1); G.shake = Math.max(G.shake, st.kick * .6 * (st.grip ? .6 : 1));
  if (!st.proj) { const a = P.ang + 1.57; part({ k: 'c', x: P.x + Math.cos(P.ang) * 8, y: P.y + Math.sin(P.ang) * 8, vx: Math.cos(a) * rand(60, 120), vy: Math.sin(a) * rand(60, 120), life: .6, max: .6, rot: rand(0, 6) }); }
  snd(st.proj === 'bolt' ? 'bow' : st.proj === 'gren' ? 'gl' : st.supp ? 'sup' : st.pellets > 1 ? 'sg' : (WEAPONS[w.id].cls === 'Pistol' && w.id !== 'rev') ? 'pistol' : st.dmg > 50 ? 'heavyshot' : 'shot');
  noise(P.x, P.y, st.noise * (perk('ghost') ? .5 : 1));
}
function pTrigger() {
  const P = G.p, w = curW(), st = w.st;
  if (P.reloadT > 0 || P.cd > 0 || P.burstLeft > 0 || G.ended) return;
  if (w.mag <= 0) { if (w.res > 0) startReload(); else { snd('empty'); P.cd = .3; } return; }
  if (st.burst) { P.burstLeft = G.pw.inf > 0 ? st.burst : Math.min(st.burst, w.mag); P.burstT = 0; return; }
  fireOne(); P.cd = st.rate;
  if (w.mag === 0 && w.res > 0) setTimeout(() => { if (G && G.p === P && curW() === w && w.mag === 0) startReload(); }, 180);
}
function startReload() {
  const P = G.p, w = curW();
  if (P.reloadT > 0 || w.mag >= w.st.mag || w.res <= 0) return;
  P.reloadT = w.st.reload; P.burstLeft = 0; snd('reload'); radio('Reloading');
}
function swapW() { const P = G.p; P.wi = 1 - P.wi; P.reloadT = 0; P.burstLeft = 0; P.cd = perk('hands') ? .15 : .3; snd('reload'); }
function throwNade(which) {
  const P = G.p; if (G.ended) return;
  const kind = which === 'tac' ? P.tac : P.leth, nkey = which === 'tac' ? 'tacN' : 'lethN';
  if (P[nkey] <= 0) return;
  P[nkey]--;
  if (kind === 'clay') { G.mines.push({ x: P.x + Math.cos(P.ang) * 20, y: P.y + Math.sin(P.ang) * 20, ang: P.ang, arm: 1 }); snd('bounce'); radio('Claymore placed'); return; }
  snd('throw');
  G.nades.push({ kind, x: P.x + Math.cos(P.ang) * 14, y: P.y + Math.sin(P.ang) * 14, vx: Math.cos(P.ang) * 330, vy: Math.sin(P.ang) * 330, t: kind === 'flash' ? 1.3 : kind === 'smoke' ? 1.2 : 2.0, rot: 0 });
  radio({ flash: 'Flashbang out!', frag: 'Frag out!', smoke: 'Smoke out!' }[kind]);
}
function knife() {
  const P = G.p; if (G.ended || P.knifeCd > 0 || P.hp <= 0) return;
  P.knifeCd = .55; P.knifeT = .18; snd('swish');
  let best = null, bd = 1.6 * T;
  for (const e of G.enemies) { if (e.dead) continue; const d = dist(e, P), a = Math.abs(angDiff(P.ang, Math.atan2(e.y - P.y, e.x - P.x))); if (d < bd && (a < 1.3 || d < e.r + P.r + 4) && losXY(P.x, P.y, e.x, e.y)) { bd = d; best = e; } }
  if (best) { hurtEnemy(best, best.kind === 'boss' ? 180 : 9999, Math.atan2(best.y - P.y, best.x - P.x), undefined, 'knife'); G.shake = 5; }
}
function useMed() { const P = G.p; if (G.ended || P.meds <= 0 || P.hp >= P.maxhp) return; P.meds--; P.hp = Math.min(P.maxhp, P.hp + 50); snd('pick'); radio('Medkit used'); }
function useStreak() {
  const P = G.p; if (G.ended) return;
  if (P.air > 0) {
    P.air--; snd('jet'); radio('Airstrike inbound! Get clear');
    for (let i = 0; i < 5; i++) { const d = (4 + i * 1.5) * T; G.strikes.push({ x: clamp(P.x + Math.cos(P.ang) * d, T, G.w * T - T), y: clamp(P.y + Math.sin(P.ang) * d, T, G.h * T - T), t: 1.4 + i * .22 }); }
  } else if (P.uav > 0) { P.uav--; G.uavT = 12; snd('radar'); radio('UAV online'); }
}
function hurtEnemy(e, dmg, ang, sid, src = 'gun', b) {
  if (e.dead) return;
  if (e.armor && !(b && b.ap)) dmg *= e.armor;
  if (b) { if (b.ap && e.armor) dmg *= 1.3; if (b.hp) dmg *= e.armor ? .8 : 1.25; if (b.inc) e.burn = 3; }
  e.hp -= dmg;
  if (src !== 'burn') { blood(e.x, e.y, ang, 6); G.hitT = .15; G.hitHead = b && b.tag === 'head' ? .25 : 0; snd(G.hitHead ? 'head' : 'hit'); }
  e.lastTag = b ? b.tag : null;
  if (b && b.tag && !(G.tagSids || (G.tagSids = new Set())).has(b.sid)) { G.tagSids.add(b.sid); if (e.hp > 0) floatText(e.x, e.y - 10, b.tag === 'head' ? 'HEADSHOT' : 'CRIT', b.tag === 'head' ? '#ff5a5a' : '#ffa53a'); }
  if (sid !== undefined && !G.hitIds.has(sid)) { G.hitIds.add(sid); G.hits++; }
  if (e.state !== 'combat' && e.stun <= 0) { e.state = 'hunt'; e.alert = true; e.last = { x: G.p.x, y: G.p.y }; e.path = null; e.ang = Math.atan2(G.p.y - e.y, G.p.x - e.x); }
  if (e.hp <= 0) killEnemy(e, ang, src, b && b.wid);
}
function hurtPlayer(dmg, ang) {
  const P = G.p; if (P.hp <= 0 || (G.ended && G.win)) return;
  const a = Math.min(P.ar, dmg * .6); P.ar -= a; P.hp -= dmg - a; G.dmg += dmg;
  G.hurt = Math.min(1, G.hurt + .45); G.shake = Math.max(G.shake, 5); snd('hurt');
  G.dmgDirs.push({ a: ang + Math.PI, t: 1.2 });
  blood(P.x, P.y, ang, 4);
  if (P.hp <= 0) { P.hp = 0; drawBody(G.dctx, P.x, P.y, ang, '#3a5566', '#22333d', '#5c7a61', 11, true); endMission(false, 'Operator down'); }
}
function hurtCiv(c, dmg, ang, byPlayer) {
  if (c.dead) return;
  c.hp -= dmg; blood(c.x, c.y, ang, 5);
  if (c.hp <= 0) {
    c.dead = true; G.civLost++;
    drawBody(G.dctx, c.x, c.y, ang, '#d9b13b', '#a3842a', '#3b2a1e', 10, true);
    if (G.M.type === 'rescue') endMission(false, 'Hostage killed');
    else { radio(byPlayer ? 'Civilian down. Watch your fire!' : 'Civilian casualty'); if (byPlayer && RUN.mode !== 'campaign') { G.coins -= 50; addCoins(-50); floatText(c.x, c.y, '-50', '#ff6b6b'); } }
  }
}
function breach(d) {
  const P = G.p, cx = d.x * T + T / 2, cy = d.y * T + T / 2;
  d.open = true; d.kicked = true;
  d.side = d.horiz ? (P.y < cy ? 1 : -1) : (P.x < cx ? -1 : 1);
  d.rot = rand(-.5, .5); d.off = rand(16, 24);
  snd('kick', cx, cy); G.shake = 9; noise(cx, cy, 12);
  for (let i = 0; i < 10; i++) { const a = rand(0, TAU); part({ k: 'd', x: cx, y: cy, vx: Math.cos(a) * rand(40, 160), vy: Math.sin(a) * rand(40, 160), life: rand(.3, .7), max: .7, rot: rand(0, 6) }); }
  smoke(cx, cy, 5, 12);
  let slow = false;
  for (const e of G.enemies) {
    if (e.dead) continue;
    const dd = Math.hypot(e.x - cx, e.y - cy);
    if (dd < 3.4 * T && losXY(cx, cy, e.x, e.y)) { e.stun = Math.max(e.stun, (2.4 - dd / (3.4 * T)) * (e.kind === 'boss' ? .3 : 1)); e.last = { x: P.x, y: P.y }; e.alert = true; if (dd < 1.4 * T) hurtEnemy(e, 30, Math.atan2(e.y - cy, e.x - cx)); }
    if (dd < 7 * T) slow = true;
  }
  if (slow) { G.slowT = 1.1; msg('Breach!', .9); } else radio('Breaching');
}
function explode(x, y, R, dmg, o = {}) {
  const P = G.p, small = R < 1.6 * T;
  snd(small ? 'pop' : 'boom', x, y);
  G.shake = Math.max(G.shake, (small ? 3 : 16) - Math.min(10, Math.hypot(P.x - x, P.y - y) / T));
  part({ k: 'x', x, y, vx: 0, vy: 0, life: .4, max: .4, size: R });
  for (let i = 0; i < (small ? 6 : 26); i++) { const a = rand(0, TAU), s = rand(80, 320) * (small ? .5 : 1); part({ k: 'e', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(.25, .6), max: .6, size: rand(3, 7) * (small ? .6 : 1) }); }
  smoke(x, y, small ? 3 : 14, small ? 10 : 22);
  const d = G.dctx; const g = d.createRadialGradient(x, y, 2, x, y, R * .55); g.addColorStop(0, 'rgba(10,10,10,.7)'); g.addColorStop(1, 'rgba(10,10,10,0)');
  d.fillStyle = g; d.beginPath(); d.arc(x, y, R * .55, 0, TAU); d.fill();
  const hit = (q, fn) => { const dd = Math.hypot(q.x - x, q.y - y); if (dd < R + (q.r || 0) && losXY(x, y, q.x, q.y)) fn(dmg * clamp(1 - dd / R, .15, 1) + dmg * .1, Math.atan2(q.y - y, q.x - x)); };
  G.enemies.forEach(e => { if (!e.dead) hit(e, (dm, a) => { if (!small) e.stun = Math.max(e.stun, .5); hurtEnemy(e, dm, a, o.sid, 'boom'); }); });
  G.civs.forEach(c => hit(c, (dm, a) => hurtCiv(c, dm, a, true)));
  if (P.hp > 0 && o.self) hit(P, (dm, a) => hurtPlayer(dm * o.self, a));
  if (!small) for (const dr of G.doors.values()) if (!dr.open && Math.hypot(dr.x * T + T / 2 - x, dr.y * T + T / 2 - y) < 1.7 * T) { dr.open = dr.kicked = true; dr.side = 1; dr.rot = rand(-.6, .6); dr.off = 18; }
  noise(x, y, small ? 8 : 22);
}
function detonate(n) {
  const P = G.p;
  if (n.kind === 'flash') {
    snd('flash', n.x, n.y); part({ k: 'f', x: n.x, y: n.y, vx: 0, vy: 0, life: .35, max: .35, size: 7 * T }); smoke(n.x, n.y, 6, 10); sparks(n.x, n.y, 0, 14, '#fff');
    for (const e of G.enemies) {
      if (e.dead) continue; const d = Math.hypot(e.x - n.x, e.y - n.y);
      if (d < 8 * T && losXY(e.x, e.y, n.x, n.y)) { e.stun = Math.max(e.stun, (1.3 + 3 * (1 - d / (8 * T))) * (e.kind === 'boss' ? .35 : 1)); e.alert = true; e.last = { x: P.x, y: P.y }; }
    }
    const d = Math.hypot(P.x - n.x, P.y - n.y);
    if (P.hp > 0 && d < 7 * T && losXY(P.x, P.y, n.x, n.y)) {
      const facing = Math.cos(angDiff(P.ang, Math.atan2(n.y - P.y, n.x - P.x)));
      P.flashT = Math.max(P.flashT, 3.2 * (1 - d / (7 * T)) * (facing > 0 ? 1 : .4));
    }
    noise(n.x, n.y, 16);
  } else if (n.kind === 'smoke') { snd('smoke', n.x, n.y); G.smokes.push({ x: n.x, y: n.y, r: 3.2 * T, t: 14 }); }
  else explode(n.x, n.y, 3.8 * T, 170, { self: .6 });
}
function endMission(win, reason) {
  if (G.ended) return;
  G.ended = true; G.win = win; G.reason = reason; G.endT = 2.2; G.slowT = 1.2;
  msg(win ? 'Mission complete' : reason, 2.2); snd(win ? 'win' : 'lose');
}

/* ============================================================
   ENEMY AI
   ============================================================ */
function turnTo(e, a, dt, spd) { const d = angDiff(e.ang, a); e.ang += clamp(d, -spd * dt, spd * dt); }
function stepToward(e, x, y, dt, mul, face) {
  const a = Math.atan2(y - e.y, x - e.x), s = Math.min(e.spd * mul * dt, Math.hypot(x - e.x, y - e.y));
  move(e, Math.cos(a) * s, Math.sin(a) * s);
  if (face) turnTo(e, a, dt, 6);
}
function goTo(e, x, y, dt, mul, face = true) {
  const tx = (x / T) | 0, ty = (y / T) | 0, k = ty * G.w + tx;
  e.pathT -= dt;
  if (!e.path || e.goalK !== k || e.pathT <= 0) {
    e.path = findPath((e.x / T) | 0, (e.y / T) | 0, tx, ty); e.goalK = k; e.pathT = .8;
    if (!e.path) return true;
  }
  if (!e.path.length) { if (Math.hypot(x - e.x, y - e.y) < 6) return true; stepToward(e, x, y, dt, mul, face); return false; }
  const n = e.path[0], dr = doorAt(n.tx, n.ty);
  if (dr && !dr.open && Math.hypot(n.x - e.x, n.y - e.y) < T * 1.25) { dr.open = true; dr.swing = 0; dr.side = dr.horiz ? (e.y < n.y ? 1 : -1) : (e.x < n.x ? -1 : 1); snd('door', n.x, n.y, .7); }
  if (Math.hypot(n.x - e.x, n.y - e.y) < 5) { e.path.shift(); return false; }
  stepToward(e, n.x, n.y, dt, mul, face); return false;
}
function enemyFire(e, dt, toP) {
  e.fireCd -= dt; if (e.fireCd > 0) return;
  const spr = DIFF.spread[save.diff] + (G.p.moving ? .035 : 0), dmg = DIFF.dmg[save.diff] * e.dmgMul;
  switch (e.wpn) {
    case 'shotgun': for (let i = 0; i < 5; i++) shoot(e, 'e', toP + rand(-spr * 1.8, spr * 1.8), dmg * .5, 1050, 420); e.fireCd = rand(1.0, 1.4); snd('sg', e.x, e.y, .8); break;
    case 'pistol': shoot(e, 'e', toP + rand(-spr, spr), dmg, 1200, 800); e.fireCd = rand(.45, .8); snd('pistol', e.x, e.y, .8); break;
    case 'lmg': if (e.burst <= 0) e.burst = 8; shoot(e, 'e', toP + rand(-spr * 1.3, spr * 1.3), dmg * .9, 1250, 900); e.burst--; e.fireCd = e.burst > 0 ? .08 : rand(1, 1.4); snd('heavyshot', e.x, e.y, .7); break;
    case 'sniper': shoot(e, 'e', toP + rand(-.01, .01), dmg * 4.2, 2400, 1600); e.fireCd = rand(2.4, 3); e.aimT = 0; snd('heavyshot', e.x, e.y); break;
    case 'rifle': if (e.burst <= 0) e.burst = 3; shoot(e, 'e', toP + rand(-spr, spr), dmg, 1200, 850); e.burst--; e.fireCd = e.burst > 0 ? .1 : rand(.7, 1.2); snd('eshot', e.x, e.y); break;
  }
  e.mf = .05;
}
function updEnemy(e, dt) {
  if (e.dead) return;
  e.mark = Math.max(0, e.mark - dt); e.mf = Math.max(0, e.mf - dt);
  if (e.burn > 0) { e.burn -= dt; hurtEnemy(e, 16 * dt, 0, undefined, 'burn'); if (Math.random() < .5) part({ k: 'e', x: e.x + rand(-6, 6), y: e.y + rand(-6, 6), vx: rand(-10, 10), vy: rand(-40, -10), life: .4, max: .4, size: 3 }); if (e.dead) return; }
  if (e.stun > 0) { e.stun -= dt; e.ang += dt * 2.5; e.aimT = 0; if (e.stun <= 0) { e.state = 'hunt'; e.path = null; e.seeT = 0; } return; }
  const P = G.p, d = dist(e, P), toP = Math.atan2(P.y - e.y, P.x - e.x);
  if (RUN.mode === 'defend' && e.state !== 'combat') { e.knowT -= dt; if (e.knowT <= 0) { e.knowT = 2; e.state = 'hunt'; e.alert = true; e.last = { x: P.x + rand(-40, 40), y: P.y + rand(-40, 40) }; e.path = null; } }
  const range = e.kind === 'sniper' ? 22 * T : 13 * T;
  const fov = e.alert ? 1.9 : 1.1;
  const sees = P.hp > 0 && d < range && (Math.abs(angDiff(e.ang, toP)) < fov || d < 2.2 * T) && eyesXY(e.x, e.y, P.x, P.y);
  if (sees) {
    if (e.state !== 'combat') { e.state = 'combat'; e.alert = true; e.mark = 1; if (!G.contact) { G.contact = true; radio('Contact!'); } alertNear(e); }
    e.last = { x: P.x, y: P.y }; e.seeT += dt;
    turnTo(e, toP, dt, e.kind === 'boss' ? 3 : 7);
    const react = DIFF.react[save.diff] * (RUN.mode === 'campaign' ? 1 : Math.max(.6, 1 - .03 * (RUN.level - 1)));
    if (e.kind === 'rusher') {
      goTo(e, P.x, P.y, dt, 1, true);
      if (d < 1.3 * T) { e.dead = true; explode(e.x, e.y, 2.6 * T, 120, { self: 1 }); allClearCheck(); }
      return;
    }
    if (e.kind === 'hvt' && d < 9 * T) {
      if (!e.flee || Math.hypot(e.flee.x - e.x, e.flee.y - e.y) < T) {
        for (let i = 0; i < 30; i++) { const tx = (rand(1, G.w - 1)) | 0, ty = (rand(1, G.h - 1)) | 0; if (passable(tx, ty) && Math.hypot(tx * T - P.x, ty * T - P.y) > 12 * T) { e.flee = { x: tx * T + T / 2, y: ty * T + T / 2 }; break; } }
      }
      if (e.flee) goTo(e, e.flee.x, e.flee.y, dt, 1, false);
    } else if (e.kind === 'sniper') {
      if (d < 5 * T) { const a = toP + Math.PI; move(e, Math.cos(a) * e.spd * .7 * dt, Math.sin(a) * e.spd * .7 * dt); }
    } else if (((e.kind === 'heavy' || e.kind === 'shield') && d > 3 * T) || (e.kind === 'boss' && d > 5 * T) || d > 7 * T) goTo(e, P.x, P.y, dt, .9, false);
    else {
      e.strafeT -= dt; if (e.strafeT <= 0) { e.strafe = rand(-1, 1); e.strafeT = rand(.6, 1.6); }
      const a = toP + 1.57; move(e, Math.cos(a) * e.strafe * e.spd * .5 * dt, Math.sin(a) * e.strafe * e.spd * .5 * dt);
    }
    if (e.kind === 'sniper') { e.aimT += dt; if (e.aimT > 1.4 && e.seeT > react) enemyFire(e, dt, toP); }
    else if (e.seeT > react && Math.abs(angDiff(e.ang, toP)) < .35) enemyFire(e, dt, toP);
    return;
  }
  e.aimT = Math.max(0, e.aimT - dt * 2);
  e.seeT = Math.max(0, e.seeT - dt * .5);
  if (e.state === 'combat') { e.state = 'hunt'; e.path = null; }
  if (e.state === 'hunt' || e.state === 'investigate') {
    const tg = e.state === 'hunt' ? e.last : e.inv;
    if (!tg || goTo(e, tg.x, tg.y, dt, e.kind === 'rusher' ? 1 : e.state === 'hunt' ? 1 : .75)) { e.state = 'search'; e.timer = rand(3, 5); }
  } else if (e.state === 'search') {
    e.timer -= dt; e.ang += dt * 1.8 * Math.sin(G.time * 1.3 + e.home.x);
    if (e.timer <= 0) { e.state = 'idle'; e.timer = rand(1, 3); }
  } else {
    if (e.ppath) { if (goTo(e, e.pt.x, e.pt.y, dt, .45)) { e.ppath = false; e.timer = rand(1.5, 4); } }
    else {
      e.timer -= dt; e.ang += Math.sin(G.time * .7 + e.home.x) * dt * .5;
      if (e.timer <= 0 && e.kind !== 'hvt' && e.kind !== 'sniper') {
        const tx = e.home.x + ((rand(-4, 5)) | 0), ty = e.home.y + ((rand(-4, 5)) | 0);
        if (passable(tx, ty) && tile(tx, ty) !== 'D') { e.pt = { x: tx * T + T / 2, y: ty * T + T / 2 }; e.ppath = true; e.path = null; } else e.timer = .5;
      }
    }
  }
}

/* ============================================================
   UPDATE
   ============================================================ */
function update(rdt) {
  G.real += rdt;
  if (G.slowT > 0) { G.slowT -= rdt; G.ts = .32; } else G.ts = Math.min(1, G.ts + rdt * 3);
  const dt = rdt * G.ts, P = G.p;
  G.time += dt;
  if (G.ended) { G.endT -= rdt; if (G.endT <= 0 && running) { running = false; showResults(); return; } }
  for (const k of ['dd', 'inf', 'spd']) G.pw[k] = Math.max(0, G.pw[k] - dt);
  G.uavT = Math.max(0, G.uavT - dt);
  G.chainT -= dt; if (G.chainT <= 0 && G.chain) { G.chain = 0; G.mult = 1; }

  if (P.hp > 0 && !(G.ended && G.win)) {
    let mx = inp.mx, my = inp.my;
    const k = inp.keys; if (k.KeyW || k.ArrowUp) my -= 1; if (k.KeyS || k.ArrowDown) my += 1; if (k.KeyA || k.ArrowLeft) mx -= 1; if (k.KeyD || k.ArrowRight) mx += 1;
    const ml = Math.hypot(mx, my); if (ml > 1) { mx /= ml; my /= ml; }
    const st = curW().st;
    const defusing = G.bomb && inp.interact && Math.hypot(G.bomb.x - P.x, G.bomb.y - P.y) < 1.5 * T;
    const fire = FPV() ? fpvControl(P, st, defusing, dt, rdt) : tdControl(P, mx, my, st, defusing, dt, rdt);
    P.cd -= dt; P.mf = Math.max(0, P.mf - dt); P.knifeCd -= dt; P.knifeT = Math.max(0, P.knifeT - dt);
    if (P.reloadT > 0) { P.reloadT -= dt; if (P.reloadT <= 0) { const w = curW(), take = Math.min(w.st.mag - w.mag, w.res); w.mag += take; w.res -= take; P.reloadT = 0; } }
    if (P.burstLeft > 0) { P.burstT -= dt; if (P.burstT <= 0) { if (curW().mag > 0 || G.pw.inf > 0) fireOne(); P.burstLeft--; P.burstT = st.bd; if (P.burstLeft <= 0) { P.cd = st.rate; if (curW().mag <= 0) startReload(); } } }
    else if (fire && !defusing) pTrigger();
    G.near = null;
    let bestD = 1.45 * T;
    for (const d of G.doors.values()) { if (d.open) continue; const dd = Math.hypot(d.x * T + T / 2 - P.x, d.y * T + T / 2 - P.y); if (dd < bestD) { bestD = dd; G.near = d; } }
    if (inp.interactPress && G.near) breach(G.near);
    inp.interactPress = false;
    if (G.bomb && !G.ended) {
      if (defusing) { G.defuse += dt; if (G.defuse >= 4) { G.defuse = 4; endMission(true, 'Bomb defused'); } }
      else G.defuse = Math.max(0, G.defuse - dt * 2);
    }
    for (const p of G.picks) {
      if (p.taken || Math.hypot(p.x - P.x, p.y - P.y) > 20) continue;
      if (p.kind === '+') { if (P.hp < P.maxhp || P.ar < P.maxar) { P.hp = Math.min(P.maxhp, P.hp + 45); P.ar = Math.min(P.maxar, P.ar + 25); p.taken = true; radio('Patched up'); snd('pick'); } }
      else if (p.kind === 'a') { P.w.forEach(w => w.res = w.st.res); P.lethN++; p.taken = true; radio('Ammo + grenade'); snd('pick'); }
      else if (p.kind === 'm') { P.w.forEach(w => w.res = Math.min(w.st.res, w.res + w.st.mag)); p.taken = true; snd('pick'); floatText(P.x, P.y, 'Ammo', '#c7d0d9'); }
      else if (p.kind === 'b') { const w = P.w.find(w => w.id === 'xbow'); if (w) { w.res++; p.taken = true; snd('pick'); } }
      else if (p.kind === 'p') {
        p.taken = true; snd('power');
        const t = pick(['dd', 'inf', 'spd', 'hp']);
        if (t === 'hp') { P.hp = P.maxhp; P.ar = P.maxar; msg('Full health', 1.2); }
        else { G.pw[t] = 15; msg({ dd: 'Double damage', inf: 'Infinite ammo', spd: 'Speed boost' }[t], 1.2); }
      }
    }
    if (G.M.type === 'hvt' && G.hvtDead && tile((P.x / T) | 0, (P.y / T) | 0) === 'z') endMission(true, 'Extracted');
    if (RUN.mode === 'assault' && G.cleared && G.stairs && !G.intermission && Math.hypot(G.stairs.x - P.x, G.stairs.y - P.y) < 18) { G.intermission = true; openShop(); return; }
  }
  P.flashT = Math.max(0, P.flashT - rdt);
  if (ringGain) ringGain.gain.value = save.snd ? Math.min(.05, P.flashT * .02) : 0;

  if (G.M.type === 'bomb' && !G.ended) {
    G.timer -= dt; G.beepT -= dt;
    if (G.beepT <= 0) { snd('beep', G.bomb.x, G.bomb.y, 1.4); G.beepT = G.timer < 20 ? .35 : G.timer < 60 ? .7 : 1.2; }
    if (G.timer <= 0) { G.timer = 0; explode(G.bomb.x, G.bomb.y, 6 * T, 400, { self: 1 }); G.shake = 25; endMission(false, 'The bomb went off'); }
  }
  if (RUN.mode === 'defend' && !G.ended && G.spawnQ.length) {
    G.spawnT -= dt;
    if (G.spawnT <= 0 && G.enemies.filter(e => !e.dead).length < 12 + RUN.level) {
      const far = G.spawns.filter(s => Math.hypot(s[0] * T - P.x, s[1] * T - P.y) > 11 * T);
      const s = pick(far.length ? far : G.spawns), kind = G.spawnQ.shift();
      const e = mkEnemy(kind, s[0] * T + T / 2, s[1] * T + T / 2, RUN.level);
      e.state = 'hunt'; e.alert = true; e.last = { x: P.x, y: P.y };
      G.enemies.push(e); if (kind === 'boss') { G.boss = e; radio('Boss on the field!'); }
      G.spawnT = rand(.5, 1.1);
    }
  }
  for (const e of G.enemies) updEnemy(e, dt);
  if (G.enemies.length > 60) G.enemies = G.enemies.filter(e => !e.dead);
  const bodies = [P, ...G.enemies.filter(e => !e.dead), ...G.civs.filter(c => !c.dead)];
  for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) {
    const a = bodies[i], b = bodies[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), m = a.r + b.r;
    if (d > 0 && d < m) { const push = (m - d) / 2, ux = dx / d, uy = dy / d; a.x -= ux * push; a.y -= uy * push; b.x += ux * push; b.y += uy * push; collide(a); collide(b); }
  }
  for (const m of G.mines) {
    m.arm -= dt; if (m.arm > 0 || m.dead) continue;
    for (const e of G.enemies) if (!e.dead && Math.hypot(e.x - m.x, e.y - m.y) < 1.8 * T && Math.abs(angDiff(m.ang, Math.atan2(e.y - m.y, e.x - m.x))) < 1.2) { m.dead = true; explode(m.x + Math.cos(m.ang) * 16, m.y + Math.sin(m.ang) * 16, 2.8 * T, 220, { self: .5 }); break; }
  }
  G.mines = G.mines.filter(m => !m.dead);
  for (const s of G.strikes) { s.t -= dt; if (s.t <= 0) { s.dead = true; explode(s.x, s.y, 2.8 * T, 260, { self: .7 }); } }
  G.strikes = G.strikes.filter(s => !s.dead);
  for (const s of G.smokes) { s.t -= dt; if (s.t > 0 && Math.random() < dt * 14) part({ k: 'm', x: s.x + rand(-s.r * .6, s.r * .6), y: s.y + rand(-s.r * .6, s.r * .6), vx: rand(-10, 10), vy: rand(-10, 10), life: 2.4, max: 2.4, size: rand(30, 52), smoke: 1 }); }
  G.smokes = G.smokes.filter(s => s.t > -3);

  for (const b of G.bullets) {
    const sp = Math.hypot(b.vx, b.vy) * dt, steps = Math.max(1, Math.ceil(sp / 7)), sx = b.vx * dt / steps, sy = b.vy * dt / steps, ang = Math.atan2(b.vy, b.vx);
    b.px = b.x; b.py = b.y;
    for (let i = 0; i < steps && !b.dead; i++) {
      b.x += sx; b.y += sy;
      const tx = Math.floor(b.x / T), ty = Math.floor(b.y / T), tc = tile(tx, ty);
      if (blocksBullet(tx, ty) && !(b.ap && tc === 'D')) {
        b.dead = true;
        const hx = b.x - sx, hy = b.y - sy;
        if (b.proj === 'gren') explode(hx, hy, 2.4 * T, 130, { self: .5, sid: b.sid });
        else if (b.proj === 'bolt') { G.picks.push({ kind: 'b', x: hx, y: hy, taken: false }); sparks(hx, hy, ang + Math.PI, 3, '#d8a060'); }
        else { sparks(hx, hy, ang + Math.PI, 4, tc === '#' ? '#ffe7a8' : '#d8a060'); G.dctx.fillStyle = 'rgba(15,15,15,.6)'; G.dctx.fillRect(hx - 1.5, hy - 1.5, 3, 3); if (b.xp) explode(hx, hy, 1.1 * T, 22, { sid: b.sid }); }
        break;
      }
      if (b.team === 'p') {
        for (const e of G.enemies) {
          if (e.dead || Math.hypot(e.x - b.x, e.y - b.y) >= e.r + 2) continue;
          if (b.hitSet && b.hitSet.has(e)) continue;
          if (e.kind === 'shield' && e.stun <= 0 && !b.ap && !b.proj && Math.abs(angDiff(e.ang, ang + Math.PI)) < 1.0) { b.dead = true; sparks(b.x, b.y, ang + Math.PI, 5, '#cfe3ff'); snd('ting', b.x, b.y, .6); break; }
          if (b.proj === 'gren') { b.dead = true; explode(b.x, b.y, 2.4 * T, 130, { self: .5, sid: b.sid }); break; }
          { // headshot = shot lined up with the centre of the target; otherwise a small chance of a critical hit
            const sp = Math.hypot(b.vx, b.vy) || 1, perp = Math.abs((e.x - b.x) * b.vy / sp - (e.y - b.y) * b.vx / sp);
            let dm = b.dmg; b.tag = null;
            if (!b.proj && perp < e.r * .36) { dm *= b.pel ? 1.4 : e.kind === 'boss' ? 1.5 : 2; b.tag = 'head'; }
            else if (!b.proj && Math.random() < b.critC) { dm *= 1.5; b.tag = 'crit'; }
            hurtEnemy(e, dm, ang, b.sid, 'gun', b);
          }
          if (b.xp) explode(b.x, b.y, 1.1 * T, 22, { sid: b.sid });
          if (b.proj === 'bolt') G.picks.push({ kind: 'b', x: e.x, y: e.y, taken: false });
          if (b.pierce > 0) { b.pierce--; (b.hitSet = b.hitSet || new Set()).add(e); } else b.dead = true;
          break;
        }
      } else if (P.hp > 0 && Math.hypot(P.x - b.x, P.y - b.y) < P.r + 1) { hurtPlayer(b.dmg, ang); b.dead = true; }
      if (!b.dead) for (const c of G.civs) if (!c.dead && Math.hypot(c.x - b.x, c.y - b.y) < c.r + 1) { if (b.proj === 'gren') explode(b.x, b.y, 2.4 * T, 130, { self: .5 }); else hurtCiv(c, b.dmg, ang, b.team === 'p'); b.dead = true; break; }
    }
    b.life -= dt;
    if (b.life <= 0 && !b.dead) { b.dead = true; if (b.proj === 'gren') explode(b.x, b.y, 2.4 * T, 130, { self: .5, sid: b.sid }); }
  }
  G.bullets = G.bullets.filter(b => !b.dead);

  for (const n of G.nades) {
    const nx = n.x + n.vx * dt; if (blocksBullet(Math.floor(nx / T), Math.floor(n.y / T))) { n.vx *= -.45; if (Math.abs(n.vx) > 40) snd('bounce', n.x, n.y, .6); } else n.x = nx;
    const ny = n.y + n.vy * dt; if (blocksBullet(Math.floor(n.x / T), Math.floor(ny / T))) { n.vy *= -.45; if (Math.abs(n.vy) > 40) snd('bounce', n.x, n.y, .6); } else n.y = ny;
    const f = Math.pow(.2, dt); n.vx *= f; n.vy *= f; n.rot += Math.hypot(n.vx, n.vy) * dt * .05;
    n.t -= dt; if (n.t <= 0) { n.dead = true; detonate(n); }
  }
  G.nades = G.nades.filter(n => !n.dead);
  for (const p of G.parts) { p.x += p.vx * dt; p.y += p.vy * dt; if (p.k !== 't') { const f = Math.pow(p.k === 'm' ? .5 : .02, dt); p.vx *= f; p.vy *= f; } p.life -= dt; if (p.rot !== undefined) p.rot += dt * 10 * (p.life / p.max); }
  G.parts = G.parts.filter(p => p.life > 0);
  for (const d of G.doors.values()) if (d.open && d.swing < 1) d.swing = Math.min(1, d.swing + dt * 5);

  if (RUN.mode !== 'campaign' && !G.cleared && !G.ended && !(RUN.mode === 'defend' && G.spawnQ.length) && !G.enemies.some(e => !e.dead)) levelCleared();
  if (G.boss && G.boss.dead) G.boss = G.enemies.find(e => e.kind === 'boss' && !e.dead) || null;

  const look = (inp.aiming || inp.mouse.on) ? 70 : 30;
  const tx = P.x + Math.cos(P.ang) * look - Math.cos(P.ang) * G.kick * 2, ty = P.y + Math.sin(P.ang) * look - Math.sin(P.ang) * G.kick * 2;
  const kk = 1 - Math.exp(-7 * rdt); G.cam.x += (tx - G.cam.x) * kk; G.cam.y += (ty - G.cam.y) * kk;
  G.kick = Math.max(0, G.kick - rdt * 30); G.shake = Math.max(0, G.shake - rdt * 40); G.hurt = Math.max(0, G.hurt - rdt * 1.2);
  G.hitT = Math.max(0, G.hitT - rdt); G.killT = Math.max(0, G.killT - rdt); G.hitHead = Math.max(0, (G.hitHead || 0) - rdt);
}

/* ============================================================
   DRAW
   ============================================================ */
function drawBody(c, x, y, ang, col, vest, head, r, dead, gun, gcol) {
  c.save(); c.translate(x, y); c.rotate(ang);
  if (dead) {
    c.globalAlpha = .9;
    c.fillStyle = col; c.beginPath(); c.ellipse(-4, 0, r * .9, r * 1.1, 0, 0, TAU); c.fill();
    c.fillStyle = vest; c.fillRect(-r * .9, -r * .55, r * 1.1, r * 1.1);
    c.fillStyle = head; c.beginPath(); c.arc(r * .45, 2, r * .5, 0, TAU); c.fill();
    c.fillStyle = col; c.fillRect(-r * .2, r * .8, r * .5, r * .9); c.fillRect(-r * .6, -r * 1.7, r * .5, r * .9);
    c.restore(); return;
  }
  c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(3, 3, r * 1.05, r * 1.15, 0, 0, TAU); c.fill();
  if (gun) { c.fillStyle = gcol || '#121416'; c.fillRect(2, 2, gun + 4, 4.5); c.fillStyle = '#2a2d31'; c.fillRect(2, 1.5, 7, 5.5); }
  c.fillStyle = col; c.beginPath(); c.ellipse(0, 0, r * .75, r * 1.12, 0, 0, TAU); c.fill();
  c.fillStyle = vest; c.fillRect(-r * .55, -r * .72, r * 1.0, r * 1.44);
  if (gun) { c.fillStyle = col; c.beginPath(); c.arc(9, 4.5, 3, 0, TAU); c.arc(gun * .75 + 3, 4.5, 2.8, 0, TAU); c.fill(); }
  c.fillStyle = head; c.beginPath(); c.arc(1, 0, r * .52, 0, TAU); c.fill();
  c.fillStyle = 'rgba(255,255,255,.12)'; c.beginPath(); c.arc(-.5, -1.5, r * .3, 0, TAU); c.fill();
  c.restore();
}
function drawCiv(c) {
  ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.ang);
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(3, 3, 10, 11, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#d9b13b'; ctx.beginPath(); ctx.ellipse(0, 0, 7, 10.5, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#e8c9a4'; ctx.beginPath(); ctx.arc(4, -8, 3, 0, TAU); ctx.arc(4, 8, 3, 0, TAU); ctx.fill();
  ctx.fillStyle = '#3b2a1e'; ctx.beginPath(); ctx.arc(1, 0, 5.2, 0, TAU); ctx.fill();
  ctx.restore();
}
function drawDoor(d) {
  const cx = d.x * T + T / 2, cy = d.y * T + T / 2;
  ctx.save(); ctx.translate(cx, cy); if (!d.horiz) ctx.rotate(Math.PI / 2);
  if (!d.open) {
    ctx.fillStyle = '#4e3519'; ctx.fillRect(-T / 2, -5, T, 10);
    ctx.fillStyle = '#8f6639'; ctx.fillRect(-T / 2 + 1, -3.5, T - 2, 7);
    ctx.fillStyle = '#e0c97c'; ctx.beginPath(); ctx.arc(T / 2 - 7, 0, 2, 0, TAU); ctx.fill();
    if (G.near === d) { ctx.strokeStyle = 'rgba(242,182,50,' + (.55 + Math.sin(G.real * 8) * .35) + ')'; ctx.lineWidth = 2; ctx.strokeRect(-T / 2 - 1, -6, T + 2, 12); }
  } else if (d.kicked) {
    ctx.translate(0, d.side * d.off); ctx.rotate(d.rot);
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(-T / 2 + 3, -1, T, 9);
    ctx.fillStyle = '#6a4826'; ctx.fillRect(-T / 2, -4, T, 8);
  } else {
    ctx.translate(-T / 2, 0); ctx.rotate(d.side * Math.PI / 2 * (1 - Math.pow(1 - d.swing, 3)));
    ctx.fillStyle = '#4e3519'; ctx.fillRect(0, -3.5, T - 2, 7); ctx.fillStyle = '#8f6639'; ctx.fillRect(1, -2.5, T - 4, 5);
  }
  ctx.restore();
}
function worldT() {
  const sx = (Math.random() - .5) * G.shake, sy = (Math.random() - .5) * G.shake;
  return [DPR * ZOOM, 0, 0, DPR * ZOOM, DPR * (W / 2 - G.cam.x * ZOOM + sx), DPR * (H / 2 - G.cam.y * ZOOM + sy)];
}
function muzzle(o, L) {
  ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.ang); L = (L || 20) + 8;
  ctx.fillStyle = 'rgba(255,220,120,.95)'; ctx.beginPath(); ctx.moveTo(L, 4); ctx.lineTo(L + 14, 1); ctx.lineTo(L + 10, 4); ctx.lineTo(L + 14, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,200,80,.35)'; ctx.beginPath(); ctx.arc(L + 4, 4, 12, 0, TAU); ctx.fill();
  ctx.restore();
}
function sniperLine(e) {
  const L = ray(e.x, e.y, Math.cos(e.ang), Math.sin(e.ang), 22 * T, blocksSight);
  ctx.strokeStyle = `rgba(255,40,40,${.25 + .5 * Math.min(1, e.aimT / 1.4)})`; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.x + Math.cos(e.ang) * L, e.y + Math.sin(e.ang) * L); ctx.stroke();
}
function drawEnemy(e) {
  drawBody(ctx, e.x, e.y, e.ang, e.col, e.vest, e.head, e.r, false, e.gun);
  ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.ang);
  if (e.kind === 'shield') { ctx.fillStyle = e.stun > 0 ? 'rgba(120,140,160,.5)' : '#5d7088'; ctx.fillRect(12, -14, 5, 28); ctx.fillStyle = '#9fc3e6'; ctx.fillRect(13, -4, 3, 8); }
  if (e.kind === 'rusher') { ctx.fillStyle = (G.real * 8) % 1 < .5 ? '#ff2a2a' : '#550000'; ctx.beginPath(); ctx.arc(-2, 0, 3, 0, TAU); ctx.fill(); }
  if (e.kind === 'boss') { ctx.strokeStyle = '#a02020'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, e.r + 3, 0, TAU); ctx.stroke(); }
  ctx.restore();
  if (e.kind === 'sniper' && e.aimT > 0) sniperLine(e);
  if (e.mf > 0) muzzle(e, e.gun);
  if (e.burn > 0) { ctx.fillStyle = 'rgba(255,120,30,.35)'; ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 4, 0, TAU); ctx.fill(); }
  if (e.stun > 0) { ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(e.x, e.y - 2, e.r + 4, G.real * 6, G.real * 6 + 4); ctx.stroke(); }
  else if (e.mark > 0 || e.state === 'investigate') { ctx.fillStyle = e.state === 'investigate' ? '#f2b632' : '#ff4a4a'; ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(e.state === 'investigate' ? '?' : '!', e.x, e.y - e.r - 7); }
  if (e.hp < e.maxhp && e.kind !== 'boss') { ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(e.x - 12, e.y + e.r + 5, 24, 3); ctx.fillStyle = '#e5484d'; ctx.fillRect(e.x - 12, e.y + e.r + 5, 24 * Math.max(0, e.hp) / e.maxhp, 3); }
  if (e.kind === 'hvt') { ctx.strokeStyle = '#f2b632'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(e.x, e.y, 18, 0, TAU); ctx.stroke(); }
}
function render() {
  const P = G.p, wt = worldT();
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#0a0c0f'; ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.setTransform(...wt);
  ctx.drawImage(G.mapImg, 0, 0); ctx.drawImage(G.decal, 0, 0);
  if (G.stairs && G.cleared) { ctx.strokeStyle = `rgba(70,195,123,${.5 + Math.sin(G.real * 5) * .4})`; ctx.lineWidth = 3; ctx.strokeRect(G.stairs.tx * T - 2, G.stairs.ty * T - 2, T + 4, T + 4); }
  for (const d of G.doors.values()) drawDoor(d);
  for (const p of G.picks) {
    if (p.taken) continue;
    ctx.save(); ctx.translate(p.x, p.y + Math.sin(G.real * 3 + p.x) * 1.5);
    if (p.kind === '+') { ctx.fillStyle = '#eee'; ctx.fillRect(-8, -6, 16, 12); ctx.fillStyle = '#d33'; ctx.fillRect(-1.8, -4.5, 3.6, 9); ctx.fillRect(-4.5, -1.8, 9, 3.6); }
    else if (p.kind === 'a') { ctx.fillStyle = '#4b5a33'; ctx.fillRect(-9, -6, 18, 12); ctx.fillStyle = '#d8b84a'; for (let i = 0; i < 4; i++) ctx.fillRect(-6 + i * 3.5, -3.5, 2, 7); }
    else if (p.kind === 'm') { ctx.fillStyle = '#3d4a2a'; ctx.fillRect(-5, -4, 10, 8); ctx.fillStyle = '#d8b84a'; ctx.fillRect(-3, -2.5, 1.6, 5); ctx.fillRect(0, -2.5, 1.6, 5); }
    else if (p.kind === 'b') { ctx.rotate(.6); ctx.fillStyle = '#8b6a3e'; ctx.fillRect(-9, -1, 18, 2); ctx.fillStyle = '#ccc'; ctx.fillRect(7, -2, 3, 4); }
    else if (p.kind === 'p') { ctx.fillStyle = `hsl(${(G.real * 120) % 360},80%,55%)`; ctx.fillRect(-9, -9, 18, 18); ctx.fillStyle = '#111'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', 0, 1); ctx.textBaseline = 'alphabetic'; }
    ctx.restore();
  }
  if (G.bomb) {
    const b = G.bomb; ctx.fillStyle = '#1b1d20'; ctx.fillRect(b.x - 12, b.y - 8, 24, 16); ctx.fillStyle = '#3b4a3a'; ctx.fillRect(b.x - 10, b.y - 6, 9, 12);
    ctx.fillStyle = (G.real * (G.timer < 20 ? 6 : 2)) % 1 < .5 ? '#ff3b3b' : '#5a1010'; ctx.beginPath(); ctx.arc(b.x + 5, b.y, 3, 0, TAU); ctx.fill();
    if (G.defuse > 0) { ctx.strokeStyle = '#46c37b'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(b.x, b.y, 22, -1.57, -1.57 + TAU * G.defuse / 4); ctx.stroke(); }
  }
  for (const m of G.mines) { ctx.save(); ctx.translate(m.x, m.y); ctx.rotate(m.ang); ctx.fillStyle = '#4b5a33'; ctx.fillRect(-4, -8, 8, 16); ctx.fillStyle = m.arm > 0 ? '#555' : (G.real * 3) % 1 < .5 ? '#3f3' : '#141'; ctx.fillRect(1, -1.5, 2, 3); ctx.strokeStyle = 'rgba(255,60,60,.25)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(4, 0); ctx.arc(4, 0, 1.8 * T, -1.2, 1.2); ctx.closePath(); ctx.stroke(); ctx.restore(); }
  for (const s of G.strikes) { const a = .3 + .3 * Math.sin(G.real * 14); ctx.strokeStyle = `rgba(255,60,60,${a + .3})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(s.x, s.y, 2.8 * T * (1 - Math.min(1, s.t / 2) * .4), 0, TAU); ctx.stroke(); }
  for (const n of G.nades) { ctx.save(); ctx.translate(n.x, n.y); ctx.rotate(n.rot); ctx.fillStyle = n.kind === 'flash' ? '#9aa3ad' : n.kind === 'smoke' ? '#cfd6dd' : '#3f5a32'; ctx.fillRect(-4, -3, 8, 6); ctx.fillStyle = '#222'; ctx.fillRect(2, -2, 3, 4); ctx.restore(); }
  if (P.hp > 0) {
    const st = curW().st, L = ray(P.x, P.y, Math.cos(P.ang), Math.sin(P.ang), (st.laser ? 14 : 9) * T, blocksBullet);
    const g = ctx.createLinearGradient(P.x, P.y, P.x + Math.cos(P.ang) * L, P.y + Math.sin(P.ang) * L);
    g.addColorStop(0, st.laser ? 'rgba(255,40,40,.75)' : 'rgba(255,70,70,.4)'); g.addColorStop(1, 'rgba(255,70,70,0)');
    ctx.strokeStyle = g; ctx.lineWidth = st.laser ? 1.6 : 1.1; ctx.beginPath(); ctx.moveTo(P.x + Math.cos(P.ang) * 22, P.y + Math.sin(P.ang) * 22); ctx.lineTo(P.x + Math.cos(P.ang) * L, P.y + Math.sin(P.ang) * L); ctx.stroke();
  }
  const seen = o => Math.hypot(o.x - P.x, o.y - P.y) < 18 * T && eyesXY(P.x, P.y, o.x, o.y);
  for (const c of G.civs) if (!c.dead && seen(c)) drawCiv(c);
  for (const e of G.enemies) { if (e.dead) continue; if (seen(e)) drawEnemy(e); else if (e.kind === 'sniper' && e.aimT > 0) sniperLine(e); }
  if (P.hp > 0) {
    const st = curW().st;
    drawBody(ctx, P.x, P.y, P.ang, '#3a5566', '#22333d', '#5c7a61', 11, false, st.gun, st.skin);
    if (P.mf > 0) muzzle(P, st.gun);
    if (P.knifeT > 0) { const k = 1 - P.knifeT / .18; ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(P.x, P.y, 26, P.ang - 1 + k * 1.6, P.ang - .6 + k * 1.6); ctx.stroke(); }
    if (G.pw.dd > 0 || G.pw.spd > 0 || G.pw.inf > 0) { ctx.strokeStyle = G.pw.dd > 0 ? 'rgba(255,80,80,.6)' : G.pw.spd > 0 ? 'rgba(120,200,255,.6)' : 'rgba(242,182,50,.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(P.x, P.y, 17, 0, TAU); ctx.stroke(); }
  }
  ctx.lineCap = 'round';
  for (const b of G.bullets) {
    if (b.proj === 'gren') { ctx.fillStyle = '#3f5a32'; ctx.beginPath(); ctx.arc(b.x, b.y, 4, 0, TAU); ctx.fill(); continue; }
    ctx.strokeStyle = b.proj === 'bolt' ? '#a07444' : b.team === 'p' ? (b.inc ? 'rgba(255,150,60,.95)' : 'rgba(255,236,170,.95)') : 'rgba(255,150,110,.95)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(b.px ?? b.x, b.py ?? b.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  for (const p of G.parts) {
    const a = clamp(p.life / p.max, 0, 1);
    if (p.k === 'b') { ctx.fillStyle = `rgba(150,15,18,${a})`; ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size); }
    else if (p.k === 's') { ctx.strokeStyle = p.col; ctx.globalAlpha = a; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * .03, p.y - p.vy * .03); ctx.stroke(); ctx.globalAlpha = 1; }
    else if (p.k === 'm') { ctx.fillStyle = p.smoke ? `rgba(200,205,210,${Math.min(1, a * 2) * .45})` : `rgba(150,155,160,${a * .35})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1.6 - a * .6), 0, TAU); ctx.fill(); }
    else if (p.k === 'c') { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = '#d8b84a'; ctx.fillRect(-2, -1, 4, 2); ctx.restore(); }
    else if (p.k === 'd') { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = '#6a4826'; ctx.fillRect(-3, -1.5, 6, 3); ctx.restore(); }
    else if (p.k === 'e') { ctx.fillStyle = `rgba(255,${(140 + 100 * a) | 0},60,${a})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.size * a, 0, TAU); ctx.fill(); }
    else if (p.k === 'x') { const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size); g.addColorStop(0, `rgba(255,240,180,${a})`); g.addColorStop(.4, `rgba(255,140,40,${a * .8})`); g.addColorStop(1, 'rgba(255,80,20,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.fill(); }
    else if (p.k === 'f') { const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.fill(); }
  }

  const N = 300, R = 18 * T; G.vis.length = 0;
  for (let i = 0; i < N; i++) { const a = i / N * TAU, dx = Math.cos(a), dy = Math.sin(a), d = Math.min(R, ray(P.x, P.y, dx, dy, R, blocksSight) + 9); G.vis.push(P.x + dx * d, P.y + dy * d); }
  fctx.setTransform(1, 0, 0, 1, 0, 0); fctx.globalCompositeOperation = 'source-over'; fctx.clearRect(0, 0, fog.width, fog.height);
  fctx.fillStyle = 'rgba(5,7,10,.86)'; fctx.fillRect(0, 0, fog.width, fog.height);
  fctx.globalCompositeOperation = 'destination-out'; fctx.setTransform(...wt);
  fctx.beginPath(); fctx.moveTo(G.vis[0], G.vis[1]); for (let i = 2; i < G.vis.length; i += 2) fctx.lineTo(G.vis[i], G.vis[i + 1]); fctx.closePath(); fctx.fill();
  fctx.globalCompositeOperation = 'source-over';
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(fog, 0, 0);
  ctx.setTransform(...wt);
  ctx.textAlign = 'center'; ctx.font = 'bold 13px sans-serif';
  for (const p of G.parts) if (p.k === 't') { ctx.globalAlpha = clamp(p.life / p.max * 1.5, 0, 1); ctx.fillStyle = '#000'; ctx.fillText(p.t, p.x + 1, p.y + 1); ctx.fillStyle = p.col; ctx.fillText(p.t, p.x, p.y); }
  ctx.globalAlpha = 1;
  if (G.uavT > 0) for (const e of G.enemies) if (!e.dead) { ctx.fillStyle = `rgba(255,60,60,${.5 + .4 * Math.sin(G.real * 6)})`; ctx.beginPath(); ctx.arc(e.x, e.y, e.kind === 'boss' ? 9 : 6, 0, TAU); ctx.fill(); }

  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.max(W, H) * .75);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.55)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  let tgt = null;
  if (G.M.type === 'bomb' && G.bomb) tgt = G.bomb;
  if (G.M.type === 'hvt' && G.hvtDead) tgt = { x: 43 * T + T / 2, y: 27 * T + T / 2 };
  if (RUN.mode === 'assault' && G.cleared && G.stairs) tgt = G.stairs;
  if (tgt && !G.ended) {
    const sx = (tgt.x - G.cam.x) * ZOOM + W / 2, sy = (tgt.y - G.cam.y) * ZOOM + H / 2;
    if (sx < 30 || sy < 30 || sx > W - 30 || sy > H - 30) {
      const a = Math.atan2(sy - H / 2, sx - W / 2), rx = W / 2 - 50, ry = H / 2 - 50, k = Math.min(rx / Math.abs(Math.cos(a)), ry / Math.abs(Math.sin(a)));
      ctx.save(); ctx.translate(W / 2 + Math.cos(a) * k, H / 2 + Math.sin(a) * k); ctx.rotate(a); ctx.fillStyle = RUN.mode === 'assault' ? '#46c37b' : '#f2b632'; ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-8, -10); ctx.lineTo(-3, 0); ctx.lineTo(-8, 10); ctx.fill(); ctx.restore();
    }
  }
  if (G.hitT > 0 && P.hp > 0) {
    const L = Math.min(ray(P.x, P.y, Math.cos(P.ang), Math.sin(P.ang), 6 * T, blocksBullet), 6 * T);
    const hx = (P.x + Math.cos(P.ang) * L - G.cam.x) * ZOOM + W / 2, hy = (P.y + Math.sin(P.ang) * L - G.cam.y) * ZOOM + H / 2;
    ctx.strokeStyle = G.hitHead > 0 ? '#ffd23f' : G.killT > 0 ? '#ff4a4a' : '#fff'; ctx.lineWidth = 2; ctx.beginPath();
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { ctx.moveTo(hx + a * 5, hy + b * 5); ctx.lineTo(hx + a * 11, hy + b * 11); } ctx.stroke();
  }
  if (G.tapMark && G.tapMark.t > 0) { ctx.strokeStyle = `rgba(255,90,90,${Math.min(1, G.tapMark.t * 4)})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(G.tapMark.x, G.tapMark.y, 26, 0, TAU); ctx.stroke(); }
  if (G.autoT && !G.autoT.dead) {
    const ex = (G.autoT.x - G.cam.x) * ZOOM + W / 2, ey = (G.autoT.y - G.cam.y) * ZOOM + H / 2, r = (G.autoT.r + 7) * ZOOM;
    ctx.strokeStyle = 'rgba(255,80,80,.85)'; ctx.lineWidth = 2; ctx.beginPath();
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { ctx.moveTo(ex + a * r, ey + b * r * .5); ctx.lineTo(ex + a * r, ey + b * r); ctx.lineTo(ex + a * r * .5, ey + b * r); }
    ctx.stroke();
  }
  if (G.slowT > 0) { ctx.fillStyle = 'rgba(0,0,0,.9)'; const bh = Math.min(1, G.slowT * 4) * H * .07; ctx.fillRect(0, 0, W, bh); ctx.fillRect(0, H - bh, W, bh); }
  if (P.hp > 0 && P.hp < P.maxhp * .35) G.hurt = Math.max(G.hurt, .25 + Math.sin(G.real * 5) * .1);
  if (G.hurt > 0) { const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .3, W / 2, H / 2, Math.max(W, H) * .7); g.addColorStop(0, 'rgba(160,0,0,0)'); g.addColorStop(1, `rgba(160,0,0,${G.hurt * .7})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  if (P.flashT > 0) { ctx.fillStyle = `rgba(255,255,255,${Math.min(1, P.flashT / 1.4)})`; ctx.fillRect(0, 0, W, H); }
  updHud();
}

/* ============================================================
   FIRST-PERSON 3D VIEW (three.js, stored locally so it works offline)
   The game logic stays 2D on a tile grid; this draws it in 3D.
   ============================================================ */
const R3 = { ok: false, tried: false };
const U = 1 / T, EYE = 1.6, WALL = 2.7;
function r3Init() {
  if (R3.tried) return R3.ok;
  R3.tried = true;
  if (!window.THREE) return false;
  try {
    const glc = document.createElement('canvas'); glc.id = 'gl'; document.body.insertBefore(glc, cv);
    const r = new THREE.WebGLRenderer({ canvas: glc, antialias: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(1.5, devicePixelRatio || 1)); r.setSize(innerWidth, innerHeight, false); r.autoClear = false;
    R3.renderer = r; R3.canvas = glc; R3.aniso = r.capabilities.getMaxAnisotropy();
    R3.cam = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, .05, 70); R3.cam.rotation.order = 'YXZ';
    R3.vmScene = new THREE.Scene(); R3.vmCam = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, .01, 10);
    R3.vmScene.add(new THREE.AmbientLight(0xffffff, .75)); const dl = new THREE.DirectionalLight(0xffffff, 1.1); dl.position.set(1, 2, 1.5); R3.vmScene.add(dl);
    R3.vmG = new THREE.Group(); R3.vmScene.add(R3.vmG);
    R3.v = new THREE.Vector3(); R3.dummy = new THREE.Object3D();
    R3.tex = r3Textures();
    R3.ok = true;
  } catch (err) { R3.ok = false; }
  return R3.ok;
}
function r3Tex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t; }
function r3Textures() {
  const speck = (x, w, h, n, a) => { for (let i = 0; i < n; i++) { x.fillStyle = Math.random() < .5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`; x.fillRect(Math.random() * w, Math.random() * h, 2, 2); } };
  return {
    wall: r3Tex(128, 352, (x, w, h) => {
      x.fillStyle = '#7d858d'; x.fillRect(0, 0, w, h); speck(x, w, h, 2200, .06);
      x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(0, 0, 3, h); x.fillRect(w - 3, 0, 3, h);
      x.fillStyle = 'rgba(0,0,0,.1)'; x.fillRect(0, h * .42, w, 3);
      x.fillStyle = '#596169'; x.fillRect(0, 0, w, 12);
      x.fillStyle = '#353b42'; x.fillRect(0, h - 30, w, 30); x.fillStyle = 'rgba(255,255,255,.08)'; x.fillRect(0, h - 30, w, 2);
    }),
    crate: r3Tex(64, 64, (x, w, h) => {
      x.fillStyle = '#86633a'; x.fillRect(0, 0, w, h); speck(x, w, h, 300, .07);
      x.strokeStyle = '#5a3f22'; x.lineWidth = 6; x.strokeRect(3, 3, w - 6, h - 6); x.lineWidth = 5; x.beginPath(); x.moveTo(6, 6); x.lineTo(w - 6, h - 6); x.moveTo(w - 6, 6); x.lineTo(6, h - 6); x.stroke();
    }),
    ceil: r3Tex(64, 64, (x, w, h) => { x.fillStyle = '#2c3137'; x.fillRect(0, 0, w, h); speck(x, w, h, 200, .05); x.fillStyle = '#1f2327'; x.fillRect(0, 0, w, 2); x.fillRect(0, 0, 2, h); }),
    door: r3Tex(64, 128, (x, w, h) => {
      x.fillStyle = '#7a5530'; x.fillRect(0, 0, w, h); speck(x, w, h, 300, .06);
      x.strokeStyle = '#5a3d20'; x.lineWidth = 3; x.strokeRect(8, 8, w - 16, h * .4); x.strokeRect(8, h * .5, w - 16, h * .42);
      x.fillStyle = '#e0c97c'; x.beginPath(); x.arc(w - 12, h * .5, 3.5, 0, TAU); x.fill();
    }),
    soft: r3Tex(64, 64, (x, w) => { const g = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.4, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w); }),
    med: r3Tex(64, 64, (x, w) => { x.fillStyle = '#eee'; x.fillRect(0, 0, w, w); x.fillStyle = '#d33'; x.fillRect(w * .4, w * .15, w * .2, w * .7); x.fillRect(w * .15, w * .4, w * .7, w * .2); }),
    ammo: r3Tex(64, 64, (x, w) => { x.fillStyle = '#4b5a33'; x.fillRect(0, 0, w, w); x.fillStyle = '#d8b84a'; for (let i = 0; i < 5; i++) x.fillRect(8 + i * 11, 14, 6, 36); }),
    mystery: r3Tex(64, 64, (x, w) => { x.fillStyle = '#f2b632'; x.fillRect(0, 0, w, w); x.fillStyle = '#141414'; x.font = 'bold 46px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('?', w / 2, w / 2 + 3); })
  };
}
function r3Dispose() {
  if (!R3.scene) return;
  const keep = new Set(Object.values(R3.tex));
  R3.scene.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    for (const m of ms) { if (m.map && !keep.has(m.map)) m.map.dispose(); m.dispose(); }
  });
  R3.scene.remove(R3.cam); R3.scene = null;
}
const r3Mat = c => new THREE.MeshLambertMaterial({ color: c });
function r3Build() {
  r3Dispose();
  const S = new THREE.Scene(); R3.scene = S;
  S.background = new THREE.Color(0x0a0e14); S.fog = new THREE.Fog(0x0a0e14, 8, 32);
  S.add(new THREE.HemisphereLight(0xc4d2e3, 0x3a3228, .62));
  S.add(new THREE.AmbientLight(0xffffff, .16));
  const cam = R3.cam; S.add(cam);
  const spot = new THREE.SpotLight(0xfff0d8, .55, 20, .7, .85, 1.2); spot.position.set(.2, -.2, 0); cam.add(spot); cam.add(spot.target); spot.target.position.set(0, -.15, -1);
  R3.muzL = new THREE.PointLight(0xffc070, 0, 9, 2); S.add(R3.muzL);
  R3.boomL = new THREE.PointLight(0xff9a40, 0, 18, 2); S.add(R3.boomL);
  const ft = new THREE.CanvasTexture(G.mapImg); ft.anisotropy = R3.aniso;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(G.w, G.h), new THREE.MeshPhongMaterial({ map: ft, shininess: 8, specular: 0x111111 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(G.w / 2, 0, G.h / 2); S.add(floor);
  R3.decalTex = new THREE.CanvasTexture(G.decal); R3.decalTex.anisotropy = R3.aniso;
  const decal = new THREE.Mesh(new THREE.PlaneGeometry(G.w, G.h), new THREE.MeshBasicMaterial({ map: R3.decalTex, transparent: true, depthWrite: false, color: 0xaaaaaa }));
  decal.rotation.x = -Math.PI / 2; decal.position.set(G.w / 2, .012, G.h / 2); S.add(decal);
  const walls = [], crates = [], ceil = [], lint = [];
  for (let y = 0; y < G.h; y++) for (let x = 0; x < G.w; x++) {
    const c = G.g[y][x];
    if (c === '#') { let open = false; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (tile(x + dx, y + dy) !== '#') open = true; if (open) walls.push([x, y]); }
    else if (c === 'c') crates.push([x, y]);
    else if (c === '.' || c === 'S') ceil.push([x, y]);
    else if (c === 'D') lint.push([x, y]);
  }
  const inst = (geo, mat, list, y) => {
    if (!list.length) return null;
    const m = new THREE.InstancedMesh(geo, mat, list.length), d = R3.dummy; d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1);
    list.forEach(([x, z], i) => { d.position.set(x + .5, y, z + .5); d.updateMatrix(); m.setMatrixAt(i, d.matrix); });
    S.add(m); return m;
  };
  const wallMat = new THREE.MeshPhongMaterial({ map: R3.tex.wall, shininess: 3, specular: 0x0a0a0a });
  inst(new THREE.BoxGeometry(1, WALL, 1), wallMat, walls, WALL / 2);
  inst(new THREE.BoxGeometry(1, WALL * .2, 1), wallMat, lint, WALL * .9);
  inst(new THREE.BoxGeometry(.94, 1.45, .94), new THREE.MeshPhongMaterial({ map: R3.tex.crate, shininess: 2 }), crates, .725);
  const cg = new THREE.PlaneGeometry(1, 1); cg.rotateX(Math.PI / 2);
  inst(cg, new THREE.MeshPhongMaterial({ map: R3.tex.ceil, shininess: 0 }), ceil, WALL);
  const lg = new THREE.PlaneGeometry(.55, .55); lg.rotateX(Math.PI / 2);
  inst(lg, new THREE.MeshBasicMaterial({ color: 0xdfe8f0 }), ceil.filter(([x, y]) => (x * 7 + y * 13) % 9 === 0), WALL - .01);
  const dg = new THREE.BoxGeometry(.98, WALL * .8, .08);
  for (const d of G.doors.values()) {
    const g0 = new THREE.Group(); g0.position.set(d.x + .5, 0, d.y + .5); g0.rotation.y = d.horiz ? 0 : -Math.PI / 2;
    const g1 = new THREE.Group(); g0.add(g1);
    d._mat = new THREE.MeshLambertMaterial({ map: R3.tex.door }); d._mesh = new THREE.Mesh(dg, d._mat); g1.add(d._mesh); d._g1 = g1;
    S.add(g0);
  }
  if (G.stairs) {
    R3.beam = new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, 3, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0x46c37b, transparent: true, opacity: .35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    R3.beam.position.set(G.stairs.tx + .5, 1.5, G.stairs.ty + .5); R3.beam.visible = false; S.add(R3.beam);
  } else R3.beam = null;
  if (G.bomb) {
    const b = new THREE.Group(); b.position.set(G.bomb.x * U, 0, G.bomb.y * U);
    const box = new THREE.Mesh(new THREE.BoxGeometry(.7, .4, .45), r3Mat(0x1b1d20)); box.position.y = .2; b.add(box);
    const pnl = new THREE.Mesh(new THREE.BoxGeometry(.3, .05, .3), r3Mat(0x3b4a3a)); pnl.position.set(-.12, .42, 0); b.add(pnl);
    R3.bombLed = new THREE.Mesh(new THREE.BoxGeometry(.08, .06, .08), new THREE.MeshBasicMaterial({ color: 0xff3b3b })); R3.bombLed.position.set(.2, .44, 0); b.add(R3.bombLed);
    S.add(b);
  }
  const mkPts = (size, blending, opacity) => {
    const g = new THREE.BufferGeometry(), N = 700;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const p = new THREE.Points(g, new THREE.PointsMaterial({ size, map: R3.tex.soft, vertexColors: true, transparent: true, opacity, depthWrite: false, blending, sizeAttenuation: true }));
    p.frustumCulled = false; S.add(p); return p;
  };
  R3.ptsAdd = mkPts(.22, THREE.AdditiveBlending, 1);
  R3.ptsDark = mkPts(.13, THREE.NormalBlending, .95);
  R3.ptsSmoke = mkPts(2.4, THREE.NormalBlending, .32);
  const tg = new THREE.BufferGeometry(), TN = 400;
  tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TN * 6), 3).setUsage(THREE.DynamicDrawUsage));
  tg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(TN * 6), 3).setUsage(THREE.DynamicDrawUsage));
  R3.tracers = new THREE.LineSegments(tg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false }));
  R3.tracers.frustumCulled = false; S.add(R3.tracers);
  R3.booms = [];
  for (let i = 0; i < 6; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: R3.tex.soft, color: 0xffa040, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); s.visible = false; S.add(s); R3.booms.push(s); }
  R3.pool = { nade: [], mine: [], strike: [] };
  R3.corpses = []; R3.deathT = 0; R3.lastDecal = 0; R3.vmId = null; R3.walk = 0; R3.lastMf = 0; R3.vmKick = 0; R3.swapT = 0;
  G.dd = 0;
}
function r3Soldier(o, civ) {
  const k = civ ? 1 : clamp(o.r / 11, .9, 1.6);
  const g = new THREE.Group(), mats = [];
  const add = (geo, color, x, y, z, par = g) => { const m = r3Mat(color); mats.push(m); const mesh = new THREE.Mesh(geo, m); mesh.position.set(x, y, z); par.add(mesh); return mesh; };
  const B = (a, b, c) => new THREE.BoxGeometry(a, b, c);
  const col = civ ? '#d9b13b' : o.col, vest = civ ? '#a3842a' : o.vest, head = civ ? '#3b2a1e' : o.head;
  const legs = [-.11, .11].map(z => { const p = new THREE.Group(); p.position.set(0, .82, z); g.add(p); add(B(.17, .82, .17), civ ? '#3b4a63' : '#2b2c2a', 0, -.41, 0, p); return p; });
  add(B(.3, .62, .46), col, 0, 1.13, 0);
  add(B(.36, .44, .5), vest, .01, 1.16, 0);
  add(new THREE.SphereGeometry(.14, 12, 10), '#c99a74', .02, 1.58, 0);
  const hel = add(new THREE.SphereGeometry(.16, 12, 8, 0, TAU, 0, Math.PI / 2), head, .01, 1.6, 0); hel.scale.y = .9;
  let muzzle = null, beacon = null;
  if (civ) { for (const z of [-.27, .27]) { add(B(.09, .5, .09), col, 0, 1.6, z); add(B(.09, .09, .09), '#e8c9a4', 0, 1.88, z); } }
  else {
    add(B(.42, .1, .1), col, .2, 1.3, .17); add(B(.42, .1, .1), col, .22, 1.3, -.12);
    if (o.gun) {
      const L = .25 + o.gun * .02; g.userData.gunM = add(B(L, .09, .07), '#141619', .3 + L / 2, 1.34, .04);
      muzzle = new THREE.Sprite(new THREE.SpriteMaterial({ map: R3.tex.soft, color: 0xffc060, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
      muzzle.position.set(.36 + L, 1.36, .04); muzzle.scale.setScalar(.5); muzzle.visible = false; g.add(muzzle);
    }
    if (o.kind === 'shield') { add(B(.06, 1.15, .64), '#5d7088', .52, 1.0, 0); add(B(.07, .12, .36), '#9fc3e6', .53, 1.42, 0); }
    if (o.kind === 'rusher') { add(B(.38, .1, .54), '#c9a33a', .01, .98, 0); beacon = new THREE.Mesh(B(.09, .09, .09), new THREE.MeshBasicMaterial({ color: 0xff2222 })); beacon.position.set(.2, 1.2, 0); g.add(beacon); }
  }
  g.scale.setScalar(k);
  g.userData = { legs, mats, muzzle, beacon, phase: Math.random() * 6 };
  R3.scene.add(g);
  return g;
}
function r3Pick(p) {
  const g = new THREE.Group(); let m;
  const tex = (t, w, h, d) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ map: t }));
  if (p.kind === '+') m = tex(R3.tex.med, .45, .28, .32);
  else if (p.kind === 'a') m = tex(R3.tex.ammo, .52, .28, .32);
  else if (p.kind === 'm') m = tex(R3.tex.ammo, .26, .16, .18);
  else if (p.kind === 'b') m = new THREE.Mesh(new THREE.BoxGeometry(.6, .03, .03), r3Mat(0x8b6a3e));
  else { m = new THREE.Mesh(new THREE.BoxGeometry(.42, .42, .42), new THREE.MeshBasicMaterial({ map: R3.tex.mystery })); g.userData.spin = true; }
  g.add(m); g.position.set(p.x * U, 0, p.y * U); R3.scene.add(g); return g;
}
function r3PoolGet(kind, i, make) { const a = R3.pool[kind]; if (!a[i]) { a[i] = make(); R3.scene.add(a[i]); } a[i].visible = true; return a[i]; }
function r3PoolHide(kind, from) { const a = R3.pool[kind]; for (let i = from; i < a.length; i++) a[i].visible = false; }
const ADS_ZOOM = id => id === 'sniper' ? 3.4 : WEAPONS[id].cls === 'Sniper' ? 2.3 : id === 'xbow' ? 2 : 1.35;
function vmBuild(id) {
  const g = R3.vmG;
  while (g.children.length) { const c = g.children.pop(); c.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); }
  const w = WEAPONS[id], st = ws(id), cls = w.cls, col = st.skin === '#121416' ? '#3a4047' : st.skin;
  const B = (a, b, c) => new THREE.BoxGeometry(a, b, c);
  const gun = new THREE.Group(); gun.scale.setScalar(.78); g.add(gun); R3.vmGun = gun;
  const add = (geo, c, x, y, z, par = gun) => { const m = new THREE.Mesh(geo, r3Mat(c)); m.position.set(x, y, z); par.add(m); return m; };
  const L = cls === 'Pistol' ? .22 : cls === 'SMG' ? .4 : cls === 'Shotgun' ? .56 : cls === 'Sniper' ? .72 : cls === 'LMG' ? .62 : id === 'xbow' ? .5 : .52;
  const fat = id === 'gl' ? 1.6 : cls === 'LMG' ? 1.25 : 1;
  add(B(.075 * fat, .1 * fat, L * .55), col, 0, 0, -L * .27);
  const barrel = add(B(.032 * fat, .032 * fat, L * .55), '#1a1c1f', 0, .022, -L * .55 - L * .27);
  if (st.supp) add(B(.05, .05, .14), '#222', 0, .022, -L * 1.1 - .07);
  if (w.mag > 2 && cls !== 'Shotgun' && id !== 'gl') add(B(.05, cls === 'LMG' ? .1 : .15, .08), '#25282c', 0, -.11, -L * .3).rotation.x = -.15;
  if (cls === 'Shotgun') add(B(.06, .05, L * .4), '#4a3424', 0, -.05, -L * .7);
  if (cls !== 'Pistol' && cls !== 'SMG') add(B(.065, .09, .2), col, 0, -.02, .1);
  add(B(.05, .1, .06), '#25282c', 0, -.09, -.02).rotation.x = .3;
  if (cls === 'Sniper') add(new THREE.CylinderGeometry(.03, .03, .26, 10), '#111', 0, .09, -L * .3).rotation.x = Math.PI / 2;
  else add(B(.02, .03, .03), '#111', 0, .065, -L * .05);
  if (id === 'xbow') add(B(.5, .025, .04), '#2a2d31', 0, .02, -L * .95);
  if (st.laser) add(B(.025, .025, .06), '#a01010', .05, -.01, -L * .7);
  add(B(.075, .085, .11), '#2b2f26', 0, -.07, .02);
  add(B(.09, .09, .45), '#4a5a43', .02, -.14, .26).rotation.x = .35;
  add(B(.07, .07, .1), '#2b2f26', 0, -.05, -L * .62);
  const fore = add(B(.09, .09, .5), '#4a5a43', -.09, -.13, -L * .62 + .25); fore.rotation.x = .3; fore.rotation.y = -.35;
  const knife = new THREE.Group(); knife.visible = false; g.add(knife); R3.vmKnife = knife;
  add(B(.03, .05, .26), '#c9ced4', 0, 0, -.18, knife); add(B(.04, .06, .12), '#222', 0, 0, -.01, knife);
  R3.vmFlash = new THREE.Sprite(new THREE.SpriteMaterial({ map: R3.tex.soft, color: 0xffc860, blending: THREE.AdditiveBlending, depthTest: false, transparent: true }));
  R3.vmFlash.position.set(0, .022, -L * 1.1 - (st.supp ? .16 : .04)); R3.vmFlash.visible = false; gun.add(R3.vmFlash);
  R3.vmL = L; R3.vmId = id + '|' + col;
}
function r3Proj(x, h, y) {
  const v = R3.v.set(x * U, h, y * U).project(R3.cam);
  if (v.z > 1 || v.z < -1) return null;
  return { x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H, on: Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1 };
}
const PK = { b: [.55, .06, .07], d: [.35, .24, .14], c: [.85, .7, .3] };
function r3Particles(dt) {
  const P = G.p, add = R3.ptsAdd.geometry, dark = R3.ptsDark.geometry, sm = R3.ptsSmoke.geometry;
  const ap = add.attributes.position.array, ac = add.attributes.color.array, dp = dark.attributes.position.array, dc = dark.attributes.color.array, sp = sm.attributes.position.array, sc = sm.attributes.color.array;
  let na = 0, nd = 0, ns = 0, nb = 0;
  for (const p of G.parts) {
    if (p.k === 't') continue;
    if (p.h === undefined) {
      p.h = { b: 1.15, s: 1.35, m: p.smoke ? rand(.2, 1.8) : 1, d: .7, e: .9, c: 1.3, x: 1, f: 1 }[p.k] || 1;
      p.vh = p.k === 'b' || p.k === 'd' ? rand(.5, 2.5) : p.k === 's' ? rand(-1, 2.5) : p.k === 'm' ? rand(.05, .35) : p.k === 'e' ? rand(.8, 3) : 0;
      if (p.k === 'x' || p.k === 'f') {
        const s = R3.booms.find(b => !b.visible); if (s) { s.visible = true; s.userData.p = p; s.material.color.setHex(p.k === 'f' ? 0xffffff : 0xffa040); s.position.set(p.x * U, 1, p.y * U); }
        R3.boomL.position.set(p.x * U, 1.2, p.y * U); R3.boomL.color.setHex(p.k === 'f' ? 0xffffff : 0xff9a40); R3.boomL.intensity = p.k === 'f' ? 3 : 2.5;
      }
    }
    if (p.k === 'b' || p.k === 'd' || p.k === 's' || p.k === 'c') { p.vh -= 9.8 * dt; p.h += p.vh * dt; if (p.h < .02) { p.h = .02; p.vh = 0; } }
    else p.h += p.vh * dt;
    const x = p.x * U, z = p.y * U, a = clamp(p.life / p.max, 0, 1);
    if (Math.abs(x - P.x * U) + Math.abs(z - P.y * U) < .5 && p.h > .8) continue;
    if (p.k === 's' || p.k === 'e') {
      if (na >= 700) continue; let r = 1, g = .8, b = .4;
      if (p.k === 's') { const c = p._c || (p._c = new THREE.Color(p.col || '#ffe7a8')); r = c.r; g = c.g; b = c.b; } else { g = .35 + .5 * a; b = .1; }
      ap.set([x, p.h, z], na * 3); ac.set([r * a, g * a, b * a], na * 3); na++;
    } else if (p.k === 'b' || p.k === 'd' || p.k === 'c') {
      if (nd >= 700) continue; dp.set([x, p.h, z], nd * 3); dc.set(PK[p.k], nd * 3); nd++;
    } else if (p.k === 'm') {
      if (ns >= 700) continue; const v = p.smoke ? .78 : .45; sp.set([x, p.h, z], ns * 3); sc.set([v, v, v * 1.02], ns * 3); ns++;
    }
  }
  for (const s of R3.booms) if (s.visible) { const p = s.userData.p; if (!p || p.life <= 0) { s.visible = false; continue; } const a = p.life / p.max; s.scale.setScalar(p.size * U * (p.k === 'f' ? 1 : 2.2) * (1.4 - a * .4)); s.material.opacity = a; }
  R3.boomL.intensity = Math.max(0, R3.boomL.intensity - dt * 9);
  for (const [geo, n] of [[add, na], [dark, nd], [sm, ns]]) { geo.setDrawRange(0, n); geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true; }
}
function r3Render(rdt) {
  const P = G.p, cam = R3.cam, dt = rdt * G.ts, S = R3.scene;
  if (!S) return;
  /* camera */
  const sh = G.shake * .006, moving = P.moving && P.hp > 0;
  if (moving) R3.walk += rdt * 10;
  const bob = moving ? Math.sin(R3.walk) * .035 : 0;
  cam.position.set(P.x * U + (Math.random() - .5) * sh, EYE + bob + (Math.random() - .5) * sh, P.y * U + (Math.random() - .5) * sh);
  let roll = 0;
  if (P.hp <= 0) { R3.deathT += rdt; cam.position.y = Math.max(.35, EYE - R3.deathT * 2.4); roll = Math.min(.6, R3.deathT * 1.5); }
  cam.rotation.set(G.kick * .006 + (P.hp <= 0 ? -Math.min(.4, R3.deathT) : 0), -P.ang - Math.PI / 2, roll);
  const fov = 62 / (1 + (ADS_ZOOM(curW().id) - 1) * G.ads);
  if (Math.abs(cam.fov - fov) > .01) { cam.fov = fov; cam.updateProjectionMatrix(); }
  /* doors */
  for (const d of G.doors.values()) {
    const g1 = d._g1, m = d._mesh; if (!g1) continue;
    if (!d.open) { g1.position.set(0, 0, 0); g1.rotation.set(0, 0, 0); m.position.set(0, WALL * .4, 0); m.rotation.set(0, 0, 0); }
    else if (d.kicked) { g1.position.set(0, 0, d.side * (WALL * .4 + .1)); g1.rotation.set(0, -d.rot, 0); m.position.set(0, .05, 0); m.rotation.set(Math.PI / 2, 0, 0); }
    else { g1.position.set(-.5, 0, 0); g1.rotation.set(0, -(d.side * Math.PI / 2 * (1 - Math.pow(1 - d.swing, 3))), 0); m.position.set(.5, WALL * .4, 0); m.rotation.set(0, 0, 0); }
    d._mat.emissive.setHex(G.near === d ? (Math.sin(G.real * 8) > 0 ? 0x5a3c00 : 0x2a1c00) : 0);
  }
  /* enemies + hostages */
  const live = o => { const g = o._m || (o._m = r3Soldier(o, !!o.civ)); return g; };
  for (const e of G.enemies) {
    const g = live(e), u = g.userData;
    g.position.set(e.x * U, 0, e.y * U); g.rotation.y = -e.ang;
    if (e.dead) {
      if (!u.dead) { u.dead = true; u.fall = 0; R3.corpses.push(g); if (R3.corpses.length > 28) { const old = R3.corpses.shift(); S.remove(old); old.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); } u.legs.forEach(l => l.rotation.z = 0); if (u.muzzle) u.muzzle.visible = false; if (u.gunM) u.gunM.visible = false; }
      u.fall = Math.min(1, u.fall + rdt * 3.5); g.rotation.z = u.fall * Math.PI / 2 * .98; g.position.y = u.fall * .12;
      u.mats.forEach(m => m.emissive.setHex(0));
      continue;
    }
    const mv = Math.hypot(e.x - (u.px ?? e.x), e.y - (u.py ?? e.y)); u.px = e.x; u.py = e.y;
    u.phase += mv * U * 4.2; const sw = mv > .05 ? Math.sin(u.phase) * .55 : 0;
    u.legs[0].rotation.z = sw; u.legs[1].rotation.z = -sw;
    g.rotation.z = e.stun > 0 ? Math.sin(G.real * 9) * .08 : 0;
    if (u.hp !== undefined && e.hp < u.hp) u.fl = .12; u.hp = e.hp; u.fl = Math.max(0, (u.fl || 0) - rdt);
    const em = u.fl > 0 ? 0x992222 : e.burn > 0 ? 0x803000 : e.stun > 0 ? 0x333333 : 0;
    if (u.em !== em) { u.em = em; u.mats.forEach(m => m.emissive.setHex(em)); }
    if (u.muzzle) { u.muzzle.visible = e.mf > 0; if (e.mf > 0) u.muzzle.material.rotation = Math.random() * 6; }
    if (u.beacon) u.beacon.visible = (G.real * 8) % 1 < .5;
  }
  for (const c of G.civs) {
    c.civ = true; const g = live(c), u = g.userData;
    g.position.set(c.x * U, 0, c.y * U); g.rotation.y = -c.ang;
    if (c.dead && !u.dead) { u.dead = true; u.fall = 0; }
    if (u.dead) { u.fall = Math.min(1, u.fall + rdt * 3.5); g.rotation.z = u.fall * Math.PI / 2 * .98; g.position.y = u.fall * .12; }
  }
  /* pickups */
  for (const p of G.picks) {
    if (p.taken) { if (p._m) { S.remove(p._m); p._m.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); p._m = null; } continue; }
    const g = p._m || (p._m = r3Pick(p));
    g.position.y = .3 + Math.sin(G.real * 3 + p.x) * .06; g.rotation.y += rdt * (g.userData.spin ? 2 : .8);
  }
  if (R3.beam) { R3.beam.visible = G.cleared; R3.beam.material.opacity = .25 + Math.sin(G.real * 4) * .1; }
  if (R3.bombLed) R3.bombLed.visible = (G.real * (G.timer < 20 ? 6 : 2)) % 1 < .5;
  /* grenades, mines, airstrike markers */
  G.nades.forEach((n, i) => { const m = r3PoolGet('nade', i, () => new THREE.Mesh(new THREE.SphereGeometry(.07, 8, 6), r3Mat(0x3f5a32))); m.position.set(n.x * U, .12 + Math.abs(Math.sin(n.rot)) * .1, n.y * U); m.material.color.setHex(n.kind === 'flash' ? 0x9aa3ad : n.kind === 'smoke' ? 0xcfd6dd : 0x3f5a32); });
  r3PoolHide('nade', G.nades.length);
  G.mines.forEach((n, i) => { const m = r3PoolGet('mine', i, () => { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(.1, .16, .26), r3Mat(0x4b5a33)); b.position.y = .08; g.add(b); const l = new THREE.Mesh(new THREE.BoxGeometry(.04, .04, .04), new THREE.MeshBasicMaterial({ color: 0x33ff33 })); l.position.set(.06, .14, 0); g.add(l); return g; }); m.position.set(n.x * U, 0, n.y * U); m.rotation.y = -n.ang; });
  r3PoolHide('mine', G.mines.length);
  G.strikes.forEach((s, i) => { const m = r3PoolGet('strike', i, () => { const r = new THREE.Mesh(new THREE.RingGeometry(2.4, 2.75, 40), new THREE.MeshBasicMaterial({ color: 0xff3030, transparent: true, side: THREE.DoubleSide, depthWrite: false })); r.rotation.x = -Math.PI / 2; return r; }); m.position.set(s.x * U, .04, s.y * U); m.material.opacity = .45 + .35 * Math.sin(G.real * 14); });
  r3PoolHide('strike', G.strikes.length);
  /* tracers + sniper lasers */
  const tp = R3.tracers.geometry.attributes.position.array, tc = R3.tracers.geometry.attributes.color.array; let nt = 0;
  const seg = (x1, h1, y1, x2, h2, y2, r, g, b) => { if (nt >= 400) return; tp.set([x1 * U, h1, y1 * U, x2 * U, h2, y2 * U], nt * 6); tc.set([r, g, b, r, g, b], nt * 6); nt++; };
  for (const b of G.bullets) {
    if (b.proj === 'gren') { seg(b.x - b.vx * .02, 1.3, b.y - b.vy * .02, b.x, 1.3, b.y, .4, .6, .3); continue; }
    const pl = b.team === 'p', x0 = b.px ?? b.x, y0 = b.py ?? b.y;
    if (pl && Math.hypot(x0 - P.x, y0 - P.y) < 20) continue;
    if (b.proj === 'bolt') seg(x0, 1.4, y0, b.x, 1.4, b.y, .6, .45, .25);
    else if (pl) seg(x0, 1.42, y0, b.x, 1.42, b.y, b.inc ? 1 : 1, b.inc ? .55 : .9, b.inc ? .2 : .55);
    else seg(x0, 1.36, y0, b.x, 1.36, b.y, 1, .45, .3);
  }
  for (const e of G.enemies) if (!e.dead && e.kind === 'sniper' && e.aimT > 0) {
    const L = ray(e.x, e.y, Math.cos(e.ang), Math.sin(e.ang), 22 * T, blocksSight), a = .35 + .65 * Math.min(1, e.aimT / 1.4);
    seg(e.x, 1.4, e.y, e.x + Math.cos(e.ang) * L, 1.4, e.y + Math.sin(e.ang) * L, a, 0, 0);
  }
  R3.tracers.geometry.setDrawRange(0, nt * 2); R3.tracers.geometry.attributes.position.needsUpdate = true; R3.tracers.geometry.attributes.color.needsUpdate = true;
  r3Particles(dt);
  /* muzzle light */
  if (P.mf > 0) { R3.muzL.position.set(P.x * U + Math.cos(P.ang) * .6, 1.5, P.y * U + Math.sin(P.ang) * .6); R3.muzL.intensity = 2; }
  else { const e = G.enemies.find(e => !e.dead && e.mf > 0 && dist(e, P) < 14 * T); if (e) { R3.muzL.position.set(e.x * U, 1.4, e.y * U); R3.muzL.intensity = 1.2; } else R3.muzL.intensity = 0; }
  if (G.dd && G.real - R3.lastDecal > .4) { R3.decalTex.needsUpdate = true; G.dd = 0; R3.lastDecal = G.real; }
  /* viewmodel */
  const w = curW(), st = w.st;
  if (R3.vmId !== w.id + '|' + st.skin) { if (R3.vmId) R3.swapT = .35; vmBuild(w.id); }
  const vg = R3.vmG, gun = R3.vmGun, ads = G.ads, scoped = w.id === 'sniper' && ads > .85;
  if (P.mf > R3.lastMf + .001) R3.vmKick = Math.min(1, R3.vmKick + (st.pellets > 1 || st.dmg > 50 ? .9 : .45));
  R3.lastMf = P.mf; R3.vmKick = Math.max(0, R3.vmKick - rdt * 9); R3.swapT = Math.max(0, R3.swapT - rdt);
  const rl = P.reloadT > 0 ? Math.sin(Math.PI * clamp(1 - P.reloadT / st.reload, 0, 1)) : 0;
  const hx = .2 * (1 - ads), hy = -.215 + .085 * ads, hz = -.42 + .06 * ads;
  vg.position.set(hx + (moving ? Math.sin(R3.walk * .5) * .012 : 0), hy + (moving ? -Math.abs(Math.cos(R3.walk * .5)) * .014 : 0) - rl * .16 - R3.swapT * .9 - (P.knifeT > 0 ? .25 : 0), hz + R3.vmKick * .07);
  vg.rotation.set(R3.vmKick * .14 - rl * .6, 0, rl * .3);
  R3.vmFlash.visible = P.mf > 0; if (P.mf > 0) { R3.vmFlash.scale.setScalar(rand(.16, .26) * (st.pellets > 1 ? 1.5 : 1)); R3.vmFlash.material.rotation = Math.random() * 6; }
  R3.vmKnife.visible = P.knifeT > 0; if (P.knifeT > 0) { const k = 1 - P.knifeT / .18; R3.vmKnife.position.set(.25 - k * .45, .22, -.15); R3.vmKnife.rotation.set(0, .9 - k * 1.8, -.6); }
  gun.visible = !scoped;
  const r = R3.renderer; r.clear(); r.render(S, cam); r.clearDepth();
  if (P.hp > 0 && !scoped) r.render(R3.vmScene, R3.vmCam);
  r3Overlay(rdt, scoped);
}
function r3Overlay(rdt, scoped) {
  const P = G.p, c = ctx;
  c.setTransform(DPR, 0, 0, DPR, 0, 0); c.clearRect(0, 0, W, H);
  const cx = W / 2, cy = H / 2, w = curW(), st = w.st, pxRad = (H / 2) / Math.tan(R3.cam.fov * Math.PI / 360);
  /* enemy marks, hostages and UAV */
  c.textAlign = 'center';
  for (const e of G.enemies) {
    if (e.dead) continue;
    const d = dist(e, P), seen = d < 26 * T && eyesXY(P.x, P.y, e.x, e.y);
    if (G.uavT > 0 && !seen) { const q = r3Proj(e.x, 1.1, e.y); if (q) { c.fillStyle = `rgba(255,60,60,${.55 + .35 * Math.sin(G.real * 6)})`; c.beginPath(); c.moveTo(q.x, q.y - 7); c.lineTo(q.x + 6, q.y); c.lineTo(q.x, q.y + 7); c.lineTo(q.x - 6, q.y); c.fill(); } }
    if (!seen) continue;
    const k = clamp(e.r / 11, .9, 1.6), q = r3Proj(e.x, 2.05 * k, e.y); if (!q) continue;
    const sc = clamp(9 * T / d, .55, 1.4);
    if (e.stun > 0) { c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 2; c.beginPath(); c.arc(q.x, q.y, 9 * sc, G.real * 6, G.real * 6 + 4); c.stroke(); }
    else if (e.mark > 0 || e.state === 'investigate') { c.font = `bold ${Math.round(20 * sc)}px sans-serif`; c.fillStyle = e.state === 'investigate' ? '#f2b632' : '#ff4a4a'; c.fillText(e.state === 'investigate' ? '?' : '!', q.x, q.y); }
    if (e.hp < e.maxhp && e.kind !== 'boss') { const bw = 34 * sc; c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(q.x - bw / 2, q.y + 4, bw, 4); c.fillStyle = '#e5484d'; c.fillRect(q.x - bw / 2, q.y + 4, bw * Math.max(0, e.hp) / e.maxhp, 4); }
    if (e.kind === 'hvt') { c.font = 'bold 12px sans-serif'; c.fillStyle = '#f2b632'; c.fillText('HVT', q.x, q.y - 12 * sc); }
  }
  for (const h of G.civs) { if (h.dead || dist(h, P) > 20 * T || !eyesXY(P.x, P.y, h.x, h.y)) continue; const q = r3Proj(h.x, 2.2, h.y); if (q) { c.font = 'bold 11px sans-serif'; c.fillStyle = '#f2d36b'; c.fillText('HOSTAGE', q.x, q.y); } }
  /* floating coin text */
  c.font = 'bold 15px sans-serif';
  for (const p of G.parts) if (p.k === 't') { const q = r3Proj(p.x, 1.9 + (1 - p.life / p.max) * .7, p.y); if (!q) continue; c.globalAlpha = clamp(p.life / p.max * 1.5, 0, 1); c.fillStyle = '#000'; c.fillText(p.t, q.x + 1, q.y + 1); c.fillStyle = p.col; c.fillText(p.t, q.x, q.y); }
  c.globalAlpha = 1;
  /* objective marker */
  let tgt = null, tcol = '#f2b632';
  if (G.M.type === 'bomb' && G.bomb) tgt = G.bomb;
  if (G.M.type === 'hvt' && G.hvtDead) tgt = { x: 43 * T + T / 2, y: 27 * T + T / 2 };
  if (RUN.mode === 'assault' && G.cleared && G.stairs) { tgt = G.stairs; tcol = '#46c37b'; }
  if (tgt && !G.ended) {
    const q = r3Proj(tgt.x, 1.3, tgt.y), m = Math.round(Math.hypot(tgt.x - P.x, tgt.y - P.y) * U);
    if (q && q.on) { c.fillStyle = tcol; c.beginPath(); c.moveTo(q.x, q.y - 9); c.lineTo(q.x + 8, q.y); c.lineTo(q.x, q.y + 9); c.lineTo(q.x - 8, q.y); c.fill(); c.font = 'bold 12px sans-serif'; c.fillText(m + ' m', q.x, q.y + 24); }
    else {
      const rel = angDiff(P.ang, Math.atan2(tgt.y - P.y, tgt.x - P.x)) - Math.PI / 2, rx = W / 2 - 60, ry = H / 2 - 60;
      const kk = Math.min(rx / Math.abs(Math.cos(rel) || 1e-6), ry / Math.abs(Math.sin(rel) || 1e-6));
      c.save(); c.translate(cx + Math.cos(rel) * kk, cy + Math.sin(rel) * kk); c.rotate(rel); c.fillStyle = tcol; c.beginPath(); c.moveTo(14, 0); c.lineTo(-8, -10); c.lineTo(-3, 0); c.lineTo(-8, 10); c.fill(); c.restore();
    }
  }
  /* crosshair / scope */
  if (scoped) {
    const R = Math.min(W, H) * .46;
    c.fillStyle = '#000'; c.beginPath(); c.rect(0, 0, W, H); c.arc(cx, cy, R, 0, TAU, true); c.fill();
    c.strokeStyle = 'rgba(0,0,0,.85)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(cx - R, cy); c.lineTo(cx + R, cy); c.moveTo(cx, cy - R); c.lineTo(cx, cy + R); c.stroke();
    c.fillStyle = '#ff3030'; c.beginPath(); c.arc(cx, cy, 2, 0, TAU); c.fill();
  } else if (P.hp > 0) {
    const spr = st.spread * (P.moving ? 1.5 : 1) * (.8 - .45 * G.ads), gap = 5 + spr * pxRad;
    c.strokeStyle = G.onT ? `rgba(255,74,74,${.95 * (1 - G.ads * .6)})` : `rgba(255,255,255,${.9 * (1 - G.ads)})`; c.lineWidth = 2; c.beginPath();
    c.moveTo(cx - gap - 8, cy); c.lineTo(cx - gap, cy); c.moveTo(cx + gap, cy); c.lineTo(cx + gap + 8, cy); c.moveTo(cx, cy - gap - 8); c.lineTo(cx, cy - gap); c.moveTo(cx, cy + gap); c.lineTo(cx, cy + gap + 8); c.stroke();
    c.fillStyle = G.autoT || G.onT ? '#ff4a4a' : '#fff'; c.fillRect(cx - 1, cy - 1, 2, 2);
  }
  if (G.hitT > 0 && P.hp > 0) { c.strokeStyle = G.hitHead > 0 ? '#ffd23f' : G.killT > 0 ? '#ff4a4a' : '#fff'; c.lineWidth = G.hitHead > 0 ? 3.5 : 2.5; c.beginPath(); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { c.moveTo(cx + a * 7, cy + b * 7); c.lineTo(cx + a * 15, cy + b * 15); } c.stroke(); }
  /* damage direction */
  G.dmgDirs = G.dmgDirs.filter(d => (d.t -= rdt) > 0);
  for (const d of G.dmgDirs) { const a = angDiff(P.ang, d.a) - Math.PI / 2; c.strokeStyle = `rgba(255,40,40,${Math.min(1, d.t) * .85})`; c.lineWidth = 7; c.beginPath(); c.arc(cx, cy, Math.min(W, H) * .3, a - .28, a + .28); c.stroke(); }
  r3Minimap();
  /* screen effects shared with top-down */
  if (G.slowT > 0) { c.fillStyle = 'rgba(0,0,0,.9)'; const bh = Math.min(1, G.slowT * 4) * H * .07; c.fillRect(0, 0, W, bh); c.fillRect(0, H - bh, W, bh); }
  if (P.hp > 0 && P.hp < P.maxhp * .35) G.hurt = Math.max(G.hurt, .25 + Math.sin(G.real * 5) * .1);
  if (G.hurt > 0) { const g = c.createRadialGradient(cx, cy, Math.min(W, H) * .3, cx, cy, Math.max(W, H) * .7); g.addColorStop(0, 'rgba(160,0,0,0)'); g.addColorStop(1, `rgba(160,0,0,${G.hurt * .7})`); c.fillStyle = g; c.fillRect(0, 0, W, H); }
  if (P.flashT > 0) { c.fillStyle = `rgba(255,255,255,${Math.min(1, P.flashT / 1.4)})`; c.fillRect(0, 0, W, H); }
  updHud();
}
function r3Minimap() {
  const P = G.p, c = ctx, R = 50, x0 = (R3.sl || 0) + 14 + R, y0 = 96 + R, s = R / (11 * T);
  c.save(); c.translate(x0, y0);
  c.fillStyle = 'rgba(10,12,15,.7)'; c.beginPath(); c.arc(0, 0, R + 3, 0, TAU); c.fill();
  c.beginPath(); c.arc(0, 0, R, 0, TAU); c.clip();
  c.rotate(-P.ang - Math.PI / 2); c.scale(s, s); c.translate(-P.x, -P.y);
  c.globalAlpha = .85; c.drawImage(G.mapImg, 0, 0); c.globalAlpha = 1;
  c.fillStyle = '#b5844a'; for (const d of G.doors.values()) if (!d.open) c.fillRect(d.x * T + 4, d.y * T + 4, T - 8, T - 8);
  const dot = (x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r / s, 0, TAU); c.fill(); };
  for (const e of G.enemies) if (!e.dead && (G.uavT > 0 || (dist(e, P) < 24 * T && eyesXY(P.x, P.y, e.x, e.y)))) dot(e.x, e.y, 3.2, '#ff4a4a');
  for (const h of G.civs) if (!h.dead) dot(h.x, h.y, 3, '#f2d36b');
  if (G.bomb) dot(G.bomb.x, G.bomb.y, 3.5, '#f2b632');
  if (G.stairs && G.cleared) dot(G.stairs.x, G.stairs.y, 4, '#46c37b');
  c.restore();
  c.fillStyle = '#7fd3ff'; c.beginPath(); c.moveTo(x0, y0 - 7); c.lineTo(x0 + 5, y0 + 5); c.lineTo(x0, y0 + 2); c.lineTo(x0 - 5, y0 + 5); c.fill();
}
/* top-down movement, aim and fire */
function tdControl(P, mx, my, st, defusing, dt, rdt) {
    const spd = 150 * st.move * P.spd * (inp.fire ? .82 : 1) * (defusing ? 0 : 1) * (G.pw.spd > 0 ? 1.35 : 1);
    P.moving = Math.hypot(mx, my) > .15;
    move(P, mx * spd * dt, my * spd * dt);
    const psx = (P.x - G.cam.x) * ZOOM + W / 2, psy = (P.y - G.cam.y) * ZOOM + H / 2, toScr = q => Math.atan2(q.y - psy, q.x - psx);
    if (inp.mouse.on) inp.aim = toScr(inp.mouse);
    const ctl = ctlMode();
    let aim = inp.aim, aiming = inp.aiming || inp.mouse.on, fire = inp.fire, snap = false;
    G.autoT = null;
    if (shots.size && !inp.mouse.on) { let q; for (q of shots.values()); aim = toScr(q); aiming = fire = snap = true; G.tapMark = { x: q.x, y: q.y, t: .25 }; }
    if (inp.tapShot) { aim = toScr(inp.tapShot); aiming = fire = snap = true; G.tapMark = { x: inp.tapShot.x, y: inp.tapShot.y, t: .3 }; inp.tapShot = null; }
    if (G.tapMark) G.tapMark.t -= rdt;
    let fbWide = false;
    if (inp.fb && !inp.mouse.on) {
      fire = save.fbMode !== 1;
      if (inp.fb.drag) { aim = inp.fb.aim; aiming = true; }
      else if (ctl !== 2 && !aiming) { aim = P.moving ? Math.atan2(my, mx) : P.ang; aiming = true; fbWide = true; }
    }
    if (ctl === 2 && !aiming) {
      let bd = Math.min(st.range, 13 * T);
      for (const e of G.enemies) { if (e.dead) continue; const d = dist(e, P); if (d < bd && eyesXY(P.x, P.y, e.x, e.y)) { bd = d; G.autoT = e; } }
      if (G.autoT) { aim = Math.atan2(G.autoT.y - P.y, G.autoT.x - P.x); aiming = true; }
    }
    if (save.aim && !inp.mouse.on && aiming && !G.autoT) {
      let best = null, bd = fbWide ? .45 : snap ? .3 : .26;
      for (const e of G.enemies) {
        if (e.dead || dist(e, P) > 12 * T) continue;
        const a = Math.atan2(e.y - P.y, e.x - P.x), df = Math.abs(angDiff(aim, a));
        if (df < bd && losXY(P.x, P.y, e.x, e.y)) { bd = df; best = a; }
      }
      if (best !== null) aim = aim + angDiff(aim, best) * (snap ? .85 : .7);
    }
    if (snap) P.ang = aim;
    else if (aiming) P.ang = P.ang + angDiff(P.ang, aim) * Math.min(1, rdt * (G.autoT ? 14 : 22));
    else if (P.moving) P.ang = P.ang + angDiff(P.ang, Math.atan2(my, mx)) * Math.min(1, rdt * 10);
    if (((ctl === 1 || ctl === 2) && (inp.aiming || G.autoT)) || (inp.fb && save.fbMode === 1)) { if (!inp.mouse.on && !fire && onTarget(P, st)) fire = true; }
    return fire;
}
/* first-person movement, look and fire */
function fpvControl(P, st, defusing, dt, rdt) {
  const ctl = ctlMode(), k = inp.keys;
  let mx = inp.mx, my = inp.my;
  if (k.KeyW || k.ArrowUp) my -= 1; if (k.KeyS || k.ArrowDown) my += 1; if (k.KeyA) mx -= 1; if (k.KeyD) mx += 1;
  const ml = Math.hypot(mx, my); if (ml > 1) { mx /= ml; my /= ml; }
  if (k.ArrowLeft) P.ang -= 2.6 * rdt; if (k.ArrowRight) P.ang += 2.6 * rdt;
  P.ang += inp.lookDX; inp.lookDX = 0;
  G.ads += ((inp.adsOn ? 1 : 0) - G.ads) * Math.min(1, rdt * 12);
  const smart = save.fbMode === 1;
  let fire = inp.fire || (!!inp.fb && !smart) || inp.mouse.down;
  const a = P.ang, fwd = -my, str = mx;
  const vx = Math.cos(a) * fwd + Math.cos(a + Math.PI / 2) * str, vy = Math.sin(a) * fwd + Math.sin(a + Math.PI / 2) * str;
  const spd = 150 * st.move * P.spd * (1 - .35 * G.ads) * (fire ? .85 : 1) * (defusing ? 0 : 1) * (G.pw.spd > 0 ? 1.35 : 1);
  P.moving = ml > .15;
  move(P, vx * spd * dt, vy * spd * dt);
  G.autoT = null;
  const touchAim = !document.pointerLockElement;
  if (ctl === 2) {
    let best = null, bd = Math.min(st.range, 14 * T);
    for (const e of G.enemies) { if (e.dead) continue; const d = dist(e, P), ea = Math.atan2(e.y - P.y, e.x - P.x); if (d < bd && Math.abs(angDiff(P.ang, ea)) < 1.25 && eyesXY(P.x, P.y, e.x, e.y)) { bd = d; best = e; } }
    if (best) { G.autoT = best; P.ang += angDiff(P.ang, Math.atan2(best.y - P.y, best.x - P.x)) * Math.min(1, rdt * 7); }
  } else if (save.aim && touchAim && (fire || G.ads > .5 || inp.fb)) {
    let best = null, bd = G.ads > .5 ? .07 : .13;
    for (const e of G.enemies) { if (e.dead || dist(e, P) > 16 * T) continue; const df = Math.abs(angDiff(P.ang, Math.atan2(e.y - P.y, e.x - P.x))); if (df < bd && losXY(P.x, P.y, e.x, e.y)) { bd = df; best = e; } }
    if (best) P.ang += angDiff(P.ang, Math.atan2(best.y - P.y, best.x - P.x)) * Math.min(1, rdt * 6);
  }
  G.onT = onTarget(P, st);
  if ((ctl === 1 || ctl === 2 || (inp.fb && smart)) && !fire && G.onT) fire = true;
  return fire;
}
const lookSens = () => [.0036, .0055, .0082][save.look] / (G && G.p ? 1 + (ADS_ZOOM(curW().id) - 1) * G.ads : 1);

/* ============================================================
   HUD
   ============================================================ */
let hudCache = {};
function setTxt(id, v) { if (hudCache[id] !== v) { hudCache[id] = v; $(id).textContent = v; } }
function setW(id, v) { v = Math.round(clamp(v, 0, 100)); if (hudCache[id] !== v) { hudCache[id] = v; $(id).style.width = v + '%'; } }
function setCls(id, c, on) { const k = id + '.' + c; if (hudCache[k] !== on) { hudCache[k] = on; $(id).classList.toggle(c, on); } }
function updHud() {
  const P = G.p, w = curW();
  setW('hpBar', P.hp / P.maxhp * 100); setW('arBar', P.maxar ? P.ar / P.maxar * 100 : 0);
  setTxt('amMag', P.reloadT > 0 ? '··' : G.pw.inf > 0 ? '∞' : String(w.mag)); setTxt('amRes', '/ ' + w.res);
  setTxt('amW', WEAPONS[w.id].name + (w.st.supp ? ' · supp' : '') + (save.ammo !== 'std' ? ' · ' + AMMO[save.ammo].name : ''));
  setTxt('nTac', String(P.tacN)); setTxt('lTac', P.tac === 'smoke' ? 'SMOKE' : 'FLASH');
  setTxt('nLeth', String(P.lethN)); setTxt('lLeth', P.leth === 'clay' ? 'MINE' : 'FRAG');
  setTxt('nMed', String(P.meds));
  setTxt('cRun', '+' + fmtN(G.coins + (RUN.mode === 'assault' ? RUN.coins : 0))); setTxt('cMult', G.mult > 1 ? 'x' + G.mult + ' streak' : '');
  const pw = []; if (G.pw.dd > 0) pw.push('2X DMG ' + Math.ceil(G.pw.dd)); if (G.pw.inf > 0) pw.push('∞ AMMO ' + Math.ceil(G.pw.inf)); if (G.pw.spd > 0) pw.push('SPEED ' + Math.ceil(G.pw.spd)); if (G.uavT > 0) pw.push('UAV ' + Math.ceil(G.uavT));
  setTxt('pw', pw.join(' · '));
  const alive = G.enemies.filter(e => !e.dead).length;
  const hs = n => n + ' hostile' + (n === 1 ? '' : 's') + ' left';
  if (G.M.type === 'rescue') { setTxt('objT', 'Rescue the hostages'); setTxt('objS', hs(alive)); }
  else if (G.M.type === 'hvt') { setTxt('objT', G.hvtDead ? 'Reach extraction' : 'Eliminate the HVT'); setTxt('objS', hs(alive)); }
  else if (G.M.type === 'bomb') { setTxt('objT', G.defuse > 0 ? 'Defusing…' : 'Defuse the bomb'); setTxt('objS', fmtT(G.timer)); $('objS').style.color = G.timer < 30 ? '#ff5a5a' : ''; }
  else if (RUN.mode === 'assault') { setTxt('objT', (RUN.daily ? 'Daily · ' : '') + 'Floor ' + RUN.level); setTxt('objS', G.cleared ? 'Take the stairs' : hs(alive)); }
  else { setTxt('objT', 'Wave ' + RUN.level); setTxt('objS', G.cleared ? 'Wave cleared' : (alive + G.spawnQ.length) + ' left'); }
  const bossOn = !!(G.boss && !G.boss.dead);
  setCls('bossBox', 'hide', !bossOn); if (bossOn) setW('bossBar', G.boss.hp / G.boss.maxhp * 100);
  const nearBomb = G.bomb && Math.hypot(G.bomb.x - P.x, G.bomb.y - P.y) < 1.5 * T;
  setTxt('bBreach', nearBomb ? 'DEFUSE' : 'BREACH');
  setCls('bBreach', 'off', !(nearBomb || G.near));
  setCls('bTac', 'off', P.tacN <= 0); setCls('bLeth', 'off', P.lethN <= 0); setCls('bMed', 'off', P.meds <= 0 || P.hp >= P.maxhp);
  const hasStreak = P.air > 0 || P.uav > 0;
  setCls('bMed', 'hide', !moreOpen); setCls('bStreak', 'hide', !moreOpen); setCls('bStreak', 'off', !hasStreak);
  setCls('bMore', 'on', moreOpen); setCls('bMore', 'alert', hasStreak && !moreOpen); setTxt('lStreak', P.air > 0 ? 'AIRSTRIKE' : 'UAV'); setTxt('nStreak', String(P.air > 0 ? P.air : P.uav));
}

/* ============================================================
   INPUT
   ============================================================ */
const sticks = { l: null, r: null };   // l = move stick, r = aim stick
const STICK_R = 55;
const shots = new Map();                // tap-to-shoot fingers: pointerId -> screen point
let moreOpen = false;
const ctlMode = () => save.ctl | 0;
const FPV = () => !save.view && r3Init();
const looks = new Map();             // first-person look fingers: pointerId -> last x     // 0 tap to shoot, 1 auto-fire stick, 2 easy auto-aim, 3 classic
const stickEl = s => $(s === 'l' ? 'sl' : 'sr');
function startStick(side, e) {
  sticks[side] = { id: e.pointerId, ox: e.clientX, oy: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), moved: false };
  const el = stickEl(side); el.style.display = 'block'; el.style.left = e.clientX + 'px'; el.style.top = e.clientY + 'px'; el.firstElementChild.style.transform = '';
}
function zoneDown(zid, e) {
  e.preventDefault(); initAudio();
  const moveSide = (zid === 'zl') !== !!save.lefty;
  if (moveSide && !sticks.l) { startStick('l', e); return; }
  if (FPV()) { looks.set(e.pointerId, e.clientX); return; }
  if (ctlMode() === 0) { shots.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (running && !paused) inp.tapShot = { x: e.clientX, y: e.clientY }; return; }
  if (!moveSide && !sticks.r) startStick('r', e);
}
['zl', 'zr'].forEach(z => $(z).addEventListener('pointerdown', e => zoneDown(z, e)));
function stickMove(side, x, y) {
  const s = sticks[side]; let dx = x - s.ox, dy = y - s.oy, l = Math.hypot(dx, dy);
  if (Math.hypot(x - s.sx, y - s.sy) > 12) s.moved = true;
  if (l > STICK_R * 1.6) { const k = (l - STICK_R * 1.6) / l; s.ox += dx * k; s.oy += dy * k; dx = x - s.ox; dy = y - s.oy; l = Math.hypot(dx, dy); const el = stickEl(side); el.style.left = s.ox + 'px'; el.style.top = s.oy + 'px'; }
  const m = Math.min(1, l / STICK_R), kx = l ? dx / l : 0, ky = l ? dy / l : 0;
  stickEl(side).firstElementChild.style.transform = `translate(${kx * m * STICK_R}px,${ky * m * STICK_R}px)`;
  if (side === 'l') { const dz = m < .12 ? 0 : m; inp.mx = kx * dz; inp.my = ky * dz; }
  else { if (l > 10) { inp.aim = Math.atan2(dy, dx); inp.aiming = true; } inp.fire = m > (ctlMode() === 3 ? .62 : .93); stickEl('r').classList.toggle('fire', inp.fire); }
}
function stickEnd(side) {
  const s = sticks[side]; if (!s) return;
  if (side === 'l' && ctlMode() === 0 && !FPV() && !s.moved && performance.now() - s.t < 250 && running && !paused) inp.tapShot = { x: s.sx, y: s.sy };
  sticks[side] = null; stickEl(side).style.display = 'none';
  if (side === 'l') { inp.mx = inp.my = 0; } else { inp.aiming = false; inp.fire = false; stickEl('r').classList.remove('fire'); }
}
function releaseAll() { looks.clear(); inp.lookDX = 0; if (inp.fb) fbEnd(); stickEnd('l'); stickEnd('r'); shots.clear(); inp.tapShot = null; inp.aiming = false; inp.fire = false; }
addEventListener('pointermove', e => {
  for (const s of ['l', 'r']) if (sticks[s] && sticks[s].id === e.pointerId) stickMove(s, e.clientX, e.clientY);
  if (shots.has(e.pointerId)) shots.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (inp.fb && inp.fb.id === e.pointerId) fbMove(e.clientX, e.clientY);
  if (looks.has(e.pointerId)) { inp.lookDX += (e.clientX - looks.get(e.pointerId)) * lookSens(); looks.set(e.pointerId, e.clientX); }
  if (document.pointerLockElement === cv && e.pointerType === 'mouse') inp.lookDX += (e.movementX || 0) * lookSens() * .4;
  if (e.pointerType === 'mouse') { inp.mouse.x = e.clientX; inp.mouse.y = e.clientY; if (running) inp.mouse.on = true; }
}, { passive: true });
const endPtr = e => { for (const s of ['l', 'r']) if (sticks[s] && sticks[s].id === e.pointerId) stickEnd(s); shots.delete(e.pointerId); looks.delete(e.pointerId); if (inp.fb && inp.fb.id === e.pointerId) fbEnd(); if (e.pointerType === 'mouse' && inp.mouse.down) { inp.mouse.down = false; inp.fire = false; } };
addEventListener('pointerup', endPtr); addEventListener('pointercancel', endPtr);
/* buttons sit in two arcs around the Breach button in the bottom corner */
function applyControls() {
  const k = [.82, 1, 1.2][save.bsz] || 1, L = !!save.lefty, side = L ? 'left' : 'right', oth = L ? 'right' : 'left', sv = L ? '--sl' : '--sr', ov = L ? '--sr' : '--sl';
  const fp = FPV();
  // shrink the whole cluster if the screen is too short (button size L on small phones)
  const kk = k * Math.min(1, (innerHeight - 74) / (282 * k));
  $('touch').style.setProperty('--k', kk);
  const bs = 54 * kk, brs = 68 * kk, fire = 100 * kk, c = 12 * kk + fire / 2, fit = 1;
  const put = (id, deg, r, size) => {
    const a = deg * Math.PI / 180, ex = c + Math.cos(a) * r * kk, ey = c + Math.sin(a) * r * kk, el = $(id);
    el.style[side] = `calc(var(${sv}) + ${(ex - size / 2).toFixed(1)}px)`; el.style[oth] = 'auto';
    el.style.top = 'auto'; el.style.bottom = `calc(var(--sb) + ${(ey - size / 2).toFixed(1)}px)`;
  };
  put('bFire', 0, 0, fire);
  put('bReload', 0, 118, bs); put('bSwap', 30, 118, bs); put('bKnife', 60, 118, bs); put('bAds', 90, 118, bs);
  put('bBreach', 4, 192, brs); put('bLeth', 32, 192, bs); put('bTac', 60, 192, bs); put('bMore', 90, 192, bs);
  put('bMed', 6, 266, bs); put('bStreak', 28, 266, bs);
  $('bAds').classList.toggle('hide', !fp);
  const hm = $('hintMove'), ha = $('hintAct');
  for (const h of [hm, ha]) { h.style.left = h.style.right = 'auto'; }
  hm.style[oth] = `calc(var(${ov}) + 24px)`;
  ha.style[side] = `calc(var(${sv}) + ${Math.round(c + 290 * kk)}px)`;
  ha.textContent = fp ? (ctlMode() === 2 ? 'Drag to look · auto aim' : 'Drag to look') : ['Tap or hold to shoot', 'Drag to aim · auto-fire', 'Auto aim & fire', 'Aim · push to fire'][ctlMode()];
}
const CTL_DESC_FPV = ['Drag the right side to look around. Hold FIRE to shoot; slide your thumb on it to keep turning.', 'Like Standard, and it also fires by itself when your crosshair is on an enemy.', 'Turns toward the nearest enemy in front of you and fires by itself. You move and look around.', 'Same as Standard in first person.'];
const CTL_DESC = ['Tap or hold where you want to shoot.', 'Drag to aim. Fires by itself when the aim is on an enemy.', 'Aims at the nearest enemy and fires by itself. You just move.', 'Twin sticks: push the right stick to the edge to fire.'];
function onTarget(P, st) {
  const R = Math.min(st.range, 14 * T); let best = Infinity, ok = false;
  for (const e of G.enemies) {
    if (e.dead) continue; const d = dist(e, P); if (d > R || d > best) continue;
    if (Math.abs(angDiff(P.ang, Math.atan2(e.y - P.y, e.x - P.x))) < Math.atan2(e.r + 5, d) + .03 && eyesXY(P.x, P.y, e.x, e.y)) { best = d; ok = true; }
  }
  if (ok) for (const c of G.civs) {   // never auto-fire through a hostage
    if (c.dead) continue; const d = dist(c, P);
    if (d < best && Math.abs(angDiff(P.ang, Math.atan2(c.y - P.y, c.x - P.x))) < Math.atan2(c.r + 6, d) + .03) return false;
  }
  return ok;
}
function toggleMore(v = !moreOpen) { moreOpen = v; }
/* FIRE button: hold to shoot, drag off it to aim */
(() => {
  const el = $('bFire'), knob = el.firstElementChild;
  el.addEventListener('pointerdown', e => {
    e.preventDefault(); e.stopPropagation(); initAudio();
    if (!running || paused || !G || inp.fb) return;
    const r = el.getBoundingClientRect();
    inp.fb = { id: e.pointerId, cx: r.left + r.width / 2, cy: r.top + r.height / 2, R: r.width / 2, drag: false, aim: 0, lx: e.clientX };
    el.classList.add('dn'); fbMove(e.clientX, e.clientY);
  });
})();
function fbMove(x, y) {
  const f = inp.fb, dx = x - f.cx, dy = y - f.cy, l = Math.hypot(dx, dy);
  if (FPV()) { inp.lookDX += (x - f.lx) * lookSens(); f.lx = x; }
  else if (l > f.R * .3) { f.drag = true; f.aim = Math.atan2(dy, dx); }
  const m = Math.min(l, f.R * .45), knob = $('bFire').firstElementChild;
  knob.style.transform = l ? `translate(${dx / l * m}px,${dy / l * m}px)` : '';
}
function fbEnd() { inp.fb = null; $('bFire').classList.remove('dn'); $('bFire').firstElementChild.style.transform = ''; }
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse' && running && !paused && FPV()) {
    initAudio(); if (document.pointerLockElement !== cv && cv.requestPointerLock) cv.requestPointerLock();
    if (e.button === 2) inp.adsOn = !inp.adsOn; else { inp.mouse.down = true; inp.fire = true; } return;
  }
  if (e.pointerType === 'mouse' && running) { initAudio(); inp.mouse.on = true; inp.mouse.down = true; inp.fire = true; } });
function tbtn(id, down, up) {
  const el = $(id);
  el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); initAudio(); el.classList.add('dn'); if (running && !paused && G) down(); });
  const u = () => { el.classList.remove('dn'); if (up) up(); };
  el.addEventListener('pointerup', u); el.addEventListener('pointercancel', u); el.addEventListener('pointerleave', u);
}
tbtn('bReload', () => startReload());
tbtn('bSwap', () => swapW());
tbtn('bTac', () => throwNade('tac'));
tbtn('bLeth', () => throwNade('leth'));
tbtn('bKnife', () => knife());
tbtn('bMed', () => { useMed(); toggleMore(false); });
tbtn('bMore', () => toggleMore());
tbtn('bAds', () => { inp.adsOn = !inp.adsOn; });
tbtn('bStreak', () => { useStreak(); toggleMore(false); });
tbtn('bBreach', () => { inp.interact = true; inp.interactPress = true; }, () => { inp.interact = false; });
addEventListener('keydown', e => {
  if (e.repeat) return;
  inp.keys[e.code] = true;
  if (!G || !running) return;
  if (e.code === 'Escape' || e.code === 'KeyP') { paused ? resume() : pause(); return; }
  if (paused) return;
  if (e.code === 'KeyX') inp.adsOn = !inp.adsOn;
  const k = { KeyR: startReload, KeyQ: swapW, KeyF: () => throwNade('tac'), KeyG: () => throwNade('leth'), KeyV: knife, KeyH: useMed, KeyT: useStreak }[e.code];
  if (k) k();
  if (e.code === 'KeyE' || e.code === 'Space') { inp.interact = true; inp.interactPress = true; }
});
addEventListener('keyup', e => { inp.keys[e.code] = false; if (e.code === 'KeyE' || e.code === 'Space') inp.interact = false; });
document.addEventListener('touchmove', e => { if (!e.target.closest('.scr')) e.preventDefault(); }, { passive: false });
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('visibilitychange', () => { if (document.hidden && running && !paused) pause(); });
addEventListener('blur', () => { inp.keys = {}; });

/* ============================================================
   SCREENS
   ============================================================ */
let navFrom = 'sMenu', loadFor = 'campaign';
function showScreen(id) {
  document.querySelectorAll('.scr').forEach(s => s.classList.toggle('hide', s.id !== id));
  $('coinPill').classList.toggle('hide', !id || id === 'sPause');
  updCoinPill();
  if (id === 'sMenu') renderMenu(); if (id === 'sMissions') renderMissions(); if (id === 'sInf') renderInf(); if (id === 'sLoad') renderLoad(); if (id === 'sSet') renderSet(); if (id === 'sArm') renderArm();
  const el = id && $(id); if (el) el.scrollTop = 0;
}
function leaveGame() {
  running = false; paused = false; G = null;
  $('hud').classList.add('hide'); $('touch').classList.add('hide'); $('rot').classList.remove('need');
  releaseAll(); moreOpen = false; if (ringGain) ringGain.gain.value = 0;
  if (R3.canvas) { R3.canvas.style.display = 'none'; r3Dispose(); } document.body.classList.remove('fpv'); if (document.pointerLockElement) document.exitPointerLock();
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
}
function pause() { if (!running) return; paused = true; showScreen('sPause'); releaseAll(); if (document.pointerLockElement) document.exitPointerLock(); inp.interact = false; inp.fire = false; $('quit').textContent = RUN.mode === 'campaign' ? 'Quit mission' : 'End run'; }
function resume() { paused = false; showScreen(null); last = performance.now(); }
const starStr = n => '★'.repeat(n) + '<i>' + '★'.repeat(3 - n) + '</i>';
function renderMenu() { $('rankPill').innerHTML = `Rank <b>${rankName()}</b> · ${fmtN(save.stats.kills)} kills · ${totalStars()}/9 stars`; }
let selM = save.mission || 0, selInf = 'assault';
function renderMissions() {
  if (!(selM === 0 || save.stars[selM - 1] > 0)) selM = 0;
  $('mCards').innerHTML = MISSIONS.map((m, i) => {
    const open = i === 0 || save.stars[i - 1] > 0;
    return `<button class="card ${i === selM ? 'sel' : ''} ${open ? '' : 'lock'}" data-m="${i}" ${open ? '' : 'disabled'}>
      <span class="k">${m.code} · ${{ rescue: 'Hostage rescue', hvt: 'High value target', bomb: 'Bomb defusal' }[m.type]}</span>
      <b>${m.name}</b><p>${open ? m.brief : 'Complete the previous mission to unlock.'}</p>
      <span class="stars">${starStr(save.stars[i])}</span>
      <p>${save.best[i] ? 'Best ' + fmtT(save.best[i]) + ' · ' : ''}Par ${fmtT(m.par)} · win up to <i class="cn"></i> 300</p></button>`;
  }).join('');
  $('mCards').querySelectorAll('.card').forEach(c => c.onclick = () => { selM = +c.dataset.m; renderMissions(); });
}
function renderInf() {
  const d = save.inf, dailyToday = d.daily.date === today();
  const cards = [
    ['assault', 'Endless floors', 'Assault', 'Breach a random building, clear it, take the stairs. Each floor is bigger and meaner.', 'Best: floor ' + (d.assault.best || '—')],
    ['defend', 'Endless waves', 'Defend', 'Hold a building while waves attack from every side. Shop between waves.', 'Best: wave ' + (d.defend.best || '—')],
    ['daily', 'Same map all day', 'Daily challenge', "Today's Assault run with a fixed layout. +200 coins for reaching floor 5.", dailyToday ? "Today's best: floor " + d.daily.best : 'Not played today']
  ];
  $('iCards').innerHTML = cards.map(([id, k, n, p, b]) => `<button class="card ${selInf === id ? 'sel' : ''}" data-i="${id}"><span class="k">${k}</span><b>${n}</b><p>${p}</p><p style="color:var(--ink)">${b}</p></button>`).join('');
  $('iCards').querySelectorAll('.card').forEach(c => c.onclick = () => { selInf = c.dataset.i; renderInf(); });
}
function segFill(id, items, cur, fn) {
  const el = $(id);
  el.innerHTML = items.map(([v, label]) => `<button data-v="${v}" class="${v === cur ? 'on' : ''}">${label}</button>`).join('');
  el.querySelectorAll('button').forEach(b => b.onclick = () => fn(b.dataset.v));
}
function gunCard(id, sel) {
  const w = WEAPONS[id], g = gunSave(id), lv = g.up.reduce((a, b) => a + b, 0);
  return `<button class="card ${sel ? 'sel' : ''}" data-g="${id}"><span class="k">${w.cls}${lv ? ' · Lv ' + lv : ''}</span><b>${w.name}</b><p>${w.desc}</p></button>`;
}
function renderLoad() {
  const prims = GUN_ORDER.filter(id => owns(id) && WEAPONS[id].slot === 1), secs = GUN_ORDER.filter(id => owns(id) && WEAPONS[id].slot === 2);
  $('lPrim').innerHTML = prims.map(id => gunCard(id, save.prim === id)).join('');
  $('lSec').innerHTML = secs.map(id => gunCard(id, save.sec === id)).join('');
  $('lPrim').querySelectorAll('.card').forEach(c => c.onclick = () => { save.prim = c.dataset.g; persist(); renderLoad(); });
  $('lSec').querySelectorAll('.card').forEach(c => c.onclick = () => { save.sec = c.dataset.g; persist(); renderLoad(); });
  segFill('lAmmo', Object.keys(AMMO).filter(k => save.ammoOwn[k]).map(k => [k, AMMO[k].name]), save.ammo, v => { save.ammo = v; persist(); renderLoad(); });
  segFill('lTac', Object.keys(TACT).filter(k => save.gearOwn[k]).map(k => [k, TACT[k].name]), save.tac, v => { save.tac = v; persist(); renderLoad(); });
  segFill('lLeth', Object.keys(LETH).filter(k => save.gearOwn[k]).map(k => [k, LETH[k].name]), save.leth, v => { save.leth = v; persist(); renderLoad(); });
  segFill('lArmor', Object.keys(ARMOR).filter(k => save.gearOwn[k]).map(k => [k, ARMOR[k].name]), save.armor, v => { save.armor = v; persist(); renderLoad(); });
  const pk = Object.keys(PERKS).filter(k => save.perksOwn[k]);
  if (!pk.length) $('lPerks').innerHTML = '<button disabled>Buy perks in the Armory</button>';
  else { $('lPerks').innerHTML = pk.map(k => `<button data-v="${k}" class="${save.perks.includes(k) ? 'on' : ''}">${PERKS[k].name}</button>`).join('');
    $('lPerks').querySelectorAll('button').forEach(b => b.onclick = () => { togglePerk(b.dataset.v); renderLoad(); }); }
  $('deploy').textContent = loadFor === 'campaign' ? 'Deploy · ' + MISSIONS[selM].name : 'Deploy · ' + { assault: 'Assault', defend: 'Defend', daily: 'Daily' }[loadFor];
}
function togglePerk(k) { if (save.perks.includes(k)) save.perks = save.perks.filter(x => x !== k); else { save.perks.push(k); if (save.perks.length > 2) save.perks.shift(); } persist(); }
let armTab = 'guns';
function renderArm() {
  document.querySelectorAll('#armTabs button').forEach(b => b.classList.toggle('on', b.dataset.t === armTab));
  const body = $('armBody');
  const buyCard = (id, name, desc, price, owned, eq, k) => `<button class="card" data-k="${k}" data-id="${id}">
      <span class="tag ${eq ? 'eq' : owned ? 'own' : ''}">${eq ? 'Equipped' : owned ? 'Owned · tap to equip' : '<i class="cn"></i> ' + fmtN(price)}</span><b>${name}</b><p>${desc}</p></button>`;
  if (armTab === 'guns') {
    const groups = [['Rifle', 'Rifles'], ['SMG', 'SMGs'], ['Shotgun', 'Shotguns'], ['Sniper', 'Snipers'], ['LMG', 'LMG'], ['Special', 'Special'], ['Pistol', 'Pistols']];
    body.innerHTML = groups.map(([gr, label]) => `<h3>${label}</h3><div class="cards">` + GUN_ORDER.filter(id => WEAPONS[id].cls === gr).map(id => {
      const w = WEAPONS[id], g = gunSave(id), eq = save.prim === id || save.sec === id, lv = g.up.reduce((a, b) => a + b, 0);
      return `<button class="card" data-gun="${id}"><span class="tag ${eq ? 'eq' : g.own ? 'own' : ''}">${eq ? 'Equipped' : g.own ? 'Owned' : '<i class="cn"></i> ' + fmtN(w.price)}</span><b>${w.name}</b><p>${w.desc}</p><p>${g.kills} kills${lv ? ' · Lv ' + lv : ''}</p></button>`;
    }).join('') + '</div>').join('');
    body.querySelectorAll('[data-gun]').forEach(c => c.onclick = () => openGun(c.dataset.gun));
  } else if (armTab === 'ammo') {
    body.innerHTML = '<p class="sub">Your ammo type applies to all your guns.</p><div class="cards">' + Object.entries(AMMO).map(([k, a]) => buyCard(k, a.name, a.desc, a.price, save.ammoOwn[k], save.ammo === k, 'ammo')).join('') + '</div>';
  } else if (armTab === 'gear') {
    const ups = Object.entries(GEAR_UP).map(([k, u]) => { const lv = save.ups[k], max = u.prices.length, done = lv >= max;
      return `<button class="card" data-k="up" data-id="${k}" ${done ? 'disabled' : ''}><span class="tag ${done ? 'own' : ''}">${done ? 'Maxed' : '<i class="cn"></i> ' + fmtN(u.prices[lv])}</span><b>${u.name}</b><p>${u.desc}</p><div class="pips">${Array.from({ length: max }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</div></button>`; }).join('');
    body.innerHTML = '<h3>Grenades</h3><div class="cards">'
      + buyCard('flash', 'Flashbang', 'Tactical. Blinds and stuns everyone who sees it.', 0, 1, save.tac === 'flash', 'gear')
      + buyCard('smoke', 'Smoke', 'Tactical. A wall enemies cannot see through, 14 seconds.', TACT.smoke.price, save.gearOwn.smoke, save.tac === 'smoke', 'gear')
      + buyCard('frag', 'Frag', 'Lethal. Big blast.', 0, 1, save.leth === 'frag', 'gear')
      + buyCard('clay', 'Claymore', 'Lethal. Place it, it blows when an enemy walks in front.', LETH.clay.price, save.gearOwn.clay, save.leth === 'clay', 'gear') + '</div>'
      + '<h3>Armor</h3><div class="cards">' + Object.entries(ARMOR).map(([k, a]) => buyCard(k, a.name + ' armor', `${a.ar} armor${a.spd < 1 ? ', ' + Math.round((1 - a.spd) * 100) + '% slower' : ''}`, a.price, save.gearOwn[k], save.armor === k, 'gear')).join('') + '</div>'
      + '<h3>Pouches</h3><div class="cards">' + ups + '</div>';
  } else if (armTab === 'perks') {
    body.innerHTML = '<p class="sub">Own as many as you like. 2 can be equipped at once.</p><div class="cards">' + Object.entries(PERKS).map(([k, p]) => buyCard(k, p.name, p.desc, p.price, save.perksOwn[k], save.perks.includes(k), 'perk')).join('') + '</div>';
  } else {
    const st = save.stats;
    body.innerHTML = `<div class="res" style="max-width:520px"><span>Kills</span><span>${fmtN(st.kills)}</span><span>Tactical kills</span><span>${st.stunKills}</span><span>Knife kills</span><span>${st.knifeKills}</span><span>Explosive kills</span><span>${st.boomKills}</span><span>Bosses</span><span>${st.bosses}</span><span>Best floor · wave</span><span>${st.bestFloor} · ${st.bestWave}</span><span>Coins spent</span><span>${fmtN(st.spent)}</span></div><div class="cards">`
      + ACH.map(a => `<div class="card ${save.ach[a.id] ? '' : 'lock'}"><span class="tag ${save.ach[a.id] ? 'own' : ''}">${save.ach[a.id] ? 'Done' : '<i class="cn"></i> ' + a.reward}</span><b>${a.name}</b><p>${a.desc}</p></div>`).join('') + '</div>';
  }
  body.querySelectorAll('[data-k]').forEach(c => c.onclick = () => {
    const k = c.dataset.k, id = c.dataset.id;
    if (k === 'ammo') { if (save.ammoOwn[id]) save.ammo = id; else spend(AMMO[id].price, () => { save.ammoOwn[id] = 1; save.ammo = id; }); }
    else if (k === 'gear') {
      const cat = TACT[id] ? 'tac' : LETH[id] ? 'leth' : 'armor', price = (TACT[id] || LETH[id] || ARMOR[id]).price;
      if (save.gearOwn[id]) save[cat] = id; else spend(price, () => { save.gearOwn[id] = 1; save[cat] = id; });
    } else if (k === 'perk') {
      if (save.perksOwn[id]) togglePerk(id);
      else spend(PERKS[id].price, () => { save.perksOwn[id] = 1; if (save.perks.length < 2) save.perks.push(id); });
    } else if (k === 'up') { const u = GEAR_UP[id], lv = save.ups[id]; if (lv < u.prices.length) spend(u.prices[lv], () => save.ups[id]++); }
    persist(); renderArm();
  });
}
document.querySelectorAll('#armTabs button').forEach(b => b.onclick = () => { armTab = b.dataset.t; renderArm(); $('sArm').scrollTop = 0; });
let curGun = null;
function openGun(id) { curGun = id; showScreen('sGun'); renderGun(); }
function renderGun() {
  const id = curGun, w = WEAPONS[id], g = gunSave(id), st = ws(id), eq = save.prim === id || save.sec === id;
  const bars = [['Damage', st.proj === 'gren' ? .95 : st.dmg * st.pellets / 180], ['Fire rate', (st.burst || 1) / st.rate / 16], ['Accuracy', 1 - st.spread * 3.5], ['Range', st.range / 1400], ['Mobility', st.move - .3], ['Magazine', st.mag / 60]];
  const att = Object.entries(ATTACH).filter(([k]) => canAttach(id, k)).map(([k, a]) => {
    const s = g.att[k] || 0;
    return `<div class="opt"><span>${a.name}<small>${a.desc}</small></span>${!g.own ? '<span style="color:var(--mute)">Buy the gun first</span>' : s === 0 ? `<button class="btn sm" data-att="${k}"><i class="cn"></i> ${a.price}</button>` : `<div class="seg"><button data-tog="${k}" data-v="1" class="${s === 1 ? 'on' : ''}">Off</button><button data-tog="${k}" data-v="2" class="${s === 2 ? 'on' : ''}">On</button></div>`}</div>`;
  }).join('');
  const ups = UPGRADES.map(([n, d], i) => {
    const lv = g.up[i], dis = i === 3 && w.mag <= 2;
    return `<div class="opt"><span>${n}<small>${dis ? 'Not for this gun' : d + ' per level'}</small></span><div class="row"><div class="pips">${[0, 1, 2, 3, 4].map(k => `<i class="${k < lv ? 'on' : ''}"></i>`).join('')}</div>${!g.own || dis ? '' : lv >= 5 ? '<span style="color:var(--grn);font-weight:700">MAX</span>' : `<button class="btn sm" data-up="${i}"><i class="cn"></i> ${upCost(id, i)}</button>`}</div></div>`;
  }).join('');
  const skins = SKINS.map(([k, n, need, col]) => { const ok = g.kills >= need; return `<button data-skin="${k}" class="${g.skin === k ? 'on' : ''}" ${ok && g.own ? '' : 'disabled'}><span style="display:inline-block;width:12px;height:12px;border-radius:3px;background:${col};vertical-align:-1px;margin-right:6px;border:1px solid #555"></span>${n}${ok ? '' : ' · ' + need + ' kills'}</button>`; }).join('');
  $('gunBody').innerHTML = `<div class="hdr"><div><span style="color:var(--acc);font-weight:700;text-transform:uppercase;letter-spacing:1px;font-size:13px">${w.cls} · ${w.slot === 1 ? 'Primary' : 'Secondary'}</span><h2>${w.name}</h2></div></div>
    <p class="sub" style="margin-top:0">${w.desc} ${g.kills} kills with this gun.</p>
    ${bars.map(([n, v]) => `<div class="stat"><span>${n}</span><div class="bar"><span style="width:${Math.round(clamp(v, .05, 1) * 100)}%"></span></div></div>`).join('')}
    <div class="row" style="margin:14px 0 4px">${g.own ? (eq ? '<span class="pill"><b>Equipped</b></span>' : `<button class="btn pri" id="gEquip">Equip as ${w.slot === 1 ? 'primary' : 'secondary'}</button>`) : `<button class="btn pri" id="gBuy">Buy · <i class="cn"></i> ${fmtN(w.price)}</button>`}</div>
    <h3>Upgrades</h3>${ups}<h3>Attachments</h3>${att || '<p class="sub">No attachments for this gun.</p>'}
    <h3>Skins · earned with kills</h3><div class="seg" id="gSkins">${skins}</div>
    <div class="row" style="margin-top:16px"><button class="btn" id="gBack">Back</button></div>`;
  const b = $('gBuy'); if (b) b.onclick = () => { spend(w.price, () => { g.own = true; if (w.slot === 1) save.prim = id; else save.sec = id; }); renderGun(); };
  const e = $('gEquip'); if (e) e.onclick = () => { if (w.slot === 1) save.prim = id; else save.sec = id; persist(); renderGun(); };
  $('gunBody').querySelectorAll('[data-up]').forEach(x => x.onclick = () => { const i = +x.dataset.up; spend(upCost(id, i), () => g.up[i]++); renderGun(); });
  $('gunBody').querySelectorAll('[data-att]').forEach(x => x.onclick = () => { const k = x.dataset.att; spend(ATTACH[k].price, () => g.att[k] = 2); renderGun(); });
  $('gunBody').querySelectorAll('[data-tog]').forEach(x => x.onclick = () => { g.att[x.dataset.tog] = +x.dataset.v; persist(); renderGun(); });
  $('gSkins').querySelectorAll('[data-skin]').forEach(x => x.onclick = () => { g.skin = x.dataset.skin; persist(); renderGun(); });
  $('gBack').onclick = () => showScreen('sArm');
}
function segSet(id, val, fn) {
  const el = $(id);
  el.querySelectorAll('button').forEach(b => { b.classList.toggle('on', +b.dataset.v === +val); b.onclick = () => { fn(+b.dataset.v); el.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); }; });
}
function renderSet() {
  segSet('setDiff', save.diff, v => { save.diff = v; persist(); });
  segSet('setAim', save.aim, v => { save.aim = v; persist(); });
  segSet('setSnd', save.snd, v => { save.snd = v; persist(); });
  segSet('setFb', save.fbMode, v => { save.fbMode = v; persist(); });
  const desc = () => { $('ctlDesc').textContent = (save.view ? CTL_DESC : CTL_DESC_FPV)[ctlMode()]; };
  segSet('setCtl', save.ctl, v => { save.ctl = v; persist(); applyControls(); desc(); }); desc();
  segSet('setBsz', save.bsz, v => { save.bsz = v; persist(); applyControls(); });
  segSet('setHand', save.lefty, v => { save.lefty = v; persist(); applyControls(); });
  segSet('setView', save.view, v => { save.view = v; persist(); applyControls(); desc(); });
  segSet('setLook', save.look, v => { save.look = v; persist(); });
}
let resetArm = 0;
$('resetBtn').onclick = () => {
  if (Date.now() - resetArm > 3000) { resetArm = Date.now(); $('resetBtn').textContent = 'Tap again to erase'; setTimeout(() => $('resetBtn').textContent = 'Reset', 3000); return; }
  try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
  location.reload();
};

function showResults() {
  const rows = [];
  let title, stars = -1, unlock = '';
  if (RUN.mode === 'campaign') {
    const i = RUN.i, M = MISSIONS[i];
    const acc = G.shots ? Math.round(G.hits / G.shots * 100) : 0, t = G.time;
    stars = 0;
    if (G.win) { stars = 1; if (t <= M.par) stars++; if (acc >= 35 && G.dmg <= 60 && G.civLost === 0) stars++; }
    const saved = G.civs.filter(c => !c.dead).length;
    if (G.win) { earn(150 + 50 * stars + saved * 50, null); save.stars[i] = Math.max(save.stars[i], stars); if (!save.best[i] || t < save.best[i]) save.best[i] = Math.round(t); }
    title = G.win ? 'Mission complete' : 'Mission failed';
    rows.push(['Result', G.reason], ['Time', fmtT(t) + ' (par ' + fmtT(M.par) + ')'], ['Kills', G.kills], ['Accuracy', acc + '%'], ['Damage taken', Math.round(G.dmg)]);
    if (G.civs.length) rows.push(['Civilians safe', saved + ' / ' + G.civs.length]);
    rows.push(['Coins earned', '+' + fmtN(G.coins)]);
    if (G.win && stars < 3) unlock = 'Stars: complete · beat par · 35% accuracy with 60 damage or less';
    const next = i + 1 < MISSIONS.length && save.stars[i] > 0;
    $('resNext').textContent = 'Next mission'; $('resNext').classList.toggle('hide', !next);
    $('resRetry').textContent = 'Retry';
  } else {
    const kills = RUN.kills + G.kills, coins = RUN.coins + G.coins, lv = RUN.level, key = RUN.mode;
    let isBest = false;
    if (RUN.daily) {
      if (save.inf.daily.date !== today()) save.inf.daily = { date: today(), best: 0, bonus: 0 };
      if (lv > save.inf.daily.best) { save.inf.daily.best = lv; isBest = true; }
      if (lv >= 5 && !save.inf.daily.bonus) { save.inf.daily.bonus = 1; addCoins(200); unlock = 'Daily challenge bonus +200 coins'; }
    } else if (lv > save.inf[key].best) { save.inf[key].best = lv; isBest = true; }
    if (key === 'assault') save.stats.bestFloor = Math.max(save.stats.bestFloor, lv); else save.stats.bestWave = Math.max(save.stats.bestWave, lv);
    title = 'Run over';
    const unit = key === 'assault' ? 'Floor ' : 'Wave ';
    rows.push(['Mode', (RUN.daily ? 'Daily · ' : '') + (key === 'assault' ? 'Assault' : 'Defend')], ['Reached', unit + lv + (isBest ? ' · new best!' : '')],
      ['Kills', kills], ['Coins earned', '+' + fmtN(coins)], ['Best', unit + (RUN.daily ? save.inf.daily.best : save.inf[key].best)]);
    $('resNext').textContent = 'Play again'; $('resNext').classList.remove('hide');
    $('resRetry').textContent = 'Loadout';
  }
  checkAch();
  if (G.achGot.length) unlock = (unlock ? unlock + ' · ' : '') + 'Achievements: ' + G.achGot.join(', ');
  persist();
  $('resT').textContent = title; $('resT').style.color = (RUN.mode === 'campaign' && !G.win) ? '#e5484d' : '';
  $('resStars').innerHTML = stars >= 0 ? starStr(stars) : ''; $('resStars').classList.toggle('hide', stars < 0);
  $('resList').innerHTML = rows.map(([a, b]) => `<span>${esc(a)}</span><span>${esc(b)}</span>`).join('');
  $('resUnlock').textContent = unlock;
  showScreen('sRes');
}
function endRun() { if (!G || G.ended) return; G.ended = true; G.win = false; G.reason = 'Run ended'; running = false; paused = false; showResults(); }

document.querySelectorAll('[data-back]').forEach(b => b.onclick = () => showScreen(b.dataset.back));
$('goPlay').onclick = () => { initAudio(); showScreen('sMissions'); };
$('goInf').onclick = () => { initAudio(); showScreen('sInf'); };
$('goArm').onclick = () => { navFrom = 'sMenu'; showScreen('sArm'); };
$('goSet').onclick = () => showScreen('sSet');
$('goHow').onclick = () => showScreen('sHow');
$('goLoad').onclick = () => { loadFor = 'campaign'; showScreen('sLoad'); };
$('goLoad2').onclick = () => { loadFor = selInf; showScreen('sLoad'); };
$('loadArm').onclick = () => { navFrom = 'sLoad'; showScreen('sArm'); };
$('armBack').onclick = () => showScreen(navFrom);
$('loadBack').onclick = () => showScreen(loadFor === 'campaign' ? 'sMissions' : 'sInf');
$('deploy').onclick = () => { initAudio(); persist(); launch(); };
function launch() {
  if (loadFor === 'campaign') startCampaign(selM);
  else if (loadFor === 'daily') startInfinity('assault', true);
  else startInfinity(loadFor, false);
}
$('pause').onclick = () => pause();
$('pause').addEventListener('pointerdown', e => e.stopPropagation());
$('resume').onclick = () => resume();
$('restart').onclick = () => { leaveGame(); launch(); };
$('quit').onclick = () => { if (RUN.mode === 'campaign') { leaveGame(); showScreen('sMenu'); } else endRun(); };
$('resMenu').onclick = () => { leaveGame(); showScreen('sMenu'); };
$('resArm').onclick = () => { leaveGame(); navFrom = 'sMenu'; showScreen('sArm'); };
$('resRetry').onclick = () => { leaveGame(); if (RUN.mode === 'campaign') launch(); else showScreen('sLoad'); };
$('resNext').onclick = () => {
  leaveGame();
  if (RUN.mode === 'campaign') { selM = RUN.i + 1; loadFor = 'campaign'; showScreen('sLoad'); }
  else launch();
};
$('shopGo').onclick = () => nextLevel();

/* ============================================================
   LOOP
   ============================================================ */
function resize() {
  W = innerWidth; H = innerHeight; DPR = Math.min(2, devicePixelRatio || 1);
  cv.width = fog.width = Math.round(W * DPR); cv.height = fog.height = Math.round(H * DPR);
  ZOOM = clamp(Math.min(W, H) / 350, .85, 2.2);
  R3.sl = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sl')) || 0;
  if (R3.renderer) { R3.renderer.setSize(W, H, false); R3.cam.aspect = R3.vmCam.aspect = W / H; R3.cam.updateProjectionMatrix(); R3.vmCam.updateProjectionMatrix(); }
}
addEventListener('resize', () => { resize(); applyControls(); }); resize(); applyControls();
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (G && running && !paused) { update(dt); if (G && running) { if (FPV() && R3.scene) r3Render(dt); else render(); } }
}
requestAnimationFrame(frame);
showScreen('sMenu');
(function dailyLogin() { const d = today(); if (save.lastLogin !== d) { const first = !save.lastLogin; save.lastLogin = d; addCoins(first ? 250 : 100); persist(); setTimeout(() => toast(first ? 'Welcome bonus +250 coins' : 'Daily bonus +100 coins'), 600); } })();
window.__breach = { R3, get G() { return G; }, get RUN() { return RUN; }, shots, applyControls, save, startCampaign, startInfinity, genLevel, inp, persist };
})();
