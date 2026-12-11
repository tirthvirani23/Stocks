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
  apistol:{ name: 'Stinger Auto', cls: 'Pistol', slot: 2, price: 900, rate: .07, dmg: 19, mag: 20, res: 100, spread: .08, reload: 1.5, range: 600, noise: 12, kick: 1.2, move: 1.08, gun: 10, desc: 'Full-auto pistol.' },
  rshield:{ name: 'Riot Shield', cls: 'Shield', slot: 2, price: 1500, rate: .28, dmg: 28, mag: 12, res: 48, spread: .05, reload: 1.7, noise: 12, kick: 1.6, move: .86, gun: 9, shield: true, desc: 'Blocks 90% of damage from the front. Pistol in the other hand. Slower.' }
};
const GUN_ORDER = ['ar', 'burst', 'br', 'smg', 'mp', 'ssmg', 'sg', 'asg', 'db', 'dmr', 'sniper', 'lmg', 'xbow', 'gl', 'pistol', 'rev', 'apistol', 'rshield'];
const UPGRADES = [['Damage', '+10% damage'], ['Fire rate', '+6% speed'], ['Reload', '8% faster'], ['Magazine', '+12% rounds']];
const ATTACH = {
  sup: { name: 'Suppressor', price: 400, desc: 'Enemies barely hear you. -10% damage.' },
  las: { name: 'Laser sight', price: 250, desc: 'Brighter laser, 15% tighter spread.' },
  ext: { name: 'Extended mag', price: 350, desc: '+30% magazine.' },
  grip: { name: 'Grip', price: 300, desc: 'Less recoil, steady while moving.' }
};
const SKINS = [['', 'Standard', 0, '#121416'], ['tiger', 'Tiger', 25, '#b8741f'], ['carbon', 'Carbon', 0, '#2e3238', g => (g.heads || 0) >= 10, '10 headshots'],
  ['digital', 'Digital', 75, '#4b6e8c'], ['crimson', 'Crimson', 0, '#8c1f24', g => gunLvl(g) >= 8, 'gun level 8'], ['gold', 'Gold', 200, '#e0b43a']];
const skinOk = (g, s) => s[4] ? s[4](g) : g.kills >= s[2];
/* gun XP: 10 per kill, +10 for a headshot kill. 150 XP per level, max 20 */
const gunLvl = g => Math.min(20, 1 + Math.floor((g.xp || 0) / 150));
const GUN_CH = [['k25', '25 kills', g => g.kills >= 25, 150], ['h10', '10 headshots', g => (g.heads || 0) >= 10, 200], ['k100', '100 kills', g => g.kills >= 100, 400], ['h50', '50 headshots', g => (g.heads || 0) >= 50, 600], ['l10', 'Reach level 10', g => gunLvl(g) >= 10, 500]];
const AMMO = {
  std: { name: 'Standard', price: 0, desc: 'Regular rounds.' },
  hp: { name: 'Hollow point', price: 500, desc: '+25% damage to unarmored enemies, -20% to armored.' },
  ap: { name: 'Armor-piercing', price: 600, desc: 'Ignores armor and shields, punches through doors.' },
  inc: { name: 'Incendiary', price: 900, desc: 'Sets enemies on fire.' },
  exp: { name: 'Explosive', price: 1500, desc: 'Small blast on every hit.' }
};
const TACT = { flash: { name: 'Flashbang', price: 0 }, smoke: { name: 'Smoke', price: 300 } };
const LETH = { frag: { name: 'Frag', price: 0 }, clay: { name: 'Claymore', price: 400 }, fire: { name: 'Incendiary', price: 650 } };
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
  { id: 'stars', name: 'Perfectionist', desc: 'All campaign stars', reward: 1000, test: () => totalStars() >= MISSIONS.length * 3 },
  { id: 'arrest', name: 'Law and order', desc: 'Arrest 10 enemies who surrendered', reward: 400, test: s => (s.arrests || 0) >= 10 },
  { id: 'bounty', name: 'Bounty hunter', desc: 'Collect 5 bounties', reward: 400, test: s => (s.bounties || 0) >= 5 },
  { id: 'gg', name: 'Full rotation', desc: 'Get a kill with every gun in Gun Game', reward: 800, test: s => (s.ggDone || 0) >= 1 },
  { id: 'spend', name: 'Big spender', desc: 'Spend 5,000 coins', reward: 500, test: s => s.spent >= 5000 },
  { id: 'head', name: 'Sharpshooter', desc: '50 headshot kills', reward: 500, test: s => (s.headshots || 0) >= 50 },
  { id: 'ghost', name: 'Ghost', desc: 'Win a mission without being spotted', reward: 400, test: s => (s.ghosts || 0) >= 1 },
  { id: 'takedown', name: 'Silent partner', desc: '10 takedowns from behind', reward: 400, test: s => (s.takedowns || 0) >= 10 }
];
const RANKS = [[0, 'Recruit'], [25, 'Private'], [75, 'Corporal'], [150, 'Sergeant'], [300, 'Staff Sergeant'], [500, 'Lieutenant'], [800, 'Captain'], [1200, 'Major'], [1800, 'Colonel'], [2500, 'General']];
/* ---------- progression: levels, prestige, medals, calling cards, blueprints, operator ---------- */
const MAXLV = 50, MAXPRES = 10;
const MEDALS = {
  dbl: ['Double kill', 'Two kills in quick succession'], tri: ['Triple kill', 'Three kills in quick succession'], multi: ['Multi kill', 'Four or more in quick succession'],
  hs3: ['Headhunter', 'Three headshot kills in a row'], long: ['Longshot', 'A kill from 15 m or more'], close: ['Point blank', 'A gun kill from up close'],
  clutch: ['Clutch', 'A kill on almost no health'], breach: ['Breacher', 'Two kills within 3 s of kicking a door'], guard: ['Guardian', 'Kill an enemy who was shooting your team'],
  boss: ['Giant killer', 'Take down a boss'], warlord: ['Warlord slayer', 'Take down the Warlord'], flawless: ['Flawless', 'Win a mission without taking damage'], ghost: ['Ghost', 'Win without being spotted']
};
const CARDS = [
  ['recruit', 'Recruit', 'linear-gradient(135deg,#2a3440,#141a20)', () => 1, 'Default'],
  ['dawn', 'First light', 'linear-gradient(120deg,#f2b632,#e5484d 55%,#3b1f3a)', () => plv() >= 5 || save.prestige, 'Reach level 5'],
  ['steel', 'Steel', 'repeating-linear-gradient(45deg,#3e454d 0 9px,#2b3036 9px 18px)', () => plv() >= 15 || save.prestige, 'Reach level 15'],
  ['night', 'Night ops', 'radial-gradient(circle at 75% 30%,#9fe0b4 0 6%,#1d3b2a 7%,#0b1510 70%)', () => plv() >= 30 || save.prestige, 'Reach level 30'],
  ['double', 'Twin fangs', 'linear-gradient(160deg,#5b1d22,#111 60%),linear-gradient(#000,#000)', () => medal('dbl') >= 10, '10 Double kills'],
  ['head', 'Headhunter', 'radial-gradient(circle,#e5484d 0 12%,transparent 13% 22%,#e5484d 23% 25%,transparent 26%),linear-gradient(135deg,#2b1a1a,#111)', () => medal('hs3') >= 5, '5 Headhunter medals'],
  ['long', 'Long range', 'repeating-linear-gradient(90deg,transparent 0 22px,rgba(159,224,180,.25) 22px 23px),linear-gradient(135deg,#25362c,#0f1712)', () => medal('long') >= 10, '10 Longshot medals'],
  ['door', 'Door kicker', 'linear-gradient(100deg,#6b4a2a 0 30%,#f2b632 30% 33%,#1b1f24 33%)', () => medal('breach') >= 10, '10 Breacher medals'],
  ['giant', 'Giant killer', 'radial-gradient(circle at 30% 70%,#a02020,#2b0b0b 60%,#100)', () => (save.stats.bosses || 0) >= 3, 'Kill 3 bosses'],
  ['warlord', 'Warlord', 'conic-gradient(from 45deg,#e0b43a,#5a3b10,#e0b43a,#5a3b10,#e0b43a)', () => medal('warlord') >= 1, 'Kill the Warlord'],
  ['ghost', 'Shadow', 'linear-gradient(135deg,#1d2430,#3a4a5e 50%,#1d2430)', () => (save.stats.ghosts || 0) >= 3, 'Win 3 missions as a ghost'],
  ['loyal', 'Loyal', 'linear-gradient(135deg,#2a6f97,#1b2a4a)', () => (save.streakBest || 0) >= 7, '7-day login streak'],
  ['weekly', 'Weekly elite', 'linear-gradient(135deg,#7b4fd6,#2a1a4a)', () => (save.weeklyDone || 0) >= 1, 'Finish all weekly challenges'],
  ['stars', 'Perfectionist', 'radial-gradient(circle at 50% 40%,#ffe9a8,#e0b43a 30%,#5a3b10 75%)', () => totalStars() >= MISSIONS.length * 3, 'All campaign stars'],
  ['pres', 'Prestige', 'linear-gradient(135deg,#e5484d,#f2b632 50%,#e5484d)', () => (save.prestige || 0) >= 1, 'Prestige once'],
  ['master', 'Master', 'conic-gradient(#e5484d,#f2b632,#9fe0b4,#4b9be0,#b06be0,#e5484d)', () => (save.prestige || 0) >= 5, 'Prestige 5 times']
];
/* blueprints: tuned versions of every gun, unlocked by the gun's level */
const BLUEPRINTS = [
  ['', 'Factory', 1, {}, '', 'The standard build.'],
  ['cqb', 'Close quarters', 4, { rate: .9, spread: 1.15, range: .8, move: 1.06 }, '#5b3a2e', 'Fires faster and handles quicker. Shorter range.'],
  ['mark', 'Marksman', 8, { dmg: 1.12, rate: 1.1, spread: .78, range: 1.2 }, '#3c4a2e', 'Hits harder and straighter. Fires slower.'],
  ['tac', 'Tactical', 12, { mag: 1.2, reload: .86, kick: .8 }, '#2e3a4a', 'Bigger magazine, faster reload, less kick.'],
  ['elite', 'Elite', 16, { dmg: 1.06, rate: .95, spread: .9, mag: 1.1, reload: .94 }, '#7a1f2a', 'A little better at everything.']
];
const BP_NICK = ['Viper', 'Nightfall', 'Ironclad', 'Hammerhead', 'Wraith', 'Sabre', 'Talon', 'Havoc', 'Rattler', 'Brimstone', 'Specter', 'Jackal', 'Kodiak', 'Cinder', 'Mako', 'Warden', 'Hornet', 'Bastion'];
const bpName = (id, k) => { const i = BLUEPRINTS.findIndex(b => b[0] === k); if (i <= 0) return 'Factory'; return '"' + BP_NICK[(GUN_ORDER.indexOf(id) * 3 + i * 5) % BP_NICK.length] + '" ' + BLUEPRINTS[i][1]; };
/* operator: [id, name, colors, level needed] */
const OP = {
  camo: [['olive', 'Olive', ['#4a5a43', '#3a4735', '#5c6b4e'], 1], ['desert', 'Desert', ['#8a7a55', '#a08f66', '#6e6044'], 3], ['urban', 'Urban', ['#5a5f66', '#43484e', '#767c84'], 6], ['wood', 'Woodland', ['#4b5a32', '#2e3420', '#6b5a3a'], 10],
    ['night', 'Night', ['#2a2f3a', '#1b1f27', '#3b4250'], 14], ['arctic', 'Arctic', ['#c9ced4', '#e8ebee', '#9aa3ab'], 20], ['tiger', 'Tiger', ['#3a4430', '#1a1c14', '#5a6b3a'], 26], ['red', 'Crimson', ['#6a1f24', '#3a1014', '#8c2a30'], 35], ['gold', 'Gold', ['#b8902a', '#8a6a1a', '#e0b43a'], 50]],
  helmet: [['helmet', 'Helmet', '#4d6b55', 1], ['cap', 'Ball cap', '#2b2f36', 4], ['beanie', 'Beanie', '#1c1d20', 8], ['bala', 'Balaclava', '#111214', 12], ['boonie', 'Boonie hat', '#6b6a4a', 18], ['ops', 'Ops-core', '#2a2d33', 24]],
  gloves: [['black', 'Black', '#2b2f26', 1], ['tan', 'Tan', '#9a8460', 5], ['green', 'Green', '#3e4d35', 9], ['grey', 'Grey', '#6a6f75', 16], ['red', 'Red', '#8a2a2a', 28]],
  charm: [['', 'None', '', 1], ['tag', 'Dog tag', '#c9ced4', 2], ['dice', 'Dice', '#f2f2f2', 7], ['skull', 'Skull', '#e8e2cf', 13], ['star', 'Star', '#f2b632', 21], ['heart', 'Heart', '#e5484d', 31], ['gem', 'Gem', '#4bd0e0', 40]]
};
const opGet = (k) => { const o = save.op || {}; return OP[k].find(x => x[0] === (o[k] ?? OP[k][0][0])) || OP[k][0]; };
const DIFF = { react: [.8, .5, .32], spread: [.15, .1, .065], dmg: [6, 10, 15], hear: [.8, 1, 1.2] };

/* ============================================================
   SAVE
   ============================================================ */
const SAVE_KEY = 'breach-save-v1';
function loadSave() { try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch (e) { return {}; } }
const save = Object.assign({ stars: [0, 0, 0, 0, 0], best: [0, 0, 0, 0, 0], gfx: 0, tut: 0, diff: 1, aim: 1, snd: 1, mission: 0, ctl: 0, bsz: 1, lefty: 0, view: 0, look: 1, fbMode: 0, gq: 0, gyro: 0, adsS: 1, curve: 0, rumble: 1, asprint: 1 }, loadSave());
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
while (save.stars.length < 5) save.stars.push(0);
while (save.best.length < 5) save.best.push(0);
save.inf.gungame = save.inf.gungame || { best: 0 };
const xp = () => save.stats.kills + totalStars() * 20;
const lvOf = v => Math.min(MAXLV, 1 + Math.floor(Math.sqrt(Math.max(0, v) / 1.05)));
const lvXP = l => Math.ceil(1.05 * (l - 1) * (l - 1));
const pxp = () => xp() + (save.xpb || 0) - (save.xpBase || 0);
const plv = () => lvOf(pxp());
const rankName = () => RANKS[Math.min(RANKS.length - 1, Math.floor((plv() - 1) / 5))][1];
const medal = id => (save.medals || {})[id] || 0;
const cardGet = () => CARDS.find(c => c[0] === save.card && c[3]()) || CARDS[0];
function presTag(p = save.prestige | 0) { return p ? `<span class="pres" title="Prestige ${p}">${'◆'.repeat(Math.min(p, 5))}${p > 5 ? '+' + (p - 5) : ''}</span>` : ''; }
function cardHtml(c = cardGet(), extra = '') {
  const lv = plv(), a = lvXP(lv), b = lvXP(lv + 1), into = lv >= MAXLV ? 1 : (pxp() - a) / (b - a);
  return `<div class="ccard" style="background:${c[2]}"><div class="cc-l"><b>${lv}</b><small>LEVEL</small></div><div class="cc-m"><span>${presTag()}${esc(rankName())}</span><em>${esc(c[1])}${extra}</em><i><u style="width:${Math.round(clamp(into, 0, 1) * 100)}%"></u></i></div></div>`;
}
/* level up check: called whenever XP might have changed */
function lvCheck() {
  const lv = plv(); save.lastLv = save.lastLv || 1;
  if (lv > save.lastLv) { const n = lv - save.lastLv; save.lastLv = lv; save.coins += 100 * n; toast('Level up! Level ' + lv + ' · ' + rankName() + '  +' + 100 * n); snd('buy');
    const newOp = Object.values(OP).flat().filter(o => o[3] === lv); if (newOp.length) setTimeout(() => toast('Unlocked: ' + newOp.map(o => o[1]).join(', ')), 2600);
    if (lv >= MAXLV && (save.prestige | 0) < MAXPRES) setTimeout(() => toast('Max level. Prestige is ready in Armory · Operator'), 5200); }
}
function doPrestige() {
  if (plv() < MAXLV || (save.prestige | 0) >= MAXPRES) return;
  save.prestige = (save.prestige | 0) + 1; save.xpBase = xp() + (save.xpb || 0); save.lastLv = 1; save.coins += 1000;
  persist(); toast('Prestige ' + save.prestige + '!  +1000'); snd('win');
}
/* ---------- best-kill replay: the last 4 seconds are kept at 15 frames a second ---------- */
function rpRecord(dt) {
  if ((G.rpT = (G.rpT || 0) - dt) > 0) return; G.rpT = 1 / 15;
  const P = G.p, es = [];
  for (const e of G.enemies) { if (!e.id) e.id = ++G.eid || (G.eid = 1); if (Math.abs(e.x - P.x) < 18 * T && Math.abs(e.y - P.y) < 12 * T && (!e.dead || G.time - (e.deadT || 0) < 5)) es.push([e.id, Math.round(e.x), Math.round(e.y), +e.ang.toFixed(2), e.dead ? 1 : 0, e.kind === 'boss' ? 2 : e.dog ? 3 : 1]); }
  const al = G.allies.filter(a => !a.dead).map(a => [Math.round(a.x), Math.round(a.y)]);
  (G.rp || (G.rp = [])).push({ t: G.time, p: [Math.round(P.x), Math.round(P.y), +P.ang.toFixed(2)], es, al, sh: G.rpS || [] }); G.rpS = [];
  if (G.rp.length > 62) G.rp.shift();
  if (G.bkAt && G.time >= G.bkAt) {   /* the kill happened 0.7 s ago: freeze the clip */
    const b = G.bkPend, fr = G.rp.slice(); G.bkAt = 0;
    /* frame the shooter and the target at the moment of the kill, 16 to 26 tiles wide */
    const kf = fr[Math.max(0, fr.length - 11)], vq = kf.es.find(q => q[0] === b.id) || [0, kf.p[0], kf.p[1]];
    const mx = (kf.p[0] + vq[1]) / 2 / T, my = (kf.p[1] + vq[2]) / 2 / T, cw = clamp(Math.abs(kf.p[0] - vq[1]) / T + 8, 16, 26), chh = clamp(Math.abs(kf.p[1] - vq[2]) / T + 6, 9, 15);
    const tx0 = clamp(Math.round(mx - cw / 2), 0, Math.max(0, G.w - 1 - Math.round(cw))), ty0 = clamp(Math.round(my - chh / 2), 0, Math.max(0, G.h - 1 - Math.round(chh))), tx1 = Math.min(G.w - 1, tx0 + Math.round(cw)), ty1 = Math.min(G.h - 1, ty0 + Math.round(chh));
    const rows = []; for (let y = ty0; y <= ty1; y++) rows.push(G.g[y].slice(tx0, tx1 + 1).join(''));
    RUN.bk = Object.assign({}, b, { fr, tx0, ty0, rows });
  }
}
function rpKill(e, src, head) {
  if (src === 'arrest' || e.surr || !G.p) return;
  const P = G.p, d = dist(P, e);
  let sc = 1, lab = [];
  if (head) { sc += 2; lab.push('Headshot'); }
  if (d > 12 * T) { sc += 2 + (d - 12 * T) / (4 * T); lab.push(Math.round(d / T) + ' m'); }
  if (G.mk >= 2) { sc += G.mk * 1.5; lab.push(['', '', 'Double kill', 'Triple kill'][G.mk] || 'Multi kill'); }
  if (e.kind === 'boss') { sc += e.warlord ? 8 : 4; lab.unshift(e.warlord ? 'The Warlord' : 'Boss'); }
  if (src === 'knife') { sc += 2; lab.push(e.takedown ? 'Takedown' : 'Knife'); }
  if (src === 'boom') { sc += 1; lab.push('Explosive'); }
  if (P.hp > 0 && P.hp < 25) { sc += 2; lab.push('Clutch'); }
  if (e.stun > 0) lab.push('Stunned');
  if (sc >= ((RUN.bk && RUN.bk.score) || 0) && sc >= ((G.bkPend && G.bkAt && G.bkPend.score) || 0)) { G.bkPend = { score: sc, id: e.id, label: lab.join(' · ') || 'Kill', kind: KNAME[e.kind] || 'Enemy' }; G.bkAt = G.time + .7; }
}
function rpPlay() {
  const cv = $('resReplay'), bk = RUN && RUN.bk; if (!cv) return;
  $('resRp').classList.toggle('hide', !bk || !bk.fr || bk.fr.length < 4); if (!bk || !bk.fr || bk.fr.length < 4) return;
  $('resRpL').textContent = 'Best kill · ' + bk.kind + ' · ' + bk.label;
  const c = cv.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1), Wc = cv.clientWidth || 300, Hc = cv.clientHeight || 170; cv.width = Wc * dpr; cv.height = Hc * dpr;
  const cols = bk.rows[0].length, rows = bk.rows.length, sc = Math.min(Wc / (cols * T), Hc / (rows * T)), ox = (Wc - cols * T * sc) / 2, oy = (Hc - rows * T * sc) / 2;
  const fr = bk.fr, t0 = fr[0].t, tk = fr[fr.length - 1].t - .7, t1 = fr[fr.length - 1].t; let tt = t0, lastNow = performance.now();
  const blocked = (x, y) => { const tx = ((x / T) | 0) - bk.tx0, ty = ((y / T) | 0) - bk.ty0, r = bk.rows[ty]; if (!r || tx < 0 || tx >= r.length) return true; const ch = r[tx]; return ch === '#' || ch === 'W'; };
  const lerpA = (a, b, k) => a + angDiff(a, b) * k;
  function draw(now) {
    if ($('sRes').classList.contains('hide') || RUN.bk !== bk) return;
    const rdt = Math.min(.05, (now - lastNow) / 1000); lastNow = now;
    tt += rdt * (Math.abs(tt - tk) < .5 ? .3 : 1); if (tt > t1 + .8) tt = t0;
    let i = 0; while (i < fr.length - 2 && fr[i + 1].t < tt) i++; const A = fr[i], B = fr[i + 1] || A, k = clamp((tt - A.t) / Math.max(.001, B.t - A.t), 0, 1);
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = '#0b0e12'; c.fillRect(0, 0, Wc, Hc);
    c.save(); c.translate(ox, oy); c.scale(sc, sc); c.translate(-bk.tx0 * T, -bk.ty0 * T);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { const ch = bk.rows[y][x], px = (x + bk.tx0) * T, py = (y + bk.ty0) * T;
      c.fillStyle = ch === '#' ? '#3a4149' : ch === 'W' ? '#6f97ae' : ch === ',' || ch === 'z' ? '#1d2620' : ch === 'D' ? '#5a4128' : ch === 'c' ? '#2b2620' : '#22272d'; c.fillRect(px, py, T + .5, T + .5); }
    for (let j = Math.max(0, i - 2); j <= i; j++) for (const [x, y, a] of fr[j].sh) { let ex = x, ey = y; for (let s = 0; s < 60; s++) { ex += Math.cos(a) * 10; ey += Math.sin(a) * 10; if (blocked(ex, ey)) break; } c.strokeStyle = `rgba(255,214,120,${j === i ? .9 : .35})`; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.lineTo(ex, ey); c.stroke(); }
    for (const q of A.es) { const qb = B.es.find(o => o[0] === q[0]) || q, x = q[1] + (qb[1] - q[1]) * k, y = q[2] + (qb[2] - q[2]) * k, dead = qb[4] && (tt >= B.t - .01 || q[4]), tgt = q[0] === bk.id, r = q[5] === 2 ? 16 : q[5] === 3 ? 8 : 11;
      if (dead) { c.strokeStyle = tgt ? '#f2b632' : '#8a3030'; c.lineWidth = 3; c.beginPath(); c.moveTo(x - 7, y - 7); c.lineTo(x + 7, y + 7); c.moveTo(x + 7, y - 7); c.lineTo(x - 7, y + 7); c.stroke(); continue; }
      c.fillStyle = tgt ? '#e5484d' : '#a53a3a'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.strokeStyle = '#111'; c.lineWidth = 3; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(q[3]) * r * 1.6, y + Math.sin(q[3]) * r * 1.6); c.stroke();
      if (tgt) { c.strokeStyle = '#f2b632'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, r + 5 + Math.sin(now / 120) * 2, 0, TAU); c.stroke(); } }
    for (const [x, y] of A.al) { c.fillStyle = '#4bbf73'; c.beginPath(); c.arc(x, y, 10, 0, TAU); c.fill(); }
    const px = A.p[0] + (B.p[0] - A.p[0]) * k, py = A.p[1] + (B.p[1] - A.p[1]) * k, pa = lerpA(A.p[2], B.p[2], k);
    c.fillStyle = 'rgba(120,200,255,.12)'; c.beginPath(); c.moveTo(px, py); c.arc(px, py, 6 * T, pa - .5, pa + .5); c.fill();
    c.fillStyle = '#4b9be0'; c.beginPath(); c.arc(px, py, 11, 0, TAU); c.fill(); c.strokeStyle = '#dfefff'; c.lineWidth = 3; c.beginPath(); c.moveTo(px, py); c.lineTo(px + Math.cos(pa) * 20, py + Math.sin(pa) * 20); c.stroke();
    c.restore();
    c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(0, Hc - 4, Wc, 4); c.fillStyle = '#f2b632'; c.fillRect(0, Hc - 4, Wc * clamp((tt - t0) / (t1 - t0), 0, 1), 4);
    if (Math.abs(tt - tk) < .5) { c.fillStyle = '#f2b632'; c.font = '700 11px sans-serif'; c.textAlign = 'right'; c.fillText('SLOW-MO', Wc - 8, 16); }
    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
}
function giveMedal(id) {
  save.medals = save.medals || {}; save.medals[id] = (save.medals[id] || 0) + 1; save.xpb = (save.xpb || 0) + 5;
  if (G) { G.medals = G.medals || []; G.medals.push(id); G.medalT = 1.8; G.medalId = id; G.coins += 25; }
  save.coins += 25; snd('radar');
}
const perk = k => save.perks.includes(k);
if (save.lastLv === undefined) { save.lastLv = plv(); persist(); }   /* players from before levels existed don't get every level-up at once */

/* ---------- effective weapon stats ---------- */
function ws(id) {
  const b = Object.assign({ pellets: 1, speed: 1400, range: 900, noise: 14, kick: 2, move: 1, gun: 18, burst: 0, bd: .06, pierce: 0, proj: '' }, WEAPONS[id]);
  const g = gunSave(id), u = g.up, a = g.att;
  b.dmg *= 1 + .1 * u[0]; b.rate *= 1 - .06 * u[1]; b.reload *= (1 - .08 * u[2]) * (perk('hands') ? .7 : 1);
  if (WEAPONS[id].mag > 2) { b.mag = Math.round(b.mag * (1 + .12 * u[3]) * (a.ext === 2 ? 1.3 : 1)); b.res = Math.round(b.res * (1 + .12 * u[3])); }
  b.supp = !!b.sup || a.sup === 2; if (b.supp) { b.noise *= .3; if (!b.sup) b.dmg *= .9; }
  if (a.las === 2) { b.spread *= .85; b.laser = true; }
  if (a.grip === 2) b.grip = true;
  const bp = BLUEPRINTS.find(x => x[0] === (g.bp || '')) || BLUEPRINTS[0], m = bp[3];
  if (m.dmg) b.dmg *= m.dmg; if (m.rate) b.rate *= m.rate; if (m.spread) b.spread *= m.spread; if (m.range) b.range *= m.range; if (m.move) b.move *= m.move;
  if (m.reload) b.reload *= m.reload; if (m.kick) b.kick *= m.kick; if (m.mag && WEAPONS[id].mag > 2) b.mag = Math.round(b.mag * m.mag);
  b.skin = (SKINS.find(s => s[0] === g.skin) || SKINS[0])[3]; if (!g.skin && bp[4]) b.skin = bp[4];
  b.bp = bp[0];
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
  lvCheck(); persist(); updCoinPill();
}
/* ---------- daily missions: 3 goals a day, seeded by the date ---------- */
const DAILY = {
  kills: ['Get {n} kills', 25, 45], heads: ['Get {n} headshot kills', 5, 10], knife: ['Get {n} knife kills', 2, 4], stun: ['Get {n} kills on stunned enemies', 3, 6],
  breach: ['Breach {n} doors', 8, 14], floor: ['Reach floor {n} in Assault', 3, 5], wave: ['Reach wave {n} in Defend', 3, 5], arrest: ['Arrest {n} enemies', 1, 3],
  boom: ['Get {n} explosive kills', 3, 6], mission: ['Win {n} campaign missions', 1, 2], coins: ['Earn {n} coins in matches', 600, 1200], bounty: ['Collect {n} bounty', 1, 1]
};
function dailyList() {
  const d = today();
  if (!save.dailyM || save.dailyM.date !== d) {
    const r = mulberry(d * 31 + 7), keys = Object.keys(DAILY), list = [];
    while (list.length < 3) { const k = keys[(r() * keys.length) | 0]; if (list.some(x => x.id === k)) continue; const [, a, b] = DAILY[k]; let n = Math.round(a + r() * (b - a)); if (k === 'coins') n = Math.round(n / 100) * 100; list.push({ id: k, n, prog: 0, done: 0 }); }
    save.dailyM = { date: d, list, bonus: 0 }; persist();
  }
  return save.dailyM.list;
}
const dailyText = m => DAILY[m.id][0].replace('{n}', m.n);
const weekNo = () => Math.floor((Date.now() / 864e5 + 3) / 7);
const WEEK_MAX = { floor: 1, wave: 1 };
function weeklyList() {
  const w = weekNo();
  if (!save.weekM || save.weekM.w !== w) {
    const r = mulberry(w * 97 + 13), keys = Object.keys(DAILY).filter(k => k !== 'bounty'), list = [];
    while (list.length < 3) { const k = keys[(r() * keys.length) | 0]; if (list.some(x => x.id === k)) continue; const [, a, b] = DAILY[k];
      let n = WEEK_MAX[k] ? b + 4 : k === 'mission' ? 5 : Math.round((a + r() * (b - a)) * 5); if (k === 'coins') n = Math.round(n / 500) * 500; list.push({ id: k, n, prog: 0, done: 0 }); }
    save.weekM = { w, list, bonus: 0 }; persist();
  }
  return save.weekM.list;
}
function weeklyEvent(id, v, max) {
  for (const m of weeklyList()) {
    if (m.id !== id || m.done) continue;
    m.prog = max ? Math.max(m.prog, v) : m.prog + v;
    if (m.prog >= m.n) { m.prog = m.n; m.done = 1; save.coins += 600; save.xpb = (save.xpb || 0) + 40; toast('Weekly challenge done: ' + dailyText(m) + '  +600'); if (G) G.achGot.push('Weekly: ' + dailyText(m)); }
  }
  if (!save.weekM.bonus && save.weekM.list.every(m => m.done)) { save.weekM.bonus = 1; save.weeklyDone = (save.weeklyDone || 0) + 1; save.coins += 1000; setTimeout(() => toast('All weekly challenges done  +1000 · calling card unlocked'), 2600); }
}
function weeklyHtml() {
  const l = weeklyList(), left = 7 - ((Date.now() / 864e5 + 3) % 7), dl = Math.floor(left);
  return '<b>Weekly challenges <small style="color:var(--mute);font-weight:400">· ' + (dl >= 1 ? dl + ' day' + (dl > 1 ? 's' : '') : Math.ceil(left * 24) + ' h') + ' left</small></b>' + l.map(m => `<span class="${m.done ? 'dn' : ''}">${m.done ? '✓' : '·'} ${esc(dailyText(m))} <em>${m.done ? '+600' : fmtN(m.prog) + ' / ' + fmtN(m.n)}</em></span>`).join('');
}
function dailyEvent(id, v = 1, max) {
  weeklyEvent(id, v, max);
  for (const m of dailyList()) {
    if (m.id !== id || m.done) continue;
    m.prog = max ? Math.max(m.prog, v) : m.prog + v;
    if (m.prog >= m.n) { m.prog = m.n; m.done = 1; save.coins += 150; toast('Daily mission done: ' + dailyText(m) + '  +150'); if (G) G.achGot.push('Daily: ' + dailyText(m)); }
  }
  if (!save.dailyM.bonus && save.dailyM.list.every(m => m.done)) { save.dailyM.bonus = 1; save.coins += 200; setTimeout(() => toast('All daily missions done  +200'), 2500); }
  updCoinPill();
}
function dailyHtml() {
  const l = dailyList();
  return '<b>Daily missions</b>' + l.map(m => `<span class="${m.done ? 'dn' : ''}">${m.done ? '✓' : '·'} ${esc(dailyText(m))} <em>${m.done ? '+150' : (m.id === 'coins' ? fmtN(m.prog) : m.prog) + ' / ' + fmtN(m.n)}</em></span>`).join('') + `<small>${save.dailyM.bonus ? 'All done today. New missions tomorrow.' : 'Each pays 150 coins, all three +200 more.'}</small>`;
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
  { name: 'Safehouse', code: 'Op. Silent Dawn', type: 'rescue', par: 150, wx: 'dawn',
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
  { name: 'Warehouse', code: 'Op. Iron Veil', type: 'hvt', par: 200, wx: 'rain',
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
    }) },
  { name: 'Bank', code: 'Op. Cold Vault', type: 'rescue', par: 190, wx: 'rain',
    brief: 'Robbers took the bank and are holding staff in the vault. Breach, clear every room, keep the hostages alive.',
    build: () => makeMap(44, 28, a => {
      a.room(4, 4, 39, 23); a.wh(11, 4, 39); a.wv(14, 4, 11); a.wv(26, 4, 11); a.wv(12, 11, 23); a.wv(30, 11, 23); a.wh(17, 30, 39);
      [[21, 23], [4, 17], [9, 11], [20, 11], [33, 11], [14, 7], [26, 7], [12, 16], [30, 14], [30, 20], [35, 17]].forEach(p => a.d(...p));
      for (let x = 15; x <= 27; x++) if (x < 20 || x > 22) a.s(x, 15, 'c');
      [[16, 19], [26, 19], [6, 6], [11, 9], [22, 5], [32, 5], [37, 9], [38, 22], [32, 22], [10, 26], [11, 26], [32, 25], [33, 25], [7, 21]].forEach(p => a.s(p[0], p[1], 'c'));
      a.e('P', 21, 26);
      [[8, 7], [20, 6], [32, 7], [36, 6], [8, 18], [15, 13], [27, 13], [20, 20], [34, 14], [37, 20], [6, 21], [24, 17], [40, 25]].forEach(p => a.e('grunt', ...p));
      a.e('heavy', 20, 9); a.e('heavy', 33, 21); a.e('shield', 17, 21);
      a.e('C', 37, 14); a.e('C', 36, 21); a.e('C', 7, 14);
      a.e('+', 6, 13); a.e('a', 24, 6); a.e('+', 37, 13);
    }) },
  { name: 'Oil rig', code: 'Op. Black Tide', type: 'hvt', par: 240, wx: 'night',
    brief: 'Night raid on an offshore rig. The cartel boss is aboard. Take him out and reach the helipad.',
    build: () => makeMap(50, 34, a => {
      a.room(5, 4, 16, 12); a.room(22, 3, 34, 10); a.room(38, 5, 46, 14); a.room(6, 18, 18, 28); a.room(24, 16, 36, 26); a.wv(30, 16, 26);
      [[16, 8], [10, 12], [28, 10], [22, 6], [38, 9], [42, 14], [18, 22], [12, 18], [24, 20], [33, 16], [27, 26], [30, 21]].forEach(p => a.d(...p));
      for (let x = 38; x <= 45; x++) if (x !== 41) a.s(x, 19, 'c');
      [[8, 15], [9, 15], [14, 15], [20, 13], [21, 13], [20, 29], [21, 29], [22, 29], [3, 20], [3, 21], [44, 22], [45, 22], [27, 13], [28, 13],
       [8, 6], [13, 9], [25, 5], [31, 8], [41, 7], [44, 11], [9, 25], [15, 21], [27, 23], [34, 19]].forEach(p => a.s(p[0], p[1], 'c'));
      for (let y = 27; y <= 31; y++) for (let x = 42; x <= 47; x++) a.s(x, y, 'z');
      a.e('P', 3, 31);
      [[10, 8], [26, 7], [32, 5], [41, 10], [44, 7], [10, 22], [15, 26], [27, 20], [34, 22], [19, 16], [36, 30], [25, 31], [46, 17], [14, 2], [40, 2], [3, 10]].forEach(p => a.e('grunt', ...p));
      a.e('heavy', 33, 24); a.e('heavy', 12, 25); a.e('sniper', 47, 3); a.e('sniper', 2, 2); a.e('hvt', 29, 5);
      a.e('+', 14, 10); a.e('a', 8, 27); a.e('+', 35, 18); a.e('a', 44, 12);
    }) },
  { name: 'Highway', code: 'Op. Iron Road', type: 'convoy', par: 210, wx: 'dusk',
    brief: 'An arms convoy has stopped on the highway. Destroy both trucks (shoot them or use explosives), then reach the extraction point.',
    build: () => makeMap(56, 26, a => {
      a.room(4, 3, 12, 8); a.d(12, 5); a.d(8, 8); a.room(40, 17, 50, 23); a.d(40, 20); a.d(45, 17);
      [[16, 9], [17, 9], [26, 16], [27, 16], [36, 9], [37, 9], [24, 6], [25, 6], [14, 18], [34, 19], [7, 12], [8, 12], [48, 11], [49, 11], [30, 4], [31, 4]].forEach(p => a.s(p[0], p[1], 'c'));
      for (let y = 21; y <= 24; y++) for (let x = 51; x <= 54; x++) a.s(x, y, 'z');
      a.e('P', 2, 22); a.e('K', 20, 11); a.e('K', 30, 12);
      [[18, 14], [25, 10], [28, 15], [35, 11], [23, 15], [38, 14], [8, 5], [44, 20], [47, 9], [10, 19], [52, 15]].forEach(p => a.e('grunt', ...p));
      a.e('dog', 22, 8); a.e('dog', 33, 16); a.e('heavy', 29, 9); a.e('sniper', 52, 3); a.e('shield', 36, 13);
      a.e('+', 6, 6); a.e('a', 42, 21); a.e('+', 27, 20);
    }) },
  { name: 'Compound', code: 'Op. Night Owl', type: 'carry', par: 220, wx: 'night',
    brief: 'One hostage, deep inside a guarded compound at night. Find him, pick him up (Breach / ✕ next to him) and carry him to the extraction point.',
    build: () => makeMap(48, 30, a => {
      a.room(14, 4, 40, 25); a.wv(22, 4, 25); a.wv(31, 4, 25); a.wh(14, 14, 40);
      [[14, 9], [14, 19], [27, 25], [40, 10], [22, 8], [22, 20], [31, 8], [31, 20], [18, 14], [27, 14], [36, 14]].forEach(p => a.d(...p));
      [[24, 10], [25, 10], [33, 17], [34, 17], [16, 17], [28, 6], [10, 24], [11, 24], [44, 27], [45, 27], [8, 12], [9, 12]].forEach(p => a.s(p[0], p[1], 'c'));
      for (let y = 25; y <= 28; y++) for (let x = 2; x <= 5; x++) a.s(x, y, 'z');
      a.e('P', 3, 3); a.e('C', 37, 21);
      [[18, 8], [26, 6], [35, 7], [19, 19], [28, 18], [26, 22], [34, 22], [34, 11], [44, 8], [10, 16], [44, 22]].forEach(p => a.e('grunt', ...p));
      a.e('dog', 8, 8); a.e('dog', 45, 15); a.e('heavy', 37, 17);
      a.e('+', 16, 6); a.e('a', 29, 12);
    }) },
  { name: 'Rooftop', code: 'Op. High Ground', type: 'hold', par: 200, timer: 150, wx: 'dusk',
    brief: 'Hold the rooftop until the helicopter arrives (2:30). They will come up every stairwell. Then get to the helipad.',
    build: () => makeMap(40, 28, a => {
      a.room(3, 3, 9, 8); a.d(9, 6); a.room(30, 3, 36, 8); a.d(30, 6); a.room(16, 21, 23, 26); a.d(19, 21);
      [[14, 10], [15, 10], [24, 12], [25, 12], [12, 17], [13, 17], [26, 17], [27, 17], [19, 8], [20, 8], [6, 13], [6, 14], [33, 13], [33, 14]].forEach(p => a.s(p[0], p[1], 'c'));
      for (let y = 19; y <= 24; y++) for (let x = 31; x <= 36; x++) a.s(x, y, 'z');
      a.e('P', 19, 14); a.e('Q', 5, 5); a.e('Q', 33, 5); a.e('Q', 19, 24); a.e('S', 6, 6); a.e('S', 33, 6); a.e('S', 20, 24);
      a.e('grunt', 7, 12); a.e('grunt', 32, 12); a.e('grunt', 11, 23);
      a.e('a', 17, 15); a.e('+', 22, 13); a.e('a', 28, 22);
    }) },
  { name: 'Overwatch', code: 'Op. Guardian', type: 'escort', par: 230, wx: 'dawn',
    brief: 'Cover our agent from the tower as he crosses the district to the extraction point. You get a sniper rifle. If he dies, the mission fails.',
    build: () => makeMap(54, 30, a => {
      a.room(2, 2, 14, 12); a.d(8, 12); [[14, 4], [14, 6], [14, 8], [14, 10], [4, 12], [11, 12]].forEach(p => a.s(p[0], p[1], 'W'));
      a.room(20, 4, 26, 10); a.d(20, 7); a.d(23, 10); a.room(33, 2, 42, 9); a.d(33, 5); a.d(37, 9); a.room(34, 18, 44, 22); a.d(34, 20); a.d(40, 22);
      [[22, 14], [23, 14], [26, 18], [27, 18], [33, 23], [34, 23], [40, 27], [41, 27], [19, 20], [20, 20], [28, 12], [36, 13]].forEach(p => a.s(p[0], p[1], 'c'));
      for (let y = 23; y <= 27; y++) for (let x = 46; x <= 51; x++) a.s(x, y, 'z');
      a.e('P', 8, 7); a.e('V', 17, 3); a.e('1', 17, 16); a.e('2', 30, 16); a.e('3', 30, 25); a.e('4', 48, 25);
      [[24, 13], [28, 11], [36, 15], [39, 12], [25, 21], [32, 20], [40, 24], [44, 26], [36, 27], [23, 7], [38, 6], [38, 20]].forEach(p => a.e('grunt', ...p));
      a.e('sniper', 47, 4); a.e('sniper', 51, 14); a.e('dog', 32, 27); a.e('dog', 46, 19); a.e('heavy', 42, 25);
      a.e('a', 5, 4);
    }) }
];
(function padStars() { for (const k of ['stars', 'best']) while (save[k].length < MISSIONS.length) save[k].push(0); })();
/* indoor cover tiles become furniture; rows of crates stay crates */
function furn(tx, ty) { return (G.fk && G.fk.get(ty * G.w + tx)) || furn0(tx, ty); }
function furn0(tx, ty) {
  const t = (x, y) => (x < 0 || y < 0 || x >= G.w || y >= G.h) ? '#' : G.g[y][x];
  const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]], nb = D4.filter(([a, b]) => t(tx + a, ty + b) === 'c');
  const h = ((tx * 73856093) ^ (ty * 19349663)) >>> 0;
  const out = D4.some(([a, b]) => t(tx + a, ty + b) === ',');
  if (nb.length) {
    if (out && nb.length === 1) { const [a, b] = nb[0]; if (D4.filter(([c, d]) => t(tx + a + c, ty + b + d) === 'c').length === 1) return a + b > 0 ? 'dumpster' : 'pair'; }
    return 'crate';
  }
  if (out) return h % 3 === 0 ? (h % 2 ? 'xbarrel' : 'barrel') : 'crate';
  if (h % 23 === 0) return 'xbarrel';
  return ['desk', 'shelf', 'sofa', 'plant', 'desk', 'crate'][h % 6];
}
const furnRot = (tx, ty) => ((((tx * 31) ^ (ty * 17)) >>> 0) % 4) * Math.PI / 2;

/* ---------- procedural levels for Infinity ---------- */
function chooseKind(lvl, r) {
  const x = r();
  if (lvl >= 6 && x > .9) return 'drone';
  if (lvl >= 5 && x > .84) return 'dog';
  if (lvl >= 7 && x > .79) return 'flamer';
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
let AC = null, master = null, noiseBuf = null, ringGain = null, verbIn = null, musicGain = null;
function initAudio() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
  AC = new C();
  master = AC.createGain(); master.gain.value = .7;
  const comp = AC.createDynamicsCompressor(); master.connect(comp); comp.connect(AC.destination);
  noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  /* reverb: a generated impulse response, fed by a send on every sound */
  try {
    const len = (AC.sampleRate * 1.7) | 0, ir = AC.createBuffer(2, len, AC.sampleRate);
    for (let c = 0; c < 2; c++) { const d2 = ir.getChannelData(c); for (let i = 0; i < len; i++) d2[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2) * (i < 90 ? i / 90 : 1); }
    const cv = AC.createConvolver(); cv.buffer = ir; verbIn = AC.createGain(); verbIn.gain.value = 1; verbIn.connect(cv); cv.connect(master);
  } catch (e) { verbIn = null; }
  musicGain = AC.createGain(); musicGain.gain.value = 0; musicGain.connect(master);
  const ro = AC.createOscillator(); ro.frequency.value = 3300; ringGain = AC.createGain(); ringGain.gain.value = 0; ro.connect(ringGain); ringGain.connect(master); ro.start();
}
function out(vol, pan, muf, wet) {
  const g = AC.createGain(); g.gain.value = vol; let o = g;
  if (muf) { const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 620; f.Q.value = .4; g.connect(f); o = f; }   /* through a wall: dull and quieter */
  if (AC.createStereoPanner) { const p = AC.createStereoPanner(); p.pan.value = pan; o.connect(p); p.connect(master); } else o.connect(master);
  if (verbIn && wet > .01) { const sg = AC.createGain(); sg.gain.value = wet; o.connect(sg); sg.connect(verbIn); }
  return g;
}
/* how much the space echoes: small rooms a little, big halls more, outside hardly at all */
function roomVerb() {
  const P = G.p, tx = (P.x / T) | 0, ty = (P.y / T) | 0;
  const pc = tile(tx, ty); if (pc === ',' || pc === 'z' || G.roof) return G.roof ? .03 : .06;
  let n = 0; for (let y = ty - 5; y <= ty + 5; y++) for (let x = tx - 5; x <= tx + 5; x++) { const c = tile(x, y); if (c === '.' || c === 'c' || c === 'D') n++; }
  return .1 + .28 * clamp((n - 12) / 70, 0, 1);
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
let rainSrc = null;
function rainSound(on) {
  if (!AC) return;
  if (on && !rainSrc && save.snd) {
    const s = AC.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2400; f.Q.value = .5;
    const g = AC.createGain(); g.gain.value = .05; s.connect(f); f.connect(g); g.connect(master); s.start(); rainSrc = { s, g };
  } else if (!on && rainSrc) { try { rainSrc.s.stop(); } catch (e) {} rainSrc = null; }
}
const MUS = { on: false, step: 0, next: 0, lvl: 0, want: 0, root: 0, timer: 0 };
const M_ROOTS = [55, 49, 43.65, 41.2];
function musicLevel() {
  if (!G || !running || paused || G.ended) return 0;
  if (G.boss && !G.boss.dead && G.boss.alert) return 3;
  const now = G.time; if (G.enemies.some(e => !e.dead && e.state === 'combat')) G.fightT = now;
  return now - (G.fightT ?? -99) < 6 ? 2 : 1;
}
function musicTick() {
  if (!AC || !musicGain || AC.state !== 'running') return;
  const lvl = save.snd && save.music !== 0 ? musicLevel() : 0;
  musicGain.gain.setTargetAtTime(lvl ? [0, .5, .8, .9][lvl] : 0, AC.currentTime, lvl ? .9 : .4);
  MUS.lvl = lvl; if (!lvl) { MUS.next = 0; return; }
  const bpm = lvl === 3 ? 132 : lvl === 2 ? 112 : 76, sx = 60 / bpm / 4;
  if (MUS.next < AC.currentTime) MUS.next = AC.currentTime + .05;
  while (MUS.next < AC.currentTime + .25) {
    const t = MUS.next, st = MUS.step % 16, bar = (MUS.step >> 4) % 4, root = M_ROOTS[bar], o = musicGain;
    if (lvl === 1) {
      if (st === 0) { for (const m of [1, 1.5, 2.002]) { const osc = AC.createOscillator(); osc.type = 'sawtooth'; osc.frequency.value = root * m; const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 340; const g = AC.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.05, t + 1.2); g.gain.linearRampToValueAtTime(0, t + 16 * sx + .4); osc.connect(f); f.connect(g); g.connect(o); osc.start(t); osc.stop(t + 16 * sx + .5); } }
      if (st % 4 === 2) nz(o, t, .05, 'highpass', 7000, 9000, .025);
      if (st === 8 && bar % 2) tone(o, t, 1.4, 'sine', root * 6, root * 6, .03);
    } else {
      const kick = lvl === 3 ? st % 4 === 0 : [0, 6, 8, 11].includes(st);
      if (kick) tone(o, t, .22, 'sine', 120, 38, .5);
      if (st === 4 || st === 12) nz(o, t, .14, 'bandpass', 1800, 900, .22);
      nz(o, t, .03, 'highpass', 8000, 9500, st % 2 ? .03 : .06);
      const bn = AC.createOscillator(); bn.type = 'sawtooth'; bn.frequency.value = root * (st % 8 === 7 ? 1.5 : 1) * (lvl === 3 && st % 4 === 2 ? 2 : 1); const bf = AC.createBiquadFilter(); bf.type = 'lowpass'; bf.frequency.setValueAtTime(lvl === 3 ? 900 : 600, t); bf.frequency.exponentialRampToValueAtTime(150, t + sx * .9);
      const bg = AC.createGain(); bg.gain.setValueAtTime(.12, t); bg.gain.exponentialRampToValueAtTime(.001, t + sx * .95); bn.connect(bf); bf.connect(bg); bg.connect(o); bn.start(t); bn.stop(t + sx);
      if (lvl === 3 && st === 0) for (const m of [4, 4.76, 6]) tone(o, t, .5, 'square', root * m, root * m, .025);
      if (lvl === 2 && st === 0 && bar === 3) nz(o, t, 1.2, 'highpass', 2000, 6000, .06);
    }
    MUS.step++; MUS.next += sx;
  }
}
setInterval(musicTick, 90);
/* radio chatter is spoken, where the phone has a voice */
let voiceV = null, lastSay = 0;
function speak(t, important) {
  if (save.voice === 0 || !save.snd || !window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
  const ss = speechSynthesis, now = performance.now();
  if (ss.speaking && !important) return; if (!important && now - lastSay < 1800) return;
  if (important) ss.cancel();
  const txt = String(t).replace(/\s*\+\s*[\d,]+.*$/, '').replace(/[▸·!]/g, ' ').trim(); if (!txt) return;
  try {
    if (!voiceV) { const vs = ss.getVoices(); voiceV = vs.find(v => /en[-_](GB|US)/i.test(v.lang) && /daniel|fred|male|alex|aaron|arthur/i.test(v.name)) || vs.find(v => /^en/i.test(v.lang)) || null; }
    const u = new SpeechSynthesisUtterance(txt); if (voiceV) u.voice = voiceV; u.rate = 1.12; u.pitch = .72; u.volume = .85;
    lastSay = now; snd('beep'); ss.speak(u);
  } catch (e) {}
}
function buzz(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); else if (G && save.pulse !== 0) G.pulse = Math.max(G.pulse || 0, Math.min(1, ms / 50)); } catch (e) {} rumble(Math.min(1, ms / 40), .6, ms * 2); }
function snd(kind, x, y, vol = 1) {
  if (!AC || !save.snd || AC.state !== 'running') return;
  let pan = 0, muf = false, wet = G && G.p ? (G.verbK ?? .1) : .04;
  if (G && G.p && x !== undefined) { const d = Math.hypot(x - G.p.x, y - G.p.y); vol *= clamp(1 - d / (28 * T), .06, 1); pan = clamp((x - G.p.x) / (12 * T), -.9, .9);
    if (d > 1.5 * T && !losXY(G.p.x, G.p.y, x, y)) { muf = true; vol *= .7; wet += .12; } }
  const o = out(vol, pan, muf, wet), t = AC.currentTime;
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
    case 'smg': nz(o, t, .09, 'lowpass', 5200, 900, .7); tone(o, t, .06, 'sine', 210, 80, .45); break;
    case 'lmg': nz(o, t, .2, 'lowpass', 3200, 350, .95); tone(o, t, .14, 'sine', 120, 40, .85); break;
    case 'snipe': nz(o, t, .08, 'highpass', 2500, 5000, .7); nz(o, t, .55, 'lowpass', 2600, 120, 1); tone(o, t, .3, 'sine', 95, 28, 1); break;
    case 'tailIn': nz(o, t + .05, .35, 'bandpass', 1100, 350, .2); nz(o, t + .13, .3, 'bandpass', 900, 300, .1); break;
    case 'tailOut': nz(o, t + .16, .7, 'lowpass', 700, 90, .14); break;
    case 'magout': tone(o, t, .03, 'square', 700, 500, .14); nz(o, t + .03, .06, 'bandpass', 1800, 1200, .18); break;
    case 'magin': nz(o, t, .05, 'bandpass', 2200, 1500, .25); tone(o, t + .02, .04, 'square', 1100, 800, .2); break;
    case 'rack': tone(o, t, .03, 'square', 1500, 900, .18); tone(o, t + .09, .04, 'square', 1300, 1000, .2); break;
    case 'step': nz(o, t, .07, 'lowpass', 650, 180, .5); tone(o, t, .05, 'sine', 85, 55, .2); break;
    case 'bark': [0, .09, .2].forEach((d, i) => { const f = rand(170, 240) * (1 + i * .1); tone(o, t + d, .08, 'sawtooth', f, f * .85, .07); nz(o, t + d, .07, 'bandpass', 1200, 900, .1); }); break;
    case 'cuff': tone(o, t, .04, 'square', 2500, 2200, .15); tone(o, t + .07, .04, 'square', 2700, 2300, .15); break;
    case 'bounty': [880, 1320, 1760].forEach((f, i) => tone(o, t + i * .06, .14, 'triangle', f, f, .22)); break;
    case 'empty': tone(o, t, .03, 'square', 1500, 1400, .12); break;
    case 'glass': nz(o, t, .3, 'highpass', 3000, 6500, .7); for (let i = 0; i < 6; i++) tone(o, t + i * .025 + Math.random() * .03, .14, 'triangle', 2400 + Math.random() * 3200, 1800 + Math.random() * 2000, .11); break;
    case 'hum': tone(o, t, .32, 'sawtooth', 168, 176, .03); nz(o, t, .32, 'bandpass', 850, 950, .06); break;
    case 'hit': tone(o, t, .04, 'square', 2200, 1800, .1); break;
    case 'flame': nz(o, t, .3, 'bandpass', 500, 900, .35); nz(o, t, .3, 'lowpass', 300, 200, .25); break;
    case 'bite': nz(o, t, .08, 'bandpass', 1500, 600, .5); tone(o, t, .1, 'sawtooth', 260, 140, .15); break;
    case 'whine': tone(o, t, .35, 'triangle', 900, 500, .12); break;
    case 'fuse': nz(o, t, .25, 'highpass', 2000, 5000, .5); tone(o, t, .4, 'sawtooth', 120, 40, .25); break;
    case 'siren': tone(o, t, .55, 'sawtooth', 620, 900, .12); tone(o, t + .55, .5, 'sawtooth', 900, 620, .12); break;
    case 'wood': nz(o, t, .25, 'bandpass', 700, 300, .55); tone(o, t, .12, 'triangle', 180, 90, .3); break;
    case 'slide': nz(o, t, .45, 'bandpass', 700, 350, .4); break;
    case 'whoosh': nz(o, t, .9, 'bandpass', 200, 1400, .5); tone(o, t, .9, 'sine', 60, 30, .5); break;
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
const inp = { lookDX: 0, lookDY: 0, adsOn: false, mx: 0, my: 0, aim: 0, aiming: false, fire: false, interact: false, interactPress: false, keys: {}, mouse: { x: 0, y: 0, down: false, on: false } };

function tile(x, y) { return (x < 0 || y < 0 || x >= G.w || y >= G.h) ? '#' : G.g[y][x]; }
function doorAt(x, y) { return G.doors.get(y * G.w + x); }
function solidMove(x, y) { const c = tile(x, y); if (c === '#' || c === 'c' || c === 'W') return true; if (c === 'D') return !doorAt(x, y).open; return false; }
function blocksSight(x, y) { const c = tile(x, y); if (c === '#') return true; if (c === 'D') return !doorAt(x, y).open; return false; }
function blocksBullet(x, y) { return tile(x, y) !== 'W' && solidMove(x, y); }
const nadeBlk = (x, y) => tile(x, y) === 'W' ? !G.win.get(y * G.w + x).broken : blocksBullet(x, y);
function passable(x, y) { const c = tile(x, y); return c !== '#' && c !== 'c' && c !== 'W'; }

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
      if (!solidMove(tx, ty) || (o.fly && tile(tx, ty) === 'c')) continue;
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
  dog:    { hp: 45, r: 8, spd: 190, col: '#6b4a2b', vest: '#3a2a1a', head: '#2a1d12', gun: 0, wpn: 'none', coin: 15, dog: true },
  flamer: { hp: 170, r: 12, spd: 72, col: '#5a4a2a', vest: '#3a3020', head: '#202020', gun: 16, wpn: 'flame', coin: 25, armor: .3 },
  drone:  { hp: 55, r: 9, spd: 118, col: '#30343a', vest: '#1c1f23', head: '#ff3030', gun: 6, wpn: 'drone', coin: 25, fly: true },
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
  setTimeout(() => radio(MISSIONS[i].code + ': ' + { rescue: 'rescue the hostages', hvt: 'eliminate the HVT', bomb: 'find and defuse the bomb', convoy: 'destroy the convoy', carry: 'get the hostage out', hold: 'hold the roof', escort: 'cover the agent' }[MISSIONS[i].type]), 400);
}
function startInfinity(mode, daily, gg) {
  const seed = daily ? today() : (Math.random() * 1e9) | 0;
  RUN = { mode, daily, seed, level: 1, kills: 0, coins: 0, p: newPlayer(), gg: gg ? { i: 0 } : null };
  if (gg) ggSet(RUN.p);
  if (mode === 'assault') { setupLevel(genLevel('assault', 1, seed)); msg(gg ? 'Gun Game · floor 1' : daily ? 'Daily · floor 1' : 'Floor 1', 2); radio(gg ? 'New gun after every kill. Get a kill with all ' + GG_LIST.length : 'Clear the floor, then take the stairs'); }
  else { setupLevel(genLevel('defend', 1, seed)); beginWave(); }
}
/* Gun Game: the gun changes after every kill */
const GG_LIST = ['ar', 'smg', 'sg', 'burst', 'mp', 'dmr', 'asg', 'lmg', 'br', 'ssmg', 'db', 'sniper', 'xbow', 'gl', 'rev', 'apistol', 'pistol'];
function ggSet(P) { const id = GG_LIST[RUN.gg.i], st = ws(id), w = { id, st, mag: st.mag, res: 999 }; P.w = [w, w]; P.wi = 0; P.reloadT = 0; P.burstLeft = 0; P.cd = .15; }
function ggNext() {
  RUN.gg.i++;
  if (RUN.gg.i >= GG_LIST.length) { RUN.gg.i = 0; save.stats.ggDone = (save.stats.ggDone || 0) + 1; earn(500, G.p); msg('Full rotation  +500', 2); }
  else msg((GG_LIST.length - RUN.gg.i) + ' to go · ' + WEAPONS[GG_LIST[RUN.gg.i]].name, 1.1);
  ggSet(G.p); snd('power');
}
const WX = ['dusk', 'dawn', 'night', 'rain', 'dusk', 'rain'];
function markBounty(e) { e.bounty = true; e.hp *= 1.4; e.maxhp *= 1.4; radio('Bounty marked in gold  +' + (100 + 20 * RUN.level) + ' coins'); }
/* first-run tutorial, about a minute; enemies wait until it is done */
const TUT = [
  () => 'Move: drag your left thumb anywhere on the left side',
  () => FPV() ? 'Look: drag your right thumb on the right side' : 'Aim: tap the right side to shoot where you tap',
  () => FPV() ? 'Shoot: hold the big FIRE button, bottom right' : 'Shoot: tap the right side or hold FIRE. Fire 3 shots',
  () => 'Breach: walk up to a door and press BREACH'
];
function tutShow() { const el = $('tut'); if (!G || !G.tut) { el.classList.remove('on'); return; } el.innerHTML = `<b>${G.tut.step + 1} / 4</b>${TUT[G.tut.step]()}<small>Tap here to skip</small>`; el.classList.add('on'); }
function tutUpdate(P) {
  const t = G.tut; let ok = false;
  if (t.step === 0) ok = Math.hypot(P.x - t.x, P.y - t.y) > 2 * T;
  else if (t.step === 1) { t.turn += Math.abs(angDiff(t.a, P.ang)); t.a = P.ang; ok = t.turn > 1.2 || G.shots > t.sh; }
  else if (t.step === 2) ok = G.shots >= t.sh + 3;
  else ok = [...G.doors.values()].some(d => d.open);
  if (ok) { t.step++; t.sh = G.shots; snd('pick'); if (t.step >= TUT.length) tutEnd(true); else tutShow(); }
  else if (G.real > 90) tutEnd(false);
}
function tutEnd(done) { if (!G || !G.tut) return; G.tut = null; save.tut = 1; persist(); tutShow(); G.time = 0; if (done) { msg('Good to go', 1.6); radio('Clear the safehouse and rescue the hostages'); } }
$('tut').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); tutEnd(false); });
function setupLevel(map) {
  const M = RUN.mode === 'campaign' ? MISSIONS[RUN.i] : { type: RUN.mode };
  G = { M, w: map.w, h: map.h, g: map.g, doors: new Map(), enemies: [], civs: [], bullets: [], nades: [], parts: [], picks: [], smokes: [], mines: [], strikes: [],
    time: 0, real: 0, slowT: 0, ts: 1, shake: 0, kick: 0, hurt: 0, ended: false, endT: 0, win: false, reason: '',
    shots: 0, hits: 0, hitIds: new Set(), sid: 0, kills: 0, dmg: 0, civLost: 0, timer: M.timer || 0, defuse: 0, hvtDead: false,
    bomb: null, stairs: null, cleared: false, hitT: 0, killT: 0, contact: false, beepT: 0, vis: [], cam: { x: 0, y: 0 },
    chain: 0, chainT: 0, mult: 1, ads: 0, dmgDirs: [], pw: { dd: 0, inf: 0, spd: 0 }, uavT: 0, boss: null, achGot: [], coins: 0,
    spawns: map.spawns || [], spawnQ: [], spawnT: 0, intermission: false, holes: [], sayCd: 0, eNadeT: 4, flankT: 4, killer: null, extract: null, tut: null,
    prev: new Int32Array(map.w * map.h), q: new Int32Array(map.w * map.h), win: new Map(), glassQ: [], nv: false,
    rig: RUN.mode === 'campaign' && MISSIONS[RUN.i].name === 'Oil rig', roof: RUN.mode === 'campaign' && MISSIONS[RUN.i].type === 'hold', allies: [], trucks: [], hspawns: [], route: [], carry: null, fhp: new Map(), brokenQ: [], power: true, cams: [], fuse: null, alarm: null, fk: null };
  { const fk = new Map(); for (let y = 0; y < G.h; y++) for (let x = 0; x < G.w; x++) if (G.g[y][x] === 'c') fk.set(y * G.w + x, furn0(x, y)); G.fk = fk; }
  /* some outside walls get windows: you can see and shoot through them (the glass breaks), but not walk through */
  for (let y = 1; y < G.h - 1; y++) for (let x = 1; x < G.w - 1; x++) {
    if (G.g[y][x] !== '#' || ((x * 7 + y * 13) % 4) !== 0) continue;
    const L = tile(x - 1, y), Rr = tile(x + 1, y), Up = tile(x, y - 1), Dn = tile(x, y + 1);
    const hz = L === '#' && Rr === '#' && ((Up === '.' && Dn === ',') || (Up === ',' && Dn === '.'));
    const vt = Up === '#' && Dn === '#' && ((L === '.' && Rr === ',') || (L === ',' && Rr === '.'));
    if (!hz && !vt) continue;
    let near = false; for (let k = -2; k <= 2; k++) { const c = hz ? tile(x + k, y) : tile(x, y + k); if (c === 'D' || c === 'W') near = true; }
    if (near) continue;
    G.g[y][x] = 'W'; G.win.set(y * G.w + x, { x, y, horiz: hz, broken: false });
  }
  for (let y = 0; y < G.h; y++) for (let x = 0; x < G.w; x++) if (G.g[y][x] === 'W' && !G.win.has(y * G.w + x)) G.win.set(y * G.w + x, { x, y, horiz: tile(x - 1, y) === '#' || tile(x + 1, y) === '#', broken: false });
  for (let y = 0; y < G.h; y++) for (let x = 0; x < G.w; x++) {
    if (G.g[y][x] === 'D') G.doors.set(y * G.w + x, { x, y, horiz: tile(x - 1, y) === '#' || tile(x + 1, y) === '#', open: false, kicked: false, side: 1, swing: 0, rot: 0, off: 18 });
    if (G.g[y][x] === 'S') G.stairs = { x: x * T + T / 2, y: y * T + T / 2, tx: x, ty: y };
  }
  let zx = 0, zy = 0, zn = 0;
  for (let y = 0; y < G.h; y++) for (let x = 0; x < G.w; x++) if (G.g[y][x] === 'z') { zx += x; zy += y; zn++; }
  if (zn) G.extract = { x: zx / zn * T + T / 2, y: zy / zn * T + T / 2 };
  G.wx = M.wx || (RUN.mode === 'campaign' ? 'dusk' : WX[Math.abs(RUN.seed + RUN.level * 7) % WX.length]);
  G.nv = G.wx === 'night' && !save.nvOff;
  const P = RUN.p; G.p = P;
  P.reloadT = 0; P.burstLeft = 0; P.flashT = 0;
  for (const e of map.ents) {
    const px = e.x * T + T / 2, py = e.y * T + T / 2;
    if (e.t === 'P') { P.x = px; P.y = py; }
    else if (ENEMY[e.t]) G.enemies.push(mkEnemyW(e.t, px, py, RUN.level));
    else if (e.t === 'C') G.civs.push({ x: px, y: py, r: 10, hp: 50, dead: false, ang: rand(0, TAU) });
    else if (e.t === 'X') G.bomb = { x: px, y: py };
    else if (e.t === 'K') addTruck(e.x, e.y);
    else if (e.t === 'Q') G.hspawns.push({ x: px, y: py });
    else if (e.t === 'S') { G.g[e.y][e.x] = 'S'; }
    else if (e.t === 'V') G.vipAt = { x: px, y: py };
    else if (/^[1-9]$/.test(e.t)) G.route[+e.t - 1] = { x: px, y: py };
    else G.picks.push({ kind: e.t, x: px, y: py, taken: false });
  }
  P.ang = Math.atan2(G.h * T / 2 - P.y, G.w * T / 2 - P.x); inp.aim = P.ang;
  G.cam.x = P.x; G.cam.y = P.y;
  G.boss = G.enemies.find(e => e.kind === 'boss') || null;
  if (!['hold', 'escort'].includes(G.M.type)) stealthSetup();
  if (G.M.type === 'escort' && G.vipAt) { const v = mkAlly(G.vipAt.x, G.vipAt.y, true); v.route = G.route.filter(Boolean); v.ri = 0; v.mode = 'route'; G.allies.push(v); G.vipWait = 7; }
  else if (save.buddy !== 0 && !RUN.gg) { const a = mkAlly(P.x, P.y, false); for (const [dx, dy] of [[-Math.round(Math.cos(P.ang)), -Math.round(Math.sin(P.ang))], [-Math.round(Math.cos(P.ang) - Math.sin(P.ang)), -Math.round(Math.sin(P.ang) + Math.cos(P.ang))], [1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, -1]]) { const tx = ((P.x / T) | 0) + dx, ty = ((P.y / T) | 0) + dy; if (passable(tx, ty)) { a.x = tx * T + 16; a.y = ty * T + 16; break; } } G.allies.push(a); }
  if (G.M.type === 'escort') { const w = P.w.find(w => WEAPONS[w.id].slot === 1); if (w && WEAPONS[w.id].cls !== 'Sniper') { const st = ws('sniper'); Object.assign(w, { id: 'sniper', st, mag: st.mag, res: st.res }); } }
  const c0 = G.enemies;
  if (RUN.mode === 'assault' && c0.length > 2) setTimeout(() => { if (!G || G.enemies !== c0 || G.ended) return; const a = c0.filter(e => !e.dead && e.kind !== 'boss'); if (a.length) markBounty(pick(a)); }, 2400);
  if (RUN.mode === 'campaign' && RUN.i === 0 && !save.tut) G.tut = { step: 0, x: P.x, y: P.y, a: P.ang, turn: 0, sh: 0 };
  rainSound(G.wx === 'rain');
  G.mapImg = prerender();
  G.decal = document.createElement('canvas'); G.decal.width = G.w * T; G.decal.height = G.h * T; G.dctx = G.decal.getContext('2d');
  inp.adsOn = false; inp.lookDX = 0; inp.lookDY = 0;
  if (FPV()) {
    const d = G.dctx; for (const m of ['fill', 'fillRect', 'stroke', 'drawImage']) { const f = d[m].bind(d); d[m] = (...a) => { G.dd = 1; return f(...a); }; }
    r3Build(); R3.canvas.style.display = 'block'; document.body.classList.add('fpv');
  } else { if (R3.canvas) R3.canvas.style.display = 'none'; document.body.classList.remove('fpv'); }
  showScreen(null); running = true; paused = false;
  $('hud').classList.remove('hide'); $('touch').classList.remove('hide'); $('rot').classList.add('need'); $('coinPill').classList.add('hide');
  hudCache = {}; tutShow();
}
function mkEnemy(kind, x, y, lvl = 1) {
  const b = ENEMY[kind], inf = RUN.mode !== 'campaign', sc = inf ? 1 + .09 * (lvl - 1) : 1;
  return Object.assign({ kind, x, y, home: { x: (x / T) | 0, y: (y / T) | 0 }, ang: rand(0, TAU), state: 'idle', timer: rand(1, 4), path: null, goalK: -1,
    pathT: 0, seeT: 0, burst: 0, fireCd: rand(.3, 1), stun: 0, alert: false, last: null, inv: null, dead: false, strafe: 0, strafeT: 0, mark: 0, mf: 0, ppath: false, flee: null,
    burn: 0, aimT: 0, dmgMul: inf ? 1 + .04 * (lvl - 1) : 1, knowT: 0 }, b, { hp: b.hp * sc, maxhp: b.hp * sc });
}
function mkEnemyW(kind, x, y, lvl) {
  const e = mkEnemy(kind, x, y, lvl);
  if (kind === 'boss' && RUN.mode !== 'campaign' && lvl % 10 === 0) Object.assign(e, { warlord: true, hp: e.hp * 2.4, maxhp: e.maxhp * 2.4, r: 20, coin: 800, col: '#3a2a12', vest: '#1a1408', head: '#b8902a', armor: .65, phase: 1 });
  return e;
}
/* the Warlord: at half health he calls in his guard and starts lobbing grenades */
function warlordUpdate(e, dt) {
  if (e.phase === 1 && e.hp < e.maxhp * .5) {
    e.phase = 2; e.spd *= 1.25; e.nadeCd = 1.5; radio('The Warlord is calling his guard!'); msg('Warlord: phase 2', 1.6); say(e, 'Guards! To me!', true); snd('siren');
    const P = G.p, cand = []; for (let y = 1; y < G.h - 1; y++) for (let x = 1; x < G.w - 1; x++) if (passable(x, y) && Math.hypot(x * T - e.x, y * T - e.y) < 6 * T && Math.hypot(x * T - P.x, y * T - P.y) > 5 * T) cand.push([x, y]);
    cand.sort(() => Math.random() - .5);
    for (let i = 0; i < Math.min(4, cand.length); i++) { const g = mkEnemy(i % 2 ? 'heavy' : 'grunt', cand[i][0] * T + 16, cand[i][1] * T + 16, RUN.level); g.state = 'hunt'; g.alert = true; g.last = { x: P.x, y: P.y }; G.enemies.push(g); }
  }
  if (e.phase === 2 && e.alert && !(e.stun > 0)) {
    e.nadeCd -= dt; const P = G.p, d = dist(e, P);
    if (e.nadeCd <= 0 && d > 3 * T && d < 10 * T && losXY(e.x, e.y, P.x, P.y)) {
      e.nadeCd = rand(4.5, 7); const v = Math.min(430, d * 1.62), a = Math.atan2(P.y - e.y, P.x - e.x) + rand(-.12, .12);
      G.nades.push({ kind: 'frag', enemy: 1, own: e, x: e.x + Math.cos(a) * 20, y: e.y + Math.sin(a) * 20, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 2.1, rot: 0 });
      snd('throw', e.x, e.y); say(e, pick(['Eat this!', 'Catch!', 'Run, little man!']), true);
    }
  }
}

/* ---------- infinity flow ---------- */
function waveList(n) {
  const list = [], total = Math.min(34, 3 + n * 2);
  for (let i = 0; i < total; i++) list.push(chooseKind(n, Math.random));
  if (n % 5 === 0) list.push('boss');
  return list;
}
function beginWave() {
  G.bountyPend = true;
  G.spawnQ = waveList(RUN.level); G.spawnT = 1.5; G.cleared = false; G.intermission = false;
  msg('Wave ' + RUN.level, 2); radio(RUN.level % 5 === 0 ? 'Boss inbound!' : 'Hostiles inbound. Hold the building');
}
function levelCleared() {
  if (G.cleared) return; G.cleared = true;
  const bonus = (RUN.mode === 'defend' ? 25 : 40) * RUN.level;
  const saved = G.civs.filter(c => !c.dead).length;
  earn(bonus + saved * 50, null);
  if (RUN.mode === 'defend') {
    save.stats.bestWave = Math.max(save.stats.bestWave, RUN.level); checkAch(); dailyEvent('wave', RUN.level, true);
    msg('Wave ' + RUN.level + ' cleared', 2); radio('Wave clear  +' + bonus + ' coins');
    G.intermission = true; setTimeout(() => { if (G && !G.ended && running) openShop(); }, 1600);
  } else {
    msg('Floor clear', 2); radio('Floor clear  +' + (bonus + saved * 50) + ' coins. Get to the stairs');
  }
}
function nextLevel() {
  RUN.level++;
  if (RUN.mode === 'assault') {
    save.stats.bestFloor = Math.max(save.stats.bestFloor, RUN.level); checkAch(); dailyEvent('floor', RUN.level, true);
    RUN.kills += G.kills; RUN.coins += G.coins;
    setupLevel(genLevel('assault', RUN.level, RUN.seed));
    msg('Floor ' + RUN.level + (RUN.level % 10 === 0 ? ' · Warlord' : RUN.level % 5 === 0 ? ' · Boss' : ''), 2);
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
  $('shopSub').textContent = 'Resupply before ' + (RUN.mode === 'defend' ? 'wave ' : 'floor ') + (RUN.level + 1) + (((RUN.level + 1) % 10 === 0) ? '. The Warlord is waiting.' : ((RUN.level + 1) % 5 === 0) ? '. A boss is coming.' : '.');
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
  const isW = c => c === '#' || c === 'W';
  for (let ty = 0; ty < G.h; ty++) for (let tx = 0; tx < G.w; tx++) if (isW(tile(tx, ty)) || tile(tx, ty) === 'c') {
    if (!isW(tile(tx + 1, ty))) x.fillRect((tx + 1) * T, ty * T + 5, 6, T);
    if (!isW(tile(tx, ty + 1))) x.fillRect(tx * T + 5, (ty + 1) * T, T - 5, 6);
  }
  for (let ty = 0; ty < G.h; ty++) for (let tx = 0; tx < G.w; tx++) {
    const ch = tile(tx, ty), px = tx * T, py = ty * T;
    if (isW(ch)) {
      x.fillStyle = '#6b737c'; x.fillRect(px, py, T, T);
      x.fillStyle = '#7f8891'; x.fillRect(px + 2, py + 2, T - 4, T - 4);
      x.fillStyle = '#2a2f35';
      if (!isW(tile(tx, ty - 1))) x.fillRect(px, py, T, 2);
      if (!isW(tile(tx, ty + 1))) x.fillRect(px, py + T - 2, T, 2);
      if (!isW(tile(tx - 1, ty))) x.fillRect(px, py, 2, T);
      if (!isW(tile(tx + 1, ty))) x.fillRect(px + T - 2, py, 2, T);
      if (ch === 'W') { const wi = G.win.get(ty * G.w + tx); x.fillStyle = '#9fc6dc'; if (wi.horiz) x.fillRect(px, py + T / 2 - 3, T, 6); else x.fillRect(px + T / 2 - 3, py, 6, T); }
    } else if (ch === 'c') {
      const f = furn(tx, ty);
      if (f === 'pair') continue;
      if (f === 'dumpster') { const hz = tile(tx + 1, ty) === 'c', w2 = hz ? 2 * T : T, h2 = hz ? T : 2 * T; x.fillStyle = '#1f3d28'; x.fillRect(px + 2, py + 3, w2 - 4, h2 - 6); x.fillStyle = '#2f5a3a'; x.fillRect(px + 4, py + 5, w2 - 8, h2 - 10); x.fillStyle = 'rgba(0,0,0,.25)'; if (hz) x.fillRect(px + T - 1, py + 5, 2, h2 - 10); else x.fillRect(px + 4, py + T - 1, w2 - 8, 2); continue; }
      x.save(); x.translate(px + T / 2, py + T / 2); x.rotate(furnRot(tx, ty)); x.translate(-T / 2, -T / 2);
      if (f === 'desk') { x.fillStyle = '#6b4a2b'; x.fillRect(2, 7, T - 4, T - 14); x.fillStyle = '#15171a'; x.fillRect(12, 9, 4, 12); x.fillStyle = '#4a4f55'; x.fillRect(T - 12, 9, 8, T - 18); }
      else if (f === 'shelf') { x.fillStyle = '#3d444c'; x.fillRect(2, 2, T - 4, 16); x.fillStyle = '#56606b'; for (let i = 0; i < 3; i++) x.fillRect(4 + i * 9, 4, 7, 12); }
      else if (f === 'sofa') { x.fillStyle = '#4a2424'; x.fillRect(2, 4, T - 4, T - 10); x.fillStyle = '#6e3535'; x.fillRect(4, 10, T - 8, T - 18); }
      else if (f === 'plant') { x.fillStyle = '#7a4a2a'; x.beginPath(); x.arc(T / 2, T / 2, 7, 0, TAU); x.fill(); x.fillStyle = '#2f6b34'; for (let i = 0; i < 6; i++) { x.beginPath(); x.arc(T / 2 + Math.cos(i) * 7, T / 2 + Math.sin(i) * 7, 6, 0, TAU); x.fill(); } }
      else if (f === 'xbarrel') { x.fillStyle = '#a3241a'; x.beginPath(); x.arc(T / 2, T / 2, 12, 0, TAU); x.fill(); x.strokeStyle = '#e0b42a'; x.lineWidth = 2; x.beginPath(); x.arc(T / 2, T / 2, 8, 0, TAU); x.stroke(); x.fillStyle = '#e0b42a'; x.font = 'bold 10px sans-serif'; x.textAlign = 'center'; x.fillText('!', T / 2, T / 2 + 4); }
      else if (f === 'barrel') { x.fillStyle = '#2e4f6b'; x.beginPath(); x.arc(T / 2, T / 2, 12, 0, TAU); x.fill(); x.strokeStyle = '#1c3245'; x.lineWidth = 2; x.beginPath(); x.arc(T / 2, T / 2, 8, 0, TAU); x.stroke(); }
      else {
        x.fillStyle = '#5a3f22'; x.fillRect(2, 2, T - 4, T - 4);
        x.fillStyle = '#86633a'; x.fillRect(4, 4, T - 8, T - 8);
        x.strokeStyle = '#5a3f22'; x.lineWidth = 2; x.beginPath(); x.moveTo(5, 5); x.lineTo(T - 5, T - 5); x.moveTo(T - 5, 5); x.lineTo(5, T - 5); x.stroke();
      }
      x.restore();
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
  for (let i = 0; i < 3; i++) { const aa = a + rand(-.7, .7), s = rand(15, 60); part({ k: 'r', x, y, vx: Math.cos(aa) * s, vy: Math.sin(aa) * s, life: rand(.22, .4), max: .4, h: rand(1.15, 1.5) }); }
  const d = G.dctx; d.fillStyle = 'rgba(110,12,14,.55)';
  for (let i = 0; i < 3; i++) { d.beginPath(); d.arc(x + Math.cos(a) * rand(4, 22) + rand(-5, 5), y + Math.sin(a) * rand(4, 22) + rand(-5, 5), rand(1.5, 4.5), 0, TAU); d.fill(); }
}
function sparks(x, y, a, n, col) { for (let i = 0; i < n; i++) { const s = rand(60, 260), aa = a + rand(-1, 1); part({ k: 's', x, y, vx: Math.cos(aa) * s, vy: Math.sin(aa) * s, life: rand(.08, .25), max: .25, col }); } }
function smoke(x, y, n, sz) { for (let i = 0; i < n; i++) part({ k: 'm', x: x + rand(-10, 10), y: y + rand(-10, 10), vx: rand(-25, 25), vy: rand(-25, 25), life: rand(.8, 1.8), max: 1.8, size: sz * rand(.6, 1.2) }); }
function floatText(x, y, t, col = '#f2b632') { part({ k: 't', x, y: y - 14, vx: 0, vy: -34, life: 1.1, max: 1.1, t, col }); }
let msgTO = 0, radioTO = 0;
function msg(t, dur = 1.4) { const m = $('msg'); m.textContent = t; m.classList.add('on'); clearTimeout(msgTO); msgTO = setTimeout(() => m.classList.remove('on'), dur * 1000); }
function radio(t, quiet) { if (!quiet && G && running) speak(t, /down|alarm|warlord|boss|extract|helicopter|agent/i.test(t)); const r = $('radio'); r.textContent = '▸ ' + t; r.classList.add('on'); clearTimeout(radioTO); radioTO = setTimeout(() => r.classList.remove('on'), 2600); }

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
  G.coins += v; addCoins(v); if (v > 0) dailyEvent('coins', v);
  if (at) floatText(at.x, at.y, '+' + v);
}
function allClearCheck() {
  const alive = G.enemies.filter(x => !x.dead).length;
  if (alive === 0 && !(RUN.mode === 'defend' && G.spawnQ.length)) {
    if (!G.lastSlow) { G.lastSlow = 1; G.slowT = Math.max(G.slowT, 1.4); }
    if (RUN.mode === 'campaign') { if (!G.secure) { G.secure = true; msg('Area secure', 2); if (G.M.type === 'rescue') endMission(true, 'Hostages rescued'); } }
    else levelCleared();
  } else if (alive === 1 && RUN.mode === 'campaign' && !G.oneLeft) { G.oneLeft = true; radio('One hostile left'); }
}
function killEnemy(e, ang, src, wid) {
  e.dead = true; e.arrested = src === 'arrest'; e.headKill = src === 'gun' && e.lastTag === 'head'; G.kills++; G.killT = .3; snd(src === 'arrest' ? 'cuff' : 'kill'); e.deathAng = ang; buzz(src === 'arrest' ? 20 : 12);
  const st = save.stats; st.kills++; dailyEvent('kills');
  let bonus = 0, tag = '';
  if (src === 'arrest') { bonus += 40; st.arrests = (st.arrests || 0) + 1; tag = 'Arrested'; dailyEvent('arrest'); }
  else if (e.surr) tag = 'No bonus: he surrendered';
  if (e.bounty) { bonus += 100 + 20 * RUN.level; st.bounties = (st.bounties || 0) + 1; dailyEvent('bounty'); snd('bounty'); msg('Bounty collected', 1.4); }
  for (const o of G.enemies) if (!o.dead && o !== e && !o.surr && dist(o, e) < 7 * T && Math.random() < .5 && (!e.takedown || losXY(o.x, o.y, e.x, e.y))) { say(o, pick(['Man down!', 'We lost one!', 'He got Rico!'])); break; }
  if (e.stun > 0 && src !== 'arrest') { bonus += 10; st.stunKills++; tag = 'Tactical'; dailyEvent('stun'); }
  if (src === 'knife') { bonus += 15; st.knifeKills++; tag = 'Knife'; dailyEvent('knife'); }
  if (src === 'knife' && e.takedown) { bonus += 25; st.takedowns = (st.takedowns || 0) + 1; tag = 'Takedown'; }
  const head = src === 'gun' && e.lastTag === 'head';
  if (head) { bonus += 15; st.headshots = (st.headshots || 0) + 1; tag = 'Headshot'; snd('head'); dailyEvent('heads'); }
  else if (src === 'gun' && e.lastTag === 'crit') { bonus += 5; tag = tag || 'Critical'; }
  if (e.surr && src !== 'arrest') bonus = 0;
  if (src === 'boom') { bonus += 5; st.boomKills++; dailyEvent('boom'); }
  if (e.kind === 'boss') { st.bosses++; giveMedal(e.warlord ? 'warlord' : 'boss'); }
  if (src !== 'arrest' && !e.surr) {
    const P = G.p, dd = dist(P, e);
    if (G.time - (G.lkT ?? -9) < 1.6) G.mk++; else G.mk = 1; G.lkT = G.time;
    if (G.mk === 2) giveMedal('dbl'); else if (G.mk === 3) giveMedal('tri'); else if (G.mk === 4) giveMedal('multi');
    if (src === 'gun') { G.hsRow = e.lastTag === 'head' ? (G.hsRow || 0) + 1 : 0; if (G.hsRow === 3) giveMedal('hs3'); }
    if (src === 'gun' && dd > 15 * T) giveMedal('long'); else if (src === 'gun' && dd < 1.4 * T) giveMedal('close');
    if (P.hp > 0 && P.hp < 25) giveMedal('clutch');
    if (G.time - (G.brT ?? -9) < 3) { G.brK = (G.brK || 0) + 1; if (G.brK === 2) giveMedal('breach'); }
    if (e.tgtA && e.state === 'combat') giveMedal('guard');
  }
  if (wid && src === 'gun') gunKill(wid, head);
  e.deadT = G.time; rpKill(e, src, head);
  if (RUN.gg && src !== 'arrest') setTimeout(() => { if (G && !G.ended && RUN.gg) ggNext(); }, 0);
  G.chain++; G.chainT = 4.5; st.bestChain = Math.max(st.bestChain || 0, G.chain);
  G.mult = G.chain >= 6 ? 3 : G.chain >= 3 ? 2 : 1;
  if (G.chain === 3) { G.p.uav++; radio('Kill streak: UAV ready'); snd('radar'); }
  if (G.chain === 5) { G.p.air++; radio('Kill streak: airstrike ready'); snd('radar'); }
  earn((e.coin + bonus) * G.mult, e);
  if (tag) floatText(e.x, e.y - 14, tag, '#9fe0b4');
  if (src === 'arrest') { if (!FPV()) drawBody(G.dctx, e.x, e.y, ang, e.col, e.vest, e.head, e.r, true); }
  else if (e.fly) {
    const d = G.dctx; d.fillStyle = 'rgba(15,15,15,.55)'; d.beginPath(); d.arc(e.x, e.y, 10, 0, TAU); d.fill();
    d.strokeStyle = '#2b2f34'; d.lineWidth = 3; d.beginPath(); d.moveTo(e.x - 7, e.y - 7); d.lineTo(e.x + 7, e.y + 7); d.moveTo(e.x - 7, e.y + 7); d.lineTo(e.x + 7, e.y - 7); d.stroke();
    sparks(e.x, e.y, ang, 12, '#ffd27a'); smoke(e.x, e.y, 3, 8); snd('pop', e.x, e.y);
  } else {
    drawBody(G.dctx, e.x + Math.cos(ang) * 6, e.y + Math.sin(ang) * 6, ang, e.col, e.vest, e.head, e.r, true);
    const d = G.dctx; d.fillStyle = 'rgba(100,10,12,.5)'; d.beginPath(); d.arc(e.x + Math.cos(ang) * 6, e.y + Math.sin(ang) * 6, rand(10, 15), 0, TAU); d.fill();
  }
  if (e.dog) snd('whine', e.x, e.y);
  if (e.kind === 'rusher' && src !== 'arrest') { const ex = e.x, ey = e.y, g0 = G; setTimeout(() => { if (G === g0) explode(ex, ey, 2.6 * T, 140, { self: 1, own: e }); }, 120); }
  if (RUN.mode !== 'campaign') {
    const r = Math.random();
    if (r < .06) G.picks.push({ kind: 'p', x: e.x, y: e.y, taken: false });
    else if (r < .3) G.picks.push({ kind: 'm', x: e.x, y: e.y, taken: false });
  }
  if (e.kind === 'hvt') { G.hvtDead = true; G.slowT = Math.max(G.slowT, 1.2); msg(src === 'arrest' ? 'HVT captured' : 'HVT down', 2); radio('Jackpot. HVT ' + (src === 'arrest' ? 'in cuffs' : 'eliminated') + ', get to extraction.'); }
  else if (e.kind === 'boss') { msg(e.warlord ? 'Warlord down' : 'Boss down', 2); radio((e.warlord ? 'The Warlord is dead' : 'Boss eliminated') + '  +' + e.coin); if (e.warlord) G.slowT = Math.max(G.slowT, 1.6); }
  else if (Math.random() < .5) radio(pick(['Tango down', 'Hostile down', 'Got him', 'Target neutralized']));
  allClearCheck();
  checkAch();
}

function gunKill(wid, head) {
  const g = gunSave(wid), lv0 = gunLvl(g);
  g.kills++; g.xp = (g.xp || 0) + (head ? 20 : 10); if (head) g.heads = (g.heads || 0) + 1;
  if (gunLvl(g) > lv0) toast(WEAPONS[wid].name + ' reached level ' + gunLvl(g));
  g.ch = g.ch || {};
  for (const [id, name, test, rew] of GUN_CH) if (!g.ch[id] && test(g)) { g.ch[id] = 1; save.coins += rew; G.achGot.push(WEAPONS[wid].name + ': ' + name); setTimeout(() => toast(WEAPONS[wid].name + ': ' + name + '  +' + rew), 1200); updCoinPill(); }
}
/* enemy callouts: a line of text over their head and a short radio bark */
function say(e, t, force) {
  if (e.dead || (!force && ((e.sayCd || 0) > G.real || G.sayCd > G.real))) return;
  e.say = { t, life: 1.7 }; e.sayCd = G.real + 4; G.sayCd = G.real + .8;
  snd('bark', e.x, e.y, .9);
}

/* ============================================================
   COMBAT
   ============================================================ */
/* crates and furniture are waist high: you can shoot over the one you stand behind,
   and you can hit an enemy who stands up behind one. A crouching enemy is covered. */
function overCover(b, tx, ty) {
  const cx = tx * T + T / 2, cy = ty * T + T / 2, near = (x, y) => Math.abs(x - cx) < 1.6 * T && Math.abs(y - cy) < 1.6 * T;
  if (near(b.ox, b.oy) || (b.own && b.own.fly)) return true;
  if (b.team === 'p' && G.enemies.some(e => e.fly && !e.dead && Math.hypot(e.x - b.x, e.y - b.y) < 2.5 * T)) return true;
  if (b.team === 'p') { for (const e of G.enemies) if (!e.dead && !e.crouch && near(e.x, e.y) && Math.hypot(e.x - b.x, e.y - b.y) < 1.8 * T) return true; }
  else if (near(G.p.x, G.p.y) && Math.hypot(G.p.x - b.x, G.p.y - b.y) < 1.8 * T) return Math.random() < .35;
  return false;
}
function shoot(o, team, ang, dmg, speed, range, extra) {
  G.bullets.push(Object.assign({ x: o.x + Math.cos(ang) * 16 + Math.cos(ang + 1.57) * 4, y: o.y + Math.sin(ang) * 16 + Math.sin(ang + 1.57) * 4,
    vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, life: range / speed, dmg, team, dead: false, ox: o.x, oy: o.y, own: team === 'e' ? o : null }, extra));
}
const curW = () => G.p.w[G.p.wi];
/* looking up and down: on in first person unless switched off in Settings */
const pitchOn = () => FPV() && (save.pitch ?? 1) !== 0;
const pitchSign = () => save.pitch === 2 ? -1 : 1;
const eyeH = P => EYE - (P.slideT > 0 ? .72 : P.crouch ? .5 : 0);
/* how tall a target is, in metres: [feet, head bottom, top] */
function tBand(e) {
  if (e.fly) return [1.75, 9, 2.35];
  if (e.dog) return [0, 9, .75];
  const k = clamp(e.r / 11, .9, 1.6) * (e.crouch || e.surr ? .68 : 1);
  return [0, 1.46 * k, 1.9 * k];
}
/* how tall each kind of cover is: a high shot clears a desk but not a truck */
const COVER_H = { desk: 1.1, shelf: 1.5, sofa: .85, plant: 1.15, barrel: .95, xbarrel: .95, truck: 2.5, wreck: 2.1 };
const coverH = (tx, ty) => COVER_H[furn(tx, ty)] || 1.12;
const bHt = (b, x = b.x, y = b.y) => b.h0 + b.tp * Math.hypot(x - b.ox, y - b.oy) * U;
const aimPitch = (P, e) => { const [lo, , top] = tBand(e); return Math.atan2((e.fly || e.dog ? (lo + top) / 2 : top * .7) - eyeH(P), Math.max(8, dist(P, e)) * U); };
function fireOne() {
  const P = G.p, w = curW(), st = w.st;
  if (!(G.pw.inf > 0)) w.mag--;
  G.shots++; const sid = ++G.sid, gsv = gunSave(w.id); gsv.shots = (gsv.shots || 0) + 1; (G.rpS || (G.rpS = [])).push([Math.round(P.x), Math.round(P.y), +P.ang.toFixed(3)]);
  const spr = st.spread * (P.moving ? (st.grip ? 1.15 : 1.5) : 1) * (FPV() ? .8 - .45 * G.ads : 1) * (P.crouch ? .7 : 1) * (P.slideT > 0 ? 1.4 : 1) * (G.carry ? 1.8 : 1);
  const dmg = st.dmg * (G.pw.dd > 0 ? 2 : 1), am = save.ammo;
  for (let i = 0; i < st.pellets; i++) {
    const extra = { sid, wid: w.id, pen: (WEAPONS[w.id].cls === 'Sniper' || WEAPONS[w.id].cls === 'LMG' || am === 'ap' || st.pierce > 0) ? 1 : 0, pierce: st.pierce, proj: st.proj, ap: am === 'ap', hp: am === 'hp', inc: am === 'inc', xp: am === 'exp' && !st.proj, hitSet: null, pel: st.pellets > 1, critC: WEAPONS[w.id].cls === 'Sniper' ? .15 : .07 };
    if (pitchOn()) { extra.tp = Math.tan((P.pitch || 0) + (P.rcl || 0) + rand(-spr, spr) * .7 + (st.pellets > 1 ? rand(-.03, .03) : 0)); extra.h0 = eyeH(P) - .06; }
    shoot(P, 'p', P.ang + rand(-spr, spr) + (st.pellets > 1 ? rand(-.03, .03) : 0), dmg, st.speed * rand(.95, 1.05), st.range * (st.pellets > 1 ? rand(.8, 1.1) : 1), extra);
  }
  rumble(Math.min(.8, .12 + st.kick * .05), .35, st.pellets > 1 || st.dmg > 50 ? 110 : 55);
  if (pitchOn()) P.rcl = Math.min(.08, (P.rcl || 0) + st.kick * .004 * (st.grip ? .6 : 1) * (1 - .35 * G.ads) * (P.crouch ? .75 : 1));   /* recoil kicks the aim up, then it settles back */
  P.mf = st.proj === 'bolt' ? 0 : .05; G.kick = st.kick * (st.grip ? .6 : 1); G.shake = Math.max(G.shake, st.kick * .6 * (st.grip ? .6 : 1));
  if (!st.proj) { const a = P.ang + 1.57; part({ k: 'c', x: P.x + Math.cos(P.ang) * 8, y: P.y + Math.sin(P.ang) * 8, vx: Math.cos(a) * rand(60, 120), vy: Math.sin(a) * rand(60, 120), life: .6, max: .6, rot: rand(0, 6) }); }
  const cls = WEAPONS[w.id].cls;
  snd(st.proj === 'bolt' ? 'bow' : st.proj === 'gren' ? 'gl' : st.supp ? 'sup' : st.pellets > 1 ? 'sg' : cls === 'Sniper' ? (w.id === 'sniper' ? 'snipe' : 'heavyshot') : cls === 'LMG' ? 'lmg' : cls === 'SMG' ? 'smg' : ((cls === 'Pistol' || cls === 'Shield') && w.id !== 'rev') ? 'pistol' : st.dmg > 50 ? 'heavyshot' : 'shot');
  if (!st.supp && st.proj !== 'bolt') snd(tile((P.x / T) | 0, (P.y / T) | 0) === '.' ? 'tailIn' : 'tailOut', undefined, undefined, st.dmg > 50 || st.pellets > 1 ? 1.2 : .8);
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
  P.reloadT = w.st.reload; P.magIn = 0; P.burstLeft = 0; snd('magout'); radio('Reloading');
}
function swapW() { const P = G.p; P.wi = 1 - P.wi; P.reloadT = 0; P.burstLeft = 0; P.cd = perk('hands') ? .15 : .3; snd('reload'); }
function throwNade(which) {
  const P = G.p; if (G.ended) return;
  const kind = which === 'tac' ? P.tac : P.leth, nkey = which === 'tac' ? 'tacN' : 'lethN';
  if (P[nkey] <= 0) return;
  P[nkey]--;
  if (kind === 'clay') { G.mines.push({ x: P.x + Math.cos(P.ang) * 20, y: P.y + Math.sin(P.ang) * 20, ang: P.ang, arm: 1 }); snd('bounce'); radio('Claymore placed'); return; }
  snd('throw');
  const tv = 330 * (pitchOn() ? clamp(1 + (P.pitch || 0) * 1.1, .4, 1.55) : 1);
  G.nades.push({ kind, x: P.x + Math.cos(P.ang) * 14, y: P.y + Math.sin(P.ang) * 14, vx: Math.cos(P.ang) * tv, vy: Math.sin(P.ang) * tv, t: kind === 'flash' ? 1.3 : kind === 'smoke' ? 1.2 : kind === 'fire' ? 1.1 : 2.0, rot: 0 });
  radio({ flash: 'Flashbang out!', frag: 'Frag out!', smoke: 'Smoke out!', fire: 'Fire in the hole!' }[kind]);
}
function knife() {
  const P = G.p; if (G.ended || P.knifeCd > 0 || P.hp <= 0) return;
  P.knifeCd = .55; P.knifeT = .18; snd('swish');
  let best = null, bd = 1.6 * T;
  for (const e of G.enemies) { if (e.dead) continue; const d = dist(e, P), a = Math.abs(angDiff(P.ang, Math.atan2(e.y - P.y, e.x - P.x))); if (d < bd && (a < 1.3 || d < e.r + P.r + 4) && losXY(P.x, P.y, e.x, e.y)) { bd = d; best = e; } }
  if (best) {
    /* takedown: an enemy who hasn't spotted you, or who has his back to you */
    const back = Math.abs(angDiff(best.ang, Math.atan2(best.y - P.y, best.x - P.x))) < 1.3;
    if (best.kind !== 'boss' && !best.fly && !best.surr && best.state !== 'combat' && (best.stun <= 0) && (best.state === 'idle' || best.state === 'search' || back)) best.takedown = true;
    hurtEnemy(best, best.kind === 'boss' ? 180 : 9999, Math.atan2(best.y - P.y, best.x - P.x), undefined, 'knife'); G.shake = 5;
    if (best.takedown && best.dead) { msg('Takedown', .9); buzz(25); }
  }
}
function peek(P, dt) {
  let want = 0;
  if (G.ads > .5 && !(P.slideT > 0)) {
    const c = Math.cos(P.ang), sn = Math.sin(P.ang), px = -sn, py = c, block = (x, y, L) => ray(x, y, c, sn, L, blocksBullet) < L;
    if (block(P.x, P.y, 26)) {
      const L = ray(P.x, P.y, px, py, 18, solidMove) >= 18 && !block(P.x + px * 16, P.y + py * 16, 70), Rr = ray(P.x, P.y, -px, -py, 18, solidMove) >= 18 && !block(P.x - px * 16, P.y - py * 16, 70);
      want = L && !Rr ? 1 : Rr && !L ? -1 : 0;
    }
  }
  P.lean = (P.lean || 0) + (want - (P.lean || 0)) * Math.min(1, dt * 9);
}
function crouchPress() { const P = G && G.p; if (!P || P.hp <= 0 || !running || paused) return; if (P.sprint || (pad.sprint && P.moving)) { startSlide(); return; } P.crouch = !P.crouch; snd('step', P.x, P.y, .6); }
function startSlide() { const P = G.p; if (P.slideT > 0 || P.crouch) return; P.slideT = .55; P.slideA = Math.atan2(P.vy || Math.sin(P.ang), P.vx || Math.cos(P.ang)); P.sprint = false; pad.sprint = false; P.crouch = true; snd('slide', P.x, P.y); G.shake = Math.max(G.shake, 3); noise(P.x, P.y, 4); }
function buddyOrder() {}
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
  if (src !== 'burn') { e.flinch = .2; if (b && b.tag === 'head' && e.kind !== 'boss') e.stagger = .5; }
  if (src !== 'burn') { if (e.fly) sparks(e.x, e.y, ang + Math.PI, 6, '#ffd27a'); else blood(e.x, e.y, ang, 6); G.hitT = .15; G.hitHead = b && b.tag === 'head' ? .25 : 0; snd(G.hitHead ? 'head' : 'hit'); }
  e.lastTag = b ? b.tag : null;
  if (b && b.tag && !(G.tagSids || (G.tagSids = new Set())).has(b.sid)) { G.tagSids.add(b.sid); if (e.hp > 0) floatText(e.x, e.y - 10, b.tag === 'head' ? 'HEADSHOT' : 'CRIT', b.tag === 'head' ? '#ff5a5a' : '#ffa53a'); }
  if (sid !== undefined && !G.hitIds.has(sid)) { G.hitIds.add(sid); G.hits++; if (b && b.wid) { const gs = gunSave(b.wid); gs.hits = (gs.hits || 0) + 1; } }
  if (e.state !== 'combat' && e.stun <= 0 && !e.surr) { e.state = 'hunt'; e.alert = true; e.last = { x: G.p.x, y: G.p.y }; e.path = null; e.ang = Math.atan2(G.p.y - e.y, G.p.x - e.x); }
  if (e.hp <= 0) killEnemy(e, ang, src, b && b.wid);
}
function hurtPlayer(dmg, ang, src) {
  const P = G.p; if (P.hp <= 0 || (G.ended && G.won)) return;
  if (WEAPONS[curW().id].shield && Math.abs(angDiff(P.ang, ang + Math.PI)) < 1.05) { dmg *= .1; sparks(P.x + Math.cos(P.ang) * 14, P.y + Math.sin(P.ang) * 14, P.ang, 5, '#cfe3ff'); snd('ting', P.x, P.y, .7); }
  const a = Math.min(P.ar, dmg * .6); P.ar -= a; P.hp -= dmg - a; G.dmg += dmg;
  G.hurt = Math.min(1, G.hurt + .45); G.shake = Math.max(G.shake, 5); snd('hurt'); buzz(35);
  if (P.hp <= 0 && src && src.kind) G.killer = src;
  G.dmgDirs.push({ a: ang + Math.PI, t: 1.2 });
  blood(P.x, P.y, ang, 4);
  if (P.hp <= 0) { P.hp = 0; drawBody(G.dctx, P.x, P.y, ang, '#3a5566', '#22333d', '#5c7a61', 11, true); endMission(false, 'Operator down'); if (G.killer) G.endT = 4.6; }
}
function hurtCiv(c, dmg, ang, byPlayer) {
  if (c.dead) return;
  c.hp -= dmg; blood(c.x, c.y, ang, 5);
  if (c.hp <= 0) {
    c.dead = true; G.civLost++;
    drawBody(G.dctx, c.x, c.y, ang, '#d9b13b', '#a3842a', '#3b2a1e', 10, true);
    if (G.M.type === 'rescue' || G.M.type === 'carry') endMission(false, 'Hostage killed');
    else { radio(byPlayer ? 'Civilian down. Watch your fire!' : 'Civilian casualty'); if (byPlayer && RUN.mode !== 'campaign') { G.coins -= 50; addCoins(-50); floatText(c.x, c.y, '-50', '#ff6b6b'); } }
  }
}
function breach(d) {
  const P = G.p, cx = d.x * T + T / 2, cy = d.y * T + T / 2;
  d.open = true; d.kicked = true;
  d.side = d.horiz ? (P.y < cy ? 1 : -1) : (P.x < cx ? -1 : 1);
  d.rot = rand(-.5, .5); d.off = rand(16, 24);
  snd('kick', cx, cy); G.shake = 9; noise(cx, cy, 12); buzz(40); dailyEvent('breach'); allyBreach(d);
  for (let i = 0; i < 10; i++) { const a = rand(0, TAU); part({ k: 'd', x: cx, y: cy, vx: Math.cos(a) * rand(40, 160), vy: Math.sin(a) * rand(40, 160), life: rand(.3, .7), max: .7, rot: rand(0, 6) }); }
  smoke(cx, cy, 5, 12);
  let slow = false;
  for (const e of G.enemies) {
    if (e.dead) continue;
    const dd = Math.hypot(e.x - cx, e.y - cy);
    if (dd < 3.4 * T && losXY(cx, cy, e.x, e.y)) { e.stun = Math.max(e.stun, (2.4 - dd / (3.4 * T)) * (e.kind === 'boss' ? .3 : 1)); e.last = { x: P.x, y: P.y }; e.alert = true; if (dd < 1.4 * T) hurtEnemy(e, 30, Math.atan2(e.y - cy, e.x - cx)); }
    if (dd < 7 * T) slow = true;
  }
  if (slow) { G.slowT = 1.7; G.breachFx = 1.7; msg('Breach!', .9); snd('whoosh'); } else radio('Breaching');
}
function explode(x, y, R, dmg, o = {}) {
  const P = G.p, small = R < 1.6 * T;
  for (const a of G.allies) { const da = Math.hypot(a.x - x, a.y - y); if (da < R && !a.dead) allyHurt(a, dmg * (1 - da / R) * .5, Math.atan2(a.y - y, a.x - x)); }
  if (!small) { const r = Math.ceil(R / T); for (let ty = ((y / T) | 0) - r; ty <= ((y / T) | 0) + r; ty++) for (let tx = ((x / T) | 0) - r; tx <= ((x / T) | 0) + r; tx++) { const cx = tx * T + 16, cy = ty * T + 16, dd = Math.hypot(cx - x, cy - y); if (dd > R) continue; if (tile(tx, ty) === 'c') propHit(tx, ty, dmg * (1 - dd / R) * 1.6, Math.atan2(cy - y, cx - x)); }
    for (const c of G.cams) if (c.alive && Math.hypot(c.x - x, c.y - y) < R * .8) { c.alive = false; sparks(c.x, c.y, c.ang, 6, '#cfe3ff'); }
    if (G.fuse && G.fuse.alive && Math.hypot(G.fuse.x - x, G.fuse.y - y) < R * .7) powerOut(false); }
  snd(small ? 'pop' : 'boom', x, y);
  if (!small && Math.hypot(P.x - x, P.y - y) < 10 * T) { buzz(60); const dd = Math.hypot(P.x - x, P.y - y); if (dd < 6 * T && FPV()) { G.blurT = Math.max(G.blurT || 0, .7 - dd / (10 * T)); G.ring = Math.max(G.ring || 0, 1 - dd / (6 * T)); } }
  if (!small) for (let i = 0; i < 8; i++) { const a = i * TAU / 8, L = ray(x, y, Math.cos(a), Math.sin(a), R * .6, blocksBullet); if (L < R * .6) wallMark(x + Math.cos(a) * L, y + Math.sin(a) * L, x + Math.cos(a) * (L - 4), y + Math.sin(a) * (L - 4), rand(.3, 1.1), 1); }
  G.shake = Math.max(G.shake, (small ? 3 : 16) - Math.min(10, Math.hypot(P.x - x, P.y - y) / T));
  part({ k: 'x', x, y, vx: 0, vy: 0, life: .4, max: .4, size: R });
  for (let i = 0; i < (small ? 6 : 26); i++) { const a = rand(0, TAU), s = rand(80, 320) * (small ? .5 : 1); part({ k: 'e', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(.25, .6), max: .6, size: rand(3, 7) * (small ? .6 : 1) }); }
  smoke(x, y, small ? 3 : 14, small ? 10 : 22);
  const d = G.dctx; const g = d.createRadialGradient(x, y, 2, x, y, R * .55); g.addColorStop(0, 'rgba(10,10,10,.7)'); g.addColorStop(1, 'rgba(10,10,10,0)');
  d.fillStyle = g; d.beginPath(); d.arc(x, y, R * .55, 0, TAU); d.fill();
  const hit = (q, fn) => { const dd = Math.hypot(q.x - x, q.y - y); if (dd < R + (q.r || 0) && losXY(x, y, q.x, q.y)) fn(dmg * clamp(1 - dd / R, .15, 1) + dmg * .1, Math.atan2(q.y - y, q.x - x)); };
  if (!o.noE) G.enemies.forEach(e => { if (!e.dead) hit(e, (dm, a) => { if (!small) e.stun = Math.max(e.stun, .5); hurtEnemy(e, dm, a, o.sid, 'boom'); }); });
  G.civs.forEach(c => hit(c, (dm, a) => hurtCiv(c, dm, a, true)));
  if (P.hp > 0 && o.self) hit(P, (dm, a) => hurtPlayer(dm * o.self, a, o.own));
  for (const wi of G.win.values()) if (!wi.broken && Math.hypot(wi.x * T + T / 2 - x, wi.y * T + T / 2 - y) < R * .9) breakGlass(wi, Math.atan2(wi.y * T + T / 2 - y, wi.x * T + T / 2 - x));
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
  else if (n.kind === 'fire') { snd('glass', n.x, n.y); snd('flame', n.x, n.y); G.fires = G.fires || []; G.fires.push({ x: n.x, y: n.y, r: 2.3 * T, t: 7 }); noise(n.x, n.y, 10); }
  else if (n.enemy) explode(n.x, n.y, 3.4 * T, 120, { self: .55, noE: 1, own: n.own });
  else explode(n.x, n.y, 3.8 * T, 170, { self: .6 });
}
/* bullet holes and scorch marks on walls (3D view). (hx,hy) = where it hit, (px,py) = just before */
function wallMark(hx, hy, px, py, h, big) {
  if (!FPV()) return;
  const tx = Math.floor(hx / T), ty = Math.floor(hy / T), ptx = Math.floor(px / T), pty = Math.floor(py / T);
  let x, y, nx = 0, ny = 0;
  if (ptx !== tx) { nx = ptx < tx ? -1 : 1; x = (nx < 0 ? tx : tx + 1) * T; y = hy; }
  else if (pty !== ty) { ny = pty < ty ? -1 : 1; y = (ny < 0 ? ty : ty + 1) * T; x = hx; }
  else return;
  const c = tile(tx, ty), top = c === '#' ? WALL : 1.1;
  if (c === 'D' || c === 'W') return;
  if (h > top - .05) return;
  G.holes.push({ x, y, h, nx, ny, big: big ? 1 : 0, s: big ? rand(.8, 1.3) : rand(.07, .1) });
  if (G.holes.length > 400) G.holes.splice(0, 100);
}
function breakGlass(wi, ang) {
  if (wi.broken) return;
  wi.broken = true; G.glassQ.push(wi.y * G.w + wi.x);
  const cx = wi.x * T + T / 2, cy = wi.y * T + T / 2;
  snd('glass', cx, cy); sparks(cx, cy, ang, 16, '#d8f0ff'); sparks(cx, cy, ang + Math.PI, 6, '#d8f0ff'); noise(cx, cy, 9);
}
function endMission(win, reason) {
  if (G.ended) return;
  G.ended = true; G.won = win; G.reason = reason; G.endT = 2.2; G.slowT = 1.2;
  if (win && RUN.mode === 'campaign') dailyEvent('mission');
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
const EMAG = { flame: 90, rifle: 24, pistol: 12, shotgun: 6, lmg: 60, sniper: 4, drone: 40 };
function enemyFire(e, dt, toP) {
  if (!EMAG[e.wpn] || e.reloadT > 0) return;
  e.fireCd -= dt * (G.suppT > 0 && !e.flank ? 1.35 : 1); if (e.fireCd > 0) return;
  const spr = DIFF.spread[save.diff] + (G.p.moving ? .035 : 0), dmg = DIFF.dmg[save.diff] * e.dmgMul;
  switch (e.wpn) {
    case 'shotgun': for (let i = 0; i < 5; i++) shoot(e, 'e', toP + rand(-spr * 1.8, spr * 1.8), dmg * .5, 1050, 420); e.fireCd = rand(1.0, 1.4); snd('sg', e.x, e.y, .8); break;
    case 'pistol': shoot(e, 'e', toP + rand(-spr, spr), dmg, 1200, 800); e.fireCd = rand(.45, .8); snd('pistol', e.x, e.y, .8); break;
    case 'lmg': if (e.burst <= 0) e.burst = 8; shoot(e, 'e', toP + rand(-spr * 1.3, spr * 1.3), dmg * .9, 1250, 900); e.burst--; e.fireCd = e.burst > 0 ? .08 : rand(1, 1.4); snd('heavyshot', e.x, e.y, .7); break;
    case 'sniper': shoot(e, 'e', toP + rand(-.01, .01), dmg * 4.2, 2400, 1600); e.fireCd = rand(2.4, 3); e.aimT = 0; snd('heavyshot', e.x, e.y); break;
    case 'flame': {
      e.fireCd = .07; e.mf = .05;
      for (let i = 0; i < 3; i++) { const a = e.ang + rand(-.2, .2), v = rand(180, 260); part({ k: 'e', x: e.x + Math.cos(e.ang) * 16, y: e.y + Math.sin(e.ang) * 16, h: 1.25, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(.35, .55), max: .55, size: rand(4, 8) }); }
      const P = e.tgt || G.p, d = dist(e, P);
      if (d < 4.6 * T && Math.abs(angDiff(e.ang, toP)) < .32 && losXY(e.x, e.y, P.x, P.y)) { hurtAny(P, DIFF.dmg[save.diff] * .32 * e.dmgMul, toP, e); if (P === G.p) G.burnFx = .6; }
      if ((e.flSnd = (e.flSnd || 0) - .07) <= 0) { e.flSnd = .25; snd('flame', e.x, e.y); }
      e.ammo = (e.ammo === undefined ? EMAG.flame : e.ammo) - 1;
      if (e.ammo <= 0) { e.ammo = EMAG.flame; e.reloadT = 2.4; say(e, 'Refuelling!'); }
      return;
    }
    case 'drone': if (e.burst <= 0) e.burst = 4; shoot(e, 'e', toP + rand(-spr * 1.3, spr * 1.3), dmg * .55, 1300, 750); e.burst--; e.fireCd = e.burst > 0 ? .09 : rand(.9, 1.4); snd('smg', e.x, e.y, .5); break;
    case 'rifle': if (e.burst <= 0) e.burst = 3; shoot(e, 'e', toP + rand(-spr, spr), dmg, 1200, 850); e.burst--; e.fireCd = e.burst > 0 ? .1 : rand(.7, 1.2); snd('eshot', e.x, e.y); break;
  }
  e.mf = .05;
  e.ammo = (e.ammo === undefined ? EMAG[e.wpn] : e.ammo) - 1;
  if (e.ammo <= 0 && e.kind !== 'boss' && !e.fly) { e.ammo = EMAG[e.wpn]; e.reloadT = e.wpn === 'lmg' ? 3.2 : 2.2; e.burst = 0; say(e, 'Reloading!'); snd('magout', e.x, e.y, .7); }
  else if (e.ammo <= 0) e.ammo = EMAG[e.wpn];
}
/* find a crate or piece of furniture between this enemy and the player to hide behind */
function findCover(e, P) {
  const ex = (e.x / T) | 0, ey = (e.y / T) | 0; let best = null, bd = 7 * T;
  for (let y = ey - 6; y <= ey + 6; y++) for (let x = ex - 6; x <= ex + 6; x++) {
    if (tile(x, y) !== 'c') continue;
    const cx = x * T + T / 2, cy = y * T + T / 2, dx = cx - P.x, dy = cy - P.y;
    const hx = Math.abs(dx) > Math.abs(dy) ? x + Math.sign(dx) : x, hy = Math.abs(dx) > Math.abs(dy) ? y : y + Math.sign(dy);
    if (!passable(hx, hy) || tile(hx, hy) === 'D') continue;
    const px = hx * T + T / 2, py = hy * T + T / 2;
    if (Math.hypot(px - P.x, py - P.y) < 3.5 * T) continue;
    if (G.enemies.some(o => o !== e && !o.dead && o.cover && o.cover.tx === hx && o.cover.ty === hy)) continue;
    const dd = Math.hypot(px - e.x, py - e.y); if (dd < bd) { bd = dd; best = { x: px, y: py, tx: hx, ty: hy, cx, cy, until: G.real + rand(10, 18) }; }
  }
  if (best) { e.cover = best; e.coverT = rand(.8, 1.4); e.crouch = false; if (Math.random() < .4) say(e, 'Taking cover!'); }
}
function trySurrender(e) {
  if (!['grunt', 'heavy', 'sniper', 'hvt', 'flamer'].includes(e.kind)) return;
  if (G.enemies.some(o => o !== e && !o.dead && !o.surr && dist(o, e) < 7 * T)) return;
  if (Math.random() > .6) return;
  e.surr = true; e.stun = 0; e.crouch = true; e.cover = null; e.flank = null; e.arrestT = 0; e.state = 'surr'; e.alert = false; e.path = null;
  say(e, "Don't shoot! I give up!", true); radio('He is giving up. Walk up to him to arrest him  +40');
}
function updEnemy(e, dt) {
  if (e.dead) return;
  e.mark = Math.max(0, e.mark - dt); e.mf = Math.max(0, e.mf - dt); e.flinch = Math.max(0, (e.flinch || 0) - dt);
  if (e.say) { e.say.life -= dt; if (e.say.life <= 0) e.say = null; }
  if (e.reloadT > 0) { e.reloadT -= dt; if (e.reloadT <= 0) snd('magin', e.x, e.y, .6); }
  if (e.burn > 0) { e.burn -= dt; hurtEnemy(e, 16 * dt, 0, undefined, 'burn'); if (Math.random() < .5) part({ k: 'e', x: e.x + rand(-6, 6), y: e.y + rand(-6, 6), vx: rand(-10, 10), vy: rand(-40, -10), life: .4, max: .4, size: 3 }); if (e.dead) return; }
  let P = G.p, d = dist(e, P), toP = Math.atan2(P.y - e.y, P.x - e.x);
  if (e.surr) {
    turnTo(e, toP, dt, 3);
    if (d < 1.7 * T && P.hp > 0) { e.arrestT += dt; if (e.arrestT >= .6) killEnemy(e, Math.atan2(e.y - P.y, e.x - P.x), 'arrest'); } else e.arrestT = Math.max(0, e.arrestT - dt);
    return;
  }
  if (e.stun > 0) {
    if (!e.surRoll) { e.surRoll = 1; trySurrender(e); if (e.surr) return; }
    e.stun -= dt; e.ang += dt * 2.5; e.aimT = 0; e.crouch = false; if (e.stun <= 0) { e.state = 'hunt'; e.path = null; e.seeT = 0; e.surRoll = 0; } return;
  }
  if (e.stagger > 0) { e.stagger -= dt; e.aimT = 0; return; }
  if (RUN.mode === 'defend' && e.state !== 'combat') { e.knowT -= dt; if (e.knowT <= 0) { e.knowT = 2; e.state = 'hunt'; e.alert = true; e.last = { x: P.x + rand(-40, 40), y: P.y + rand(-40, 40) }; e.path = null; } }
  const range = (e.kind === 'sniper' ? 22 * T : 13 * T) * (P.crouch && !e.alert ? .6 : 1);
  const fov = e.alert ? 1.9 : 1.1;
  const dark = G.power === false && !isOutT(e) && !isOutT(P) && !(P.mf > 0);
  let sees = P.hp > 0 && d < range * (dark ? .38 : 1) && (Math.abs(angDiff(e.ang, toP)) < fov || d < (P.crouch && !e.alert ? 1.2 : 2.2) * T || (e.dog && d < (P.crouch ? 2.2 : 4.2) * T)) && eyesXY(e.x, e.y, P.x, P.y);
  if (!sees && G.allies.length && P.hp > 0) {
    if ((e.aT = (e.aT || 0) - dt) <= 0) { e.aT = .35; e.tgtA = null; for (const a of G.allies) { if (a.dead || a.down) continue; const da = dist(e, a); if (da < range * (dark ? .38 : 1) && (Math.abs(angDiff(e.ang, Math.atan2(a.y - e.y, a.x - e.x))) < fov || da < 2.5 * T || e.state === 'combat') && eyesXY(e.x, e.y, a.x, a.y)) { e.tgtA = a; break; } } }
    if (e.tgtA && !e.tgtA.dead && !e.tgtA.down) { P = e.tgtA; d = dist(e, P); toP = Math.atan2(P.y - e.y, P.x - e.x); sees = true; }
  }
  e.tgt = P;
  if (e.runAlarm && !e.dog) {
    const A = G.alarm;
    if (!A || !A.alive || A.on) e.runAlarm = false;
    else { e.crouch = false; if (Math.hypot(A.sx - e.x, A.sy - e.y) < .9 * T) { e.alarmT = (e.alarmT || 0) + dt; turnTo(e, Math.atan2(A.y - e.y, A.x - e.x), dt, 8); if (e.alarmT > .9) { e.runAlarm = false; triggerAlarm(e); } } else goTo(e, A.sx, A.sy, dt, 1.15, true); return; }
  }
  if (sees) {
    if (e.state !== 'combat') { e.state = 'combat'; e.alert = true; e.mark = 1; if (!G.contact) { G.contact = true; radio('Contact!'); } if (Math.random() < .55) say(e, pick(['Contact!', 'There he is!', 'Enemy spotted!', 'Over here!'])); alertNear(e); }
    e.last = { x: P.x, y: P.y }; e.seeT += dt;
    turnTo(e, toP, dt, e.kind === 'boss' ? 3 : 7);
    const react = DIFF.react[save.diff] * (RUN.mode === 'campaign' ? 1 : Math.max(.6, 1 - .03 * (RUN.level - 1)));
    if (e.dog) {
      goTo(e, P.x, P.y, dt, 1, true); e.biteCd = (e.biteCd || 0) - dt;
      if ((e.barkT = (e.barkT || 0) - dt) <= 0) { e.barkT = rand(1.2, 2.4); snd('bark', e.x, e.y, .8); }
      if (d < e.r + P.r + 8 && e.biteCd <= 0) { e.biteCd = .75; hurtAny(P, DIFF.dmg[save.diff] * 1.3 * e.dmgMul, toP, e); snd('bite', P.x, P.y); G.shake = Math.max(G.shake, 5); }
      return;
    }
    if (e.kind === 'flamer') {
      if (d > 3.8 * T) { goTo(e, P.x, P.y, dt, 1, false); return; }
      if (d < 1.6 * T) { const a = toP + Math.PI; move(e, Math.cos(a) * e.spd * .5 * dt, Math.sin(a) * e.spd * .5 * dt); }
      if (e.seeT > .35 && Math.abs(angDiff(e.ang, toP)) < .4) enemyFire(e, dt, toP);
      return;
    }
    if (e.kind === 'rusher') {
      goTo(e, P.x, P.y, dt, 1, true);
      if (d < 1.3 * T) { e.dead = true; explode(e.x, e.y, 2.6 * T, 120, { self: 1, own: e }); allClearCheck(); }
      return;
    }
    /* grenades: one in the air at a time, not on Recruit in the campaign */
    e.nadeCd = (e.nadeCd === undefined ? rand(5, 12) : e.nadeCd) - dt;
    if ((e.kind === 'grunt' || e.kind === 'heavy') && e.nadeCd <= 0 && G.eNadeT <= 0 && d > 3.5 * T && d < 9 * T && e.seeT > 1.2 && (RUN.mode === 'campaign' ? save.diff > 0 : RUN.level >= 2)) {
      e.nadeCd = rand(12, 22); G.eNadeT = 7;
      const v = Math.min(430, d * 1.62), a = toP + rand(-.1, .1);
      G.nades.push({ kind: 'frag', enemy: 1, own: e, x: e.x + Math.cos(a) * 14, y: e.y + Math.sin(a) * 14, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 2.1, rot: 0 });
      snd('throw', e.x, e.y); say(e, 'Grenade!', true);
    }
    const canCover = e.kind === 'grunt' || e.kind === 'heavy' || e.kind === 'sniper';
    let firing = true;
    if (e.kind === 'hvt' && d < 9 * T) {
      if (!e.flee || Math.hypot(e.flee.x - e.x, e.flee.y - e.y) < T) {
        for (let i = 0; i < 30; i++) { const tx = (rand(1, G.w - 1)) | 0, ty = (rand(1, G.h - 1)) | 0; if (passable(tx, ty) && Math.hypot(tx * T - P.x, ty * T - P.y) > 12 * T) { e.flee = { x: tx * T + T / 2, y: ty * T + T / 2 }; break; } }
      }
      if (e.flee) goTo(e, e.flee.x, e.flee.y, dt, 1, false);
    } else if (e.flank) {
      e.crouch = false;
      if (goTo(e, e.flank.x, e.flank.y, dt, 1.15, false) || G.real > e.flank.until || d < 2.5 * T) e.flank = null;
    } else if (e.cover) {
      const c = e.cover, at = Math.hypot(c.x - e.x, c.y - e.y) < 7;
      const flanked = Math.abs(angDiff(Math.atan2(c.cy - c.y, c.cx - c.x), toP)) > 1.15;
      if (d < 2.6 * T || flanked || G.real > c.until) { e.cover = null; e.crouch = false; e.coverCd = rand(2, 4); }
      else if (!at) { goTo(e, c.x, c.y, dt, 1.05, false); e.crouch = false; firing = false; }
      else {
        e.coverT -= dt;
        if (e.reloadT > 0) e.crouch = true;
        else if (e.coverT <= 0) { e.crouch = !e.crouch; e.coverT = e.crouch ? rand(1.1, 1.8) : rand(1.4, 2.3); }
        if (e.crouch) firing = false;
      }
    } else if (e.kind === 'sniper') {
      if (d < 5 * T) { const a = toP + Math.PI; move(e, Math.cos(a) * e.spd * .7 * dt, Math.sin(a) * e.spd * .7 * dt); }
      else if (canCover && (e.coverCd = (e.coverCd || 0) - dt) <= 0) { e.coverCd = rand(3, 5); findCover(e, P); }
    } else if (canCover && d > 3.5 * T && (e.coverCd = (e.coverCd === undefined ? rand(.3, 1.5) : e.coverCd) - dt) <= 0 && (e.coverCd = rand(2.5, 4.5)) && (findCover(e, P), e.cover)) {
      firing = false;
    } else if (((e.kind === 'heavy' || e.kind === 'shield') && d > 3 * T) || (e.kind === 'boss' && d > 5 * T) || d > 7 * T) goTo(e, P.x, P.y, dt, .9, false);
    else {
      e.strafeT -= dt; if (e.strafeT <= 0) { e.strafe = rand(-1, 1); e.strafeT = rand(.6, 1.6); }
      const a = toP + 1.57; move(e, Math.cos(a) * e.strafe * e.spd * .5 * dt, Math.sin(a) * e.strafe * e.spd * .5 * dt);
    }
    if (!firing) { e.aimT = Math.max(0, e.aimT - dt); return; }
    if (e.kind === 'sniper') { e.aimT += dt; if (e.aimT > 1.4 && e.seeT > react) enemyFire(e, dt, toP); }
    else if (e.seeT > react && Math.abs(angDiff(e.ang, toP)) < .35) enemyFire(e, dt, toP);
    return;
  }
  e.aimT = Math.max(0, e.aimT - dt);
  e.seeT = Math.max(0, e.seeT - dt * .5);
  if (e.state === 'combat') { e.state = 'hunt'; e.path = null; e.cover = null; e.crouch = false; e.flank = null; }
  if ((e.state === 'idle' || e.state === 'search') && (e.bodyT = (e.bodyT || 0) - dt) <= 0) {
    e.bodyT = .5;
    for (const o of G.enemies) if (o.dead && !o.found && !o.arrested && !o.fly && dist(o, e) < 9 * T && Math.abs(angDiff(e.ang, Math.atan2(o.y - e.y, o.x - e.x))) < 1.3 && losXY(e.x, e.y, o.x, o.y)) {
      o.found = true; e.state = 'hunt'; e.alert = true; e.last = { x: o.x, y: o.y }; e.path = null; e.mark = 1.5;
      say(e, 'Found a body!', true); radio('They found a body. Stay quiet');
      for (const q of G.enemies) if (q !== e && !q.dead && q.state !== 'combat' && q.stun <= 0 && !q.surr && dist(q, e) < 9 * T) { q.state = 'investigate'; q.alert = true; q.inv = { x: o.x + rand(-30, 30), y: o.y + rand(-30, 30) }; q.path = null; q.mark = 1.2; }
      break;
    }
  }
  if (e.state === 'hunt' || e.state === 'investigate') {
    const tg = e.state === 'hunt' ? e.last : e.inv;
    if (!tg || goTo(e, tg.x, tg.y, dt, e.kind === 'rusher' ? 1 : e.state === 'hunt' ? 1 : .75)) { e.state = 'search'; e.timer = rand(3, 5); }
  } else if (e.state === 'search') {
    e.timer -= dt; e.ang += dt * 1.8 * Math.sin(G.time * 1.3 + e.home.x);
    if (e.timer <= 0) { e.state = 'idle'; e.timer = rand(1, 3); }
  } else {
    if (e.patrol && !e.ppath) {
      const wp = e.patrol[e.pi % e.patrol.length];
      if (e.wait > 0) { e.wait -= dt; e.ang += Math.sin(G.time * 1.1 + e.home.x) * dt * .9; }
      else if (goTo(e, wp.x, wp.y, dt, .42)) { e.pi++; e.wait = rand(1.2, 3); }
    }
    else if (e.ppath) { if (goTo(e, e.pt.x, e.pt.y, dt, .45)) { e.ppath = false; e.timer = rand(1.5, 4); } }
    else {
      e.timer -= dt; e.ang += Math.sin(G.time * .7 + e.home.x) * dt * .5;
      if (e.timer <= 0 && e.kind !== 'hvt' && e.kind !== 'sniper') {
        const tx = e.home.x + ((rand(-4, 5)) | 0), ty = e.home.y + ((rand(-4, 5)) | 0);
        if (passable(tx, ty) && tile(tx, ty) !== 'D') { e.pt = { x: tx * T + T / 2, y: ty * T + T / 2 }; e.ppath = true; e.path = null; } else e.timer = .5;
      }
    }
  }
}
/* teamwork: one enemy flanks while the others lay down covering fire */
function teamwork(dt) {
  G.suppT = Math.max(0, (G.suppT || 0) - dt); G.eNadeT -= dt;
  if ((G.flankT -= dt) > 0) return;
  G.flankT = rand(6, 10);
  const P = G.p, fighters = G.enemies.filter(e => !e.dead && !e.surr && e.state === 'combat' && e.stun <= 0 && (e.kind === 'grunt' || e.kind === 'heavy') && !e.flank);
  if (fighters.length < 2) return;
  fighters.sort((a, b) => dist(a, P) - dist(b, P));
  const e = fighters[1 + ((Math.random() * (fighters.length - 1)) | 0)], a = Math.atan2(P.y - e.y, P.x - e.x), side = Math.random() < .5 ? 1 : -1;
  for (let k = 0; k < 8; k++) {
    const r = 3.5 + k * .4, x = P.x + Math.cos(a + side * 1.57) * r * T + Math.cos(a) * T, y = P.y + Math.sin(a + side * 1.57) * r * T + Math.sin(a) * T, tx = (x / T) | 0, ty = (y / T) | 0;
    if (passable(tx, ty) && tile(tx, ty) !== 'D' && findPath((e.x / T) | 0, (e.y / T) | 0, tx, ty)) {
      e.flank = { x: tx * T + T / 2, y: ty * T + T / 2, until: G.real + 7 }; e.cover = null; e.crouch = false;
      say(e, pick(['Flanking!', 'Moving up!', 'Going around!']), true); G.suppT = 5;
      const c = fighters.find(o => o !== e); if (c) setTimeout(() => { if (G && !c.dead) say(c, 'Covering fire!', true); }, 700);
      return;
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
  G.time += dt; if (G.medalT > 0) G.medalT -= rdt;
  if ((G.verbT = (G.verbT || 0) - dt) <= 0) { G.verbT = .4; G.verbK = roomVerb(); }
  rpRecord(dt);
  if (G.ended) { G.endT -= rdt; if (G.endT <= 0 && running) { running = false; showResults(); return; } }
  for (const k of ['dd', 'inf', 'spd']) G.pw[k] = Math.max(0, G.pw[k] - dt);
  G.uavT = Math.max(0, G.uavT - dt);
  if (G.cams) camUpdate(dt);
  for (const a of G.allies) allyUpdate(a, dt);
  if (G.boss && G.boss.warlord && !G.boss.dead) warlordUpdate(G.boss, dt);
  if (G.M.type === 'hold') holdUpdate(dt);
  if (G.burnFx > 0) G.burnFx -= dt;
  G.chainT -= dt; if (G.chainT <= 0 && G.chain) { G.chain = 0; G.mult = 1; }

  if (P.hp > 0 && !(G.ended && G.won)) {
    let mx = inp.mx + pad.mx, my = inp.my + pad.my;
    const k = inp.keys; if (k.KeyW || k.ArrowUp) my -= 1; if (k.KeyS || k.ArrowDown) my += 1; if (k.KeyA || k.ArrowLeft) mx -= 1; if (k.KeyD || k.ArrowRight) mx += 1;
    const ml = Math.hypot(mx, my); if (ml > 1) { mx /= ml; my /= ml; }
    const st = curW().st;
    const defusing = G.bomb && inp.interact && Math.hypot(G.bomb.x - P.x, G.bomb.y - P.y) < 1.5 * T;
    const fire = FPV() ? fpvControl(P, st, defusing, dt, rdt) : tdControl(P, mx, my, st, defusing, dt, rdt);
    P.cd -= dt; P.mf = Math.max(0, P.mf - dt); P.knifeCd -= dt; P.knifeT = Math.max(0, P.knifeT - dt);
    if (P.reloadT > 0) { P.reloadT -= dt; if (!P.magIn && P.reloadT < curW().st.reload * .38) { P.magIn = 1; snd('magin'); } if (P.reloadT <= 0) { const w = curW(), take = Math.min(w.st.mag - w.mag, w.res); w.mag += take; w.res -= take; P.reloadT = 0; snd('rack'); } }
    if (P.burstLeft > 0) { P.burstT -= dt; if (P.burstT <= 0) { if (curW().mag > 0 || G.pw.inf > 0) fireOne(); P.burstLeft--; P.burstT = st.bd; if (P.burstLeft <= 0) { P.cd = st.rate; if (curW().mag <= 0) startReload(); } } }
    else if (fire && !defusing) { const lx = -Math.sin(P.ang) * (P.lean || 0) * 15, ly = Math.cos(P.ang) * (P.lean || 0) * 15; P.x += lx; P.y += ly; pTrigger(); P.x -= lx; P.y -= ly; }
    G.near = null;
    let bestD = 1.45 * T;
    for (const d of G.doors.values()) { if (d.open) continue; const dd = Math.hypot(d.x * T + T / 2 - P.x, d.y * T + T / 2 - P.y); if (dd < bestD) { bestD = dd; G.near = d; } }
    if (inp.interactPress && G.M.type === 'carry' && (G.carry || G.civs.some(c => !c.dead && Math.hypot(c.x - P.x, c.y - P.y) < 1.4 * T)) && carryToggle()) {}
    else if (inp.interactPress && G.near) breach(G.near);
    else if (inp.interactPress && G.fuse && G.fuse.alive && Math.hypot(G.fuse.sx - P.x, G.fuse.sy - P.y) < 1.3 * T) powerOut(true);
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
    const onZ = tile((P.x / T) | 0, (P.y / T) | 0) === 'z';
    if (onZ && G.M.type === 'convoy' && G.trucks.length && G.trucks.every(t => t.dead)) endMission(true, 'Convoy destroyed');
    if (onZ && G.M.type === 'carry' && G.carry) endMission(true, 'Hostage extracted');
    if (onZ && G.M.type === 'hold' && G.holdDone) endMission(true, 'Extracted by helicopter');
    if (G.carry) { G.carry.x = P.x - Math.cos(P.ang) * 6; G.carry.y = P.y - Math.sin(P.ang) * 6; }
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
      const e = mkEnemyW(kind, s[0] * T + T / 2, s[1] * T + T / 2, RUN.level);
      e.state = 'hunt'; e.alert = true; e.last = { x: P.x, y: P.y };
      G.enemies.push(e); if (kind === 'boss') { G.boss = e; radio(e.warlord ? 'The Warlord is here. Bring him down!' : 'Boss on the field!'); }
      else if (G.bountyPend && G.spawnQ.length < 4) { G.bountyPend = false; markBounty(e); }
      G.spawnT = rand(.5, 1.1);
    }
  }
  if (G.tut) tutUpdate(P);
  else {
    teamwork(dt);
    let steps = 0;
    for (const e of G.enemies) {
      const ox = e.x, oy = e.y; updEnemy(e, dt);
      if (e.dead) continue;
      e.stepD = (e.stepD || 0) + Math.hypot(e.x - ox, e.y - oy);
      if (e.stepD > (e.spd > 120 ? 40 : 30)) { e.stepD = 0; if (steps < 2 && dist(e, P) < 15 * T) { steps++; snd(e.fly ? 'hum' : 'step', e.x, e.y, losXY(e.x, e.y, P.x, P.y) ? 1.1 : .7); } }
    }
  }
  if (G.enemies.length > 60) G.enemies = G.enemies.filter(e => !e.dead);
  const bodies = [P, ...G.enemies.filter(e => !e.dead), ...G.civs.filter(c => !c.dead && !c.carried), ...G.allies.filter(a => !a.dead)];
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
  for (const s of G.smokes) { s.t -= dt; if (s.t > 0 && Math.random() < dt * 24) part({ k: 'm', x: s.x + rand(-s.r * .6, s.r * .6), y: s.y + rand(-s.r * .6, s.r * .6), vx: rand(-10, 10), vy: rand(-10, 10), life: 2.4, max: 2.4, size: rand(30, 52), smoke: 1 }); }
  G.smokes = G.smokes.filter(s => s.t > -3);
  if (G.fires && G.fires.length) {
    for (const f of G.fires) {
      f.t -= dt; const k = clamp(f.t / 1.5, 0, 1), rr = f.r * (f.t > 6.5 ? (7 - f.t) * 2 : 1);
      for (let i = 0; i < 5 * k; i++) if (Math.random() < dt * 28) { const a = rand(0, TAU), d = Math.sqrt(Math.random()) * rr, px = f.x + Math.cos(a) * d, py = f.y + Math.sin(a) * d; if (passable((px / T) | 0, (py / T) | 0)) part({ k: 'e', x: px, y: py, h: .05, vx: rand(-8, 8), vy: rand(-8, 8), life: rand(.35, .8), max: .8 }); }
      if (Math.random() < dt * 4 * k) part({ k: 'm', x: f.x + rand(-rr, rr) * .6, y: f.y + rand(-rr, rr) * .6, vx: rand(-8, 8), vy: rand(-8, 8), life: 2, max: 2, size: 14 });
      if ((f.sndT = (f.sndT || 0) - dt) <= 0 && f.t > 0) { f.sndT = .45; snd('flame', f.x, f.y, .55); }
      if (f.t <= 0) continue;
      for (const e of G.enemies) { if (e.dead || e.fly) continue; const d = Math.hypot(e.x - f.x, e.y - f.y); if (d < rr) { e.burn = Math.max(e.burn || 0, 1.6); if (e.state !== 'combat' || Math.random() < dt) { const a = Math.atan2(e.y - f.y, e.x - f.x); move(e, Math.cos(a) * e.spd * dt, Math.sin(a) * e.spd * dt); } } }
      const P = G.p; if (P.hp > 0 && Math.hypot(P.x - f.x, P.y - f.y) < rr * .9) { hurtPlayer(22 * dt, Math.atan2(f.y - P.y, f.x - P.x), 'burn'); G.burnFx = Math.max(G.burnFx || 0, .5); }
      for (const a of G.allies) if (!a.dead && !a.down && Math.hypot(a.x - f.x, a.y - f.y) < rr * .9) allyHurt(a, 10 * dt, 0);
    }
    G.fires = G.fires.filter(f => f.t > -1);
  }

  for (const b of G.bullets) {
    const sp = Math.hypot(b.vx, b.vy) * dt, steps = Math.max(1, Math.ceil(sp / 7)), sx = b.vx * dt / steps, sy = b.vy * dt / steps, ang = Math.atan2(b.vy, b.vx);
    b.px = b.x; b.py = b.y;
    for (let i = 0; i < steps && !b.dead; i++) {
      b.x += sx; b.y += sy;
      if (b.tp !== undefined && !b.proj) { const h = bHt(b); if (h < .02 || h > WALL - .03) { b.dead = true;
        if (h < .02) { G.dctx.fillStyle = 'rgba(15,15,15,.55)'; G.dctx.fillRect(b.x - 1.5, b.y - 1.5, 3, 3); G.dd = 1; }
        for (let k = 0; k < 3; k++) part({ k: 'u', x: b.x, y: b.y, h: clamp(h, .05, WALL - .1), vx: rand(-40, 40), vy: rand(-40, 40), life: .5, max: .5 });
        sparks(b.x, b.y, ang + Math.PI, 2, '#ffe7a8'); if (b.xp) explode(b.x, b.y, 1.1 * T, 22, { sid: b.sid }); break; } }
      const tx = Math.floor(b.x / T), ty = Math.floor(b.y / T), tc = tile(tx, ty);
      if (tc === 'W') { const wi = G.win.get(ty * G.w + tx); if (wi && !wi.broken) breakGlass(wi, ang); }
      if (blocksBullet(tx, ty) && (ty * G.w + tx) !== b.passK && !(b.ap && tc === 'D') && !(tc === 'c' && (overCover(b, tx, ty) || (b.tp !== undefined && bHt(b) > coverH(tx, ty))))) {
        const hx = b.x - sx, hy = b.y - sy;
        if (tc === 'c' && !b.proj) propHit(tx, ty, b.dmg * (b.team === 'p' ? 1 : .4), ang);
        if (tc === '#' && !b.proj && b.team === 'p' && wallThing(tx, ty, hx, hy)) { b.dead = true; break; }
        /* wallbang: snipers, LMGs, AP rounds and piercing guns go through one thin wall at half damage */
        if (tc === '#' && b.pen > 0 && !b.proj && tx > 0 && ty > 0 && tx < G.w - 1 && ty < G.h - 1) {
          const nx = Math.floor((b.x + Math.cos(ang) * T * .9) / T), ny = Math.floor((b.y + Math.sin(ang) * T * .9) / T);
          if ((nx !== tx || ny !== ty) && !solidMove(nx, ny)) { b.pen--; b.passK = ty * G.w + tx; b.dmg *= .5; b.wb = true; wallMark(b.x, b.y, hx, hy, 1.42 + rand(-.2, .15)); sparks(hx, hy, ang + Math.PI, 3, '#ffe7a8'); continue; }
        }
        b.dead = true;
        if (b.proj === 'gren') explode(hx, hy, 2.4 * T, 130, { self: .5, sid: b.sid });
        else if (b.proj === 'bolt') { G.picks.push({ kind: 'b', x: hx, y: hy, taken: false }); sparks(hx, hy, ang + Math.PI, 3, '#d8a060'); }
        else {
          const hh = b.tp !== undefined ? clamp(bHt(b, hx, hy), tc === 'c' ? .1 : .05, tc === 'c' ? 1.05 : WALL - .05) : tc === 'c' ? rand(.5, 1.05) : b.team === 'p' ? 1.42 + rand(-.22, .16) : 1.36 + rand(-.3, .2);
          sparks(hx, hy, ang + Math.PI, 4, tc === '#' ? '#ffe7a8' : '#d8a060'); G.dctx.fillStyle = 'rgba(15,15,15,.6)'; G.dctx.fillRect(hx - 1.5, hy - 1.5, 3, 3);
          if (b.team === 'p' || Math.random() < .5) { wallMark(b.x, b.y, hx, hy, hh); for (let k = 0; k < 2; k++) part({ k: 'u', x: hx, y: hy, h: hh, vx: Math.cos(ang + Math.PI + rand(-.8, .8)) * rand(20, 60), vy: Math.sin(ang + Math.PI + rand(-.8, .8)) * rand(20, 60), life: rand(.5, .9), max: .9, size: rand(3, 6) }); }
          if (b.xp) explode(hx, hy, 1.1 * T, 22, { sid: b.sid });
        }
        break;
      }
      if (b.team === 'p' || b.team === 'a') {
        for (const e of G.enemies) {
          if (e.dead || Math.hypot(e.x - b.x, e.y - b.y) >= e.r + 2) continue;
          if (b.hitSet && b.hitSet.has(e)) continue;
          if (b.tp !== undefined && !b.proj) { const h = bHt(b), [lo, , top] = tBand(e); if (h < lo - .05 || h > top + .06) continue; }
          if (e.kind === 'flamer' && !b.proj && Math.abs(angDiff(e.ang, ang)) < .85 && Math.random() < .3) { b.dead = true; msg('Tank hit!', .8); e.tankHit = true; hurtEnemy(e, 9999, ang, b.sid, 'gun', b); explode(e.x, e.y, 2.3 * T, 110, { self: 1, sid: b.sid }); break; }
          if (e.kind === 'shield' && e.stun <= 0 && !b.ap && !b.proj && Math.abs(angDiff(e.ang, ang + Math.PI)) < 1.0) { b.dead = true; sparks(b.x, b.y, ang + Math.PI, 5, '#cfe3ff'); snd('ting', b.x, b.y, .6); break; }
          if (b.proj === 'gren') { b.dead = true; explode(b.x, b.y, 2.4 * T, 130, { self: .5, sid: b.sid }); break; }
          { // headshot = shot lined up with the centre of the target; otherwise a small chance of a critical hit
            const sp = Math.hypot(b.vx, b.vy) || 1, perp = Math.abs((e.x - b.x) * b.vy / sp - (e.y - b.y) * b.vx / sp);
            let dm = b.dmg; b.tag = null;
            if (!b.proj && !e.fly && (b.tp !== undefined ? (bHt(b) >= tBand(e)[1] && perp < e.r * .6) : perp < e.r * .36)) { dm *= b.pel ? 1.4 : e.kind === 'boss' ? 1.5 : 2; b.tag = 'head'; }
            else if (!b.proj && Math.random() < b.critC) { dm *= 1.5; b.tag = 'crit'; }
            hurtEnemy(e, dm, ang, b.team === 'p' ? b.sid : undefined, b.team === 'p' ? 'gun' : 'ally', b);
          }
          if (b.xp) explode(b.x, b.y, 1.1 * T, 22, { sid: b.sid });
          if (b.proj === 'bolt') G.picks.push({ kind: 'b', x: e.x, y: e.y, taken: false });
          if (b.pierce > 0) { b.pierce--; (b.hitSet = b.hitSet || new Set()).add(e); } else b.dead = true;
          break;
        }
      } else if (P.hp > 0 && Math.hypot(P.x - b.x, P.y - b.y) < P.r + 1) { hurtPlayer(b.dmg, ang, b.own); b.dead = true; }
      else for (const a of G.allies) if (!a.dead && !a.down && Math.hypot(a.x - b.x, a.y - b.y) < a.r + 1) { allyHurt(a, b.dmg, ang); b.dead = true; break; }
      if (!b.dead && b.team !== 'a') for (const c of G.civs) if (!c.dead && !c.carried && Math.hypot(c.x - b.x, c.y - b.y) < c.r + 1) { if (b.proj === 'gren') explode(b.x, b.y, 2.4 * T, 130, { self: .5 }); else hurtCiv(c, b.dmg, ang, b.team === 'p'); b.dead = true; break; }
    }
    b.life -= dt;
    if (b.life <= 0 && !b.dead) { b.dead = true; if (b.proj === 'gren') explode(b.x, b.y, 2.4 * T, 130, { self: .5, sid: b.sid }); }
  }
  G.bullets = G.bullets.filter(b => !b.dead);

  for (const n of G.nades) {
    const nx = n.x + n.vx * dt; if (nadeBlk(Math.floor(nx / T), Math.floor(n.y / T))) { n.vx *= -.45; if (Math.abs(n.vx) > 40) snd('bounce', n.x, n.y, .6); } else n.x = nx;
    const ny = n.y + n.vy * dt; if (nadeBlk(Math.floor(n.x / T), Math.floor(ny / T))) { n.vy *= -.45; if (Math.abs(n.vy) > 40) snd('bounce', n.x, n.y, .6); } else n.y = ny;
    const f = Math.pow(.2, dt); n.vx *= f; n.vy *= f; n.rot += Math.hypot(n.vx, n.vy) * dt * .05;
    n.t -= dt; if (n.t <= 0) { n.dead = true; detonate(n); }
  }
  G.nades = G.nades.filter(n => !n.dead);
  for (const p of G.parts) { p.x += p.vx * dt; p.y += p.vy * dt; if (p.k !== 't') { const f = Math.pow(p.k === 'm' ? .5 : .02, dt); p.vx *= f; p.vy *= f; } p.life -= dt; if (p.rot !== undefined) p.rot += dt * 10 * (p.life / p.max); }
  G.parts = G.parts.filter(p => p.life > 0);
  for (const d of G.doors.values()) if (d.open && d.swing < 1) d.swing = Math.min(1, d.swing + dt * 5);

  if (RUN.mode !== 'campaign' && !G.cleared && !G.ended && !(RUN.mode === 'defend' && G.spawnQ.length) && !G.enemies.some(e => !e.dead)) levelCleared();
  if (G.boss && G.boss.dead) G.boss = G.enemies.find(e => e.kind === 'boss' && !e.dead) || null;

  const look = (inp.aiming || inp.mouse.on) ? 70 : 30, kc = P.hp <= 0 && G.killer && G.endT < 3.4 ? G.killer : null;
  const tx = kc ? (kc.x + P.x) / 2 : P.x + Math.cos(P.ang) * look - Math.cos(P.ang) * G.kick * 2, ty = kc ? (kc.y + P.y) / 2 : P.y + Math.sin(P.ang) * look - Math.sin(P.ang) * G.kick * 2;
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
function drawDrone(e) {
  ctx.save(); ctx.translate(e.x, e.y); ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(7, 11, 12, 9, 0, 0, TAU); ctx.fill();
  ctx.rotate(e.ang); ctx.strokeStyle = '#2b2f34'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-9, -9); ctx.lineTo(9, 9); ctx.moveTo(-9, 9); ctx.lineTo(9, -9); ctx.stroke();
  ctx.fillStyle = '#4a5057'; ctx.fillRect(-5, -5, 10, 10);
  ctx.fillStyle = 'rgba(170,170,170,.35)'; for (const [a, b] of [[9, 9], [9, -9], [-9, 9], [-9, -9]]) { ctx.beginPath(); ctx.arc(a, b, 6, 0, TAU); ctx.fill(); }
  ctx.fillStyle = (G.real * 3) % 1 < .5 ? '#ff2020' : '#550000'; ctx.fillRect(4, -1.5, 3, 3);
  ctx.restore();
}
function drawDog(e) {
  const c = ctx; c.save(); c.translate(e.x, e.y); c.rotate(e.ang);
  const s = Math.sin(G.real * 18) * (e.state === 'combat' ? 3 : 0);
  c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(1, 2, 13, 6, 0, 0, TAU); c.fill();
  c.strokeStyle = '#2a1d12'; c.lineWidth = 3; c.beginPath(); c.moveTo(-10, 0); c.lineTo(-16, Math.sin(G.real * 9) * 3); c.stroke();
  c.fillStyle = e.col; c.beginPath(); c.ellipse(0, 0, 11, 5.5, 0, 0, TAU); c.fill();
  c.fillStyle = '#2a1d12'; c.fillRect(-7 + s, -7, 3, 3); c.fillRect(-7 - s, 4, 3, 3); c.fillRect(5 - s, -7, 3, 3); c.fillRect(5 + s, 4, 3, 3);
  c.fillStyle = e.col; c.beginPath(); c.arc(11, 0, 4.5, 0, TAU); c.fill(); c.fillStyle = '#2a1d12'; c.fillRect(14, -2, 4, 4);
  c.restore();
}
function drawEnemy(e) {
  if (e.dog) { drawDog(e); return; }
  if (e.fly) drawDrone(e); else drawBody(ctx, e.x, e.y, e.ang, e.col, e.vest, e.head, e.r, false, e.gun);
  ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.ang);
  if (e.kind === 'shield') { ctx.fillStyle = e.stun > 0 ? 'rgba(120,140,160,.5)' : '#5d7088'; ctx.fillRect(12, -14, 5, 28); ctx.fillStyle = '#9fc3e6'; ctx.fillRect(13, -4, 3, 8); }
  if (e.kind === 'flamer') { ctx.fillStyle = '#b8461e'; ctx.fillRect(-12, -7, 6, 6); ctx.fillRect(-12, 1, 6, 6); }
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
  if (e.bounty) { ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 7 + Math.sin(G.real * 5) * 1.5, 0, TAU); ctx.stroke(); }
  if (e.surr) { ctx.strokeStyle = '#9fe0b4'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 6, 0, TAU * Math.min(1, (e.arrestT || 0) / .6 + .001)); ctx.stroke(); }
  if (e.crouch && !e.surr) { ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.arc(e.x, e.y, e.r * .9, 0, TAU); ctx.fill(); }
}
function render() {
  const P = G.p, wt = worldT();
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#0a0c0f'; ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.setTransform(...wt);
  ctx.drawImage(G.mapImg, 0, 0); ctx.drawImage(G.decal, 0, 0);
  for (const wi of G.win.values()) if (wi.broken) { ctx.fillStyle = '#16191c'; if (wi.horiz) ctx.fillRect(wi.x * T, wi.y * T + T / 2 - 3, T, 6); else ctx.fillRect(wi.x * T + T / 2 - 3, wi.y * T, 6, T); }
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
  for (const a of G.allies) { if (a.dead) continue; ctx.strokeStyle = a.down ? '#ff9a3a' : '#46c37b'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(a.x, a.y, a.r + 5, 0, TAU); ctx.stroke(); drawBody(ctx, a.x, a.y, a.ang, a.col, a.vest, a.head, a.r, a.down, a.gun); }
  for (const t of G.trucks) { ctx.save(); ctx.fillStyle = t.dead ? '#1a1a1a' : '#4a5a32'; ctx.fillRect(t.tx * T + 2, t.ty * T + 3, 4 * T - 4, 2 * T - 6); ctx.fillStyle = t.dead ? '#222' : '#3a4626'; ctx.fillRect(t.tx * T + 3 * T, t.ty * T + 5, T - 4, 2 * T - 10); ctx.restore(); }
  /* cameras (with their view cone), fuse box and alarm panel */
  for (const c of G.cams) {
    if (c.alive) { const g = ctx.createRadialGradient(c.x, c.y, 4, c.x, c.y, 9 * T); g.addColorStop(0, c.seeT > 0 ? 'rgba(255,60,60,.28)' : 'rgba(255,220,120,.16)'); g.addColorStop(1, 'rgba(255,220,120,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.arc(c.x, c.y, 9 * T, c.a - .42, c.a + .42); ctx.closePath(); ctx.fill(); }
    ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.a); ctx.fillStyle = c.alive ? '#d8dadc' : '#555'; ctx.fillRect(-2, -4, 12, 8); ctx.fillStyle = c.alive ? '#ff3030' : '#300'; ctx.fillRect(8, -2, 3, 4); ctx.restore();
  }
  for (const [o, col] of [[G.fuse, '#8a929c'], [G.alarm, '#c0302a']]) if (o) { ctx.fillStyle = o.alive ? col : '#333'; ctx.fillRect(o.x - 5, o.y - 5, 10, 10); if (o === G.fuse && o.alive) { ctx.fillStyle = '#e8c02a'; ctx.fillRect(o.x - 3, o.y - 1, 6, 2); } if (o === G.alarm && o.on) { ctx.fillStyle = (G.real * 4) % 1 < .5 ? '#ff3030' : '#601010'; ctx.beginPath(); ctx.arc(o.x, o.y, 4, 0, TAU); ctx.fill(); } }
  if (P.hp > 0) {
    const st = curW().st;
    drawBody(ctx, P.x, P.y, P.ang, opGet('camo')[2][0], '#22333d', opGet('helmet')[2], 11, false, st.gun, st.skin);
    if (WEAPONS[curW().id].shield) { ctx.save(); ctx.translate(P.x, P.y); ctx.rotate(P.ang); ctx.fillStyle = '#3d4e62'; ctx.fillRect(12, -15, 5, 30); ctx.fillStyle = '#9fc3e6'; ctx.fillRect(13, -5, 3, 10); ctx.restore(); }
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
    else if (p.k === 'r') { ctx.fillStyle = `rgba(150,12,15,${a * .3})`; ctx.beginPath(); ctx.arc(p.x, p.y, 6 * (1.6 - a * .6), 0, TAU); ctx.fill(); }
    else if (p.k === 'u') { ctx.fillStyle = `rgba(170,165,155,${a * .5})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1.5 - a * .5), 0, TAU); ctx.fill(); }
    else if (p.k === 'e') { ctx.fillStyle = `rgba(255,${(140 + 100 * a) | 0},60,${a})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.size * a, 0, TAU); ctx.fill(); }
    else if (p.k === 'x') { const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size); g.addColorStop(0, `rgba(255,240,180,${a})`); g.addColorStop(.4, `rgba(255,140,40,${a * .8})`); g.addColorStop(1, 'rgba(255,80,20,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.fill(); }
    else if (p.k === 'f') { const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.fill(); }
  }

  const N = 300, R = 18 * T; G.vis.length = 0;
  for (let i = 0; i < N; i++) { const a = i / N * TAU, dx = Math.cos(a), dy = Math.sin(a), d = Math.min(R, ray(P.x, P.y, dx, dy, R, blocksSight) + 9); G.vis.push(P.x + dx * d, P.y + dy * d); }
  fctx.setTransform(1, 0, 0, 1, 0, 0); fctx.globalCompositeOperation = 'source-over'; fctx.clearRect(0, 0, fog.width, fog.height);
  fctx.fillStyle = G.wx === 'night' ? (G.nv ? 'rgba(1,9,3,.8)' : 'rgba(2,3,7,.93)') : 'rgba(5,7,10,.86)'; fctx.fillRect(0, 0, fog.width, fog.height);
  fctx.globalCompositeOperation = 'destination-out'; fctx.setTransform(...wt);
  fctx.beginPath(); fctx.moveTo(G.vis[0], G.vis[1]); for (let i = 2; i < G.vis.length; i += 2) fctx.lineTo(G.vis[i], G.vis[i + 1]); fctx.closePath(); fctx.fill();
  fctx.globalCompositeOperation = 'source-over';
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(fog, 0, 0);
  ctx.setTransform(...wt);
  ctx.textAlign = 'center'; ctx.font = 'bold 13px sans-serif';
  for (const p of G.parts) if (p.k === 't') { ctx.globalAlpha = clamp(p.life / p.max * 1.5, 0, 1); ctx.fillStyle = '#000'; ctx.fillText(p.t, p.x + 1, p.y + 1); ctx.fillStyle = p.col; ctx.fillText(p.t, p.x, p.y); }
  ctx.globalAlpha = 1;
  if (G.uavT > 0) for (const e of G.enemies) if (!e.dead) { ctx.fillStyle = `rgba(255,60,60,${.5 + .4 * Math.sin(G.real * 6)})`; ctx.beginPath(); ctx.arc(e.x, e.y, e.kind === 'boss' ? 9 : 6, 0, TAU); ctx.fill(); }
  for (const e of G.enemies) if (!e.dead && e.bounty) { ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(e.x, e.y, 5, 0, TAU); ctx.fill(); }
  for (const n of G.nades) if (n.enemy) { ctx.strokeStyle = `rgba(255,60,60,${.5 + .4 * Math.sin(G.real * 12)})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(n.x, n.y, 3.4 * T * .6, 0, TAU); ctx.stroke(); }
  ctx.font = 'bold 12px sans-serif';
  for (const e of G.enemies) if (!e.dead && e.say && seen(e)) { ctx.globalAlpha = Math.min(1, e.say.life * 2); ctx.fillStyle = '#000'; ctx.fillText(e.say.t, e.x + 1, e.y - e.r - 21); ctx.fillStyle = '#ffe9a8'; ctx.fillText(e.say.t, e.x, e.y - e.r - 22); }
  ctx.globalAlpha = 1;

  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.max(W, H) * .75);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.55)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  let tgt = null;
  if (G.M.type === 'bomb' && G.bomb) tgt = G.bomb;
  if (G.M.type === 'hvt' && G.hvtDead) tgt = G.extract;
  tgt = objTarget() || tgt;
  if (RUN.mode === 'assault' && G.cleared && G.stairs) tgt = G.stairs;
  if (G.wx === 'rain' || G.wx === 'night') wxOverlay(ctx, G.real);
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
  killcamText(ctx);
  updHud();
}
const KNAME = { dog: 'Attack dog', flamer: 'Flamethrower', grunt: 'Rifleman', heavy: 'Heavy', hvt: 'The HVT', shield: 'Shield', sniper: 'Sniper', rusher: 'Bomber', boss: 'Juggernaut', drone: 'Drone' };
function killcamText(c) {
  const k = G.killer, P = G.p; if (!k || P.hp > 0 || G.endT > 3.4) return;
  c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(0, H * .72, W, 54);
  c.textAlign = 'center'; c.fillStyle = '#ff5a5a'; c.font = 'bold 13px sans-serif'; c.fillText('KILL CAM', W / 2, H * .72 + 20);
  c.fillStyle = '#fff'; c.font = 'bold 17px sans-serif'; c.fillText('Killed by ' + (k.bounty ? 'the bounty ' : '') + KNAME[k.kind] + ' · ' + Math.round(Math.hypot(k.x - P.x, k.y - P.y) * U) + ' m away', W / 2, H * .72 + 42);
}
/* rain streaks over the screen (both views); night just darkens the screen edges more */
function nvOverlay(c) {
  c.fillStyle = 'rgba(40,255,110,.09)'; c.fillRect(0, 0, W, H);
  c.fillStyle = 'rgba(0,0,0,.1)'; for (let y = (G.real * 30) % 4; y < H; y += 4) c.fillRect(0, y, W, 1);
  for (let i = 0; i < 70; i++) { c.fillStyle = `rgba(190,255,200,${Math.random() * .16})`; c.fillRect(Math.random() * W, Math.random() * H, 2, 2); }
  const g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .38, W / 2, H / 2, Math.max(W, H) * .62); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,10,3,.85)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.fillStyle = 'rgba(160,255,170,.75)'; c.font = 'bold 11px sans-serif'; c.textAlign = 'left'; c.fillText('NV', (R3.sl || 0) + 38, H - 64);
}
function toggleNV() { if (!G || (G.wx !== 'night' && !G.nvAvail)) return; G.nv = !G.nv; save.nvOff = G.nv ? 0 : 1; persist(); snd('beep'); const b = $('nvBtn'); if (b) b.textContent = 'Night vision: ' + (G.nv ? 'On' : 'Off'); }
function wxOverlay(c, t) {
  if (G.nv) { nvOverlay(c); return; }
  if (G.wx === 'night') { const g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .25, W / 2, H / 2, Math.max(W, H) * .7); g.addColorStop(0, 'rgba(0,0,10,0)'); g.addColorStop(1, 'rgba(0,0,10,.5)'); c.fillStyle = g; c.fillRect(0, 0, W, H); return; }
  const P = G.p, out = tile((P.x / T) | 0, (P.y / T) | 0) === ',';
  c.strokeStyle = out ? 'rgba(170,190,210,.35)' : 'rgba(170,190,210,.12)'; c.lineWidth = 1; c.beginPath();
  const n = out ? 70 : 25;
  for (let i = 0; i < n; i++) { const x = ((i * 137.5 + t * 60) % (W + 40)) - 20, y = ((i * 89.3 + t * (700 + (i % 5) * 60)) % (H + 40)) - 20; c.moveTo(x, y); c.lineTo(x - 4, y + 16); }
  c.stroke();
}

/* ============================================================
   FIRST-PERSON 3D VIEW (three.js, stored locally so it works offline)
   The game logic stays 2D on a tile grid; this draws it in 3D.
   ============================================================ */
const R3 = { ok: false, tried: false };
/* Graphics quality. Setting: 0 Auto, 1 Low, 2 Medium, 3 High.
   Tier 0 = High: flashlight shadows, bloom and colour grading · 1 = bloom only · 2 = Medium: lamps and glow · 3 = Low: no lamps, lower resolution.
   Auto starts at Medium and moves one step at a time with the frame rate (shadows go first, then bloom, then resolution). */
const GQ_PR = [1.5, 1.5, 1.3, .85];
const gTier = () => [save.gfxA ?? 2, 3, 2, 0][save.gq | 0];
function gfxApply() {
  if (!R3.renderer) return;
  R3.renderer.setPixelRatio(Math.min(GQ_PR[gTier()], devicePixelRatio || 1)); R3.renderer.setSize(W, H, false);
  postSize(); r3Tier();
}
const gfxM = { n: 0, sum: 0, good: 0 };
function gfxSample(dt) {
  if (save.gq || G.real < 2.5) return;
  gfxM.n++; gfxM.sum += dt;
  if (gfxM.n < 90) return;
  const avg = gfxM.sum / gfxM.n; gfxM.n = gfxM.sum = 0;
  let a = save.gfxA ?? 2;
  if (avg > 1 / 40 && a < 3) { a++; gfxM.good = 0; }
  else if (avg < 1 / 57 && a > 0) { if (++gfxM.good >= 4) { a--; gfxM.good = 0; } }
  else gfxM.good = 0;
  if (a !== (save.gfxA ?? 2)) { save.gfxA = a; gfxApply(); persist(); }
}
function r3Tier() {
  if (!R3.scene) return;
  const t = gTier();
  R3.spot.castShadow = t === 0;
  if (R3.halo) R3.halo.visible = t <= 2;
  r3Fog();
}
const WXS = {
  dusk: { bg: 0x12151d, top: 0x0b1428, glow: 0x9a5a3c, near: 8, far: 32, sky: 0xc4d2e3, hemi: .62, amb: .16, spot: .55, lamp: .45, stars: .35, grade: [1.05, 1, .95, 1.12, 1.07] },
  dawn: { bg: 0x3b3a47, top: 0x40608c, glow: 0xe8a888, near: 10, far: 38, sky: 0xffd6b8, hemi: .78, amb: .2, spot: .4, lamp: .35, sun: 1, grade: [1.06, 1.01, .94, 1.1, 1.05] },
  night: { bg: 0x020306, top: 0x01030b, glow: 0x0b1424, near: 4, far: 21, sky: 0x8090b0, hemi: .3, amb: .08, spot: .62, lamp: .55, stars: 1, moon: 1, grade: [.92, .98, 1.1, .92, 1.08] },
  rain: { bg: 0x1a2128, top: 0x1c232b, glow: 0x343f4a, near: 6, far: 26, sky: 0xa8b8c8, hemi: .55, amb: .15, spot: .5, lamp: .45, grade: [.95, 1, 1.04, .85, 1.06] }
};
const FURN = {
  desk: [[[.92, .07, .62], 0x6b4a2b, 0, .74, 0], [[.3, .7, .56], 0x4a4f55, .28, .35, 0], [[.06, .7, .56], 0x3a2a1a, -.42, .35, 0], [[.05, .3, .4], 0x15171a, -.08, .95, 0], [[.18, .02, .3], 0x2a2d31, -.08, .785, 0]],
  shelf: [[[.04, 1.45, .42], 0x3d444c, .43, .725, -.22], [[.04, 1.45, .42], 0x3d444c, -.43, .725, -.22], [[.86, .04, .42], 0x56606b, 0, .06, -.22], [[.86, .04, .42], 0x56606b, 0, .52, -.22], [[.86, .04, .42], 0x56606b, 0, .98, -.22], [[.86, .04, .42], 0x56606b, 0, 1.43, -.22], [[.7, .32, .3], 0x7a3b2b, 0, .7, -.22], [[.6, .3, .3], 0x2b4a7a, -.05, 1.15, -.22], [[.86, 1.45, .02], 0x2c3137, 0, .725, -.42]],
  sofa: [[[.92, .4, .62], 0x5b2f2f, 0, .2, .05], [[.92, .55, .16], 0x4a2424, 0, .55, -.27], [[.12, .55, .62], 0x4a2424, .42, .3, .05], [[.12, .55, .62], 0x4a2424, -.42, .3, .05]],
  plant: [[['pot'], 0x7a4a2a, 0, .2, 0], [['leaf', .36], 0x2f6b34, 0, .78, 0], [['leaf', .24], 0x3a7d3f, .1, 1.08, .05]],
  barrel: [[['barrel'], 0x2e4f6b, 0, .55, 0], [['band'], 0x1c3245, 0, .8, 0], [['band'], 0x1c3245, 0, .3, 0]],
  xbarrel: [[['barrel'], 0xa3241a, 0, .55, 0], [['band'], 0xe0b42a, 0, .8, 0], [['band'], 0xe0b42a, 0, .3, 0]]
};
const U = 1 / T, EYE = 1.6, WALL = 2.7;
function r3Init() {
  if (R3.tried) return R3.ok;
  R3.tried = true;
  if (!window.THREE) return false;
  try {
    const glc = document.createElement('canvas'); glc.id = 'gl'; document.body.insertBefore(glc, cv);
    const r = new THREE.WebGLRenderer({ canvas: glc, antialias: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(GQ_PR[gTier()], devicePixelRatio || 1)); r.setSize(innerWidth, innerHeight, false); r.autoClear = false;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    R3.renderer = r; R3.canvas = glc; R3.aniso = r.capabilities.getMaxAnisotropy();
    R3.cam = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, .05, 90); R3.cam.rotation.order = 'YXZ';
    R3.vmScene = new THREE.Scene(); R3.vmCam = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, .01, 10);
    R3.vmScene.add(new THREE.AmbientLight(0xffffff, .75)); const dl = new THREE.DirectionalLight(0xffffff, 1.1); dl.position.set(1, 2, 1.5); R3.vmScene.add(dl);
    R3.vmAmb = R3.vmScene.children[0];
    R3.vmG = new THREE.Group(); R3.vmScene.add(R3.vmG);
    R3.v = new THREE.Vector3(); R3.dummy = new THREE.Object3D();
    R3.tex = r3Textures();
    postInit();
    R3.ok = true;
  } catch (err) { R3.ok = false; }
  return R3.ok;
}
/* bloom + colour grading (High quality): scene -> bright pass -> blur -> composite */
function postInit() {
  const r = R3.renderer, o = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
  R3.rtM = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, samples: r.capabilities.isWebGL2 ? 4 : 0 });
  R3.rtA = new THREE.WebGLRenderTarget(4, 4, o); R3.rtB = new THREE.WebGLRenderTarget(4, 4, o); R3.rtC = new THREE.WebGLRenderTarget(4, 4, o);
  const vs = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
  const sm = (fs, u) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: vs, fragmentShader: 'varying vec2 vUv;' + fs, depthTest: false, depthWrite: false });
  R3.pBright = sm('uniform sampler2D t;uniform float th;void main(){vec3 c=texture2D(t,vUv).rgb;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(th,th+.3,l),1.);}', { t: { value: null }, th: { value: .84 } });
  R3.pBlur = sm('uniform sampler2D t;uniform vec2 d;void main(){vec3 c=texture2D(t,vUv).rgb*.227+(texture2D(t,vUv+d*1.385).rgb+texture2D(t,vUv-d*1.385).rgb)*.316+(texture2D(t,vUv+d*3.231).rgb+texture2D(t,vUv-d*3.231).rgb)*.07;gl_FragColor=vec4(c,1.);}', { t: { value: null }, d: { value: new THREE.Vector2() } });
  R3.pComp = sm('uniform sampler2D t;uniform sampler2D b;uniform float k;uniform float sat;uniform float con;uniform float vig;uniform vec3 tint;void main(){vec3 c=texture2D(t,vUv).rgb+texture2D(b,vUv).rgb*k;c*=tint;float l=dot(c,vec3(.299,.587,.114));c=mix(vec3(l),c,sat);c=(c-.5)*con+.5;vec2 q=vUv-.5;c*=1.-dot(q,q)*vig;gl_FragColor=vec4(clamp(c,0.,1.),1.);}',
    { t: { value: null }, b: { value: null }, k: { value: .42 }, sat: { value: 1.1 }, con: { value: 1.03 }, vig: { value: .6 }, tint: { value: new THREE.Vector3(1, 1, 1) } });
  R3.pScene = new THREE.Scene(); R3.pCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  R3.pQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), R3.pBright); R3.pQuad.frustumCulled = false; R3.pScene.add(R3.pQuad);
  postSize();
}
function postSize() {
  if (!R3.rtM) return;
  const v = R3.renderer.getDrawingBufferSize(new THREE.Vector2()), w = Math.max(4, v.x), h = Math.max(4, v.y);
  R3.rtM.setSize(w, h); R3.rtA.setSize(w >> 1, h >> 1); R3.rtB.setSize(Math.max(2, w >> 2), Math.max(2, h >> 2)); R3.rtC.setSize(Math.max(2, w >> 2), Math.max(2, h >> 2));
}
function postPass(mat, target) { R3.pQuad.material = mat; R3.renderer.setRenderTarget(target); R3.renderer.render(R3.pScene, R3.pCam); }

/* ---------- textures, all drawn in code ---------- */
function r3Tex(w, h, draw, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = Math.min(8, R3.aniso || 4); if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
function r3Textures() {
  const rr = Math.random, speck = (x, w, h, n, a, s = 2) => { for (let i = 0; i < n; i++) { x.fillStyle = rr() < .5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`; x.fillRect(rr() * w, rr() * h, s, s); } };
  const blot = (x, w, h, n, a, r0, r1) => { for (let i = 0; i < n; i++) { const cx = r0 + rr() * (w - 2 * r0), cy = r0 + rr() * (h - 2 * r0), r = r0 + rr() * (r1 - r0), g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(cx - r, cy - r, 2 * r, 2 * r); } };
  const skirt = (x, w, h) => { x.fillStyle = '#3e352d'; x.fillRect(0, h - 26, w, 26); x.fillStyle = 'rgba(255,255,255,.12)'; x.fillRect(0, h - 26, w, 2); x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(0, h - 28, w, 2); };
  const radial = (stops, s = 64) => r3Tex(s, s, (x, w) => { const g = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); stops.forEach(([o, c]) => g.addColorStop(o, c)); x.fillStyle = g; x.fillRect(0, 0, w, w); });
  return {
    carpet: r3Tex(128, 128, (x, w, h) => { x.fillStyle = '#4b5364'; x.fillRect(0, 0, w, h); speck(x, w, h, 3500, .05, 1); x.strokeStyle = 'rgba(255,255,255,.035)'; x.lineWidth = 2; for (let i = -w; i < w * 2; i += 32) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + h, h); x.moveTo(i + h, 0); x.lineTo(i, h); x.stroke(); } }),
    tile: r3Tex(128, 128, (x, w, h) => { for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const v = 186 + ((rr() * 14) | 0); x.fillStyle = `rgb(${v},${v + 3},${v + 6})`; x.fillRect(i * 64, j * 64, 64, 64); } speck(x, w, h, 500, .03); x.fillStyle = '#7d848a'; x.fillRect(0, 0, w, 3); x.fillRect(0, 64, w, 3); x.fillRect(0, 0, 3, h); x.fillRect(64, 0, 3, h); }),
    wood: r3Tex(256, 256, (x, w, h) => {
      const cols = ['#76502f', '#6a472a', '#80583a', '#684427', '#7c5534'];
      for (let r = 0; r < 8; r++) { const y = r * 32, cut = rr() * w;
        for (const [a, b] of [[0, cut], [cut, w]]) { x.fillStyle = pick(cols); x.fillRect(a, y, b - a, 32); }
        x.strokeStyle = 'rgba(30,15,5,.13)'; x.lineWidth = 1; for (let k = 0; k < 9; k++) { const yy = y + 3 + rr() * 26, ph = rr() * 6; x.beginPath(); for (let xx = 0; xx <= w; xx += 8) x.lineTo(xx, yy + Math.sin(xx * .05 + ph) * 1.5); x.stroke(); }
        x.fillStyle = 'rgba(0,0,0,.45)'; x.fillRect(0, y, w, 2); x.fillRect(cut, y, 2, 32); }
    }),
    conc: r3Tex(128, 128, (x, w, h) => { x.fillStyle = '#787d81'; x.fillRect(0, 0, w, h); speck(x, w, h, 3000, .06); blot(x, w, h, 4, .09, 10, 30); x.fillStyle = 'rgba(0,0,0,.2)'; x.fillRect(0, 0, w, 1); x.fillRect(0, 0, 1, h); }),
    asph: r3Tex(128, 128, (x, w, h) => { x.fillStyle = '#33363a'; x.fillRect(0, 0, w, h); speck(x, w, h, 5000, .07, 1); blot(x, w, h, 3, .12, 10, 28); }, true),
    park: r3Tex(128, 128, (x, w, h) => { x.fillStyle = '#33363a'; x.fillRect(0, 0, w, h); speck(x, w, h, 5000, .07, 1); x.fillStyle = 'rgba(225,222,205,.8)'; x.fillRect(0, 0, 7, h); speck(x, 7, h, 80, .2); }),
    grass: r3Tex(128, 128, (x, w, h) => { x.fillStyle = '#364f2e'; x.fillRect(0, 0, w, h); blot(x, w, h, 5, .12, 10, 30); const gc = ['#4b7039', '#2b4325', '#577f42', '#3e5c31']; x.lineWidth = 1; for (let i = 0; i < 2600; i++) { x.strokeStyle = gc[i & 3]; const px = rr() * w, py = rr() * h; x.beginPath(); x.moveTo(px, py); x.lineTo(px + rr() * 2 - 1, py - 2 - rr() * 4); x.stroke(); } }, true),
    pave: r3Tex(128, 128, (x, w, h) => { for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const v = 122 + ((rr() * 16) | 0); x.fillStyle = `rgb(${v},${v + 2},${v - 4})`; x.fillRect(i * 64, j * 64, 64, 64); } speck(x, w, h, 2200, .06); x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, 0, w, 2); x.fillRect(0, 64, w, 2); x.fillRect(0, 0, 2, h); x.fillRect(64, 0, 2, h); }),
    grate: r3Tex(128, 128, (x, w, h) => { x.fillStyle = '#15181b'; x.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) { x.fillStyle = '#59616a'; x.fillRect(i * 16, 0, 4, h); x.fillRect(0, i * 16, w, 4); x.fillStyle = '#7c868f'; x.fillRect(i * 16, 0, 1, h); x.fillRect(0, i * 16, w, 1); } for (let i = 0; i < 300; i++) { x.fillStyle = `rgba(${130 + rr() * 40},${70 + rr() * 20},40,.25)`; x.fillRect(rr() * w, rr() * h, 3, 3); } x.fillStyle = '#3a4046'; x.fillRect(0, 0, w, 3); x.fillRect(0, 0, 3, h); }, true),
    stairs: r3Tex(64, 64, (x, w, h) => { x.fillStyle = '#23282e'; x.fillRect(0, 0, w, h); for (let i = 0; i < 5; i++) { x.fillStyle = `rgb(${60 + i * 14},${66 + i * 14},${74 + i * 14})`; x.fillRect(4, 4 + i * 11.2, w - 8, 8.8); x.fillStyle = '#c9a33a'; x.fillRect(4, 4 + i * 11.2, w - 8, 1.5); } }),
    helipad: r3Tex(256, 256, (x, w, h) => { x.fillStyle = '#3a4541'; x.fillRect(0, 0, w, h); speck(x, w, h, 2500, .05); x.strokeStyle = '#46c37b'; x.lineWidth = 8; x.setLineDash([18, 12]); x.strokeRect(6, 6, w - 12, h - 12); x.setLineDash([]); x.strokeStyle = '#e2b83c'; x.lineWidth = 12; x.beginPath(); x.arc(w / 2, h / 2, 92, 0, TAU); x.stroke(); x.fillStyle = '#eef0ea'; x.font = 'bold 130px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('H', w / 2, h / 2 + 6); }),
    wallA: r3Tex(128, 352, (x, w, h) => { x.fillStyle = '#c4c0b8'; x.fillRect(0, 0, w, h); speck(x, w, h, 1500, .035); x.fillStyle = '#d2cfc8'; x.fillRect(0, 0, w, 10); x.fillStyle = 'rgba(0,0,0,.15)'; x.fillRect(0, 10, w, 2); x.fillStyle = 'rgba(0,0,0,.06)'; x.fillRect(0, 0, 2, h); skirt(x, w, h); }),
    wallB: r3Tex(128, 352, (x, w, h) => {
      x.fillStyle = '#c6bfaf'; x.fillRect(0, 0, w, h); for (let i = 0; i < w; i += 16) { x.fillStyle = 'rgba(0,0,0,.06)'; x.fillRect(i, 0, 6, h * .6); x.fillStyle = 'rgba(255,255,255,.05)'; x.fillRect(i + 8, 0, 2, h * .6); }
      for (let yy = 12; yy < h * .58; yy += 24) for (let xx = 4; xx < w; xx += 16) { x.fillStyle = 'rgba(80,60,40,.08)'; x.beginPath(); x.arc(xx + ((yy / 24) % 2) * 8, yy, 2.2, 0, TAU); x.fill(); }
      x.fillStyle = 'rgba(0,0,0,.1)'; x.fillRect(0, h * .6, w, h * .4); x.strokeStyle = 'rgba(0,0,0,.18)'; x.lineWidth = 2; x.strokeRect(10, h * .66, w - 20, h * .34 - 40);
      x.fillStyle = '#6b4c30'; x.fillRect(0, h * .6 - 4, w, 7); x.fillStyle = 'rgba(255,255,255,.15)'; x.fillRect(0, h * .6 - 4, w, 1); skirt(x, w, h);
    }),
    wallE: r3Tex(128, 352, (x, w, h) => {
      x.fillStyle = '#8e877c'; x.fillRect(0, 0, w, h);
      for (let r = 0, y = 0; y < h - 30; r++, y += 13) for (let bx = (r % 2) * -16; bx < w; bx += 32) { const v = (rr() * 26) | 0; x.fillStyle = `rgb(${128 + v},${80 + v * .6},${62 + v * .4})`; x.fillRect(bx + 1, y + 1, 30, 11); }
      speck(x, w, h, 1600, .06); x.fillStyle = '#62666a'; x.fillRect(0, h - 30, w, 30); x.fillStyle = 'rgba(255,255,255,.1)'; x.fillRect(0, h - 30, w, 2);
      x.fillStyle = 'rgba(0,0,0,.18)'; for (let i = 0; i < 5; i++) x.fillRect(rr() * w, h - 30 - rr() * 60, 2, 30 + rr() * 50);
    }),
    wallR: r3Tex(128, 352, (x, w, h) => { const g = x.createLinearGradient(0, 0, 16, 0); g.addColorStop(0, '#4e575d'); g.addColorStop(.5, '#6f7980'); g.addColorStop(1, '#4e575d'); for (let i = 0; i < w; i += 16) { x.save(); x.translate(i, 0); x.fillStyle = g; x.fillRect(0, 0, 16, h); x.restore(); } for (let i = 0; i < 14; i++) { x.fillStyle = 'rgba(140,70,30,.16)'; x.fillRect(rr() * w, rr() * h * .6, 3, 40 + rr() * 90); } x.fillStyle = '#2f3438'; x.fillRect(0, h - 24, w, 24); x.fillStyle = '#c9a33a'; x.fillRect(0, h - 30, w, 6); }),
    ceil: r3Tex(128, 128, (x, w, h) => { x.fillStyle = '#bfc1bd'; x.fillRect(0, 0, w, h); for (let i = 0; i < 700; i++) { x.fillStyle = 'rgba(0,0,0,.12)'; x.fillRect(rr() * w, rr() * h, 1, 1); } x.fillStyle = '#8a8d89'; x.fillRect(0, 0, w, 3); x.fillRect(0, 64, w, 3); x.fillRect(0, 0, 3, h); x.fillRect(64, 0, 3, h); }),
    crate: r3Tex(64, 64, (x, w, h) => {
      x.fillStyle = '#86633a'; x.fillRect(0, 0, w, h); speck(x, w, h, 300, .07);
      x.strokeStyle = '#5a3f22'; x.lineWidth = 6; x.strokeRect(3, 3, w - 6, h - 6); x.lineWidth = 5; x.beginPath(); x.moveTo(6, 6); x.lineTo(w - 6, h - 6); x.moveTo(w - 6, 6); x.lineTo(6, h - 6); x.stroke();
    }),
    door: r3Tex(64, 128, (x, w, h) => {
      x.fillStyle = '#7a5530'; x.fillRect(0, 0, w, h); speck(x, w, h, 300, .06);
      x.strokeStyle = '#5a3d20'; x.lineWidth = 3; x.strokeRect(8, 8, w - 16, h * .4); x.strokeRect(8, h * .5, w - 16, h * .42);
      x.fillStyle = '#e0c97c'; x.beginPath(); x.arc(w - 12, h * .5, 3.5, 0, TAU); x.fill();
    }),
    fence: r3Tex(128, 128, (x, w, h) => { x.strokeStyle = 'rgba(176,186,192,1)'; x.lineWidth = 1.6; for (let i = -w; i < w * 2; i += 12) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + h, h); x.moveTo(i + h, 0); x.lineTo(i, h); x.stroke(); } x.fillStyle = '#8f979c'; x.fillRect(0, 0, w, 5); x.fillRect(0, h - 4, w, 4); x.fillRect(0, 0, 5, h); }),
    rail: r3Tex(128, 128, (x, w, h) => { x.fillStyle = '#d0a838'; x.fillRect(0, 4, w, 9); x.fillRect(0, 62, w, 7); x.fillRect(0, 0, 9, h); x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(0, 11, w, 2); x.fillStyle = '#6b6a5c'; x.fillRect(0, h - 16, w, 16); }),
    sea: r3Tex(256, 256, (x, w, h) => { x.fillStyle = '#0d2533'; x.fillRect(0, 0, w, h); x.lineWidth = 1.5; for (let i = 0; i < 520; i++) { x.strokeStyle = `rgba(${110 + rr() * 60},${160 + rr() * 50},${190 + rr() * 40},${.06 + rr() * .1})`; const px = rr() * w, py = rr() * h, L = 6 + rr() * 16; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + L / 2, py - 2, px + L, py); x.stroke(); } }, true),
    shard: r3Tex(128, 128, (x, w, h) => { x.fillStyle = 'rgba(190,225,245,.5)'; x.strokeStyle = 'rgba(235,248,255,.8)'; x.lineWidth = 1;
      const edge = (pts) => { x.beginPath(); x.moveTo(...pts[0]); for (const p of pts.slice(1)) x.lineTo(...p); x.closePath(); x.fill(); x.stroke(); };
      edge([[0, 0], [w, 0], [w * .8, 18], [w * .55, 8], [w * .3, 26], [w * .12, 10]]); edge([[0, h], [w, h], [w * .75, h - 22], [w * .45, h - 10], [w * .2, h - 30]]);
      edge([[0, 0], [0, h], [16, h * .7], [6, h * .45], [22, h * .2]]); edge([[w, 0], [w, h], [w - 18, h * .6], [w - 8, h * .3]]); }),
    flash: r3Tex(128, 128, (x, w) => {
      const c = w / 2; x.translate(c, c);
      for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + rr() * .3, L = c * (.55 + rr() * .45); x.save(); x.rotate(a); const g = x.createLinearGradient(0, 0, L, 0); g.addColorStop(0, 'rgba(255,250,220,1)'); g.addColorStop(.5, 'rgba(255,190,80,.8)'); g.addColorStop(1, 'rgba(255,120,30,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(0, -c * .09); x.lineTo(L, 0); x.lineTo(0, c * .09); x.fill(); x.restore(); }
      const g = x.createRadialGradient(0, 0, 0, 0, 0, c * .45); g.addColorStop(0, 'rgba(255,255,235,1)'); g.addColorStop(.5, 'rgba(255,200,100,.7)'); g.addColorStop(1, 'rgba(255,140,40,0)'); x.fillStyle = g; x.fillRect(-c, -c, w, w);
    }),
    moon: r3Tex(128, 128, (x, w) => { const c = w / 2, g = x.createRadialGradient(c, c, 0, c, c, c); g.addColorStop(0, 'rgba(230,236,245,1)'); g.addColorStop(.22, 'rgba(225,232,242,1)'); g.addColorStop(.26, 'rgba(160,180,210,.35)'); g.addColorStop(1, 'rgba(120,140,180,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w); x.fillStyle = 'rgba(150,160,175,.35)'; for (const [a, b, r] of [[-6, -5, 6], [7, 4, 4], [-2, 9, 3]]) { x.beginPath(); x.arc(c + a, c + b, r, 0, TAU); x.fill(); } }),
    hole: radial([[0, 'rgba(8,8,8,1)'], [.3, 'rgba(12,12,12,.95)'], [.45, 'rgba(40,38,36,.6)'], [1, 'rgba(30,30,30,0)']], 32),
    soft: radial([[0, 'rgba(255,255,255,1)'], [.4, 'rgba(255,255,255,.55)'], [1, 'rgba(255,255,255,0)']]),
    blob: radial([[0, 'rgba(0,0,0,.75)'], [.55, 'rgba(0,0,0,.4)'], [1, 'rgba(0,0,0,0)']]),
    dot: radial([[0, 'rgba(255,60,40,1)'], [.35, 'rgba(255,30,20,.9)'], [1, 'rgba(255,0,0,0)']], 32),
    med: r3Tex(64, 64, (x, w) => { x.fillStyle = '#eee'; x.fillRect(0, 0, w, w); x.fillStyle = '#d33'; x.fillRect(w * .4, w * .15, w * .2, w * .7); x.fillRect(w * .15, w * .4, w * .7, w * .2); }),
    ammo: r3Tex(64, 64, (x, w) => { x.fillStyle = '#4b5a33'; x.fillRect(0, 0, w, w); x.fillStyle = '#d8b84a'; for (let i = 0; i < 5; i++) x.fillRect(8 + i * 11, 14, 6, 36); }),
    mystery: r3Tex(64, 64, (x, w) => { x.fillStyle = '#f2b632'; x.fillRect(0, 0, w, w); x.fillStyle = '#141414'; x.font = 'bold 46px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('?', w / 2, w / 2 + 3); })
  };
}
/* far-off city skyline on a ring around the camera */
function r3Skyline(wx) {
  return r3Tex(1024, 128, (x, w, h) => {
    const night = wx === WXS.night || wx === WXS.dusk, base = wx === WXS.dawn ? '#5d6274' : wx === WXS.rain ? '#2a3038' : wx === WXS.night ? '#05070b' : '#121520';
    let px = 0; while (px < w) {
      const bw = 18 + Math.random() * 46, bh = 20 + Math.random() * (Math.random() < .2 ? 100 : 60);
      x.fillStyle = base; x.fillRect(px, h - bh, bw, bh);
      if (Math.random() < .3) x.fillRect(px + bw * .45, h - bh - 10, 2, 10);
      if (night) for (let yy = h - bh + 5; yy < h - 4; yy += 7) for (let xx = px + 3; xx < px + bw - 3; xx += 6) if (Math.random() < .16) { x.fillStyle = `rgba(255,${200 + Math.random() * 40},${120 + Math.random() * 60},${.35 + Math.random() * .5})`; x.fillRect(xx, yy, 2.5, 3); }
      px += bw + Math.random() * 6;
    }
  });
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
const FLOOR_T = ['carpet', 'tile', 'wood', 'conc'];
const WALL_TINT = { carpet: [0xf0e2c8, 'B'], wood: [0xcfdccb, 'B'], tile: [0xf2f4f6, 'A'], conc: [0xaaaeb2, 'A'] };
/* lights follow the weather, or night vision */
function r3Fog() {
  const S = R3.scene, wx = R3.wx, nv = G.nv, t = gTier();
  const fogC = nv ? 0x082a12 : wx.bg;
  S.fog.color.setHex(fogC); S.fog.near = nv ? 5 : wx.near; S.fog.far = (nv ? 25 : wx.far) * (t >= 3 ? .8 : 1);
  R3.hemi.color.setHex(nv ? 0x9dffb0 : wx.sky); R3.hemi.groundColor.setHex(nv ? 0x123a1a : 0x3a3228); R3.hemi.intensity = nv ? 1.05 : wx.hemi;
  R3.amb.color.setHex(nv ? 0x60ff80 : 0xffffff); R3.amb.intensity = nv ? .38 : wx.amb;
  R3.spot.intensity = nv ? .22 : wx.spot * .8;
  const su = R3.skyM.uniforms; su.top.value.setHex(nv ? 0x0a3014 : wx.top); su.mid.value.setHex(nv ? 0x1b6a30 : wx.glow); su.bot.value.setHex(fogC);
  if (R3.stars) R3.stars.material.opacity = (wx.stars || 0) * (nv ? 1 : .9);
  const gr = nv ? [.92, 1.12, .9, .7, 1.12] : wx.grade, cu = R3.pComp.uniforms; cu.tint.value.set(gr[0], gr[1], gr[2]); cu.sat.value = gr[3]; cu.con.value = gr[4];
  R3.vmAmb.color.setHex(nv ? 0x80ff99 : 0xffffff);
}
function r3FirePool(S) {
  R3.fireS = { sc: S, sp: [], L: new THREE.PointLight(0xff7a2a, 0, 7, 1.6) }; S.add(R3.fireS.L);
  for (let i = 0; i < 40; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: R3.tex.flash, color: i % 3 ? 0xff7a26 : 0xffc04a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); sp.visible = false; S.add(sp); R3.fireS.sp.push(sp); }
}
function r3Build() {
  r3Dispose();
  const S = new THREE.Scene(); R3.scene = S;
  const wx = WXS[G.wx] || WXS.dusk; R3.wx = wx;
  const tex = R3.tex, rig = !!G.rig, Wd = G.w, Hd = G.h, d = R3.dummy, col = new THREE.Color();
  S.fog = new THREE.Fog(wx.bg, wx.near, wx.far);
  R3.hemi = new THREE.HemisphereLight(wx.sky, 0x3a3228, wx.hemi); S.add(R3.hemi);
  R3.amb = new THREE.AmbientLight(0xffffff, wx.amb); S.add(R3.amb);
  const cam = R3.cam; S.add(cam);
  const spot = new THREE.SpotLight(0xfff0d8, wx.spot, 15, .7, .85, 1.6); spot.position.set(.3, -.28, 0); cam.add(spot); cam.add(spot.target); spot.target.position.set(0, -.15, -1); R3.spot = spot;
  spot.shadow.mapSize.set(1024, 1024); spot.shadow.camera.near = .3; spot.shadow.camera.far = 20; spot.shadow.bias = -.0015;
  R3.muzL = new THREE.PointLight(0xffc070, 0, 11, 2); S.add(R3.muzL);
  R3.lampL = [0, 1].map(() => { const l = new THREE.PointLight(0xe6eeff, 0, 6.5, 2); S.add(l); return l; }); R3.lampT = 0;
  R3.boomL = new THREE.PointLight(0xff9a40, 0, 18, 2); S.add(R3.boomL);
  const inst = (geo, mat, list, y, shadow) => {
    if (!list.length) return null;
    const m = new THREE.InstancedMesh(geo, mat, list.length); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1);
    list.forEach(([x, z, r], i) => { d.position.set(x + .5, y, z + .5); d.rotation.set(0, r || 0, 0); d.updateMatrix(); m.setMatrixAt(i, d.matrix); });
    if (shadow) m.castShadow = m.receiveShadow = true;
    S.add(m); return m;
  };
  /* ---- sky: gradient dome, skyline, stars and moon ---- */
  const sky = new THREE.Group(); R3.skyG = sky; S.add(sky);
  R3.skyM = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, bot: { value: new THREE.Color() } },
    vertexShader: 'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform vec3 top;uniform vec3 mid;uniform vec3 bot;varying vec3 vP;void main(){float h=normalize(vP).y;vec3 c=mix(mix(bot,mid,smoothstep(.0,.07,h)),top,smoothstep(.07,.55,h));gl_FragColor=vec4(c,1.);}' });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(70, 24, 14), R3.skyM); dome.renderOrder = -10; sky.add(dome);
  if (!rig) { const sl = new THREE.Mesh(new THREE.CylinderGeometry(60, 60, 18, 48, 1, true), new THREE.MeshBasicMaterial({ map: r3Skyline(wx), transparent: true, side: THREE.BackSide, fog: false, depthWrite: false }));
    sl.material.map.wrapS = THREE.RepeatWrapping; sl.material.map.repeat.set(3, 1); sl.position.y = 6; sl.renderOrder = -9; sky.add(sl); }
  if (wx.stars) {
    const n = 420, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = Math.random() * TAU, y = .08 + Math.random() * .92, r = Math.sqrt(1 - y * y); p.set([Math.cos(a) * r * 62, y * 62, Math.sin(a) * r * 62], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    R3.stars = new THREE.Points(g, new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, color: 0xdfe6ff, transparent: true, opacity: wx.stars, fog: false, depthWrite: false })); R3.stars.renderOrder = -9; sky.add(R3.stars);
  } else R3.stars = null;
  if (wx.moon || wx.sun) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: wx.moon ? tex.moon : tex.soft, color: wx.moon ? 0xffffff : 0xffb070, fog: false, depthWrite: false, transparent: true, opacity: wx.moon ? 1 : .55 })); m.position.set(-28, wx.moon ? 26 : 3, -40); m.scale.setScalar(wx.moon ? 10 : 34); m.renderOrder = -8; sky.add(m); }
  /* ---- rooms: flood-fill indoor floor so every room gets its own floor and wallpaper ---- */
  const reg = new Int32Array(Wd * Hd).fill(-1), themes = [];
  for (let y = 0; y < Hd; y++) for (let x = 0; x < Wd; x++) {
    const ch = tile(x, y); if ((ch !== '.' && ch !== 'S') || reg[y * Wd + x] >= 0) continue;
    const id = themes.length, q = [y * Wd + x]; reg[q[0]] = id;
    for (let i = 0; i < q.length; i++) { const c = q[i], cx = c % Wd, cy = (c / Wd) | 0; for (const [dx, dy] of DIRS) { const nx = cx + dx, ny = cy + dy, n = tile(nx, ny); if ((n === '.' || n === 'S' || n === 'c') && reg[ny * Wd + nx] < 0) { reg[ny * Wd + nx] = id; q.push(ny * Wd + nx); } } }
    const h = (Math.imul(id + 1, 2654435761) ^ (Wd * 97 + Hd * 13 + (RUN.seed | 0) + RUN.level * 31 + (RUN.i | 0) * 7)) >>> 0;
    themes.push(q.length > 150 ? 'conc' : FLOOR_T[(h >>> 3) % 4]);
  }
  const roomOf = (x, y) => (x < 0 || y < 0 || x >= Wd || y >= Hd || reg[y * Wd + x] < 0) ? null : themes[reg[y * Wd + x]];
  const border = (x, y) => x === 0 || y === 0 || x === Wd - 1 || y === Hd - 1;
  const outdoor = (x, y) => { const ch = tile(x, y); return ch === ',' || ch === 'z' || (ch === 'c' && !roomOf(x, y)); };
  /* how far each outdoor tile is from the building: pavement, then road, then grass */
  const dB = new Int32Array(Wd * Hd).fill(99), bq = [];
  for (let y = 0; y < Hd; y++) for (let x = 0; x < Wd; x++) { const ch = tile(x, y); if ((ch === '#' && !border(x, y)) || ch === 'W' || ch === 'D') { dB[y * Wd + x] = 0; bq.push(y * Wd + x); } }
  for (let i = 0; i < bq.length; i++) { const c = bq[i], cx = c % Wd, cy = (c / Wd) | 0; for (const [dx, dy] of DIRS) { const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= Wd || ny >= Hd || dB[ny * Wd + nx] <= dB[c] + 1 || !outdoor(nx, ny)) continue; dB[ny * Wd + nx] = dB[c] + 1; bq.push(ny * Wd + nx); } }
  const floors = {}, addF = (t, x, y, r) => (floors[t] || (floors[t] = [])).push([x, y, r]);
  let zx0 = 1e9, zy0 = 1e9, zx1 = -1, zy1 = -1;
  for (let y = 0; y < Hd; y++) for (let x = 0; x < Wd; x++) {
    const ch = tile(x, y), rot = ((((x * 73856093) ^ (y * 19349663)) >>> 0) % 4) * Math.PI / 2;
    if (ch === 'z') { zx0 = Math.min(zx0, x); zy0 = Math.min(zy0, y); zx1 = Math.max(zx1, x); zy1 = Math.max(zy1, y); }
    if (border(x, y) && ch === '#') addF(rig ? 'grate' : G.roof ? 'conc' : 'pave', x, y, 0);
    else if (ch === '#' || ch === 'W') continue;
    else if (ch === 'S') addF('stairs', x, y, 0);
    else if (outdoor(x, y)) {
      if (rig) addF('grate', x, y, 0);
      else if (G.roof) addF('conc', x, y, rot);
      else { const dd = dB[y * Wd + x], park = dd === 3 && x % 3 === 0; addF(dd <= 1 ? 'pave' : dd <= 3 ? (park ? 'park' : 'asph') : 'grass', x, y, dd <= 1 || park ? 0 : rot); }
    } else if (ch === 'D') addF(roomOf(x - 1, y) || roomOf(x + 1, y) || roomOf(x, y - 1) || roomOf(x, y + 1) || 'conc', x, y, 0);
    else { const t = roomOf(x, y) || 'conc'; addF(t, x, y, t === 'carpet' || t === 'conc' ? rot : 0); }
  }
  const wet = G.wx === 'rain';
  const FMAT = { carpet: [3, 0], tile: [40, 0x2a2a2a], wood: [16, 0x181818], conc: [6, 0x0e0e0e], asph: wet ? [50, 0x3a3a3a] : [4, 0x080808], park: wet ? [50, 0x3a3a3a] : [4, 0x080808], grass: [2, 0], pave: wet ? [40, 0x303030] : [5, 0x0c0c0c], grate: [30, 0x333333], stairs: [6, 0x111111] };
  const wxE = WXS[G.wx] || WXS.dusk, hx = n => '#' + n.toString(16).padStart(6, '0');
  if (R3.envT) R3.envT.dispose();
  R3.envT = r3Tex(256, 128, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, hx(wxE.top)); g.addColorStop(.47, hx(wxE.glow)); g.addColorStop(.53, hx(wxE.bg)); g.addColorStop(1, '#050607'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    const r = mulberry(11); for (let i = 0; i < 70; i++) { x.fillStyle = r() < .3 ? '#ffd27a' : '#fff1c8'; x.globalAlpha = .5 + r() * .5; x.fillRect(r() * w, h * .44 + r() * h * .07, 1.5, 1.5); } x.globalAlpha = 1; });
  R3.envT.mapping = THREE.EquirectangularReflectionMapping;
  const FREF = { tile: .14, wood: .06, asph: wet ? .22 : 0, park: wet ? .22 : 0, pave: wet ? .18 : 0, conc: wet && G.roof ? .14 : 0 };
  const fg = new THREE.PlaneGeometry(1, 1); fg.rotateX(-Math.PI / 2);
  for (const [t, list] of Object.entries(floors)) { const [sh, sp] = FMAT[t], rf = FREF[t] || 0; const m = inst(fg, new THREE.MeshPhongMaterial(Object.assign({ map: tex[t], shininess: sh, specular: sp }, rf ? { envMap: R3.envT, reflectivity: rf, combine: THREE.MixOperation } : {})), list, 0); m.receiveShadow = true; }
  /* rain: puddles that mirror the sky and the street lights */
  if (wet && !rig) {
    const pm = new THREE.MeshPhongMaterial({ color: 0x1c232c, specular: 0xb8c4d0, shininess: 200, envMap: R3.envT, reflectivity: .95, combine: THREE.MixOperation, transparent: true, opacity: .9, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false });
    const cand = []; for (let y = 1; y < Hd - 1; y++) for (let x = 1; x < Wd - 1; x++) if (outdoor(x, y) && tile(x, y) === ',' && outdoor(x + 1, y) && outdoor(x, y + 1)) cand.push([x, y]);
    const r = mulberry(G.w * 7 + G.h); for (let i = 0; i < Math.min(22, cand.length >> 2); i++) {
      const [x, y] = cand[(r() * cand.length) | 0], geo = new THREE.CircleGeometry(1, 20), pa = geo.attributes.position;
      for (let k = 1; k < pa.count; k++) { const f = .7 + r() * .5; pa.setXY(k, pa.getX(k) * f, pa.getY(k) * f); }
      const m = new THREE.Mesh(geo, pm); m.rotation.x = -Math.PI / 2; m.rotation.z = r() * 6; m.scale.set(.35 + r() * .6, .25 + r() * .45, 1); m.position.set(x + r(), .006, y + r()); m.renderOrder = 1; S.add(m);
    }
  }
  r3FirePool(S);   /* made now so adding the fire light later doesn't force every shader to recompile mid-fight */
  /* sunlight through the windows: soft beams, a bright patch on the floor and dust drifting in the light */
  R3.dust = null;
  if ((G.wx === 'dawn' || G.wx === 'dusk') && !G.roof && gTier() <= 2) {
    const pos = [], col = [], fpos = [], fcol = [], dust = [], SX = .45, warm = G.wx === 'dawn' ? [1, .82, .6] : [1, .66, .42];
    const quad = (a, b, c, d, ca, cb) => { for (const [v, cc] of [[a, ca], [b, ca], [c, cb], [a, ca], [c, cb], [d, cb]]) { pos.push(...v); col.push(...cc); } };
    let n = 0;
    for (const wi of G.win.values()) {
      if (n >= 26) break;
      for (const sg of [-1, 1]) {
        const nx = wi.horiz ? 0 : sg, ny = wi.horiz ? sg : 0, c = tile(wi.x + nx, wi.y + ny); if (!(c === '.' || c === 'c' || c === 'D')) continue;
        let free = 0; for (let k = 1; k <= 3; k++) { const cc = tile(wi.x + nx * k, wi.y + ny * k); if (cc === '#' || cc === 'W') break; free = k; }
        const dep = Math.min(1, free / 2.4), cx = wi.x + .5 + nx * .5, cy = wi.y + .5 + ny * .5, ux = wi.horiz ? 1 : 0, uy = wi.horiz ? 0 : 1, lat = SX * (wi.horiz ? 1 : -1);
        const W = (o, h) => [cx + ux * o, h, cy + uy * o], Fp = (o, d) => [cx + ux * (o + lat * d) + nx * d * 1.1, .02, cy + uy * (o + lat * d) + ny * d * 1.1];
        const w0 = W(-.4, 1), w1 = W(.4, 1), w2 = W(.4, 2.2), w3 = W(-.4, 2.2), f0 = Fp(-.4, 1 * dep), f1 = Fp(.4, 1 * dep), f2 = Fp(.4, 2.2 * dep), f3 = Fp(-.4, 2.2 * dep);
        const hi = warm.map(v => v * .16), lo = warm.map(v => v * .025);
        quad(w0, w3, f3, f0, hi, lo); quad(w1, w2, f2, f1, hi, lo); quad(w3, w2, f2, f3, hi, lo); quad(w0, w1, f1, f0, hi, lo);
        for (const [v, cc] of [[f0, 1], [f1, 1], [f2, 1], [f0, 1], [f2, 1], [f3, 1]]) { fpos.push(v[0], .015, v[2]); fcol.push(...warm.map(q => q * .2)); }
        for (let k = 0; k < 16; k++) { const a = Math.random(), b = Math.random(), d = (1 + 1.2 * b) * dep * Math.random(), h = 1 + 1.2 * b - d / Math.max(.3, dep) * (1 + 1.2 * b) * .9 * a;
          dust.push(cx + ux * (a * .8 - .4 + lat * d) + nx * d * 1.1, Math.max(.1, h + .1), cy + uy * (a * .8 - .4 + lat * d) + ny * d * 1.1, Math.random() * 6); }
        n++;
      }
    }
    if (pos.length) {
      const mk = (p, c) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g; };
      const am = new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false });
      const beams = new THREE.Mesh(mk(pos, col), am); beams.renderOrder = 3; S.add(beams);
      const patch = new THREE.Mesh(mk(fpos, fcol), am.clone()); patch.material.polygonOffset = true; patch.material.polygonOffsetFactor = -3; S.add(patch);
      const dn = dust.length / 4, dg = new THREE.BufferGeometry(), dpos = new Float32Array(dn * 3); dg.setAttribute('position', new THREE.BufferAttribute(dpos, 3).setUsage(THREE.DynamicDrawUsage));
      const pts = new THREE.Points(dg, new THREE.PointsMaterial({ size: .022, color: new THREE.Color(...warm), transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthWrite: false })); pts.frustumCulled = false; S.add(pts);
      R3.dust = { pts, base: dust, dpos };
    }
  }
  if (zx1 >= 0) { const pad = new THREE.Mesh(new THREE.PlaneGeometry(zx1 - zx0 + 1, zy1 - zy0 + 1), new THREE.MeshPhongMaterial({ map: tex.helipad, shininess: 10, polygonOffset: true, polygonOffsetFactor: -1 })); pad.rotation.x = -Math.PI / 2; pad.position.set((zx0 + zx1 + 1) / 2, .003, (zy0 + zy1 + 1) / 2); pad.receiveShadow = true; S.add(pad); }
  /* ambient occlusion: dark corners where walls meet the floor and soft shadows under furniture, baked into one texture */
  const AS = 16, ao = document.createElement('canvas'); ao.width = Wd * AS; ao.height = Hd * AS; const ax = ao.getContext('2d');
  ax.fillStyle = '#fff'; ax.fillRect(0, 0, ao.width, ao.height);
  const solid = (x, y) => { const ch = tile(x, y); return (ch === '#' && !border(x, y)) || ch === 'W'; };
  for (let y = 0; y < Hd; y++) for (let x = 0; x < Wd; x++) {
    if (solid(x, y) || tile(x, y) === '#') continue;
    const px = x * AS, py = y * AS, k = AS * .55;
    for (const [dx, dy] of DIRS) {
      if (!solid(x + dx, y + dy)) continue;
      const x0 = dx > 0 ? px + AS : px, y0 = dy > 0 ? py + AS : py, x1 = dx ? x0 - dx * k : x0, y1 = dy ? y0 - dy * k : y0;
      const g = ax.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, 'rgba(0,0,0,.5)'); g.addColorStop(.35, 'rgba(0,0,0,.2)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ax.fillStyle = g; ax.fillRect(px, py, AS, AS);
    }
    if (tile(x, y) === 'c') { const g = ax.createRadialGradient(px + AS / 2, py + AS / 2, 0, px + AS / 2, py + AS / 2, AS * .85); g.addColorStop(0, 'rgba(0,0,0,.45)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ax.fillStyle = g; ax.fillRect(px - AS / 2, py - AS / 2, AS * 2, AS * 2); }
  }
  const aoT = new THREE.CanvasTexture(ao);
  const aoP = new THREE.Mesh(new THREE.PlaneGeometry(Wd, Hd), new THREE.MeshBasicMaterial({ map: aoT, blending: THREE.MultiplyBlending, transparent: true, depthWrite: false, fog: false }));
  aoP.rotation.x = -Math.PI / 2; aoP.position.set(Wd / 2, .006, Hd / 2); aoP.renderOrder = 1; S.add(aoP);
  R3.decalTex = new THREE.CanvasTexture(G.decal); R3.decalTex.anisotropy = R3.aniso;
  const decal = new THREE.Mesh(new THREE.PlaneGeometry(Wd, Hd), new THREE.MeshBasicMaterial({ map: R3.decalTex, transparent: true, depthWrite: false, color: 0xaaaaaa }));
  decal.rotation.x = -Math.PI / 2; decal.position.set(Wd / 2, .012, Hd / 2); decal.renderOrder = 2; S.add(decal);
  /* ---- walls: one quad per open side, papered to match the room it faces ---- */
  const faces = { E: [], A: [], B: [] };
  const openN = (x, y) => { const ch = tile(x, y); return x >= 0 && y >= 0 && x < Wd && y < Hd && ((ch !== '#' && ch !== 'W') || border(x, y)); };
  for (let y = 0; y < Hd; y++) for (let x = 0; x < Wd; x++) {
    if (tile(x, y) !== '#' || border(x, y)) continue;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy; if (!openN(nx, ny)) continue;
      const ch = tile(nx, ny), room = ch === 'D' ? (roomOf(nx + dx, ny + dy) || roomOf(nx - dx, ny - dy)) : roomOf(nx, ny);
      const wt = room && ch !== 'W' ? WALL_TINT[room] : null;
      faces[wt ? wt[1] : 'E'].push([x + .5 + dx * .5, y + .5 + dy * .5, Math.atan2(dx, dy), wt ? wt[0] : 0xffffff]);
    }
  }
  const wg = new THREE.PlaneGeometry(1, WALL); wg.translate(0, WALL / 2, 0);
  for (const [k, list] of Object.entries(faces)) {
    if (!list.length) continue;
    const m = new THREE.InstancedMesh(wg, new THREE.MeshPhongMaterial({ map: k === 'E' ? (rig ? tex.wallR : tex.wallE) : k === 'A' ? tex.wallA : tex.wallB, shininess: 4, specular: 0x0a0a0a }), list.length);
    list.forEach(([x, z, r, t], i) => { d.position.set(x, 0, z); d.rotation.set(0, r, 0); d.scale.set(1, 1, 1); d.updateMatrix(); m.setMatrixAt(i, d.matrix); m.setColorAt(i, col.setHex(t)); });
    m.castShadow = m.receiveShadow = true; S.add(m);
  }
  const lint = [], ceil = [], crates = [], wins = [], furnL = { desk: [], shelf: [], sofa: [], plant: [], barrel: [], xbarrel: [] }, dumps = [];
  for (let y = 0; y < Hd; y++) for (let x = 0; x < Wd; x++) {
    const c = tile(x, y);
    if (c === 'c') { const f = furn(x, y); if (f === 'dumpster') dumps.push([x, y]); else if (f !== 'pair' && f !== 'truck' && f !== 'wreck') (furnL[f] || crates).push([x, y]); }
    if (c === 'D') lint.push([x, y]);
    if (c === 'W') wins.push([x, y]);
    if (roomOf(x, y)) ceil.push([x, y]);
  }
  const trimM = r3Mat(0xb6b2aa);
  inst(new THREE.BoxGeometry(1, WALL * .2, 1), trimM, lint, WALL * .9, 1);
  /* door frames */
  const frames = [];
  for (const dr of G.doors.values()) { const r = dr.horiz ? 0 : Math.PI / 2; for (const s of [-1, 1]) frames.push([dr.x + (dr.horiz ? s * .47 : 0), dr.y + (dr.horiz ? 0 : s * .47), r, 1]); frames.push([dr.x, dr.y, r, 0]); }
  if (frames.length) {
    const fm = r3Mat(0x4e3519), posts = frames.filter(f => f[3]), tops = frames.filter(f => !f[3]);
    inst(new THREE.BoxGeometry(.07, WALL * .8, 1.04), fm, posts, WALL * .4, 1);
    inst(new THREE.BoxGeometry(1.01, .08, 1.04), fm, tops, WALL * .8 + .03, 1);
  }
  /* windows: sill, header, glass you can shoot out */
  R3.glass = new Map();
  if (wins.length) {
    const sillM = r3Mat(0x8a8f94);
    inst(new THREE.BoxGeometry(1, .9, 1), sillM, wins, .45, 1);
    inst(new THREE.BoxGeometry(1, WALL - 2.1, 1), sillM, wins, (WALL + 2.1) / 2, 1);
    const paneG = new THREE.PlaneGeometry(1, 1.2), paneM = new THREE.MeshPhongMaterial({ color: 0x9fc6dc, transparent: true, opacity: .2, shininess: 120, specular: 0xffffff, side: THREE.DoubleSide, depthWrite: false });
    const shardM = new THREE.MeshBasicMaterial({ map: tex.shard, transparent: true, side: THREE.DoubleSide, depthWrite: false });
    const frM = r3Mat(0xdedad2), fr = new THREE.InstancedMesh(new THREE.BoxGeometry(1, .06, .1), frM, wins.length * 4);
    wins.forEach(([x, y], i) => {
      const wi = G.win.get(y * Wd + x), hz = wi ? wi.horiz : true, r = hz ? 0 : Math.PI / 2, p = new THREE.Mesh(paneG, paneM), s = new THREE.Mesh(paneG, shardM);
      for (const m of [p, s]) { m.position.set(x + .5, 1.5, y + .5); m.rotation.y = r; m.renderOrder = 3; S.add(m); }
      p.visible = !(wi && wi.broken); s.visible = !p.visible; R3.glass.set(y * Wd + x, { pane: p, shard: s });
      [[0, .92, 1, 1], [0, 2.08, 1, 1], [-.48, 1.5, .06 / 1, 20], [.48, 1.5, .06, 20]].forEach(([o, h, sx, sy], j) => { d.position.set(x + .5 + (hz ? o : 0), h, y + .5 + (hz ? 0 : o)); d.rotation.set(0, r, 0); d.scale.set(sx, sy, 1); d.updateMatrix(); fr.setMatrixAt(i * 4 + j, d.matrix); });
    });
    d.scale.set(1, 1, 1); S.add(fr);
  }
  R3.fIdx = new Map(); const fAdd = (x, z, m, i) => { const k = z * G.w + x; (R3.fIdx.get(k) || R3.fIdx.set(k, []).get(k)).push([m, i]); };
  R3.crateM = inst(new THREE.BoxGeometry(.94, 1.45, .94), new THREE.MeshPhongMaterial({ map: tex.crate, shininess: 2 }), crates, .725, 1);
  const cg = new THREE.PlaneGeometry(1, 1); cg.rotateX(Math.PI / 2);
  inst(cg, new THREE.MeshPhongMaterial({ map: tex.ceil, shininess: 0 }), ceil, WALL);
  const lg = new THREE.PlaneGeometry(.55, .55); lg.rotateX(Math.PI / 2);
  const lamps = ceil.filter(([x, y]) => (x * 7 + y * 13) % 9 === 0);
  R3.lampPanel = inst(lg, new THREE.MeshBasicMaterial({ color: 0xdfe8f0 }), lamps, WALL - .01);
  R3.lamps = lamps.map(([x, y]) => ({ x: x + .5, y: y + .5, h: WALL - .25, fl: ((x * 31 + y * 7) % 5) === 0 }));
  /* furniture: one instanced mesh per part, turned by a quarter turn per tile */
  const geoOf = g => g[0] === 'pot' ? new THREE.CylinderGeometry(.2, .15, .4, 10) : g[0] === 'leaf' ? new THREE.IcosahedronGeometry(g[1], 1) : g[0] === 'barrel' ? new THREE.CylinderGeometry(.36, .36, 1.1, 14) : g[0] === 'band' ? new THREE.CylinderGeometry(.375, .375, .06, 14) : new THREE.BoxGeometry(...g);
  for (const [kind, parts] of Object.entries(FURN)) {
    const list = furnL[kind]; if (!list.length) continue;
    for (const [g, c, ox, oy, oz] of parts) {
      const m = new THREE.InstancedMesh(geoOf(g), r3Mat(c), list.length); d.scale.set(1, 1, 1);
      list.forEach(([x, z], i) => { const r = furnRot(x, z), cs = Math.cos(r), sn = Math.sin(r); d.position.set(x + .5 + ox * cs + oz * sn, oy, z + .5 - ox * sn + oz * cs); d.rotation.set(0, r, 0); d.updateMatrix(); m.setMatrixAt(i, d.matrix); fAdd(x, z, m, i); });
      m.castShadow = true; S.add(m);
    }
  }
  /* dumpsters fill a pair of outdoor cover tiles */
  for (const [x, y] of dumps) {
    const hz = tile(x + 1, y) === 'c', g = new THREE.Group(); g.position.set(x + (hz ? 1 : .5), 0, y + (hz ? .5 : 1)); g.rotation.y = hz ? 0 : Math.PI / 2;
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.05, .92), r3Mat(0x2f5a3a)); body.position.y = .62; g.add(body);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.94, .06, .98), r3Mat(0x1f3d28)); lid.position.y = 1.17; lid.rotation.x = -.06; g.add(lid);
    for (const s of [-1, 1]) for (const t of [-1, 1]) { const wh = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, .06, 8), r3Mat(0x111111)); wh.rotation.x = Math.PI / 2; wh.position.set(s * .8, .07, t * .38); g.add(wh); }
    g.traverse(o => { o.castShadow = true; }); S.add(g);
  }
  /* ---- the edge of the map: a fence or the rig's railing, then the world beyond ---- */
  const bl = [];
  for (let y = 0; y < Hd; y++) for (let x = 0; x < Wd; x++) if (border(x, y) && tile(x, y) === '#') bl.push([x, y, (y === 0 || y === Hd - 1) ? 0 : Math.PI / 2]);
  inst(new THREE.BoxGeometry(1, .3, .26), r3Mat(rig ? 0x4a4f54 : 0x7a7d80), bl, .15, 1);
  const fpl = new THREE.PlaneGeometry(1, rig ? 1.1 : 1.9); fpl.translate(0, (rig ? 1.1 : 1.9) / 2 + .3, 0);
  inst(fpl, new THREE.MeshLambertMaterial({ map: rig ? tex.rail : tex.fence, alphaTest: .45, transparent: false, side: THREE.DoubleSide }), bl, 0);
  const outLamps = [];
  if (rig) {
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshPhongMaterial({ map: tex.sea, color: 0x6f8fa0, shininess: 70, specular: 0x2a4a5a })); tex.sea.repeat.set(70, 70);
    sea.rotation.x = -Math.PI / 2; sea.position.set(Wd / 2, -7, Hd / 2); S.add(sea); R3.sea = sea;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(Wd + 7, 1.4, Hd + 7), r3Mat(0x2a2f34)); deck.position.set(Wd / 2, -.72, Hd / 2); S.add(deck);
    const legM = r3Mat(0x3c4146); for (const [lx, lz] of [[-2, -2], [Wd + 2, -2], [-2, Hd + 2], [Wd + 2, Hd + 2], [Wd / 2, -2], [Wd / 2, Hd + 2]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 7, 14), legM); l.position.set(lx, -4, lz); S.add(l); }
    const pipeM = new THREE.MeshPhongMaterial({ color: 0x7a5a2a, shininess: 30 }), pipes = new THREE.InstancedMesh(new THREE.CylinderGeometry(.22, .22, Hd + 4, 12), pipeM, 4);
    [[-1.2, .45], [-1.2, 1.05], [Wd + 1.2, .45], [-1.9, .45]].forEach(([px, h], i) => { d.position.set(px, h, Hd / 2); d.rotation.set(Math.PI / 2, 0, 0); d.updateMatrix(); pipes.setMatrixAt(i, d.matrix); }); d.rotation.set(0, 0, 0); S.add(pipes);
    const crane = new THREE.Group(), cy = r3Mat(0xc9a33a); crane.position.set(Wd + 3, 0, -3);
    const tw = new THREE.Mesh(new THREE.BoxGeometry(1.3, 15, 1.3), cy); tw.position.y = 7.5; crane.add(tw);
    for (let i = 1; i < 15; i += 1.5) { const b = new THREE.Mesh(new THREE.BoxGeometry(1.36, .12, 1.36), r3Mat(0x8a6a20)); b.position.y = i; crane.add(b); }
    const boom = new THREE.Mesh(new THREE.BoxGeometry(18, .55, .55), cy); boom.position.set(-8, 15.2, 2); boom.rotation.set(0, -.5, .18); crane.add(boom);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2, 1.6, 1.6), r3Mat(0x8a2a20)); cab.position.set(0, 15.6, 0); crane.add(cab);
    const hook = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 9, 4), r3Mat(0x222222)); hook.position.set(-14, 10.5, 8); crane.add(hook);
    S.add(crane);
    for (let x = 4; x < Wd; x += 10) for (const z of [-1.6, Hd + 1.6]) outLamps.push([x, z]);
  } else if (G.roof) {
    /* the building we stand on, and the city 30 m below */
    const bt = tex.wallE.clone(); bt.needsUpdate = true; bt.repeat.set(Wd / 2, 12);
    const blk = new THREE.Mesh(new THREE.BoxGeometry(Wd + .6, 30, Hd + .6), new THREE.MeshLambertMaterial({ map: bt })); blk.position.set(Wd / 2, -15.05, Hd / 2); S.add(blk);
    const gt = tex.asph.clone(); gt.needsUpdate = true; gt.repeat.set(80, 80);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshLambertMaterial({ map: gt })); ground.rotation.x = -Math.PI / 2; ground.position.set(Wd / 2, -30, Hd / 2); S.add(ground);
    const nb = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0x5a6068 }), 16); let ni = 0;
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, r = Math.max(Wd, Hd) * .8 + 10 + (i % 3) * 6, h = 20 + ((i * 37) % 23); d.position.set(Wd / 2 + Math.cos(a) * r, -30 + h / 2, Hd / 2 + Math.sin(a) * r); d.rotation.set(0, a, 0); d.scale.set(9, h, 9); d.updateMatrix(); nb.setMatrixAt(ni++, d.matrix); }
    d.scale.set(1, 1, 1); d.rotation.set(0, 0, 0); S.add(nb);
    /* helipad marking over the extraction tiles */
  } else {
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), new THREE.MeshLambertMaterial({ map: tex.grass })); tex.grass.repeat.set(1, 1);
    const gt = tex.grass.clone(); gt.needsUpdate = true; gt.repeat.set(150, 150); ground.material.map = gt;
    ground.rotation.x = -Math.PI / 2; ground.position.set(Wd / 2, -.03, Hd / 2); S.add(ground);
    const at = tex.asph.clone(); at.needsUpdate = true; at.repeat.set(40, 3); const roadM = new THREE.MeshPhongMaterial({ map: at, shininess: wet ? 50 : 4, specular: wet ? 0x3a3a3a : 0x080808 });
    const roadW = 7;
    for (const [w, h, x, z] of [[Wd + 2 * roadW, roadW, Wd / 2, -roadW / 2], [Wd + 2 * roadW, roadW, Wd / 2, Hd + roadW / 2], [roadW, Hd, -roadW / 2, Hd / 2], [roadW, Hd, Wd + roadW / 2, Hd / 2]]) {
      const r = new THREE.Mesh(new THREE.PlaneGeometry(w, h), roadM); r.rotation.x = -Math.PI / 2; r.position.set(x, -.015, z); S.add(r);
    }
    /* parked cars along the road */
    const cars = [];
    for (let x = 3; x < Wd - 3; x += 6.5) for (const z of [-3.6, Hd + 3.6]) if (Math.random() < .55) cars.push([x + rand(-.6, .6), z, (z < 0 ? 0 : Math.PI) + rand(-.05, .05)]);
    for (let z = 3; z < Hd - 3; z += 6.5) for (const x of [-3.6, Wd + 3.6]) if (Math.random() < .45) cars.push([x, z + rand(-.6, .6), Math.PI / 2 + (x < 0 ? 0 : Math.PI)]);
    if (cars.length) {
      const pal = [0x8a1f24, 0x2b4a7a, 0xc9c9c4, 0x1d1f22, 0x5d6b4a, 0xd0a030, 0x6a6e74];
      const body = new THREE.InstancedMesh(new THREE.BoxGeometry(4.2, .72, 1.82), new THREE.MeshPhongMaterial({ shininess: 60, specular: 0x444444 }), cars.length);
      const cabin = new THREE.InstancedMesh(new THREE.BoxGeometry(2.3, .6, 1.64), new THREE.MeshPhongMaterial({ color: 0x1a2128, shininess: 90, specular: 0x666666 }), cars.length);
      const wheel = new THREE.InstancedMesh(new THREE.CylinderGeometry(.36, .36, .24, 14), r3Mat(0x111111), cars.length * 4);
      const lights = new THREE.InstancedMesh(new THREE.BoxGeometry(.05, .12, .3), new THREE.MeshBasicMaterial({ color: 0xfff2c0 }), cars.length * 2);
      const put = (m, i, cx, cz, r, lx, ly, lz, rx = 0) => { const c = Math.cos(r), s = Math.sin(r); d.position.set(cx + lx * c + lz * s, ly, cz - lx * s + lz * c); d.rotation.set(rx, r, 0, 'YXZ'); d.updateMatrix(); m.setMatrixAt(i, d.matrix); };
      cars.forEach(([x, z, r], i) => {
        put(body, i, x, z, r, 0, .62, 0); body.setColorAt(i, col.setHex(pick(pal)));
        put(cabin, i, x, z, r, -.3, 1.28, 0);
        [[1.35, .86], [1.35, -.86], [-1.35, .86], [-1.35, -.86]].forEach(([a, b], j) => put(wheel, i * 4 + j, x, z, r, a, .36, b, Math.PI / 2));
        [.6, -.6].forEach((b, j) => put(lights, i * 2 + j, x, z, r, 2.1, .72, b));
      });
      d.rotation.order = 'XYZ'; d.rotation.set(0, 0, 0);
      for (const m of [body, cabin, wheel]) { m.castShadow = true; S.add(m); } S.add(lights);
    }
    for (let x = 5; x < Wd; x += 9) for (const z of [-1.3, Hd + 1.3]) outLamps.push([x, z]);
    for (let z = 5; z < Hd; z += 9) for (const x of [-1.3, Wd + 1.3]) outLamps.push([x, z]);
  }
  /* street lamps (or deck floodlights on the rig): real light when you are outside near one */
  if (outLamps.length) {
    const poleM = r3Mat(0x2a2d31), pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(.07, .1, 4.6, 8), poleM, outLamps.length), head = new THREE.InstancedMesh(new THREE.BoxGeometry(.6, .14, .3), new THREE.MeshBasicMaterial({ color: 0xfff0c8 }), outLamps.length);
    outLamps.forEach(([x, z], i) => { d.position.set(x, 2.3, z); d.updateMatrix(); pole.setMatrixAt(i, d.matrix); d.position.set(x, 4.55, z); d.updateMatrix(); head.setMatrixAt(i, d.matrix); R3.lamps.push({ x, y: z, h: 4.3, out: true, fl: false }); });
    pole.castShadow = true; S.add(pole); S.add(head);
  }
  /* soft glow around every light (Medium and up) */
  const hl = R3.lamps, hp = new Float32Array(hl.length * 3); hl.forEach((l, i) => hp.set([l.x, l.h + (l.out ? .2 : .2), l.y], i * 3));
  if (hl.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(hp, 3)); R3.halo = new THREE.Points(g, new THREE.PointsMaterial({ size: 1.1, map: tex.soft, color: 0xffe9c0, transparent: true, opacity: .32, depthWrite: false, blending: THREE.AdditiveBlending })); S.add(R3.halo); } else R3.halo = null;
  R3.holes = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex.hole, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 260);
  R3.holes.count = 0; R3.holeI = 0; R3.holes.frustumCulled = false; S.add(R3.holes);
  if (G.wx === 'rain') {
    const rg = new THREE.BufferGeometry(), RN = 320; rg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(RN * 6), 3).setUsage(THREE.DynamicDrawUsage));
    R3.rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0x9fb4c8, transparent: true, opacity: .4, depthWrite: false })); R3.rain.frustumCulled = false; S.add(R3.rain);
    R3.drops = Array.from({ length: RN }, () => ({ x: rand(-9, 9), y: rand(0, 6), z: rand(-9, 9) }));
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(80 * 3).fill(-50), 3).setUsage(THREE.DynamicDrawUsage));
    R3.splash = new THREE.Points(sg, new THREE.PointsMaterial({ size: .13, map: tex.soft, color: 0xc8d8e8, transparent: true, opacity: .7, depthWrite: false })); R3.splash.frustumCulled = false; S.add(R3.splash);
    R3.spl = Array.from({ length: 80 }, () => ({ t: 0 })); R3.splI = 0;
  } else { R3.rain = null; R3.splash = null; }
  const dg = new THREE.BoxGeometry(.98, WALL * .8, .08);
  for (const dr of G.doors.values()) {
    const g0 = new THREE.Group(); g0.position.set(dr.x + .5, 0, dr.y + .5); g0.rotation.y = dr.horiz ? 0 : -Math.PI / 2;
    const g1 = new THREE.Group(); g0.add(g1);
    dr._mat = new THREE.MeshLambertMaterial({ map: tex.door }); dr._mesh = new THREE.Mesh(dg, dr._mat); dr._mesh.castShadow = true; g1.add(dr._mesh); dr._g1 = g1;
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
  const mkPts = (size, blending, opacity, N = 700) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const p = new THREE.Points(g, new THREE.PointsMaterial({ size, map: tex.soft, vertexColors: true, transparent: true, opacity, depthWrite: false, blending, sizeAttenuation: true }));
    p.frustumCulled = false; p.renderOrder = 5; S.add(p); return p;
  };
  R3.ptsAdd = mkPts(.22, THREE.AdditiveBlending, 1);
  R3.ptsDark = mkPts(.13, THREE.NormalBlending, .95);
  R3.ptsSmoke = mkPts(2.4, THREE.NormalBlending, .32);
  R3.ptsPuff = mkPts(.62, THREE.NormalBlending, .36, 420);
  R3.ptsMist = mkPts(.55, THREE.NormalBlending, .45, 200);
  R3.shells = new THREE.InstancedMesh(new THREE.CylinderGeometry(.012, .012, .05, 6), new THREE.MeshPhongMaterial({ color: 0xd8b04a, shininess: 80, specular: 0x887744 }), 60); R3.shells.count = 0; R3.shells.frustumCulled = false; S.add(R3.shells);
  const tg = new THREE.BufferGeometry(), TN = 400;
  tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TN * 6), 3).setUsage(THREE.DynamicDrawUsage));
  tg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(TN * 6), 3).setUsage(THREE.DynamicDrawUsage));
  R3.tracers = new THREE.LineSegments(tg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false }));
  R3.tracers.frustumCulled = false; S.add(R3.tracers);
  R3.booms = [];
  for (let i = 0; i < 6; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.soft, color: 0xffa040, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); s.visible = false; S.add(s); R3.booms.push(s); }
  R3.pool = { nade: [], mine: [], strike: [] };
  R3.debris = []; R3.pBody = null;
  R3.corpses = []; R3.deathT = 0; R3.lastDecal = 0; R3.vmId = null; R3.walk = 0; R3.lastMf = 0; R3.vmKick = 0; R3.swapT = 0;
  G.dd = 0;
  if (R3.crateM) crates.forEach(([x, z], i) => fAdd(x, z, R3.crateM, i));
  R3.trucks = G.trucks.map(t => {
    const g = new THREE.Group(); g.position.set(t.tx + 2, 0, t.ty + 1); S.add(g);
    const paint = new THREE.MeshPhongMaterial({ color: 0x4a5a32, shininess: 20 }), dark = r3Mat(0x1d1f22), glass = new THREE.MeshPhongMaterial({ color: 0x223040, shininess: 90, specular: 0x666666 });
    const box = new THREE.Mesh(new THREE.BoxGeometry(2.7, 1.9, 1.9), paint); box.position.set(-.55, 1.45, 0); g.add(box);
    const tarp = new THREE.Mesh(new THREE.CylinderGeometry(.95, .95, 2.7, 12, 1, false, 0, Math.PI), new THREE.MeshLambertMaterial({ color: 0x5d6a3e })); tarp.rotation.z = Math.PI / 2; tarp.rotation.y = Math.PI / 2; tarp.rotation.x = -Math.PI / 2; tarp.position.set(-.55, 2.4, 0);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.5, 1.85), paint); cab.position.set(1.45, 1.25, 0); g.add(cab);
    const ws = new THREE.Mesh(new THREE.BoxGeometry(.05, .55, 1.6), glass); ws.position.set(2.03, 1.6, 0); g.add(ws);
    const base = new THREE.Mesh(new THREE.BoxGeometry(3.95, .35, 1.7), dark); base.position.set(0, .55, 0); g.add(base);
    for (const x of [-1.4, -.5, 1.4]) for (const z of [-.88, .88]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.4, .4, .28, 14), dark); w.rotation.x = Math.PI / 2; w.position.set(x, .4, z); g.add(w); }
    const fuel = new THREE.Mesh(new THREE.CylinderGeometry(.22, .22, .8, 10), r3Mat(0x8a8f94)); fuel.rotation.z = Math.PI / 2; fuel.position.set(.6, .6, .95); g.add(fuel);
    const blob = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 2.4), new THREE.MeshBasicMaterial({ map: tex.blob, transparent: true, depthWrite: false, opacity: .7 })); blob.rotation.x = -Math.PI / 2; blob.position.y = .02; g.add(blob);
    g.traverse(o => { if (o.isMesh && o !== blob) o.castShadow = true; });
    return { g, t, mats: [paint], burnt: false };
  });
  /* fuse box, alarm panel, cameras */
  const onWall = (f, h, w, hh, dpt, col) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, hh, dpt), r3Mat(col)); m.position.set(f.x * U - f.nx * (.5 * U * 0) + f.nx * dpt / 2, h, f.y * U + f.ny * dpt / 2); m.rotation.y = -f.ang + Math.PI / 2; S.add(m); return m; };
  R3.gadgets = [];
  if (G.fuse) { const m = onWall(G.fuse, 1.35, .42, .55, .14, 0x6d7580); const l = new THREE.Mesh(new THREE.BoxGeometry(.3, .08, .02), new THREE.MeshBasicMaterial({ color: 0xe8c02a })); l.position.set(0, .16, .075); m.add(l); const led = new THREE.Mesh(new THREE.BoxGeometry(.05, .05, .02), new THREE.MeshBasicMaterial({ color: 0x30ff60 })); led.position.set(.12, -.15, .075); m.add(led); R3.fuseLed = led; }
  if (G.alarm) { const m = onWall(G.alarm, 1.45, .34, .34, .1, 0xb3241c); const bt = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, .05, 14), new THREE.MeshBasicMaterial({ color: 0xffd040 })); bt.rotation.x = Math.PI / 2; bt.position.z = .06; m.add(bt);
    const bc = new THREE.Mesh(new THREE.SphereGeometry(.09, 10, 8), new THREE.MeshBasicMaterial({ color: 0x551010 })); bc.position.set(0, .3, .03); m.add(bc); R3.alarmBulb = bc; R3.alarmM = m; }
  R3.camsM = G.cams.map(c => {
    const g = new THREE.Group(); g.position.set(c.x * U + c.nx * .08, WALL - .35, c.y * U + c.ny * .08); S.add(g);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(.06, .2, .06), r3Mat(0x2a2d31)); arm.position.y = .1; g.add(arm);
    const head = new THREE.Group(); g.add(head);
    const body = new THREE.Mesh(new THREE.BoxGeometry(.34, .14, .16), r3Mat(0xd8dadc)); body.position.x = .12; head.add(body);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, .04, 12), r3Mat(0x111111)); lens.rotation.z = Math.PI / 2; lens.position.x = .3; head.add(lens);
    const led = new THREE.Mesh(new THREE.SphereGeometry(.025, 6, 6), new THREE.MeshBasicMaterial({ color: 0xff2020 })); led.position.set(.26, .06, .05); head.add(led);
    return { g, head, led, c };
  });
  R3.dk = 1;
  r3Tier();
}
/* ---------- soldiers: rounded bodies with knees and elbows; arms reach for the gun with a little IK ---------- */
const CAP = (r, len) => new THREE.CapsuleGeometry(r, len, 3, 8);
const _h = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _e = new THREE.Vector3(), Y1 = new THREE.Vector3(0, 1, 0);
function r3Seg(m, A, B) { m.position.copy(A).add(B).multiplyScalar(.5); _c.subVectors(B, A).normalize(); m.quaternion.setFromUnitVectors(Y1, _c); }
function r3Arm(a, hx, hy, hz) {
  const S = a.s, H = _a.set(hx, hy, hz), dv = _b.subVectors(H, S), L = Math.min(dv.length(), a.L1 + a.L2 - .002); dv.normalize();
  const cos = clamp((a.L1 * a.L1 + L * L - a.L2 * a.L2) / (2 * a.L1 * L), -1, 1), sin = Math.sqrt(1 - cos * cos);
  const pole = _c.set(-.35, -1, a.side * .9); pole.addScaledVector(dv, -pole.dot(dv)).normalize();
  _e.copy(S).addScaledVector(dv, a.L1 * cos).addScaledVector(pole, a.L1 * sin);
  const hand = _h.copy(S).addScaledVector(dv, L);
  r3Seg(a.up, S, _e); r3Seg(a.lo, _e, hand); a.hand.position.copy(hand);
}
const HANDS = { rifle: [[.3, .43, .09], [.5, .46, -.03]], pistol: [[.42, .5, .07], [.4, .48, -.05]], shield: [[.42, .5, .1], [.3, .42, -.2]], up: [[.06, 1.0, .24], [.06, 1.0, -.24]], cuff: [[-.2, .14, .09], [-.2, .14, -.09]] };
function r3Pose(u, pose, ph, rl) {
  let [R, Lh] = HANDS[pose] || HANDS.rifle;
  if (pose === 'run') { const s = Math.sin(ph) * .22; R = [s, .14, .27]; Lh = [-s, .14, -.27]; }
  if (rl > 0) Lh = [Lh[0] + (.24 - Lh[0]) * rl, Lh[1] + (.26 - Lh[1]) * rl, Lh[2] + (.05 - Lh[2]) * rl];
  r3Arm(u.armR, ...R); r3Arm(u.armL, ...Lh);
}
function r3Gun(o, par, M) {
  const g = new THREE.Group(), L = .25 + (o.gun || 18) * .02, dark = M('#141619'), mid = M('#2a2d31'), pist = (o.gun || 18) <= 11;
  const box = (w, h, dd, x, y, z, m = dark) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, dd), m); b.position.set(x, y, z); g.add(b); return b; };
  if (pist) { box(.2, .07, .05, .08, 0, 0); box(.05, .1, .045, 0, -.06, 0, mid); g.userData.len = .2; }
  else {
    box(L * .55, .09, .07, L * .2, 0, 0); box(L * .45, .035, .035, L * .65, .015, 0, mid);
    box(.06, .13, .05, L * .22, -.09, 0, mid).rotation.z = -.2; box(.2, .07, .05, -.12, -.02, 0);
    if (o.kind === 'sniper') { const s = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .22, 8), dark); s.rotation.z = Math.PI / 2; s.position.set(L * .2, .08, 0); g.add(s); }
    if (o.kind === 'boss' || o.wpn === 'lmg') box(.12, .12, .14, L * .25, -.1, 0, mid);
    if (o.wpn === 'shotgun') box(L * .3, .05, .05, L * .55, -.04, 0, M('#4a3424'));
    g.userData.len = L;
  }
  par.add(g); return g;
}
function r3Soldier(o, civ) {
  const k = civ ? 1 : clamp(o.r / 11, .9, 1.6), kind = civ ? 'civ' : o.kind || 'grunt';
  const g = new THREE.Group(), mats = [], u = g.userData;
  const M = c => { const m = new THREE.MeshLambertMaterial({ color: c }); mats.push(m); return m; };
  const mesh = (geo, m, par, x = 0, y = 0, z = 0) => { const ms = new THREE.Mesh(geo, m); ms.position.set(x, y, z); par.add(ms); return ms; };
  const cloth = M(civ ? '#d9b13b' : o.col), vestM = M(civ ? '#a3842a' : o.vest), pants = M(civ ? '#3b4a63' : kind === 'hvt' ? '#2a2c30' : '#2f312c'), skin = M('#c99a74'), boot = M('#1b1c1e'), glove = civ || kind === 'hvt' ? skin : M('#222326');
  u.legs = []; u.knees = [];
  for (const z of [-.1, .1]) {
    const hip = new THREE.Group(); hip.position.set(0, .86, z); g.add(hip);
    mesh(CAP(.075, .28), pants, hip, 0, -.21, 0);
    const knee = new THREE.Group(); knee.position.y = -.42; hip.add(knee);
    mesh(CAP(.065, .28), pants, knee, 0, -.2, 0);
    mesh(new THREE.BoxGeometry(.21, .09, .11), boot, knee, .035, -.395, 0);
    u.legs.push(hip); u.knees.push(knee);
  }
  const body = new THREE.Group(); body.position.y = .86; g.add(body); u.body = body;
  mesh(new THREE.SphereGeometry(.13, 10, 8), pants, body, 0, .03, 0).scale.set(.9, .7, 1.4);
  mesh(CAP(.15, .28), cloth, body, 0, .34, 0).scale.set(.82, 1, 1.3);
  const heavy = kind === 'heavy' || kind === 'boss';
  if (!civ && kind !== 'hvt') {
    const v = mesh(new THREE.BoxGeometry(.26, .34, .4), vestM, body, .01, .37, 0); if (heavy) v.scale.set(1.15, 1.06, 1.1);
    for (const z of [-.1, 0, .1]) mesh(new THREE.BoxGeometry(.05, .1, .07), vestM, body, .15 * (heavy ? 1.12 : 1), .28, z);
    if (heavy) for (const z of [-.24, .24]) mesh(new THREE.SphereGeometry(.09, 8, 6), vestM, body, 0, .56, z);
  }
  if (kind === 'hvt') { mesh(new THREE.BoxGeometry(.02, .3, .05), M('#7a1515'), body, .135, .42, 0); }
  if (kind === 'flamer') { for (const z of [-.09, .09]) { const t = mesh(new THREE.CylinderGeometry(.08, .08, .5, 10), M('#b8461e'), body, -.21, .4, z); t.castShadow = true; } mesh(new THREE.BoxGeometry(.06, .06, .26), M('#2b2b2b'), body, -.21, .66, 0); }
  if (kind === 'rusher') { mesh(new THREE.BoxGeometry(.36, .12, .5), M('#c9a33a'), body, .01, .14, 0); u.beacon = new THREE.Mesh(new THREE.BoxGeometry(.09, .09, .09), new THREE.MeshBasicMaterial({ color: 0xff2222 })); u.beacon.position.set(.2, .34, 0); body.add(u.beacon); }
  mesh(new THREE.CylinderGeometry(.055, .06, .1, 8), skin, body, .01, .62, 0);
  const head = new THREE.Group(); head.position.set(.01, .74, 0); body.add(head);
  mesh(new THREE.SphereGeometry(.13, 12, 10), kind === 'boss' ? M(o.head) : skin, head).scale.set(1, 1.08, .95);
  const hc = civ ? '#3b2a1e' : o.head;
  let hel = null;
  if (civ || kind === 'hvt') { const hair = mesh(new THREE.SphereGeometry(.137, 12, 8, 0, TAU, 0, Math.PI / 2.1), M(civ ? hc : '#2a2420'), head, -.012, .02, 0); hair.scale.y = .9; }
  else if (kind === 'sniper') { hel = new THREE.Group(); head.add(hel); hel.position.y = .07; mesh(new THREE.CylinderGeometry(.22, .22, .02, 14), M(hc), hel); mesh(new THREE.CylinderGeometry(.12, .14, .1, 12), M(hc), hel, 0, .05, 0); }
  else if (kind === 'rusher') { hel = mesh(new THREE.SphereGeometry(.14, 12, 8, 0, TAU, 0, Math.PI / 2), M(hc), head, -.01, .02, 0); }
  else { hel = mesh(new THREE.SphereGeometry(.155, 12, 8, 0, TAU, 0, Math.PI / 2), M(hc), head, -.005, .015, 0); hel.scale.y = .95;
    if (heavy || kind === 'shield') mesh(new THREE.BoxGeometry(.04, .1, .24), new THREE.MeshLambertMaterial({ color: kind === 'shield' ? 0x9fc3e6 : 0x15171a, transparent: kind === 'shield', opacity: .6 }), head, .14, .0, 0); }
  if (!civ && kind !== 'hvt' && kind !== 'boss') mesh(new THREE.BoxGeometry(.03, .05, .2), M('#1c1d1f'), head, .125, -.045, 0);
  const mkArm = side => {
    const a = { s: new THREE.Vector3(0, .56, side * .21), L1: .28, L2: .27, side };
    a.up = mesh(CAP(.055, .18), cloth, body); a.lo = mesh(CAP(.05, .17), civ || kind === 'hvt' ? cloth : cloth, body); a.hand = mesh(new THREE.SphereGeometry(.05, 8, 6), glove, body);
    return a;
  };
  u.armR = mkArm(1); u.armL = mkArm(-1);
  u.pose = civ ? 'up' : kind === 'rusher' ? 'run' : kind === 'shield' ? 'shield' : (o.gun || 18) <= 11 ? 'pistol' : 'rifle';
  if (!civ && o.gun) {
    const gun = r3Gun(o, body, M); u.gunM = gun;
    if (u.pose === 'rifle') gun.position.set(.27, .45, .07); else gun.position.set(.42, .52, kind === 'shield' ? .1 : .02);
    u.muzzle = new THREE.Sprite(new THREE.SpriteMaterial({ map: R3.tex.flash, color: 0xffd080, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    u.muzzle.position.set(gun.userData.len + .12, .02, 0); u.muzzle.scale.setScalar(.45); u.muzzle.visible = false; gun.add(u.muzzle);
  }
  if (kind === 'shield') { mesh(new THREE.BoxGeometry(.05, 1.05, .6), M('#3d4e62'), body, .42, .2, -.1); mesh(new THREE.BoxGeometry(.06, .1, .34), new THREE.MeshLambertMaterial({ color: 0x9fc3e6 }), body, .43, .56, -.1); }
  r3Pose(u, u.pose, 0, 0);
  u.blob = new THREE.Mesh(new THREE.PlaneGeometry(.9, .9), new THREE.MeshBasicMaterial({ map: R3.tex.blob, transparent: true, depthWrite: false, opacity: .8 })); u.blob.rotation.x = -Math.PI / 2; u.blob.position.y = .015; u.blob.renderOrder = 2; g.add(u.blob);
  g.traverse(m => { if (m.isMesh && m !== u.blob) m.castShadow = true; });
  g.scale.setScalar(k);
  Object.assign(u, { mats, hel, k, kind, phase: Math.random() * 6, arms: [u.armR, u.armL] });
  R3.scene.add(g);
  return g;
}
function r3Dog(o) {
  const g = new THREE.Group(), u = g.userData; u.dog = true; u.mats = []; u.legs = []; u.phase = Math.random() * 6;
  const M = c => { const m = new THREE.MeshLambertMaterial({ color: c }); u.mats.push(m); return m; };
  const fur = M(o.col), dark = M('#2a1d12');
  const body = new THREE.Group(); body.position.y = .5; g.add(body); u.body = body;
  const torso = new THREE.Mesh(CAP(.15, .5), fur); torso.rotation.z = Math.PI / 2; torso.scale.set(1, 1, .85); body.add(torso);
  const chest = new THREE.Mesh(new THREE.SphereGeometry(.17, 10, 8), fur); chest.position.set(.22, .03, 0); body.add(chest);
  const neck = new THREE.Mesh(CAP(.08, .14), fur); neck.position.set(.36, .12, 0); neck.rotation.z = -.8; body.add(neck);
  const head = new THREE.Group(); head.position.set(.44, .24, 0); body.add(head); u.head = head;
  head.add(new THREE.Mesh(new THREE.BoxGeometry(.2, .16, .16), fur));
  const snout = new THREE.Mesh(new THREE.BoxGeometry(.16, .09, .1), dark); snout.position.set(.15, -.03, 0); head.add(snout);
  for (const z of [-.06, .06]) { const e = new THREE.Mesh(new THREE.ConeGeometry(.04, .1, 4), dark); e.position.set(-.03, .12, z); head.add(e); }
  const col = new THREE.Mesh(new THREE.TorusGeometry(.085, .018, 6, 12), M('#b02a2a')); col.position.set(.36, .08, 0); col.rotation.y = Math.PI / 2; body.add(col);
  const tail = new THREE.Mesh(CAP(.025, .22), dark); tail.position.set(-.33, .1, 0); tail.rotation.z = .9; body.add(tail); u.tail = tail;
  for (const [x, z] of [[.2, -.09], [.2, .09], [-.22, -.09], [-.22, .09]]) { const l = new THREE.Group(); l.position.set(x, -.05, z); body.add(l); const m = new THREE.Mesh(CAP(.035, .36), fur); m.position.y = -.2; l.add(m); u.legs.push(l); }
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(1, .55), new THREE.MeshBasicMaterial({ map: R3.tex.blob, transparent: true, depthWrite: false, opacity: .55 })); blob.rotation.x = -Math.PI / 2; blob.position.y = .015; g.add(blob); u.blob = blob;
  g.traverse(x => { if (x.isMesh && x !== blob) x.castShadow = true; });
  R3.scene.add(g); return g;
}
function r3Kneel(u, g, on) {
  u.legs[0].rotation.z = on ? 1.5 : 0; u.knees[0].rotation.z = on ? -1.55 : 0;
  u.legs[1].rotation.z = on ? -.05 : 0; u.knees[1].rotation.z = on ? -1.5 : 0;
  g.position.y = on ? -.42 * u.k : 0;
}
/* a small quadcopter with a gun under it */
function r3Drone(o) {
  const g = new THREE.Group(), mats = [], u = g.userData;
  const M = c => { const m = new THREE.MeshLambertMaterial({ color: c }); mats.push(m); return m; };
  const dark = M('#2b2f34'), mid = M('#4a5057');
  const body = new THREE.Mesh(new THREE.BoxGeometry(.34, .12, .26), dark); g.add(body);
  const top = new THREE.Mesh(new THREE.SphereGeometry(.12, 10, 6, 0, TAU, 0, Math.PI / 2), mid); top.position.y = .05; top.scale.set(1.3, .6, 1); g.add(top);
  u.rotors = [];
  for (const [x, z] of [[.24, .24], [.24, -.24], [-.24, .24], [-.24, -.24]]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(.3, .03, .03), dark); arm.position.set(x / 2, .02, z / 2); arm.rotation.y = Math.atan2(-z, x); g.add(arm);
    const mot = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, .06, 8), mid); mot.position.set(x, .05, z); g.add(mot);
    const rot = new THREE.Mesh(new THREE.CircleGeometry(.15, 16), new THREE.MeshBasicMaterial({ color: 0x999999, transparent: true, opacity: .32, side: THREE.DoubleSide, depthWrite: false })); rot.rotation.x = -Math.PI / 2; rot.position.set(x, .085, z); g.add(rot);
    const bl = new THREE.Mesh(new THREE.BoxGeometry(.28, .005, .025), dark); bl.position.set(x, .088, z); g.add(bl); u.rotors.push(bl);
  }
  const gun = new THREE.Mesh(new THREE.BoxGeometry(.22, .05, .05), M('#141619')); gun.position.set(.12, -.09, 0); g.add(gun); u.gunM = gun;
  u.beacon = new THREE.Mesh(new THREE.SphereGeometry(.025, 6, 4), new THREE.MeshBasicMaterial({ color: 0xff2020 })); u.beacon.position.set(.17, .0, 0); g.add(u.beacon);
  u.muzzle = new THREE.Sprite(new THREE.SpriteMaterial({ map: R3.tex.flash, color: 0xffd080, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); u.muzzle.position.set(.3, -.09, 0); u.muzzle.scale.setScalar(.3); u.muzzle.visible = false; g.add(u.muzzle);
  u.blob = new THREE.Mesh(new THREE.PlaneGeometry(.8, .8), new THREE.MeshBasicMaterial({ map: R3.tex.blob, transparent: true, depthWrite: false, opacity: .55 })); u.blob.rotation.x = -Math.PI / 2; u.blob.renderOrder = 2; g.add(u.blob);
  g.traverse(m => { if (m.isMesh && m.material.isMeshLambertMaterial) m.castShadow = true; });
  Object.assign(u, { mats, drone: true, k: 1, phase: Math.random() * 6, legs: [], arms: [] });
  R3.scene.add(g); return g;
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
/* ---------- your hands and gun ---------- */
const opKey = () => { const o = save.op || {}; return [o.camo, o.gloves, o.charm].join(','); };
let camoT = null, camoK = '';
function camoTex() {
  const c = opGet('camo'); if (camoT && camoK === c[0]) return camoT;
  if (camoT) camoT.dispose(); camoK = c[0];
  camoT = r3Tex(64, 64, (x, w, h) => { const [a, b, d] = c[2], r = mulberry(c[0].length * 77 + 5); x.fillStyle = a; x.fillRect(0, 0, w, h);
    for (const col of [b, d]) { x.fillStyle = col; for (let i = 0; i < 9; i++) { x.beginPath(); x.ellipse(r() * w, r() * h, 5 + r() * 9, 3 + r() * 6, r() * 3, 0, TAU); x.fill(); } }
    if (c[0] === 'tiger') { x.fillStyle = '#111'; for (let i = 0; i < 7; i++) x.fillRect(0, i * 9 + r() * 4, w, 2 + r() * 2); }
    if (c[0] === 'urban' || c[0] === 'arctic') { x.globalAlpha = .5; for (let i = 0; i < 40; i++) { x.fillStyle = r() < .5 ? b : d; x.fillRect((r() * 16 | 0) * 4, (r() * 16 | 0) * 4, 4, 4); } x.globalAlpha = 1; } }, true);
  camoT.repeat.set(1.5, 3); return camoT;
}
function vmGlove(par, x, y, z, right) {
  const h = new THREE.Group(); h.position.set(x, y, z); par.add(h);
  const gc = new THREE.Color(opGet('gloves')[2]), gm = r3Mat(gc), pad = r3Mat(gc.clone().multiplyScalar(1.4));
  const palm = new THREE.Mesh(new THREE.BoxGeometry(.085, .075, .1), gm); h.add(palm);
  for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(CAP(.012, .045), gm); f.rotation.x = Math.PI / 2 - .5; f.position.set(-.032 + i * .021, -.045, -.04); h.add(f); }
  const kn = new THREE.Mesh(new THREE.BoxGeometry(.088, .02, .05), pad); kn.position.set(0, .035, -.02); h.add(kn);
  const th = new THREE.Mesh(CAP(.014, .04), gm); th.rotation.z = right ? .9 : -.9; th.position.set(right ? -.05 : .05, -.01, -.03); h.add(th);
  return h;
}
function vmBuild(id) {
  const g = R3.vmG;
  while (g.children.length) { const c = g.children.pop(); c.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); }
  const w = WEAPONS[id], st = ws(id), cls = w.cls, col = st.skin === '#121416' ? '#3a4047' : st.skin, shield = cls === 'Shield';
  const B = (a, b, c) => new THREE.BoxGeometry(a, b, c);
  const gun = new THREE.Group(); gun.scale.setScalar(.78); g.add(gun); R3.vmGun = gun;
  const add = (geo, c, x, y, z, par = gun) => { const m = new THREE.Mesh(geo, typeof c === 'object' ? c : new THREE.MeshPhongMaterial({ color: c, shininess: 28, specular: 0x222222 })); m.position.set(x, y, z); par.add(m); return m; };
  const L = cls === 'Pistol' || shield ? .22 : cls === 'SMG' ? .4 : cls === 'Shotgun' ? .56 : cls === 'Sniper' ? .72 : cls === 'LMG' ? .62 : id === 'xbow' ? .5 : .52;
  const fat = id === 'gl' ? 1.6 : cls === 'LMG' ? 1.25 : 1;
  add(B(.075 * fat, .1 * fat, L * .55), col, 0, 0, -L * .27);
  add(B(.032 * fat, .032 * fat, L * .55), '#1a1c1f', 0, .022, -L * .55 - L * .27);
  if (st.supp) add(B(.05, .05, .14), '#222', 0, .022, -L * 1.1 - .07);
  R3.vmMag = null;
  if (w.mag > 2 && cls !== 'Shotgun' && id !== 'gl') { const mg = add(B(.05, cls === 'LMG' ? .1 : .15, .08), '#25282c', 0, -.11, -L * .3); mg.rotation.x = -.15; mg.userData.base = mg.position.clone(); R3.vmMag = mg; }
  if (cls === 'Shotgun') add(B(.06, .05, L * .4), '#4a3424', 0, -.05, -L * .7);
  if (cls !== 'Pistol' && cls !== 'SMG' && !shield) add(B(.065, .09, .2), col, 0, -.02, .1);
  add(B(.05, .1, .06), '#25282c', 0, -.09, -.02).rotation.x = .3;
  /* sights: scope, iron sights or a red dot, lined up with the middle of the screen when you aim */
  let sy = .066;
  R3.vmDot = null;
  if (cls === 'Sniper') { add(new THREE.CylinderGeometry(.03, .03, .26, 12), '#111', 0, .09, -L * .3).rotation.x = Math.PI / 2; add(B(.02, .04, .03), '#111', 0, .06, -L * .3); sy = .09; }
  else if (cls === 'Pistol' || shield || id === 'xbow' || id === 'gl') { add(B(.012, .022, .015), '#111', -.014, .06, -.02); add(B(.012, .022, .015), '#111', .014, .06, -.02); add(B(.01, .03, .012), '#111', 0, .064, -L * .92); sy = .066; }
  else {
    const y = .088, z = -L * .12, fm = '#15171a';
    add(B(.05, .018, .07), fm, 0, .058, z); add(B(.008, .05, .02), fm, -.026, y, z); add(B(.008, .05, .02), fm, .026, y, z); add(B(.06, .008, .02), fm, 0, y + .026, z);
    add(new THREE.PlaneGeometry(.044, .042), new THREE.MeshBasicMaterial({ color: 0x88aacc, transparent: true, opacity: .16, depthWrite: false }), 0, y, z);
    const dot = new THREE.Sprite(new THREE.SpriteMaterial({ map: R3.tex.dot, depthTest: false, transparent: true, blending: THREE.AdditiveBlending })); dot.scale.setScalar(.007); dot.position.set(0, y, z - .002); dot.renderOrder = 10; gun.add(dot); R3.vmDot = dot;
    sy = y;
  }
  if (id === 'xbow') add(B(.5, .025, .04), '#2a2d31', 0, .02, -L * .95);
  if (st.laser) add(B(.025, .025, .06), '#a01010', .05, -.01, -L * .7);
  /* right hand on the grip, left hand on the front (moves for reloads) */
  const slv = new THREE.MeshLambertMaterial({ map: camoTex() });
  add(B(.1, .1, .4), slv, .03, -.16, .26).rotation.x = .35;
  vmGlove(gun, .005, -.07, .02, true);
  const lh = new THREE.Group(); gun.add(lh); R3.vmLH = lh;
  const lz = shield ? -.08 : -L * .62, ly = shield ? -.14 : -.05;
  lh.position.set(shield ? -.06 : 0, ly, lz); lh.userData.base = lh.position.clone();
  const fore = add(B(.095, .095, .5), slv, -.09, -.08, .25, lh); fore.rotation.x = .3; fore.rotation.y = -.35;
  vmGlove(lh, 0, 0, 0, false);
  R3.vmShield = null;
  if (shield) {
    const sh = new THREE.Group(); g.add(sh); sh.position.set(-.24, -.12, -.46); sh.rotation.set(0, .32, 0); R3.vmShield = sh;
    const pm = new THREE.MeshPhongMaterial({ color: 0x223040, transparent: true, opacity: .6, shininess: 90, specular: 0x555555, depthWrite: false });
    const s1 = new THREE.Mesh(B(.42, .62, .02), pm); sh.add(s1);
    const win = new THREE.Mesh(B(.3, .09, .025), new THREE.MeshBasicMaterial({ color: 0x9fc3e6, transparent: true, opacity: .35, depthWrite: false })); win.position.set(0, .18, 0); sh.add(win);
    const rim = new THREE.Mesh(B(.44, .02, .03), r3Mat(0x111111)); rim.position.y = .31; sh.add(rim); const rim2 = rim.clone(); rim2.position.y = -.31; sh.add(rim2);
  }
  const knife = new THREE.Group(); knife.visible = false; g.add(knife); R3.vmKnife = knife;
  add(B(.03, .05, .26), '#c9ced4', 0, 0, -.18, knife); add(B(.04, .06, .12), '#222', 0, 0, -.01, knife);
  R3.vmFlash = new THREE.Sprite(new THREE.SpriteMaterial({ map: R3.tex.flash, color: 0xffe0a0, blending: THREE.AdditiveBlending, depthTest: false, transparent: true }));
  R3.vmFlash.position.set(0, .022, -L * 1.1 - (st.supp ? .16 : .04)); R3.vmFlash.visible = false; gun.add(R3.vmFlash);
  /* gun charm hanging off the left side */
  R3.vmCharm = null; const ch = opGet('charm');
  if (ch[0] && !shield) {
    const piv = new THREE.Group(); piv.position.set(-.045 * fat, -.02, -L * .42); gun.add(piv); R3.vmCharm = piv;
    add(B(.004, .05, .004), '#aaa', 0, -.025, 0, piv);
    const cm = new THREE.MeshPhongMaterial({ color: ch[2], shininess: 60, specular: 0x444444 });
    if (ch[0] === 'tag') add(B(.006, .04, .026), cm, 0, -.07, 0, piv);
    else if (ch[0] === 'dice') { add(B(.026, .026, .026), cm, 0, -.065, 0, piv); add(B(.028, .006, .006), '#111', 0, -.065, 0, piv); }
    else if (ch[0] === 'gem') { const m = add(new THREE.OctahedronGeometry(.02), cm, 0, -.07, 0, piv); m.scale.y = 1.5; }
    else if (ch[0] === 'star') add(new THREE.CylinderGeometry(.022, .022, .006, 5), cm, 0, -.07, 0, piv).rotation.x = Math.PI / 2;
    else if (ch[0] === 'heart') { const m = add(new THREE.SphereGeometry(.016, 8, 6), cm, -.008, -.064, 0, piv); add(new THREE.SphereGeometry(.016, 8, 6), cm, .008, -.064, 0, piv); add(new THREE.ConeGeometry(.022, .03, 8), cm, 0, -.084, 0, piv).rotation.x = Math.PI; m.scale.set(1, 1, .6); }
    else { add(new THREE.SphereGeometry(.018, 8, 6), cm, 0, -.066, 0, piv); add(B(.022, .012, .016), cm, 0, -.082, .002, piv); }
  }
  R3.vmL = L; R3.vmId = id + '|' + st.skin + '|' + opKey(); R3.vmSightY = sy * .78; R3.vmNoMag = !R3.vmMag;
}
function r3Proj(x, h, y) {
  const v = R3.v.set(x * U, h, y * U).project(R3.cam);
  if (v.z > 1 || v.z < -1) return null;
  return { x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H, on: Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1 };
}
const PK = { b: [.55, .06, .07], d: [.35, .24, .14], c: [.85, .7, .3], u: [.62, .6, .56] };
function r3Particles(dt) {
  const P = G.p, add = R3.ptsAdd.geometry, dark = R3.ptsDark.geometry, sm = R3.ptsSmoke.geometry, pf = R3.ptsPuff.geometry, mi = R3.ptsMist.geometry;
  const ap = add.attributes.position.array, ac = add.attributes.color.array, dp = dark.attributes.position.array, dc = dark.attributes.color.array, sp = sm.attributes.position.array, sc = sm.attributes.color.array;
  const pp = pf.attributes.position.array, pc = pf.attributes.color.array, mp = mi.attributes.position.array, mc = mi.attributes.color.array;
  let na = 0, nd = 0, ns = 0, np = 0, nm = 0, nc = 0;
  const sh = R3.shells, d = R3.dummy;
  for (const p of G.parts) {
    if (p.k === 't') continue;
    if (p.vh === undefined) {
      if (p.h === undefined) p.h = { b: 1.15, s: 1.35, m: p.smoke ? rand(.2, 1.8) : 1, d: .7, e: .9, c: 1.3, x: 1, f: 1, r: 1.3 }[p.k] || 1;
      p.vh = p.k === 'b' || p.k === 'd' ? rand(.5, 2.5) : p.k === 's' ? rand(-1, 2.5) : p.k === 'm' ? (p.gs ? rand(.15, .4) : rand(.05, .35)) : p.k === 'e' ? rand(.8, 3) : p.k === 'u' ? rand(-.15, .25) : p.k === 'c' ? rand(1, 2) : p.k === 'r' ? rand(-.2, .3) : 0;
      if (p.k === 'x' || p.k === 'f') {
        const s = R3.booms.find(b => !b.visible); if (s) { s.visible = true; s.userData.p = p; s.material.color.setHex(p.k === 'f' ? 0xffffff : 0xffa040); s.position.set(p.x * U, 1, p.y * U); }
        R3.boomL.position.set(p.x * U, 1.2, p.y * U); R3.boomL.color.setHex(p.k === 'f' ? 0xffffff : 0xff9a40); R3.boomL.intensity = p.k === 'f' ? 3 : 2.5;
      }
    }
    if (p.k === 'b' || p.k === 'd' || p.k === 's' || p.k === 'c') { p.vh -= 9.8 * dt; p.h += p.vh * dt; if (p.h < .02) { p.h = .02; p.vh = p.k === 'c' && Math.abs(p.vh) > 1 ? -p.vh * .3 : 0; } }
    else p.h += p.vh * dt;
    const x = p.x * U, z = p.y * U, a = clamp(p.life / p.max, 0, 1);
    if (!p.gs && p.k !== 'c' && Math.abs(x - P.x * U) + Math.abs(z - P.y * U) < .5 && p.h > .8) continue;
    if (p.k === 's' || p.k === 'e') {
      if (na >= 700) continue; let r = 1, g = .8, b = .4;
      if (p.k === 's') { const c = p._c || (p._c = new THREE.Color(p.col || '#ffe7a8')); r = c.r; g = c.g; b = c.b; } else { g = .35 + .5 * a; b = .1; }
      ap.set([x, p.h, z], na * 3); ac.set([r * a, g * a, b * a], na * 3); na++;
    } else if (p.k === 'c') {
      if (nc >= 60) continue; d.position.set(x, p.h + .012, z); d.rotation.set(p.rot || 0, (p.rot || 0) * .7, Math.PI / 2); d.scale.set(1, 1, 1); d.updateMatrix(); sh.setMatrixAt(nc++, d.matrix);
    } else if (p.k === 'b' || p.k === 'd' || p.k === 'u') {
      if (nd >= 700) continue; dp.set([x, p.h, z], nd * 3); dc.set(PK[p.k], nd * 3); nd++;
    } else if (p.k === 'r') {
      if (nm >= 200) continue; mp.set([x, p.h, z], nm * 3); mc.set([.45 * a + .1, .03, .03], nm * 3); nm++;
    } else if (p.k === 'm') {
      if (p.gs) { if (np >= 420) continue; const v = .62 + .2 * a; pp.set([x, p.h, z], np * 3); pc.set([v, v, v], np * 3); np++; continue; }
      if (ns >= 700) continue; const v = p.smoke ? .78 : .45; sp.set([x, p.h, z], ns * 3); sc.set([v, v, v * 1.02], ns * 3); ns++;
    }
  }
  sh.count = nc; sh.instanceMatrix.needsUpdate = true;
  for (const s of R3.booms) if (s.visible) { const p = s.userData.p; if (!p || p.life <= 0) { s.visible = false; continue; } const a = p.life / p.max; s.scale.setScalar(p.size * U * (p.k === 'f' ? 1 : 2.2) * (1.4 - a * .4)); s.material.opacity = a; }
  R3.boomL.intensity = Math.max(0, R3.boomL.intensity - dt * 9);
  for (const [geo, n] of [[add, na], [dark, nd], [sm, ns], [pf, np], [mi, nm]]) { geo.setDrawRange(0, n); geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true; }
}
/* can the player see this soldier? (a few rays, so people at the edge of a doorway don't pop in) */
function r3Sees(o) {
  const P = G.p, dd = dist(o, P); if (dd < 2.5 * T) return true; if (dd > 34 * T) return false;
  if (losXY(P.x, P.y, o.x, o.y)) return true;
  const nx = -(o.y - P.y) / dd * T * .4, ny = (o.x - P.x) / dd * T * .4;
  return losXY(P.x, P.y, o.x + nx, o.y + ny) || losXY(P.x, P.y, o.x - nx, o.y - ny);
}
const isOutT = o => { const c = tile((o.x / T) | 0, (o.y / T) | 0); return c === ',' || c === 'z'; };
function r3Render(rdt) {
  const P = G.p, cam = R3.cam, dt = rdt * G.ts, S = R3.scene;
  if (!S) return;
  if (R3.nv !== G.nv) { R3.nv = G.nv; r3Fog(); R3.dkA = -1; }
  /* camera */
  const sh = G.shake * .006, moving = P.moving && P.hp > 0 && !(P.slideT > 0);
  if (moving) R3.walk += rdt * (P.sprint ? 13.5 : P.crouch ? 7 : 10);
  const bob = moving ? Math.sin(R3.walk) * (P.sprint ? .06 : .035) * (1 - G.ads * .7) : 0;
  R3.crh = (R3.crh || 0) + ((P.slideT > 0 ? .72 : P.crouch ? .5 : 0) - (R3.crh || 0)) * Math.min(1, rdt * 10);
  const strafe = P.hp > 0 && P.moving ? Math.cos(P.ang + Math.PI / 2) * (P.vx || 0) + Math.sin(P.ang + Math.PI / 2) * (P.vy || 0) : 0;
  R3.tilt = (R3.tilt || 0) + ((-strafe * .028 + (P.slideT > 0 ? .07 : 0) - (P.lean || 0) * .12) - (R3.tilt || 0)) * Math.min(1, rdt * 7);
  const lo = (P.lean || 0) * 15 * U;
  cam.position.set(P.x * U - Math.sin(P.ang) * lo + (Math.random() - .5) * sh, EYE - R3.crh + bob + (Math.random() - .5) * sh, P.y * U + Math.cos(P.ang) * lo + (Math.random() - .5) * sh);
  let roll = R3.tilt + (moving ? Math.sin(R3.walk * .5) * (P.sprint ? .012 : .004) : 0);
  const fovT = (P.sprint ? 68 : 62) + (G.breachFx > 0 ? -7 * Math.min(1, G.breachFx) : 0);
  if (G.breachFx > 0) G.breachFx -= rdt;
  R3.baseFov = (R3.baseFov || 62) + (fovT - (R3.baseFov || 62)) * Math.min(1, rdt * 6);
  if (G.blurT > 0) { G.blurT -= rdt; R3.renderer.domElement.style.filter = G.blurT > 0 ? `blur(${(G.blurT * 5).toFixed(1)}px)` : ''; }
  if (P.hp <= 0) { R3.deathT += rdt; cam.position.y = Math.max(.35, EYE - R3.deathT * 2.4); roll = Math.min(.6, R3.deathT * 1.5); }
  cam.rotation.set(G.kick * .009 + (P.hp <= 0 ? -Math.min(.4, R3.deathT) : pitchOn() ? (P.pitch || 0) + (P.rcl || 0) : 0), -P.ang - Math.PI / 2, roll);
  if (P.hp <= 0 && !R3.pBody) { const b = r3Soldier({ r: 11, col: '#3a5566', vest: '#22333d', head: '#5c7a61', gun: 20, kind: 'grunt' }); b.position.set(P.x * U, .12, P.y * U); b.rotation.set(0, -P.ang, Math.PI / 2 * .98); b.userData.blob.visible = false; R3.pBody = b; }
  const kc = P.hp <= 0 && G.killer && R3.deathT > 1.1 ? G.killer : null;
  if (kc) {   /* kill cam: look over the killer's shoulder at where you went down */
    const a = Math.atan2(P.y - kc.y, P.x - kc.x), hd = Math.hypot(P.x - kc.x, P.y - kc.y) * U;
    cam.position.set(kc.x * U - Math.cos(a) * 1.7 + Math.cos(a + 1.57) * .55, 2.45 + (kc.fly ? .6 : 0), kc.y * U - Math.sin(a) * 1.7 + Math.sin(a + 1.57) * .55);
    cam.rotation.set(-Math.atan2(2.2, hd + 1.7), -a - Math.PI / 2 - .08, 0);
  }
  R3.skyG.position.copy(cam.position);
  if (R3.sea) R3.sea.material.map.offset.set(G.real * .004, G.real * .006);
  const fov = (R3.baseFov || 62) / (1 + (ADS_ZOOM(curW().id) - 1) * G.ads);
  if (Math.abs(cam.fov - fov) > .01) { cam.fov = fov; cam.updateProjectionMatrix(); }
  /* doors */
  for (const d of G.doors.values()) {
    const g1 = d._g1, m = d._mesh; if (!g1) continue;
    if (!d.open) { g1.position.set(0, 0, 0); g1.rotation.set(0, 0, 0); m.position.set(0, WALL * .4, 0); m.rotation.set(0, 0, 0); }
    else if (d.kicked) { g1.position.set(0, 0, d.side * (WALL * .4 + .1)); g1.rotation.set(0, -d.rot, 0); m.position.set(0, .05, 0); m.rotation.set(Math.PI / 2, 0, 0); }
    else { g1.position.set(-.5, 0, 0); g1.rotation.set(0, -(d.side * Math.PI / 2 * (1 - Math.pow(1 - d.swing, 3))), 0); m.position.set(.5, WALL * .4, 0); m.rotation.set(0, 0, 0); }
    d._mat.emissive.setHex(G.near === d ? (Math.sin(G.real * 8) > 0 ? 0x5a3c00 : 0x2a1c00) : 0);
  }
  /* windows that got shot out */
  while (G.glassQ.length) { const gl = R3.glass.get(G.glassQ.pop()); if (gl) { gl.pane.visible = false; gl.shard.visible = true; } }
  /* enemies + hostages */
  const live = o => o._m || (o._m = o.fly ? r3Drone(o) : o.dog ? r3Dog(o) : r3Soldier(o.ally ? Object.assign({}, o, { kind: o.vip ? 'hvt' : 'grunt' }) : o, !!o.civ));
  const cull = (o, u) => { if ((u.vt = (u.vt || 0) - rdt) <= 0) { u.vt = o.dead ? .45 : .1 + Math.random() * .08; u.vis = r3Sees(o); } return u.vis; };
  for (const e of (G.allies.length ? G.enemies.concat(G.allies) : G.enemies)) {
    const g = live(e), u = g.userData;
    g.visible = cull(e, u) || e === kc; if (!g.visible) continue;
    if (u.dog) {
      g.position.set(e.x * U, 0, e.y * U); g.rotation.y = -e.ang;
      if (e.dead) { if (!u.dead) { u.dead = true; u.fall = 0; u.blob.visible = false; u.mats.forEach(m => m.emissive.setHex(0)); R3.corpses.push(g); } u.fall = Math.min(1, u.fall + rdt * 3); g.rotation.x = u.fall * Math.PI / 2 * .95; g.position.y = u.fall * .08; continue; }
      const mv = Math.hypot(e.x - (u.px ?? e.x), e.y - (u.py ?? e.y)); u.px = e.x; u.py = e.y; u.phase += mv * U * 6;
      const run = mv > .3, s = Math.sin(u.phase);
      u.legs[0].rotation.z = run ? s * .8 : 0; u.legs[3].rotation.z = run ? s * .8 : 0; u.legs[1].rotation.z = run ? -s * .8 : 0; u.legs[2].rotation.z = run ? -s * .8 : 0;
      u.body.position.y = .5 + (run ? Math.abs(s) * .05 : 0); u.tail.rotation.x = Math.sin(G.real * (e.state === 'combat' ? 4 : 9)) * .5;
      u.head.rotation.z = e.state === 'combat' ? -.15 : Math.sin(G.real * 1.3) * .1;
      if (u.hp !== undefined && e.hp < u.hp) u.fl = .12; u.hp = e.hp; u.fl = Math.max(0, (u.fl || 0) - rdt);
      const em = u.fl > 0 ? 0x992222 : kc === e ? 0x661111 : e.stun > 0 ? 0x333333 : 0; if (u.em !== em) { u.em = em; u.mats.forEach(m => m.emissive.setHex(em)); }
      continue;
    }
    if (u.drone) {
      if (e.dead) {
        if (!u.dead) { u.dead = true; u.fall = 0; u.muzzle.visible = false; u.beacon.visible = false; u.mats.forEach(m => m.emissive.setHex(0)); R3.corpses.push(g); u.blob.visible = false; }
        u.fall = Math.min(1, u.fall + rdt * 1.6); g.position.set(e.x * U, Math.max(.1, 2.05 - u.fall * u.fall * 2.1), e.y * U); g.rotation.set(u.fall * .5, -e.ang, u.fall * 1.1); continue;
      }
      g.position.set(e.x * U, 2.05 + Math.sin(G.real * 3 + u.phase) * .07, e.y * U); g.rotation.set(0, -e.ang, (e.flinch || 0) * 2.5 + (e.stun > 0 ? Math.sin(G.real * 9) * .35 : 0));
      u.rotors.forEach((r, i) => r.rotation.y += rdt * (38 + i * 3)); u.blob.position.y = -g.position.y + .02;
      u.beacon.visible = (G.real * 3) % 1 < .5;
    } else {
      g.position.set(e.x * U, 0, e.y * U); g.rotation.y = -e.ang;
      if (e.dead) {
        if (!u.dead) {
          u.dead = true; u.fall = 0; u.da = e.deathAng ?? e.ang; R3.corpses.push(g); u.blob.visible = false; u.tw = rand(-.35, .35);
          /* is there a wall right behind him? then he slumps against it instead of falling flat */
          u.slump = 0; if (!e.arrested && !e.dog) for (let k = 6; k <= 34; k += 4) { const wx = e.x + Math.cos(u.da) * k, wy = e.y + Math.sin(u.da) * k, c = tile((wx / T) | 0, (wy / T) | 0); if (c === '#' || c === 'W') { u.slump = k; break; } }
          if (R3.corpses.length > 28) { const old = R3.corpses.shift(); S.remove(old); old.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); }
          [...u.legs, ...u.knees].forEach(l => l.rotation.z = 0); u.body.rotation.z = 0; if (u.muzzle) u.muzzle.visible = false; if (u.gunM && !e.arrested) u.gunM.visible = false;
          if (e.headKill && u.hel) { S.attach(u.hel); u.hel.userData.v = [Math.cos(u.da) * 2.4 + rand(-.5, .5), 3, Math.sin(u.da) * 2.4 + rand(-.5, .5)]; R3.debris.push(u.hel); if (R3.debris.length > 20) R3.debris.shift(); }
          u.mats.forEach(m => m.emissive.setHex(0)); u.em = 0;
        }
        if (e.arrested) { if (u.gunM) u.gunM.visible = false; r3Kneel(u, g, true); r3Pose(u, 'cuff', 0, 0); continue; }
        u.fall = Math.min(1, u.fall + rdt * 3.2); const f = 1 - Math.pow(1 - u.fall, 2);
        if (u.slump) {
          const k = u.k || 1, back = u.slump * U - .5 * k;
          g.rotation.y = -(u.da + Math.PI) + u.tw * .4; g.rotation.z = f * .5; g.rotation.x = f * (u.tw > 0 ? .22 : -.22);
          u.legs[0].rotation.z = f * 1.12; u.legs[1].rotation.z = f * 1.02; u.knees[0].rotation.z = -f * .28; u.knees[1].rotation.z = -f * .5; if (u.head) { u.head.rotation.z = -f * .7; u.head.rotation.x = f * (u.tw > 0 ? .5 : -.5); }
          g.position.set(e.x * U + Math.cos(u.da) * f * back, -f * .68 * k, e.y * U + Math.sin(u.da) * f * back);
        } else { g.rotation.y = -(u.da + Math.PI) + u.tw * f; g.rotation.z = f * Math.PI / 2 * .98; g.rotation.x = u.tw * .3 * f; g.position.set(e.x * U + Math.cos(u.da) * f * .4, f * .12, e.y * U + Math.sin(u.da) * f * .4); }
        continue;
      }
      const mv = Math.hypot(e.x - (u.px ?? e.x), e.y - (u.py ?? e.y)); u.px = e.x; u.py = e.y;
      u.phase += mv * U * 4.2; const walking = mv > .05 && !e.crouch && !e.surr;
      if (e.crouch || e.surr) { r3Kneel(u, g, true); u.body.rotation.z = 0; }
      else if (walking) {
        const s = Math.sin(u.phase), fast = mv > 2.2 ? 1 : .6;
        u.legs[0].rotation.z = s * .55 * fast + .05; u.legs[1].rotation.z = -s * .55 * fast + .05;
        u.knees[0].rotation.z = -Math.max(0, -Math.cos(u.phase)) * 1.1 * fast - .08; u.knees[1].rotation.z = -Math.max(0, Math.cos(u.phase)) * 1.1 * fast - .08;
        g.position.y = Math.abs(s) * .035; u.body.rotation.z = -.1 - .14 * fast;
      } else { r3Kneel(u, g, false); u.body.rotation.z = 0; }
      u.blob.position.y = (.015 - g.position.y) / u.k;
      const pose = e.surr ? 'up' : u.pose;
      if (u.gunM) u.gunM.visible = !e.surr;
      r3Pose(u, pose, u.phase, e.reloadT > 0 ? Math.sin(Math.PI * clamp(1 - e.reloadT / 2.2, 0, 1)) : 0);
      g.rotation.z = (e.stun > 0 ? Math.sin(G.real * 9) * .08 : 0) + (e.flinch || 0) * 1.3 + (e.stagger > 0 ? .28 : 0);
      if (u.beacon) u.beacon.visible = (G.real * 8) % 1 < .5;
    }
    if (u.hp !== undefined && e.hp < u.hp) u.fl = .12; u.hp = e.hp; u.fl = Math.max(0, (u.fl || 0) - rdt);
    const em = u.fl > 0 ? 0x992222 : kc === e ? 0x661111 : e.burn > 0 ? 0x803000 : e.stun > 0 ? 0x333333 : e.bounty ? (Math.sin(G.real * 5) > 0 ? 0x4a3800 : 0x2a2000) : 0;
    if (u.em !== em) { u.em = em; u.mats.forEach(m => m.emissive.setHex(em)); }
    if (u.muzzle) { u.muzzle.visible = e.mf > 0; if (e.mf > 0) { u.muzzle.material.rotation = Math.random() * 6; u.muzzle.scale.setScalar(rand(.35, .55)); } }
  }
  for (const c of G.civs) {
    c.civ = true; const g = live(c), u = g.userData;
    g.visible = cull(c, u) && !c.carried; if (!g.visible) continue;
    g.position.set(c.x * U, 0, c.y * U); g.rotation.y = -c.ang;
    if (c.dead && !u.dead) { u.dead = true; u.fall = 0; u.blob.visible = false; }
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
    const pl = b.team === 'p', x0 = b.px ?? b.x, y0 = b.py ?? b.y, bh = b.own && b.own.fly ? 1.9 : 1.36;
    if (pl && Math.hypot(x0 - P.x, y0 - P.y) < 20) continue;
    if (b.proj === 'bolt') seg(x0, 1.4, y0, b.x, 1.4, b.y, .6, .45, .25);
    else if (pl) { const h0 = b.tp !== undefined ? bHt(b, x0, y0) : 1.42, h1 = b.tp !== undefined ? bHt(b) : 1.42; seg(x0, h0, y0, b.x, h1, b.y, 1, b.inc ? .55 : .9, b.inc ? .2 : .55); }
    else seg(x0, bh, y0, b.x, bh, b.y, 1, .45, .3);
  }
  for (const e of G.enemies) if (!e.dead && e.kind === 'sniper' && e.aimT > 0) {
    const L = ray(e.x, e.y, Math.cos(e.ang), Math.sin(e.ang), 22 * T, blocksSight), a = .35 + .65 * Math.min(1, e.aimT / 1.4);
    seg(e.x, 1.4, e.y, e.x + Math.cos(e.ang) * L, 1.4, e.y + Math.sin(e.ang) * L, a, 0, 0);
  }
  R3.tracers.geometry.setDrawRange(0, nt * 2); R3.tracers.geometry.attributes.position.needsUpdate = true; R3.tracers.geometry.attributes.color.needsUpdate = true;
  /* gun smoke that hangs in the air after you fire */
  const w = curW(), st = w.st;
  if (P.mf > R3.lastMf + .001 && !st.proj) for (let i = 0; i < (st.pellets > 1 ? 3 : 1); i++) { const a = P.ang + rand(-.15, .15), r = rand(20, 26); part({ k: 'm', gs: 1, x: P.x + Math.cos(a) * r + Math.cos(P.ang + 1.57) * 4, y: P.y + Math.sin(a) * r + Math.sin(P.ang + 1.57) * 4, h: EYE - .16, vx: Math.cos(P.ang) * rand(10, 30) + rand(-8, 8), vy: Math.sin(P.ang) * rand(10, 30) + rand(-8, 8), life: rand(.8, 1.4), max: 1.4, size: 5 }); }
  r3Particles(dt);
  /* flying helmets */
  for (const m of R3.debris) { const v = m.userData.v; if (!v) continue; m.position.x += v[0] * dt; m.position.y += v[1] * dt; m.position.z += v[2] * dt; v[1] -= 9.8 * dt; m.rotation.x += dt * 8; m.rotation.z += dt * 5; if (m.position.y < .1) { m.position.y = .1; m.userData.v = null; } }
  /* the two lamps nearest the player give real light; some flicker */
  if ((R3.lampT -= rdt) <= 0) { R3.lampT = .3; const px = P.x * U, pz = P.y * U, outP = isOutT(P); R3.near = R3.lamps.filter(l => (l.out || G.power !== false) && Math.abs(l.x - px) < 10 && Math.abs(l.y - pz) < 10 && (l.out ? outP : losXY(P.x, P.y, l.x * T, l.y * T))).sort((a, b) => Math.hypot(a.x - px, a.y - pz) - Math.hypot(b.x - px, b.y - pz)).slice(0, 2); }
  const tier = gTier();
  R3.lampL.forEach((l, i) => { const lp = R3.near && R3.near[i]; if (!lp || tier >= 3) { l.intensity = 0; return; } l.position.set(lp.x, lp.h, lp.y); l.distance = lp.out ? 11 : 6.5; const fl = lp.fl ? ((Math.sin(G.real * 23 + lp.x) + Math.sin(G.real * 37 + lp.y)) > 1.5 || Math.random() < .03 ? .12 : 1) : 1; l.intensity = R3.wx.lamp * fl * (lp.out ? 1.5 : 1) * (G.nv ? .4 : 1); });
  /* props that were shot to pieces */
  while (G.brokenQ.length) {
    const k = G.brokenQ.shift(), list = R3.fIdx && R3.fIdx.get(k), zero = new THREE.Matrix4().makeScale(0, 0, 0);
    if (list) for (const [m, i] of list) { m.setMatrixAt(i, zero); m.instanceMatrix.needsUpdate = true; }
    const x = k % G.w, z = (k / G.w) | 0;
    for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(rand(.08, .3), rand(.04, .1), rand(.08, .25)), r3Mat(0x7a5a36)); b.position.set(x + .5 + rand(-.3, .3), rand(.3, .9), z + .5 + rand(-.3, .3)); b.userData.v = [rand(-2.5, 2.5), rand(1.5, 4), rand(-2.5, 2.5)]; S.add(b); R3.debris.push(b); if (R3.debris.length > 40) { const o = R3.debris.shift(); if (o.parent === S && !o.userData.keep) S.remove(o); } }
  }
  if (R3.trucks) for (const m of R3.trucks) {
    if (m.t.dead && !m.burnt) { m.burnt = true; m.mats.forEach(x => x.color.setHex(0x1b1b1b)); m.g.rotation.z = .04; m.g.position.y = -.05; }
    if ((m.t.smoke > .3 || m.t.dead) && Math.random() < (m.t.dead ? .5 : m.t.smoke * .3)) part({ k: m.t.dead && Math.random() < .5 ? 'e' : 's', x: m.t.x + rand(-30, 30), y: m.t.y + rand(-14, 14), h: 1.6, vx: rand(-8, 8), vy: rand(-8, 8), life: rand(.8, 1.6), max: 1.6, size: rand(6, 12) });
  }
  if (R3.camsM) for (const m of R3.camsM) { m.head.rotation.y = -m.c.a; m.led.visible = m.c.alive && (m.c.seeT > 0 ? (G.real * 8) % 1 < .5 : (G.real * 1.5) % 1 < .25); if (!m.c.alive) m.head.rotation.z = -.5; }
  if (R3.fuseLed) R3.fuseLed.material.color.setHex(G.power === false ? 0x401010 : 0x30ff60);
  if (R3.alarmBulb) R3.alarmBulb.material.color.setHex(G.alarm && G.alarm.on ? ((G.real * 4) % 1 < .5 ? 0xff2a2a : 0x551010) : 0x551010);
  if (R3.alarmM && G.alarm && !G.alarm.alive) R3.alarmM.material.color.setHex(0x3a1a18);
  { const dkT = G.power === false && !isOutT(P) && !G.nv ? .28 : 1; R3.dk += (dkT - R3.dk) * Math.min(1, rdt * 3);
    if (Math.abs(R3.dk - (R3.dkA || 1)) > .01) { R3.dkA = R3.dk; const wx = R3.wx; if (!G.nv) { R3.hemi.intensity = wx.hemi * R3.dk; R3.amb.intensity = wx.amb * R3.dk; } }
    if (R3.lampPanel && G.power === false && !R3.lampOff) { R3.lampOff = true; R3.lampPanel.material.color.setHex(0x2a3036); if (R3.halo) { const pa = R3.halo.geometry.attributes.position; R3.lamps.forEach((l, i) => { if (!l.out) pa.setY(i, -60); }); pa.needsUpdate = true; } } }
  /* bullet holes and scorch marks */
  if (G.holes.length) {
    const d = R3.dummy;
    for (const h of G.holes) { d.position.set(h.x * U + h.nx * .006, h.h, h.y * U + h.ny * .006); d.rotation.set(0, Math.atan2(h.nx, h.ny), Math.random() * 6); d.scale.set(h.s, h.s, 1); d.updateMatrix(); R3.holes.setMatrixAt(R3.holeI % 260, d.matrix); R3.holeI++; }
    d.scale.set(1, 1, 1); G.holes.length = 0; R3.holes.count = Math.min(260, R3.holeI); R3.holes.instanceMatrix.needsUpdate = true;
  }
  if (R3.rain) {
    const ra = R3.rain.geometry.attributes.position.array, cx = cam.position.x, cz = cam.position.z, spa = R3.splash.geometry.attributes.position.array;
    R3.drops.forEach((q, i) => {
      q.y -= rdt * 13;
      const x = cx + q.x, z = cz + q.z, tc = tile(Math.floor(x), Math.floor(z)), ok = tc === ',' || tc === 'z' || x < 0 || z < 0 || x > G.w || z > G.h;
      if (q.y < 0) { if (ok && Math.abs(q.x) < 7 && Math.abs(q.z) < 7) { const s = R3.spl[R3.splI = (R3.splI + 1) % 80]; s.t = .18; s.x = x; s.z = z; } q.y = rand(4, 6); q.x = rand(-9, 9); q.z = rand(-9, 9); }
      ra.set(ok ? [x, q.y, z, x - .04, q.y + .38, z - .02] : [0, -50, 0, 0, -50, 0], i * 6);
    });
    R3.spl.forEach((s, i) => { s.t -= rdt; spa.set(s.t > 0 ? [s.x, .04 + (.18 - s.t) * .25, s.z] : [0, -50, 0], i * 3); });
    R3.rain.geometry.attributes.position.needsUpdate = true; R3.splash.geometry.attributes.position.needsUpdate = true;
  }
  /* incendiary: flickering flame sprites and a warm light */
  if (G.fires && G.fires.length) {
    if (!R3.fireS || R3.fireS.sc !== S) r3FirePool(S);
    let k = 0, li = 0, lx = 0, ly = 0;
    for (const f of G.fires) { if (f.t <= 0) continue; const fade = clamp(f.t / 1.2, 0, 1) * clamp((7 - f.t) * 3, 0, 1), rr = f.r * U * .9;
      if (fade > li) { li = fade; lx = f.x * U; ly = f.y * U; }
      for (let i = 0; i < 20 && k < 40; i++) { const a = i * 2.39996, d = Math.sqrt((i + .5) / 20) * rr, x = f.x * U + Math.cos(a) * d, z = f.y * U + Math.sin(a) * d;
        if (!passable(x | 0, z | 0)) continue; const sp = R3.fireS.sp[k++], fl = .75 + .35 * Math.sin(G.real * (9 + i) + i * 1.7), h = (.45 + .3 * ((i * 7) % 5) / 5) * fade * fl;
        sp.visible = true; sp.position.set(x, h * .45, z); sp.scale.set(h * .9, h * 1.3, 1); sp.material.opacity = .55 * fade; } }
    for (; k < 40; k++) R3.fireS.sp[k].visible = false;
    R3.fireS.L.position.set(lx, .9, ly); R3.fireS.L.intensity = li * (2.2 + Math.sin(G.real * 23) * .4 + Math.sin(G.real * 7.3) * .3);
  } else if (R3.fireS) { R3.fireS.sp.forEach(sp => sp.visible = false); R3.fireS.L.intensity = 0; }
  if (R3.dust) { const d = R3.dust, b = d.base, t = G.real; for (let i = 0, j = 0; i < b.length; i += 4, j += 3) { const ph = b[i + 3]; d.dpos[j] = b[i] + Math.sin(t * .23 + ph) * .08; d.dpos[j + 1] = b[i + 1] + Math.sin(t * .17 + ph * 1.7) * .12; d.dpos[j + 2] = b[i + 2] + Math.cos(t * .19 + ph) * .08; } d.pts.geometry.attributes.position.needsUpdate = true; }
  /* muzzle light */
  if (P.mf > 0) { R3.muzL.position.set(P.x * U + Math.cos(P.ang) * .6, 1.5, P.y * U + Math.sin(P.ang) * .6); R3.muzL.intensity = 3.2; }
  else { const e = G.enemies.find(e => !e.dead && e.mf > 0 && dist(e, P) < 14 * T); if (e) { R3.muzL.position.set(e.x * U, e.fly ? 2 : 1.4, e.y * U); R3.muzL.intensity = 1.2; } else R3.muzL.intensity = 0; }
  if (G.dd && G.real - R3.lastDecal > .4) { R3.decalTex.needsUpdate = true; G.dd = 0; R3.lastDecal = G.real; }
  /* viewmodel */
  if (R3.vmId !== w.id + '|' + st.skin + '|' + opKey()) { if (R3.vmId) R3.swapT = .35; vmBuild(w.id); }
  const vg = R3.vmG, gun = R3.vmGun, ads = G.ads, scoped = w.id === 'sniper' && ads > .85;
  if (P.mf > R3.lastMf + .001) R3.vmKick = Math.min(1.2, R3.vmKick + (st.pellets > 1 || st.dmg > 50 ? 1.05 : .6));
  R3.lastMf = P.mf; R3.vmKick = Math.max(0, R3.vmKick - rdt * 9); R3.swapT = Math.max(0, R3.swapT - rdt);
  const rp = P.reloadT > 0 ? clamp(1 - P.reloadT / st.reload, 0, 1) : -1, rl = rp >= 0 ? Math.sin(Math.PI * rp) : 0, bk = 1 - ads * .85;
  const hx = .2 * (1 - ads), hy = -.215 + (.215 - R3.vmSightY) * ads, hz = -.42 + .1 * ads;
  vg.position.set(hx + (moving ? Math.sin(R3.walk * .5) * .012 * bk : 0), hy + (moving ? -Math.abs(Math.cos(R3.walk * .5)) * .014 * bk : 0) - rl * .07 - R3.swapT * .9 - (P.knifeT > 0 ? .25 : 0), hz + R3.vmKick * .07 * (1 - ads * .5));
  vg.rotation.set(R3.vmKick * .14 * (1 - ads * .6) - rl * .28, rl * .22, rl * .5);
  /* reload: the magazine drops out, the left hand fetches a new one and slaps it in */
  if (R3.vmMag) {
    const m = R3.vmMag, b = m.userData.base; let oy = 0, vis = true;
    if (rp >= 0) { if (rp < .3) oy = -Math.pow(rp / .3, 2) * .7; else if (rp < .45) vis = false; else if (rp < .75) oy = -(1 - (rp - .45) / .3) * .34; }
    m.visible = vis; m.position.set(b.x, b.y + oy, b.z);
    const lh = R3.vmLH, lb = lh.userData.base; let k = 0;
    if (rp >= 0) k = rp < .22 ? 0 : rp < .42 ? (rp - .22) / .2 : rp < .78 ? 1 : rp < .95 ? 1 - (rp - .78) / .17 : 0;
    const ty = b.y + (vis ? oy : -.34) - .07, tz = b.z;
    lh.position.set(lb.x + (b.x - lb.x) * k, lb.y + (ty - lb.y) * k, lb.z + (tz - lb.z) * k);
  } else if (R3.vmLH) { const lh = R3.vmLH, lb = lh.userData.base; lh.position.set(lb.x, lb.y - (rp >= 0 ? Math.abs(Math.sin(rp * Math.PI * 4)) * .08 : 0), lb.z + (rp >= 0 ? Math.sin(rp * Math.PI * 4) * .04 : 0)); }
  if (R3.vmCharm) { R3.charmV = (R3.charmV || 0) + (-(R3.charmA || 0) * 60 - (R3.charmV || 0) * 3.5 + (R3.vmKick * 40 + (moving ? Math.sin(R3.walk) * 8 : 0) + (P.turnV || 0) * 2)) * rdt; R3.charmA = clamp((R3.charmA || 0) + R3.charmV * rdt, -1, 1); R3.vmCharm.rotation.z = R3.charmA; R3.vmCharm.rotation.x = R3.charmA * .4; }
  if (R3.vmShield) R3.vmShield.position.set(-.24 - .1 * ads, -.12 - .1 * ads, -.46);
  if (R3.vmDot) R3.vmDot.visible = ads > .35;
  R3.vmFlash.visible = P.mf > 0; if (P.mf > 0) { R3.vmFlash.scale.setScalar(rand(.22, .34) * (st.pellets > 1 ? 1.4 : 1)); R3.vmFlash.material.rotation = Math.random() * 6; }
  R3.vmKnife.visible = P.knifeT > 0; if (P.knifeT > 0) { const k = 1 - P.knifeT / .18; R3.vmKnife.position.set(.25 - k * .45, .22, -.15); R3.vmKnife.rotation.set(0, .9 - k * 1.8, -.6); }
  gun.visible = !scoped;
  const r = R3.renderer, post = tier <= 1;
  r.setRenderTarget(post ? R3.rtM : null); r.clear(); r.render(S, cam); r.clearDepth();
  if (P.hp > 0 && !scoped) r.render(R3.vmScene, R3.vmCam);
  if (post) {
    R3.pBright.uniforms.t.value = R3.rtM.texture; postPass(R3.pBright, R3.rtA);
    const bu = R3.pBlur.uniforms; bu.t.value = R3.rtA.texture; bu.d.value.set(1 / R3.rtA.width, 0); postPass(R3.pBlur, R3.rtB);
    bu.t.value = R3.rtB.texture; bu.d.value.set(0, 1 / R3.rtB.height); postPass(R3.pBlur, R3.rtC);
    const cu = R3.pComp.uniforms; cu.t.value = R3.rtM.texture; cu.b.value = R3.rtC.texture; cu.vig.value = scoped ? 0 : .55; postPass(R3.pComp, null);
  }
  r3Overlay(rdt, scoped);
}
function r3Overlay(rdt, scoped) {
  const P = G.p, c = ctx;
  c.setTransform(DPR, 0, 0, DPR, 0, 0); c.clearRect(0, 0, W, H);
  if (G.pulse > 0) { /* stand-in for vibration on iPhone: a quick flash round the screen edge */
    const g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .42, W / 2, H / 2, Math.max(W, H) * .62); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, `rgba(255,236,200,${(G.pulse * .28).toFixed(3)})`); c.fillStyle = g; c.fillRect(0, 0, W, H); G.pulse -= rdt * 5; }
  if (G.burnFx > 0) { const g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .3, W / 2, H / 2, Math.max(W, H) * .6); g.addColorStop(0, 'rgba(255,120,20,0)'); g.addColorStop(1, `rgba(255,110,20,${(Math.min(1, G.burnFx) * .45).toFixed(3)})`); c.fillStyle = g; c.fillRect(0, 0, W, H); }
  for (const a of G.allies) {
    if (a.dead) continue; const q = r3Proj(a.x, a.down ? 1.3 : 2.15, a.y); if (!q || !q.on) continue;
    const dd = Math.hypot(a.x - P.x, a.y - P.y);
    c.fillStyle = a.down ? '#ff9a3a' : '#46c37b'; c.beginPath(); c.moveTo(q.x - 6, q.y - 8); c.lineTo(q.x + 6, q.y - 8); c.lineTo(q.x, q.y); c.fill();
    c.font = 'bold 11px sans-serif'; c.textAlign = 'center'; c.fillText(a.down ? (dd < 1.5 * T ? 'Hold ' + (pad.on ? '✕' : 'Breach') + ' to revive ' + Math.round(a.reviveT / 1.6 * 100) + '%' : 'BRAVO DOWN') : a.name.toUpperCase(), q.x, q.y - 12);
    if (!a.down && a.hp < a.maxhp) { c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(q.x - 16, q.y - 28, 32, 3); c.fillStyle = '#46c37b'; c.fillRect(q.x - 16, q.y - 28, 32 * a.hp / a.maxhp, 3); }
    if (a.say) { c.fillStyle = '#bfe8c8'; c.font = '11px sans-serif'; c.fillText(a.say.t, q.x, q.y - 34); }
  }
  if (G.M.type === 'carry' && !G.carry && G.civs.some(h => !h.dead && dist(h, P) < 1.4 * T)) { c.font = 'bold 13px sans-serif'; c.textAlign = 'center'; c.fillStyle = '#f2d36b'; c.fillText('Tap Breach to pick him up', W / 2, H - 60); }
  if (G.carry) { c.font = 'bold 13px sans-serif'; c.textAlign = 'center'; c.fillStyle = '#f2d36b'; c.fillText('Carrying hostage · tap Breach to put him down', W / 2, H - 60); }
  /* scope glint: a sniper lining you up shows a flash of light */
  for (const e of G.enemies) if (!e.dead && e.kind === 'sniper' && e.aimT > .2 && Math.abs(angDiff(e.ang, Math.atan2(P.y - e.y, P.x - e.x))) < .2 && losXY(e.x, e.y, P.x, P.y)) {
    const q = r3Proj(e.x + Math.cos(e.ang) * 10, 1.5, e.y + Math.sin(e.ang) * 10); if (!q || !q.on) continue;
    const k = .5 + .5 * Math.sin(G.real * 10), r = 6 + 10 * k; const g = c.createRadialGradient(q.x, q.y, 0, q.x, q.y, r * 2); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(.25, 'rgba(255,240,200,.6)'); g.addColorStop(1, 'rgba(255,200,150,0)'); c.fillStyle = g; c.fillRect(q.x - r * 2, q.y - r * 2, r * 4, r * 4);
    c.fillStyle = 'rgba(255,255,255,.7)'; c.fillRect(q.x - r * 2.5, q.y - .75, r * 5, 1.5); c.fillRect(q.x - .75, q.y - r * 1.4, 1.5, r * 2.8);
  }
  const cx = W / 2, cy = H / 2, w = curW(), st = w.st, pxRad = (H / 2) / Math.tan(R3.cam.fov * Math.PI / 360);
  /* enemy marks, hostages and UAV */
  c.textAlign = 'center';
  for (const e of G.enemies) {
    if (e.dead) continue;
    const d = dist(e, P), seen = d < 26 * T && eyesXY(P.x, P.y, e.x, e.y);
    if (G.uavT > 0 && !seen) { const q = r3Proj(e.x, 1.1, e.y); if (q) { c.fillStyle = `rgba(255,60,60,${.55 + .35 * Math.sin(G.real * 6)})`; c.beginPath(); c.moveTo(q.x, q.y - 7); c.lineTo(q.x + 6, q.y); c.lineTo(q.x, q.y + 7); c.lineTo(q.x - 6, q.y); c.fill(); } }
    if (!seen) continue;
    const k = clamp(e.r / 11, .9, 1.6), q = r3Proj(e.x, e.fly ? 2.5 : 2.05 * k, e.y); if (!q) continue;
    const sc = clamp(9 * T / d, .55, 1.4);
    if (e.stun > 0) { c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 2; c.beginPath(); c.arc(q.x, q.y, 9 * sc, G.real * 6, G.real * 6 + 4); c.stroke(); }
    else if (e.mark > 0 || e.state === 'investigate') { c.font = `bold ${Math.round(20 * sc)}px sans-serif`; c.fillStyle = e.state === 'investigate' ? '#f2b632' : '#ff4a4a'; c.fillText(e.state === 'investigate' ? '?' : '!', q.x, q.y); }
    if (e.hp < e.maxhp && e.kind !== 'boss') { const bw = 34 * sc; c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(q.x - bw / 2, q.y + 4, bw, 4); c.fillStyle = '#e5484d'; c.fillRect(q.x - bw / 2, q.y + 4, bw * Math.max(0, e.hp) / e.maxhp, 4); }
    if (e.kind === 'hvt') { c.font = 'bold 12px sans-serif'; c.fillStyle = '#f2b632'; c.fillText('HVT', q.x, q.y - 12 * sc); }
    const ly = Math.max(q.y, 150);
    if (e.surr) { c.font = 'bold 12px sans-serif'; c.fillStyle = '#9fe0b4'; c.fillText('SURRENDERED · walk up to arrest', q.x, ly + 26); if (e.arrestT > 0) { c.strokeStyle = '#9fe0b4'; c.lineWidth = 3; c.beginPath(); c.arc(q.x, q.y + 14, 9, -1.57, -1.57 + TAU * e.arrestT / .6); c.stroke(); } }
    if (e.say) { c.font = `bold ${Math.round(13 * clamp(sc, .8, 1.2))}px sans-serif`; c.globalAlpha = Math.min(1, e.say.life * 2); c.fillStyle = '#000'; c.fillText(e.say.t, q.x + 1, Math.max(q.y - 20 * sc, 150) + 1); c.fillStyle = '#ffe9a8'; c.fillText(e.say.t, q.x, Math.max(q.y - 20 * sc, 150)); c.globalAlpha = 1; }
  }
  for (const e of G.enemies) if (!e.dead && e.bounty) {
    const q = r3Proj(e.x, 2.5, e.y); if (!q || !q.on) continue;
    const pulse = 1 + Math.sin(G.real * 5) * .12; c.fillStyle = '#ffd23f'; c.beginPath(); c.moveTo(q.x, q.y - 10 * pulse); c.lineTo(q.x + 8 * pulse, q.y); c.lineTo(q.x, q.y + 10 * pulse); c.lineTo(q.x - 8 * pulse, q.y); c.fill();
    c.fillStyle = '#141414'; c.font = 'bold 11px sans-serif'; c.fillText('$', q.x, q.y + 4); c.fillStyle = '#ffd23f'; c.fillText('BOUNTY ' + Math.round(dist(e, P) * U) + ' m', q.x, q.y - 15);
  }
  for (const n of G.nades) if (n.enemy && Math.hypot(n.x - P.x, n.y - P.y) < 7 * T) {
    const q = r3Proj(n.x, .15, n.y);
    if (q && q.on) { c.fillStyle = `rgba(255,60,60,${.7 + .3 * Math.sin(G.real * 14)})`; c.beginPath(); c.arc(q.x, q.y - 22, 11, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.font = 'bold 14px sans-serif'; c.fillText('!', q.x, q.y - 17); }
    else { const a = angDiff(P.ang, Math.atan2(n.y - P.y, n.x - P.x)) - Math.PI / 2; c.strokeStyle = `rgba(255,150,40,${.6 + .4 * Math.sin(G.real * 14)})`; c.lineWidth = 9; c.beginPath(); c.arc(cx, cy, Math.min(W, H) * .22, a - .2, a + .2); c.stroke(); }
  }
  for (const h of G.civs) { if (h.dead || dist(h, P) > 20 * T || !eyesXY(P.x, P.y, h.x, h.y)) continue; const q = r3Proj(h.x, 2.2, h.y); if (q) { c.font = 'bold 11px sans-serif'; c.fillStyle = '#f2d36b'; c.fillText('HOSTAGE', q.x, q.y); } }
  /* floating coin text */
  c.font = 'bold 15px sans-serif';
  for (const p of G.parts) if (p.k === 't') { const q = r3Proj(p.x, 1.9 + (1 - p.life / p.max) * .7, p.y); if (!q) continue; c.globalAlpha = clamp(p.life / p.max * 1.5, 0, 1); c.fillStyle = '#000'; c.fillText(p.t, q.x + 1, q.y + 1); c.fillStyle = p.col; c.fillText(p.t, q.x, q.y); }
  c.globalAlpha = 1;
  /* objective marker */
  let tgt = null, tcol = '#f2b632';
  if (G.M.type === 'bomb' && G.bomb) tgt = G.bomb;
  if (G.M.type === 'hvt' && G.hvtDead) tgt = G.extract;
  { const o = objTarget(); if (o) { tgt = o; if (o.ally) tcol = '#46c37b'; } }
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
  if (G.wx === 'night') wxOverlay(c, G.real);
  killcamText(c);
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
  for (const a of G.allies) if (!a.dead) dot(a.x, a.y, 3.4, a.down ? '#ff9a3a' : '#46c37b');
  for (const t of G.trucks) if (!t.dead) dot(t.x, t.y, 4.2, '#f2b632');
  { const b = G.allies.find(a => a.mode === 'move' && a.tgt); if (b) { c.strokeStyle = '#46c37b'; c.lineWidth = 1.5 / s; c.beginPath(); c.arc(b.tgt.x, b.tgt.y, 5 / s, 0, TAU); c.stroke(); } }
  if (G.bomb) dot(G.bomb.x, G.bomb.y, 3.5, '#f2b632');
  if (G.stairs && G.cleared) dot(G.stairs.x, G.stairs.y, 4, '#46c37b');
  if (G.extract && G.hvtDead) dot(G.extract.x, G.extract.y, 4.5, '#46c37b');
  for (const e of G.enemies) if (!e.dead && e.bounty) dot(e.x, e.y, 3.8, '#ffd23f');
  for (const n of G.nades) if (n.enemy) dot(n.x, n.y, 3, '#ff9a30');
  c.restore();
  c.fillStyle = '#7fd3ff'; c.beginPath(); c.moveTo(x0, y0 - 7); c.lineTo(x0 + 5, y0 + 5); c.lineTo(x0, y0 + 2); c.lineTo(x0 - 5, y0 + 5); c.fill();
}
/* top-down movement, aim and fire */
function tdControl(P, mx, my, st, defusing, dt, rdt) {
    let spd = 150 * st.move * P.spd * (inp.fire ? .82 : 1) * (defusing ? 0 : 1) * (G.pw.spd > 0 ? 1.35 : 1) * (P.crouch ? .58 : 1);
    P.moving = Math.hypot(mx, my) > .15;
    if (P.slideT > 0) { P.slideT -= dt; spd = 150 * P.spd * (.7 + 1.5 * Math.max(0, P.slideT / .55)); mx = Math.cos(P.slideA); my = Math.sin(P.slideA); if (P.slideT <= 0) P.crouch = false; }
    P.vx = mx; P.vy = my;
    move(P, mx * spd * dt, my * spd * dt);
    const psx = (P.x - G.cam.x) * ZOOM + W / 2, psy = (P.y - G.cam.y) * ZOOM + H / 2, toScr = q => Math.atan2(q.y - psy, q.x - psx);
    if (inp.mouse.on) inp.aim = toScr(inp.mouse);
    const ctl = ctlMode();
    let aim = inp.aim, aiming = inp.aiming || inp.mouse.on || pad.aiming, fire = inp.fire || pad.fire, snap = false;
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
      for (const e of G.enemies) { if (e.dead || e.surr) continue; const d = dist(e, P); if (d < bd && eyesXY(P.x, P.y, e.x, e.y)) { bd = d; G.autoT = e; } }
      if (G.autoT) { aim = Math.atan2(G.autoT.y - P.y, G.autoT.x - P.x); aiming = true; }
    }
    if (save.aim && !inp.mouse.on && aiming && !G.autoT) {
      let best = null, bd = fbWide ? .45 : snap ? .3 : .26;
      for (const e of G.enemies) {
        if (e.dead || e.surr || dist(e, P) > 12 * T) continue;
        const a = Math.atan2(e.y - P.y, e.x - P.x), df = Math.abs(angDiff(aim, a));
        if (df < bd && losXY(P.x, P.y, e.x, e.y)) { bd = df; best = a; }
      }
      if (best !== null) aim = aim + angDiff(aim, best) * (snap ? .85 : .7);
    }
    if (snap) P.ang = aim;
    else if (aiming) P.ang = P.ang + angDiff(P.ang, aim) * Math.min(1, rdt * (G.autoT ? 14 : 22));
    else if (P.moving) P.ang = P.ang + angDiff(P.ang, Math.atan2(my, mx)) * Math.min(1, rdt * 10);
    if (((ctl === 1 || ctl === 2) && (inp.aiming || pad.aiming || G.autoT)) || (inp.fb && save.fbMode === 1)) { if (!inp.mouse.on && !fire && onTarget(P, st)) fire = true; }
    return fire;
}
/* first-person movement, look and fire */
function fpvControl(P, st, defusing, dt, rdt) {
  const ctl = ctlMode(), k = inp.keys;
  let mx = inp.mx + pad.mx, my = inp.my + pad.my;
  if (k.KeyW || k.ArrowUp) my -= 1; if (k.KeyS || k.ArrowDown) my += 1; if (k.KeyA) mx -= 1; if (k.KeyD) mx += 1;
  const ml = Math.hypot(mx, my); if (ml > 1) { mx /= ml; my /= ml; }
  if (k.ArrowLeft) P.ang -= 2.6 * rdt; if (k.ArrowRight) P.ang += 2.6 * rdt;
  P.ang += inp.lookDX; inp.lookDX = 0;
  if (pitchOn()) P.pitch = clamp((P.pitch || 0) + inp.lookDY, -1.05, .85); else P.pitch = 0; inp.lookDY = 0; P.rcl = (P.rcl || 0) * Math.exp(-rdt * 7);
  G.ads += (((inp.adsOn || pad.ads) && !G.carry ? 1 : 0) - G.ads) * Math.min(1, rdt * 12);
  const smart = save.fbMode === 1;
  let fire = inp.fire || (!!inp.fb && !smart) || inp.mouse.down || pad.fire;
  const a = P.ang, fwd = -my, str = mx;
  let vx = Math.cos(a) * fwd + Math.cos(a + Math.PI / 2) * str, vy = Math.sin(a) * fwd + Math.sin(a + Math.PI / 2) * str;
  const wantSprint = (pad.on ? pad.sprint : k.ShiftLeft || k.ShiftRight || (save.asprint && inp.my < -.9 && Math.abs(inp.mx) < .45));
  P.sprint = !!wantSprint && fwd > .6 && !fire && G.ads < .3 && !P.crouch && !(P.slideT > 0) && !defusing;
  if ((k.KeyC || k.ControlLeft) && !P.cKey) { crouchPress(); } P.cKey = !!(k.KeyC || k.ControlLeft);
  if (G.carry) { P.sprint = false; P.crouch = false; }
  let spd = 150 * st.move * P.spd * (1 - .35 * G.ads) * (fire ? .85 : 1) * (defusing ? 0 : 1) * (G.pw.spd > 0 ? 1.35 : 1) * (P.sprint ? 1.4 : P.crouch ? .58 : 1) * (G.carry ? .72 : 1);
  P.moving = ml > .15;
  if (P.slideT > 0) { P.slideT -= dt; const k2 = Math.max(0, P.slideT / .55); spd = 150 * P.spd * (.7 + 1.5 * k2); vx = Math.cos(P.slideA); vy = Math.sin(P.slideA); P.moving = true; if (P.slideT <= 0) P.crouch = false; }
  P.vx = vx; P.vy = vy;
  move(P, vx * spd * dt, vy * spd * dt);
  peek(P, dt);
  G.autoT = null;
  const touchAim = !document.pointerLockElement;
  if (ctl === 2) {
    let best = null, bd = Math.min(st.range, 14 * T);
    for (const e of G.enemies) { if (e.dead || e.surr) continue; const d = dist(e, P), ea = Math.atan2(e.y - P.y, e.x - P.x); if (d < bd && Math.abs(angDiff(P.ang, ea)) < 1.25 && eyesXY(P.x, P.y, e.x, e.y)) { bd = d; best = e; } }
    if (best) { G.autoT = best; P.ang += angDiff(P.ang, Math.atan2(best.y - P.y, best.x - P.x)) * Math.min(1, rdt * 7); if (pitchOn()) P.pitch += (aimPitch(P, best) - P.pitch) * Math.min(1, rdt * 7); }
  } else if (save.aim && touchAim && (fire || G.ads > .5 || inp.fb) && (!pad.on || G.ads > .5)) {
    let best = null, bd = G.ads > .5 ? .07 : .13;
    for (const e of G.enemies) { if (e.dead || e.surr || dist(e, P) > 16 * T) continue; const df = Math.abs(angDiff(P.ang, Math.atan2(e.y - P.y, e.x - P.x))); if (df < bd && losXY(P.x, P.y, e.x, e.y)) { bd = df; best = e; } }
    if (best) { P.ang += angDiff(P.ang, Math.atan2(best.y - P.y, best.x - P.x)) * Math.min(1, rdt * 6); if (pitchOn()) { const tp = aimPitch(P, best), [, hb, top] = tBand(best), eh = eyeH(P), d = dist(P, best) * U, h = eh + Math.tan(P.pitch) * d;
      if (h < hb - .02 || h > top) P.pitch += (tp - P.pitch) * Math.min(1, rdt * 4); } }   /* pulls toward the body; leaves you alone once you're on the head */
  }
  G.onT = onTarget(P, st);
  if ((ctl === 1 || ctl === 2 || (inp.fb && smart)) && !fire && G.onT) fire = true;
  return fire;
}
const lookSens = () => [.0036, .0055, .0082][save.look] / (G && G.p ? 1 + (ADS_ZOOM(curW().id) - 1) * G.ads : 1) * (G && G.p ? 1 + ([.6, 1, 1.4][save.adsS ?? 1] - 1) * G.ads : 1);
/* look acceleration: quick flicks turn further, slow drags stay precise */
const lookCurve = dx => save.curve ? 1 + Math.min(1.2, Math.max(0, Math.abs(dx) - 4) * .045) : 1;
/* gyro aim: turn the phone to turn. Uses where the back of the phone points, so it works in either landscape */
const gyro = { on: false, h: null };
function gyroStart(gesture) {
  if (gyro.on || !save.gyro) return;
  const E = window.DeviceOrientationEvent; if (!E) { toast('No motion sensor on this device'); return; }
  const go = () => { if (gyro.on) return; gyro.on = true; addEventListener('deviceorientation', onGyro); };
  if (typeof E.requestPermission === 'function') {
    if (!gesture) return;
    E.requestPermission().then(r => { if (r === 'granted') { go(); toast('Gyro aim on'); } else toast('Motion access denied. Allow it in Settings > Safari > Motion & Orientation Access'); }).catch(() => toast('Tap Gyro aim again to allow motion access'));
  } else go();
}
function onGyro(ev) {
  if (ev.alpha == null || ev.beta == null) return;
  const r = Math.PI / 180, a = ev.alpha * r, b = ev.beta * r, g = (ev.gamma || 0) * r;
  const wx = -Math.sin(g) * Math.cos(a) - Math.cos(g) * Math.sin(b) * Math.sin(a), wy = -Math.sin(g) * Math.sin(a) + Math.cos(g) * Math.sin(b) * Math.cos(a);
  const el = Math.asin(clamp(-Math.cos(b) * Math.cos(g), -1, 1));
  if (gyro.el != null && running && !paused && G && FPV() && save.gyro && pitchOn()) { const de = el - gyro.el; if (Math.abs(de) < .5) inp.lookDY += de * (save.gyro === 2 ? -1 : 1) * pitchSign() / (1 + (ADS_ZOOM(curW().id) - 1) * G.ads * .5); }
  gyro.el = el;
  if (Math.hypot(wx, wy) < .3) { gyro.h = null; return; }
  const h = Math.atan2(wy, wx);
  if (gyro.h === null) { gyro.h = h; return; }
  const dh = angDiff(gyro.h, h);
  if (Math.abs(dh) < .0015) return;           // tiny jitter: keep adding up until it is a real turn
  gyro.h = h;
  if (Math.abs(dh) > .6 || !running || paused || !G || !FPV() || !save.gyro) return;
  inp.lookDX -= dh * (save.gyro === 2 ? -1 : 1) / (1 + (ADS_ZOOM(curW().id) - 1) * G.ads * .5);
}




/* ============================================================
   ALLIES: your AI teammate, and the agent you escort in Overwatch
   ============================================================ */
function mkAlly(x, y, vip) {
  const a = { ally: true, vip, kind: 'ally', x, y, r: 10, hp: vip ? 220 : 160, maxhp: vip ? 220 : 160, ang: 0, spd: 150, path: null, pathT: 0, goalK: -1, mode: 'follow', tgt: null,
    fireCd: .3, burst: 0, mf: 0, dead: false, down: false, reviveT: 0, col: vip ? '#2a2c30' : '#3a5566', vest: vip ? '#2a2c30' : '#22333d', head: vip ? '#2a2420' : '#4d6b55', gun: vip ? 10 : 20,
    stun: 0, reloadT: 0, ammo: 30, flinch: 0, crouch: false, seeT: 0, scanT: 0, foe: null, sayCd: 0, name: vip ? 'Agent' : 'Bravo' };
  if (!vip) { a.col = opGet('camo')[2][0]; a.head = opGet('helmet')[2]; a.hat = opGet('helmet')[0]; }
  return a;
}
function allySay(a, t, force) { if (!force && a.sayCd > 0) return; a.sayCd = 3; a.say = { t, life: 2 }; }
function allyHurt(a, dmg, ang) {
  if (a.dead || a.down) return;
  a.hp -= dmg * (a.vip ? .7 : .6); a.flinch = .2; blood(a.x, a.y, ang, 4);
  if (a.hp <= 0) {
    a.hp = 0;
    if (a.vip) { a.dead = true; a.deathAng = ang; radio('The agent is down'); endMission(false, 'The agent was killed'); }
    else { a.down = true; a.crouch = true; a.reviveT = 0; radio('Bravo is down! Get to him and hold Breach to revive'); snd('hurt', a.x, a.y); }
  }
}
const hurtAny = (t, dmg, ang, src) => t === G.p ? hurtPlayer(dmg, ang, src) : allyHurt(t, dmg, ang);
function allyUpdate(a, dt) {
  const P = G.p;
  a.mf = Math.max(0, a.mf - dt); a.flinch = Math.max(0, a.flinch - dt); a.sayCd -= dt;
  if (a.say) { a.say.life -= dt; if (a.say.life <= 0) a.say = null; }
  if (a.dead) return;
  if (a.down) {
    if (P.hp > 0 && inp.interact && Math.hypot(P.x - a.x, P.y - a.y) < 1.5 * T) { a.reviveT += dt; if (a.reviveT >= 1.6) { a.down = false; a.crouch = false; a.hp = a.maxhp * .5; radio('Bravo is back up'); allySay(a, 'Thanks. Let\'s go', true); snd('pick'); } }
    else a.reviveT = Math.max(0, a.reviveT - dt);
    return;
  }
  if (a.reloadT > 0) { a.reloadT -= dt; if (a.reloadT <= 0) a.ammo = 30; }
  /* who to shoot */
  if ((a.scanT -= dt) <= 0) {
    a.scanT = .25; a.foe = null; let bd = (a.vip ? 10 : 15) * T;
    for (const e of G.enemies) { if (e.dead || e.surr) continue; const d = dist(a, e); if (d < bd && eyesXY(a.x, a.y, e.x, e.y)) { bd = d; a.foe = e; } }
    if (a.foe && !a.seen) { a.seen = true; allySay(a, pick(['Contact!', 'Tango, engaging', 'Enemy front!'])); }
    if (!a.foe) a.seen = false;
  }
  /* where to go */
  let goal = null, mul = 1;
  if (a.mode === 'route') {
    if (G.vipWait > 0) { G.vipWait -= dt; if (G.vipWait <= 0) radio('Agent is moving'); }
    else if (!a.foe || dist(a, a.foe) > 7 * T) {
      const wp = a.route[a.ri];
      if (wp) { if (Math.hypot(wp.x - a.x, wp.y - a.y) < 10) { a.ri++; if (a.ri >= a.route.length) { endMission(true, 'Agent extracted'); return; } } else { goal = wp; mul = .55; } }
    }
  } else if (a.mode === 'follow') {
    const near = G.near, stack = near && !near.open && Math.hypot(near.x * T + 16 - P.x, near.y * T + 16 - P.y) < 1.7 * T;
    if (stack) {   /* stack up on the door, beside you */
      const dx = near.x * T + 16, dy = near.y * T + 16, side = near.horiz ? (P.y < dy ? -1 : 1) : (P.x < dx ? -1 : 1);
      const sx = near.horiz ? dx + (P.x < dx ? 1 : -1) * 1.1 * T : dx + side * 1.05 * T, sy = near.horiz ? dy + side * 1.05 * T : dy + (P.y < dy ? 1 : -1) * 1.1 * T;
      if (passable((sx / T) | 0, (sy / T) | 0)) { goal = { x: sx, y: sy }; a.stack = near; }
    }
    if (!goal) { a.stack = null; const bx = P.x - Math.cos(P.ang) * 1.6 * T + Math.cos(P.ang + 1.57) * .8 * T, by = P.y - Math.sin(P.ang) * 1.6 * T + Math.sin(P.ang + 1.57) * .8 * T;
      const pd = Math.hypot(P.x - a.x, P.y - a.y), inView = pd < 3 * T && Math.abs(angDiff(Math.atan2(a.y - P.y, a.x - P.x), P.ang)) < .55;
      if (pd > 2.2 * T || inView) goal = passable((bx / T) | 0, (by / T) | 0) ? { x: bx, y: by } : { x: P.x, y: P.y }; }
    mul = Math.hypot(P.x - a.x, P.y - a.y) > 5 * T ? 1.35 : 1;
  } else if (a.mode === 'move' && a.tgt) {
    if (Math.hypot(a.tgt.x - a.x, a.tgt.y - a.y) < 8) { if (a.breachT > 0) { a.mode = 'follow'; a.breachT = 0; } else a.mode = 'hold'; }
    else goal = a.tgt;
    if (a.breachT > 0 && (a.breachT -= dt) <= 0) a.mode = 'follow';
  }
  if (goal && Math.hypot(goal.x - a.x, goal.y - a.y) > 8) { a.moving = true; goTo(a, goal.x, goal.y, dt, mul * (a.foe ? .75 : 1), !a.foe); } else a.moving = false;
  /* aim and fire */
  if (a.foe && !a.foe.dead) {
    const ang = Math.atan2(a.foe.y - a.y, a.foe.x - a.x); turnTo(a, ang, dt, 9);
    if (Math.abs(angDiff(a.ang, ang)) < .18 && a.reloadT <= 0 && (a.fireCd -= dt) <= 0) {
      if (a.burst <= 0) a.burst = a.vip ? 2 : 3;
      const fr = G.allies.some(o => o !== a) ? 0 : 0;
      shoot(a, 'a', ang + rand(-.05, .05) + fr, a.vip ? 16 : 22, 1300, 900); a.mf = .05; a.burst--; a.ammo--;
      a.fireCd = a.burst > 0 ? .11 : rand(.45, .8); snd(a.vip ? 'pistol' : 'eshot', a.x, a.y, .55);
      if (a.ammo <= 0) { a.reloadT = 2; a.burst = 0; allySay(a, 'Reloading!'); }
    }
  } else if (!a.moving) turnTo(a, a.stack ? Math.atan2(a.stack.y * T + 16 - a.y, a.stack.x * T + 16 - a.x) : P.ang, dt, 4);
}
/* your teammate: follow you / hold here; tap the minimap to send him somewhere */
function buddyOrder() {
  const a = G && G.allies.find(o => !o.vip && !o.dead); if (!a) return;
  if (a.down) { radio('Bravo is down'); return; }
  a.mode = a.mode === 'follow' ? 'hold' : 'follow'; a.tgt = null;
  msg(a.mode === 'hold' ? 'Bravo: holding here' : 'Bravo: on you', .9); allySay(a, a.mode === 'hold' ? 'Holding' : 'On you', true); snd('beep');
}
function allyMoveTo(x, y) {
  const a = G && G.allies.find(o => !o.vip && !o.dead && !o.down); if (!a) return;
  let tx = (x / T) | 0, ty = (y / T) | 0;
  if (!passable(tx, ty)) { let best = null; for (let r = 1; r < 4 && !best; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (!best && passable(tx + dx, ty + dy)) best = [tx + dx, ty + dy]; if (!best) return; [tx, ty] = best; }
  a.mode = 'move'; a.tgt = { x: tx * T + 16, y: ty * T + 16 }; a.breachT = 0; a.path = null;
  msg('Bravo: moving', .8); allySay(a, 'Moving', true); snd('beep');
}
/* when you kick a door, your teammate follows you in */
function allyBreach(d) {
  G.brT = G.time; G.brK = 0;
  for (const a of G.allies) {
    if (a.vip || a.dead || a.down || a.mode !== 'follow' || Math.hypot(a.x - G.p.x, a.y - G.p.y) > 4 * T) continue;
    const cx = d.x * T + 16, cy = d.y * T + 16, ix = d.horiz ? cx : cx + (G.p.x < cx ? 1 : -1) * 2 * T, iy = d.horiz ? cy + (G.p.y < cy ? 1 : -1) * 2 * T : cy;
    if (!passable((ix / T) | 0, (iy / T) | 0)) continue;
    a.mode = 'move'; a.tgt = { x: ix, y: iy }; a.breachT = 3.5; a.path = null; allySay(a, pick(['Going in!', 'Moving in!', 'Clearing!']), true);
  }
}
/* ---------- convoy trucks ---------- */
function addTruck(tx, ty) {
  const t = { tx, ty, x: (tx + 2) * T, y: (ty + 1) * T, hp: 650, dead: false, keys: [] };
  for (let y = ty; y <= ty + 1; y++) for (let x = tx; x <= tx + 3; x++) { G.g[y][x] = 'c'; G.fk.set(y * G.w + x, 'truck'); t.keys.push(y * G.w + x); }
  G.trucks.push(t);
}
function truckHit(t, dmg) {
  if (t.dead) return; t.hp -= dmg; t.smoke = Math.max(t.smoke || 0, 1 - t.hp / 650);
  if (t.hp <= 0) {
    t.dead = true; for (const k of t.keys) G.fk.set(k, 'wreck');
    explode(t.x, t.y, 3.4 * T, 180, { self: 1 }); G.shake = 18; G.mapImg = prerender();
    const left = G.trucks.filter(q => !q.dead).length;
    msg(left ? 'Truck destroyed · ' + left + ' left' : 'Convoy destroyed', 1.6); radio(left ? 'One down' : 'Convoy is burning. Get to the extraction point');
  }
}
/* ---------- carrying the hostage ---------- */
function carryToggle() {
  const P = G.p;
  if (G.carry) { const c = G.carry; c.carried = false; G.carry = null; c.x = P.x + Math.cos(P.ang + 1.57) * 14; c.y = P.y + Math.sin(P.ang + 1.57) * 14; radio('Hostage down. Pick him up again when clear'); return true; }
  const c = G.civs.find(c => !c.dead && Math.hypot(c.x - P.x, c.y - P.y) < 1.4 * T);
  if (!c || G.M.type !== 'carry') return false;
  c.carried = true; G.carry = c; P.crouch = false; radio('Got him. Get to the extraction point'); msg('Hostage picked up', 1); snd('pick'); return true;
}
/* ---------- Rooftop: waves come up the stairwells ---------- */
function holdUpdate(dt) {
  if (G.holdDone || G.ended) return;
  G.timer -= dt;
  if (G.timer <= 0) { G.timer = 0; G.holdDone = true; msg('Helicopter inbound', 2); radio('Bird is here. Get to the helipad'); snd('jet'); return; }
  if ((G.waveT = (G.waveT ?? 4) - dt) > 0) return;
  const el = 150 - G.timer; G.waveT = Math.max(4, 8 - el / 40);
  const alive = G.enemies.filter(e => !e.dead).length; if (alive > 9) return;
  const far = G.hspawns.filter(s => Math.hypot(s.x - G.p.x, s.y - G.p.y) > 6 * T), sp = far.length ? far : G.hspawns;
  const n = 2 + (el > 60 ? 1 : 0) + (save.diff > 1 ? 1 : 0);
  for (let i = 0; i < n; i++) { const s0 = pick(sp), r = Math.random(), kind = el > 40 && r < .15 ? 'dog' : el > 70 && r < .28 ? 'heavy' : el > 50 && r < .38 ? 'rusher' : 'grunt';
    const e = mkEnemy(kind, s0.x + rand(-8, 8), s0.y + rand(-8, 8), 1); e.state = 'hunt'; e.alert = true; e.last = { x: G.p.x, y: G.p.y }; G.enemies.push(e); }
  if (Math.random() < .5) radio(pick(['More coming up the stairs', 'Contact, stairwell', 'Here they come']));
}
function objTarget() {
  const t = G.M.type;
  if (t === 'convoy') { const tr = G.trucks.filter(q => !q.dead); return tr.length ? tr.reduce((a, b) => dist(a, G.p) < dist(b, G.p) ? a : b) : G.extract; }
  if (t === 'carry') { const c = G.civs.find(c => !c.dead); return G.carry ? G.extract : c || null; }
  if (t === 'hold') return G.holdDone ? G.extract : null;
  if (t === 'escort') { const v = G.allies.find(a => a.vip && !a.dead); return v || null; }
  return null;
}

/* ============================================================
   STEALTH TOOLS: fuse box (cut the power), alarm panel, security cameras, patrols
   ============================================================ */
/* a wall tile with floor on exactly one side: returns the point on that face */
function wallFace(x, y) {
  if (tile(x, y) !== '#') return null;
  const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => tile(x + a, y + b) === '.');
  if (nb.length !== 1 || [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => tile(x + a, y + b) === ',')) return null;
  const [a, b] = nb[0];
  return { tx: x, ty: y, nx: a, ny: b, x: x * T + T / 2 + a * (T / 2 + 1), y: y * T + T / 2 + b * (T / 2 + 1), sx: (x + a) * T + T / 2, sy: (y + b) * T + T / 2, ang: Math.atan2(b, a) };
}
function stealthSetup() {
  const P = G.p, faces = [];
  if (RUN.mode === 'defend') return;
  for (let y = 1; y < G.h - 1; y++) for (let x = 1; x < G.w - 1; x++) { const f = wallFace(x, y); if (f) faces.push(f); }
  if (!faces.length) return;
  let seed = (G.w * 31 + G.h * 17 + (RUN.seed || 0) + (RUN.i || 0) * 101) >>> 0; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const byD = faces.map(f => ({ f, d: Math.hypot(f.x - P.x, f.y - P.y) })).sort((a, b) => a.d - b.d);
  /* fuse box: near where you come in */
  const fz = byD.slice(0, Math.max(1, Math.min(8, byD.length >> 2)));
  G.fuse = Object.assign({ alive: true }, fz[(rnd() * fz.length) | 0].f);
  /* alarm panel: deeper inside */
  const az = byD.slice(byD.length >> 1);
  if (az.length) G.alarm = Object.assign({ alive: true, on: false, t: 0 }, az[(rnd() * az.length) | 0].f);
  /* cameras: up to 3, on walls that look over a decent stretch of room */
  const used = new Set([G.fuse.ty * G.w + G.fuse.tx, G.alarm ? G.alarm.ty * G.w + G.alarm.tx : -1]);
  const want = RUN.mode === 'campaign' ? 2 + (RUN.i % 2) : Math.min(3, 1 + (RUN.level >> 2));
  for (let k = 0; k < 40 && G.cams.length < want; k++) {
    const f = faces[(rnd() * faces.length) | 0], key = f.ty * G.w + f.tx;
    if (used.has(key) || ray(f.x, f.y, f.nx, f.ny, 6 * T, blocksSight) < 4 * T || Math.hypot(f.x - P.x, f.y - P.y) < 6 * T || G.cams.some(c => Math.hypot(c.x - f.x, c.y - f.y) < 8 * T)) continue;
    used.add(key); G.cams.push(Object.assign({ alive: true, a: f.ang, seeT: 0, ph: rnd() * 6 }, f));
  }
  /* patrol routes for a third of the riflemen */
  for (const e of G.enemies) {
    if (e.kind !== 'grunt' && e.kind !== 'dog' && e.kind !== 'shield' || rnd() > .38) continue;
    const pts = [];
    for (let i = 0; i < 30 && pts.length < 2; i++) { const tx = e.home.x + ((rnd() * 17) | 0) - 8, ty = e.home.y + ((rnd() * 17) | 0) - 8; if (passable(tx, ty) && tile(tx, ty) !== 'D' && Math.hypot(tx - e.home.x, ty - e.home.y) > 4 && findPath(e.home.x, e.home.y, tx, ty)) pts.push({ x: tx * T + T / 2, y: ty * T + T / 2 }); }
    if (pts.length) { e.patrol = [...pts, { x: e.x, y: e.y }]; e.pi = 0; e.wait = rand(0, 2); }
  }
}
function powerOut(quiet) {
  const F = G.fuse; if (!F || !F.alive) return;
  F.alive = false; G.power = false;
  sparks(F.x, F.y, F.ang, 14, '#bfe0ff'); snd('fuse', F.x, F.y);
  if (!quiet) noise(F.x, F.y, 8);
  radio('Power is out. They can\'t see far in the dark' + (G.nv ? '' : ' (night vision in the pause menu)'));
  msg('Lights out', 1);
  for (const e of G.enemies) if (!e.dead && !e.surr && !isOutT(e) && e.state !== 'combat') { if (Math.random() < .6) say(e, pick(['Who killed the lights?', 'Power\'s down!', 'I can\'t see a thing!'])); e.state = 'search'; e.timer = rand(3, 6); e.alert = true; }
  G.nvAvail = true;
  if (!save.nvOff && !isOutT(G.p)) G.nv = true;
}
function triggerAlarm(by) {
  const A = G.alarm; if (!A || A.on || !A.alive) return;
  A.on = true; A.t = 10; msg('ALARM!', 1.4); radio('Alarm raised. Reinforcements inbound');
  if (by) say(by, 'Alarm\'s up!', true);
  for (const e of G.enemies) if (!e.dead && !e.surr) { e.alert = true; if (e.state !== 'combat') { e.state = 'hunt'; e.last = { x: G.p.x + rand(-60, 60), y: G.p.y + rand(-60, 60) }; e.path = null; } }
  /* reinforcements come in from the edge of the map, as far from you as possible */
  const cand = [];
  for (let y = 1; y < G.h - 1; y++) for (let x = 1; x < G.w - 1; x++) if (passable(x, y) && (tile(x, y) === ',' || tile(x, y) === '.') && Math.hypot(x * T - G.p.x, y * T - G.p.y) > 14 * T) cand.push([x, y]);
  cand.sort(() => Math.random() - .5);
  const n = RUN.mode === 'campaign' ? 2 + save.diff : 2 + Math.min(3, RUN.level >> 2);
  for (let i = 0; i < n && i < cand.length; i++) { const e = mkEnemy(i === 0 && RUN.level >= 5 ? 'dog' : 'grunt', cand[i][0] * T + 16, cand[i][1] * T + 16, RUN.level); e.state = 'hunt'; e.alert = true; e.last = { x: G.p.x, y: G.p.y }; e.reinf = true; G.enemies.push(e); }
  G.contact = true;
}
function camUpdate(dt) {
  const P = G.p;
  for (const c of G.cams) {
    if (!c.alive) continue;
    c.a = c.ang + Math.sin(G.time * .55 + c.ph) * .75;
    const d = Math.hypot(P.x - c.x, P.y - c.y), a = Math.atan2(P.y - c.y, P.x - c.x);
    const dark = G.power === false && !isOutT(P);
    const sees = P.hp > 0 && d < (dark ? 4 : 9) * T && Math.abs(angDiff(c.a, a)) < .42 && losXY(c.x, c.y, P.x, P.y);
    if (sees) { c.seeT += dt * (P.crouch ? .6 : 1); if ((c.beep = (c.beep || 0) - dt) <= 0) { c.beep = .3; snd('beep', c.x, c.y, .5); } }
    else c.seeT = Math.max(0, c.seeT - dt * .5);
    if (c.seeT > 1.1 && !(G.alarm && G.alarm.on)) {
      c.seeT = 0; radio('Camera spotted you');
      if (G.alarm && G.alarm.alive) triggerAlarm(null);
      else for (const e of G.enemies) if (!e.dead && !e.surr && e.state !== 'combat') { e.state = 'hunt'; e.alert = true; e.last = { x: P.x, y: P.y }; e.path = null; }
      G.contact = true;
    }
  }
  const A = G.alarm;
  if (A && A.on && A.alive) { A.t -= dt; if ((A.sT = (A.sT || 0) - dt) <= 0) { A.sT = 1.1; snd('siren', A.x, A.y); } if (A.t <= 0) A.on = false; }
  if (G.contact && A && A.alive && !A.on && !A.runner) {
    let best = null, bd = 1e9;
    for (const e of G.enemies) { if (e.dead || e.surr || e.dog || e.fly || e.kind === 'boss' || e.kind === 'hvt' || e.stun > 0) continue; const dd = Math.hypot(e.x - A.sx, e.y - A.sy); if (dd < bd && dd < 18 * T) { bd = dd; best = e; } }
    if (best) { A.runner = best; best.runAlarm = true; say(best, 'Hitting the alarm!', true); radio('One\'s going for the alarm. Stop him'); best.mark = 2; }
    else A.runner = 'none';
  }
}
/* a shot that hits a wall tile: fuse box, alarm panel or camera there? */
function wallThing(tx, ty, hx, hy) {
  const F = G.fuse, A = G.alarm;
  if (F && F.alive && F.tx === tx && F.ty === ty && Math.hypot(hx - F.x, hy - F.y) < 13) { powerOut(false); return true; }
  if (A && A.alive && A.tx === tx && A.ty === ty && Math.hypot(hx - A.x, hy - A.y) < 13) { A.alive = false; A.on = false; sparks(A.x, A.y, A.ang, 10, '#ffd0a0'); snd('fuse', A.x, A.y); radio('Alarm panel destroyed'); return true; }
  for (const c of G.cams) if (c.alive && c.tx === tx && c.ty === ty && Math.hypot(hx - c.x, hy - c.y) < 14) { c.alive = false; sparks(c.x, c.y, c.ang, 8, '#cfe3ff'); snd('ting', c.x, c.y); floatText(c.x, c.y, 'Camera down', '#8fd3ff'); return true; }
  return false;
}
/* ---------- destructible props ---------- */
const FHP = { crate: 150, desk: 110, shelf: 100, sofa: 130, plant: 25, xbarrel: 26 };
function propHit(tx, ty, dmg, ang) {
  if (tile(tx, ty) !== 'c') return;
  const k = ty * G.w + tx, f = furn(tx, ty);
  if (f === 'truck') { const t = G.trucks.find(t => t.keys.includes(k)); if (t) truckHit(t, dmg); return; }
  if (FHP[f] === undefined) return;
  const hp = (G.fhp.has(k) ? G.fhp.get(k) : FHP[f]) - dmg; G.fhp.set(k, hp);
  if (hp <= 0) propBreak(tx, ty, f, ang);
}
function propBreak(tx, ty, f, ang) {
  const k = ty * G.w + tx, cx = tx * T + T / 2, cy = ty * T + T / 2;
  const out = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => tile(tx + a, ty + b) === ',' || tile(tx + a, ty + b) === 'z');
  G.g[ty][tx] = out ? ',' : '.'; G.fhp.delete(k); G.brokenQ.push(k);
  for (let i = 0; i < 14; i++) { const a = (ang || 0) + rand(-1.4, 1.4); part({ k: 'd', x: cx, y: cy, vx: Math.cos(a) * rand(40, 170), vy: Math.sin(a) * rand(40, 170), life: rand(.4, .9), max: .9, rot: rand(0, 6) }); }
  G.mapImg = prerender();
  if (f === 'xbarrel') { G.fk.delete(k); setTimeout(() => { if (G && G.p) explode(cx, cy, 2.7 * T, 150, { self: 1 }); }, 60); }
  else { snd('wood', cx, cy); noise(cx, cy, 6); }
}

/* ============================================================
   GAMEPAD: PS5 DualSense, PS4, Xbox and MFi controllers (standard mapping)
   ============================================================ */
const pad = { on: false, mx: 0, my: 0, fire: false, ads: false, aiming: false, prev: [], navT: 0, sprint: false, name: '' };
const PB = { X: 0, O: 1, SQ: 2, TRI: 3, L1: 4, R1: 5, L2: 6, R2: 7, CREATE: 8, OPT: 9, L3: 10, R3: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15, PS: 16, TP: 17 };
const dz = (v, d = .13) => Math.abs(v) < d ? 0 : Math.sign(v) * (Math.abs(v) - d) / (1 - d);
function padGet() { const ps = navigator.getGamepads ? navigator.getGamepads() : []; for (const q of ps) if (q && q.connected) return q; return null; }
function padMode(on) { if (pad.on === on) return; pad.on = on; document.body.classList.toggle('padmode', on); if (!on) { pad.mx = pad.my = 0; pad.fire = pad.ads = pad.aiming = false; } }
addEventListener('gamepadconnected', e => { pad.name = /dualsense|054c|wireless controller|playstation/i.test(((e.gamepad || padGet() || {}).id) || '') ? 'PS5 controller' : 'Controller'; padMode(true); toast(pad.name + ' connected'); });
addEventListener('gamepaddisconnected', () => { if (!padGet()) { padMode(false); toast('Controller disconnected'); if (G && running && !paused) pause(); } });
addEventListener('pointerdown', e => { if (e.pointerType === 'touch') padMode(false); }, true);
function rumble(strong, weak, ms) {
  const gp = padGet(); if (!gp || !pad.on || !save.rumble) return;
  try { const a = gp.vibrationActuator; if (a && a.playEffect) a.playEffect('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak }).catch(() => {}); else if (gp.hapticActuators && gp.hapticActuators[0]) gp.hapticActuators[0].pulse(strong, ms); } catch (e) {}
}
/* menus: d-pad / left stick moves a highlight between buttons, Cross presses, Circle goes back */
function padFocusables() {
  const scr = [...document.querySelectorAll('.scr')].find(x => !x.classList.contains('hide'));
  if (!scr) return [];
  return [...scr.querySelectorAll('button, .card, [tabindex]')].filter(el => el.offsetParent && !el.disabled && !el.closest('.hide'));
}
function padFocus(el) { document.querySelectorAll('.pf').forEach(x => x.classList.remove('pf')); if (!el) return; el.classList.add('pf'); el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); pad.cur = el; }
function padNav(dx, dy) {
  const els = padFocusables(); if (!els.length) return;
  if (!pad.cur || !els.includes(pad.cur)) { padFocus(els.find(e => e.classList.contains('pri')) || els[0]); return; }
  const r0 = pad.cur.getBoundingClientRect(), cx = r0.left + r0.width / 2, cy = r0.top + r0.height / 2;
  let best = null, bd = 1e9;
  for (const el of els) {
    if (el === pad.cur) continue;
    const r = el.getBoundingClientRect(), ex = r.left + r.width / 2 - cx, ey = r.top + r.height / 2 - cy;
    const along = ex * dx + ey * dy; if (along <= 4) continue;
    const across = Math.abs(ex * dy - ey * dx), d = along + across * 2.2;
    if (d < bd) { bd = d; best = el; }
  }
  if (best) { padFocus(best); snd('beep'); }
}
function padBack() {
  const els = padFocusables();
  const b = els.find(e => e.dataset && e.dataset.back) || els.find(e => /^(back|done|resume|close|cancel)$/i.test(e.textContent.trim()));
  if (b) { b.click(); pad.cur = null; setTimeout(() => padNav(0, 1), 30); }
}
function padPoll(rdt) {
  const gp = padGet(); if (!gp) return;
  const bv = i => gp.buttons[i] ? gp.buttons[i].value : 0, now = gp.buttons.map(q => q.pressed || q.value > .5), pr = i => now[i] && !pad.prev[i], rel = i => !now[i] && pad.prev[i];
  const ax = gp.axes, lx = dz(ax[0] || 0), ly = dz(ax[1] || 0), rx = dz(ax[2] || 0), ry = dz(ax[3] || 0);
  if (!pad.on && (now.some(Boolean) || Math.hypot(lx, ly) > .3 || Math.hypot(rx, ry) > .3)) padMode(true);
  if (!pad.on) { pad.prev = now; return; }
  const inGame = G && running && !paused && !G.ended;
  if (inGame) {
    pad.mx = lx; pad.my = ly;
    pad.fire = bv(PB.R2) > .22; pad.ads = bv(PB.L2) > .3;
    if (Math.hypot(lx, ly) < .3) pad.sprint = false;
    if (pr(PB.L3)) pad.sprint = !pad.sprint;
    if (FPV()) {
      const zoom = 1 + (ADS_ZOOM(curW().id) - 1) * G.ads, adsK = 1 + ([.6, 1, 1.4][save.adsS ?? 1] - 1) * G.ads;
      const sens = [2.3, 3.3, 4.5][save.look] * adsK / zoom, sx = Math.sign(rx) * Math.pow(Math.abs(rx), 1.7);
      /* aim slow-down when the crosshair crosses an enemy, like on console */
      const slow = G.onT ? .55 : 1;
      inp.lookDX += sx * sens * slow * rdt * (Math.abs(rx) > .97 ? 1.35 : 1);
      if (pitchOn()) inp.lookDY -= Math.sign(ry) * Math.pow(Math.abs(ry), 1.7) * sens * .7 * slow * rdt * pitchSign();
      pad.aiming = false;
    } else {
      pad.aiming = Math.hypot(rx, ry) > .35;
      if (pad.aiming) inp.aim = Math.atan2(ry, rx);
    }
    if (pr(PB.X)) { inp.interact = true; inp.interactPress = true; }
    if (rel(PB.X)) inp.interact = false;
    if (pr(PB.SQ)) startReload();
    if (pr(PB.TRI)) swapW();
    if (pr(PB.L1)) throwNade('tac');
    if (pr(PB.R1)) throwNade('leth');
    if (pr(PB.R3)) knife();
    if (pr(PB.O)) crouchPress();
    if (pr(PB.UP)) useMed();
    if (pr(PB.DOWN)) useStreak();
    if (pr(PB.LEFT)) toggleNV();
    if (pr(PB.RIGHT)) buddyOrder();
    if (pr(PB.OPT) || pr(PB.CREATE) || pr(PB.TP)) pause();
  } else {
    pad.mx = pad.my = 0; pad.fire = pad.ads = pad.aiming = false;
    if (G && running && paused && pr(PB.OPT)) { resume(); pad.prev = now; return; }
    pad.navT -= rdt;
    let dx = 0, dy = 0;
    if (now[PB.UP] || ly < -.5) dy = -1; else if (now[PB.DOWN] || ly > .5) dy = 1; else if (now[PB.LEFT] || lx < -.5) dx = -1; else if (now[PB.RIGHT] || lx > .5) dx = 1;
    if (dx || dy) { if (pad.navT <= 0) { padNav(dx, dy); pad.navT = pad.navHeld ? .13 : .32; pad.navHeld = true; } } else { pad.navT = 0; pad.navHeld = false; }
    if (Math.abs(ry) > .2) { const scr = [...document.querySelectorAll('.scr')].find(x => !x.classList.contains('hide')); if (scr) scr.scrollTop += ry * 900 * rdt; }
    if (pr(PB.X)) { if (pad.cur && document.contains(pad.cur) && pad.cur.offsetParent) { const el = pad.cur; el.click(); setTimeout(() => { if (!document.contains(el) || !el.offsetParent) { pad.cur = null; padNav(0, 1); } else padFocus(el); }, 40); } else padNav(0, 1); }
    if (pr(PB.O)) padBack();
    if (pr(PB.L1) || pr(PB.R1)) { const tabs = padFocusables().filter(e => e.closest('.tabs')); const i = tabs.findIndex(e => e.classList.contains('on')); const t = tabs[i + (pr(PB.R1) ? 1 : -1)]; if (t) { t.click(); setTimeout(() => padNav(0, 1), 30); } }
  }
  pad.prev = now;
}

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
  else if (G.M.type === 'convoy') { const l = G.trucks.filter(t => !t.dead).length; setTxt('objT', l ? 'Destroy the convoy' : 'Reach extraction'); setTxt('objS', l ? l + (l === 1 ? ' truck left' : ' trucks left') : hs(alive)); }
  else if (G.M.type === 'carry') { setTxt('objT', G.carry ? 'Carry him to extraction' : 'Find the hostage'); setTxt('objS', hs(alive)); }
  else if (G.M.type === 'hold') { setTxt('objT', G.holdDone ? 'Get to the helipad' : 'Hold the roof'); setTxt('objS', G.holdDone ? 'Go!' : fmtT(G.timer)); }
  else if (G.M.type === 'escort') { const v = G.allies.find(a => a.vip); setTxt('objT', 'Cover the agent'); setTxt('objS', v ? (G.vipWait > 0 ? 'Moving in ' + Math.ceil(G.vipWait) : 'Agent ' + Math.max(0, Math.round(v.hp / v.maxhp * 100)) + '%') : ''); }
  else if (G.M.type === 'bomb') { setTxt('objT', G.defuse > 0 ? 'Defusing…' : 'Defuse the bomb'); setTxt('objS', fmtT(G.timer)); $('objS').style.color = G.timer < 30 ? '#ff5a5a' : ''; }
  else if (RUN.mode === 'assault') { setTxt('objT', (RUN.daily ? 'Daily · ' : '') + 'Floor ' + RUN.level); setTxt('objS', G.cleared ? 'Take the stairs' : hs(alive)); }
  else { setTxt('objT', 'Wave ' + RUN.level); setTxt('objS', G.cleared ? 'Wave cleared' : (alive + G.spawnQ.length) + ' left'); }
  const bossOn = !!(G.boss && !G.boss.dead);
  { const on = G.medalT > 0 && !G.ended; setCls('medalPop', 'on', on); if (on && G.medalShown !== G.medals.length) { G.medalShown = G.medals.length; const m = MEDALS[G.medalId]; $('medalPop').innerHTML = '<b>' + m[0] + '</b><small>+25 · +5 XP</small>'; $('medalPop').classList.remove('on'); void $('medalPop').offsetWidth; $('medalPop').classList.add('on'); } }
  setCls('bossBox', 'hide', !bossOn); if (bossOn) { setW('bossBar', G.boss.hp / G.boss.maxhp * 100); const bn = G.boss.warlord ? 'WARLORD' + (G.boss.phase === 2 ? ' · ENRAGED' : '') : 'BOSS'; if (G.bossN !== bn) { G.bossN = bn; $('bossBox').firstElementChild.textContent = bn; } }
  const nearBomb = G.bomb && Math.hypot(G.bomb.x - P.x, G.bomb.y - P.y) < 1.5 * T;
  const P_ = G.p, nearAlly = G.allies.some(a => a.down && Math.hypot(a.x - P_.x, a.y - P_.y) < 1.5 * T), nearHost = G.M.type === 'carry' && (G.carry || G.civs.some(c => !c.dead && Math.hypot(c.x - P_.x, c.y - P_.y) < 1.4 * T)), nearFuse = G.fuse && G.fuse.alive && Math.hypot(G.fuse.sx - P_.x, G.fuse.sy - P_.y) < 1.3 * T;
  setTxt('bBreach', nearBomb ? 'DEFUSE' : nearAlly ? 'REVIVE' : nearHost ? (G.carry ? 'DROP' : 'CARRY') : G.near ? 'BREACH' : nearFuse ? 'CUT POWER' : 'BREACH');
  setCls('bBreach', 'off', !(nearBomb || G.near || nearAlly || nearHost || nearFuse));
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
  if (FPV() && G && running && !paused && G.allies.some(a => !a.vip) && Math.hypot(e.clientX - ((R3.sl || 0) + 64), e.clientY - 146) < 52) { const P = G.p, th = P.ang + Math.PI / 2, dx = (e.clientX - ((R3.sl || 0) + 64)), dy = (e.clientY - 146), s = 50 / (11 * T); allyMoveTo(P.x + (dx * Math.cos(th) - dy * Math.sin(th)) / s, P.y + (dx * Math.sin(th) + dy * Math.cos(th)) / s); return; }
  if (moveSide && !sticks.l) { startStick('l', e); return; }
  if (FPV()) { looks.set(e.pointerId, e.clientX); lookY.set(e.pointerId, { y: e.clientY, x: e.clientX, t: performance.now(), done: false }); return; }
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
function releaseAll() { looks.clear(); inp.lookDX = 0; inp.lookDY = 0; if (inp.fb) fbEnd(); stickEnd('l'); stickEnd('r'); shots.clear(); inp.tapShot = null; inp.aiming = false; inp.fire = false; }
addEventListener('pointermove', e => {
  for (const s of ['l', 'r']) if (sticks[s] && sticks[s].id === e.pointerId) stickMove(s, e.clientX, e.clientY);
  if (shots.has(e.pointerId)) shots.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (inp.fb && inp.fb.id === e.pointerId) fbMove(e.clientX, e.clientY);
  if (looks.has(e.pointerId)) { const dx = e.clientX - looks.get(e.pointerId); inp.lookDX += dx * lookSens() * lookCurve(dx); looks.set(e.pointerId, e.clientX);
    if (pitchOn()) { const ly = lookY.get(e.pointerId); if (ly) { const dy = e.clientY - (ly.py ?? ly.y); ly.py = e.clientY; inp.lookDY -= dy * lookSens() * .85 * lookCurve(dy) * pitchSign(); if (Math.hypot(e.clientX - ly.x, e.clientY - ly.y) > 12) ly.moved = true; } }
    const s0 = lookY.get(e.pointerId);
    if (s0 && !s0.done && !pitchOn() && G && running && !paused && performance.now() - s0.t < 380) { const vy = e.clientY - s0.y, hx = Math.abs(e.clientX - s0.x); if (Math.abs(vy) > 70 && Math.abs(vy) > hx * 1.6) { s0.done = true; const P = G.p; if (vy > 0) { if (!P.crouch || P.sprint) crouchPress(); } else if (P.crouch) crouchPress(); } } }
  if (document.pointerLockElement === cv && e.pointerType === 'mouse') { inp.lookDX += (e.movementX || 0) * lookSens() * .4; if (pitchOn()) inp.lookDY -= (e.movementY || 0) * lookSens() * .4 * pitchSign(); }
  if (e.pointerType === 'mouse') { inp.mouse.x = e.clientX; inp.mouse.y = e.clientY; if (running) inp.mouse.on = true; }
}, { passive: true });
const lookY = new Map();
let lastLookTap = 0;
const endPtr = e => { const lq = lookY.get(e.pointerId); if (lq && pitchOn() && !lq.moved && performance.now() - lq.t < 240 && G && running && !paused) { const now = performance.now(); if (now - lastLookTap < 450) { lastLookTap = 0; crouchPress(); } else lastLookTap = now; } lookY.delete(e.pointerId); for (const s of ['l', 'r']) if (sticks[s] && sticks[s].id === e.pointerId) stickEnd(s); shots.delete(e.pointerId); looks.delete(e.pointerId); if (inp.fb && inp.fb.id === e.pointerId) fbEnd(); if (e.pointerType === 'mouse' && inp.mouse.down) { inp.mouse.down = false; inp.fire = false; } };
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
const CTL_DESC_FPV = ['Drag the right side to look around and up or down; aim at the head for headshots. Hold FIRE to shoot; slide your thumb on it to keep aiming. Double-tap the right side to crouch.', 'Like Standard, and it also fires by itself when your crosshair is on an enemy.', 'Turns toward the nearest enemy in front of you and fires by itself. You move and look around.', 'Same as Standard in first person.'];
const CTL_DESC = ['Tap or hold where you want to shoot.', 'Drag to aim. Fires by itself when the aim is on an enemy.', 'Aims at the nearest enemy and fires by itself. You just move.', 'Twin sticks: push the right stick to the edge to fire.'];
function onTarget(P, st) {
  const R = Math.min(st.range, 14 * T); let best = Infinity, ok = false;
  for (const e of G.enemies) {
    if (e.dead || e.surr) continue; const d = dist(e, P); if (d > R || d > best) continue;
    if (Math.abs(angDiff(P.ang, Math.atan2(e.y - P.y, e.x - P.x))) < Math.atan2(e.r + 5, d) + .03 && eyesXY(P.x, P.y, e.x, e.y)) {
      if (pitchOn()) { const h = eyeH(P) + Math.tan(P.pitch || 0) * d * U, [lo, , top] = tBand(e); if (h < lo || h > top + .03) continue; }
      best = d; ok = true; }
  }
  if (ok) for (const c of G.civs) {   // never auto-fire through a hostage
    if (c.carried) continue;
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
    inp.fb = { id: e.pointerId, cx: r.left + r.width / 2, cy: r.top + r.height / 2, R: r.width / 2, drag: false, aim: 0, lx: e.clientX, ly: e.clientY };
    el.classList.add('dn'); fbMove(e.clientX, e.clientY);
  });
})();
function fbMove(x, y) {
  const f = inp.fb, dx = x - f.cx, dy = y - f.cy, l = Math.hypot(dx, dy);
  if (FPV()) { inp.lookDX += (x - f.lx) * lookSens() * lookCurve(x - f.lx); f.lx = x; if (pitchOn()) { inp.lookDY -= (y - (f.ly ?? y)) * lookSens() * .85 * pitchSign(); f.ly = y; } }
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
  if (e.code === 'KeyN') toggleNV();
  if (e.code === 'KeyB') buddyOrder();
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
  releaseAll(); moreOpen = false; if (ringGain) ringGain.gain.value = 0; rainSound(false); $('tut').classList.remove('on');
  if (R3.canvas) { R3.canvas.style.display = 'none'; r3Dispose(); } document.body.classList.remove('fpv'); if (document.pointerLockElement) document.exitPointerLock();
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
}
function pause() { if (!running) return; paused = true; showScreen('sPause'); releaseAll(); if (document.pointerLockElement) document.exitPointerLock(); inp.interact = false; inp.fire = false; $('quit').textContent = RUN.mode === 'campaign' ? 'Quit mission' : 'End run'; $('nvBtn').classList.toggle('hide', G.wx !== 'night'); $('nvBtn').textContent = 'Night vision: ' + (G.nv ? 'On' : 'Off'); }
function resume() { paused = false; showScreen(null); last = performance.now(); }
const starStr = n => '★'.repeat(n) + '<i>' + '★'.repeat(3 - n) + '</i>';
function renderMenu() { lvCheck(); $('rankPill').innerHTML = cardHtml(undefined, ' · ' + fmtN(save.stats.kills) + ' kills · ' + totalStars() + '/' + MISSIONS.length * 3 + ' ★' + ((save.streak || 0) > 1 ? ' · 🔥 ' + save.streak + ' days' : '')); $('dailyBox').innerHTML = dailyHtml() + '<hr>' + weeklyHtml(); }
let selM = save.mission || 0, selInf = 'assault';
function renderMissions() {
  if (!(selM === 0 || save.stars[selM - 1] > 0)) selM = 0;
  $('mCards').innerHTML = MISSIONS.map((m, i) => {
    const open = i === 0 || save.stars[i - 1] > 0;
    return `<button class="card ${i === selM ? 'sel' : ''} ${open ? '' : 'lock'}" data-m="${i}" ${open ? '' : 'disabled'}>
      <span class="k">${m.code} · ${{ rescue: 'Hostage rescue', hvt: 'High value target', bomb: 'Bomb defusal', convoy: 'Convoy ambush', carry: 'Night rescue', hold: 'Hold the roof', escort: 'Sniper overwatch' }[m.type]}${m.wx === 'night' ? ' · night' : m.wx === 'rain' ? ' · rain' : m.wx === 'dawn' ? ' · dawn' : ''}</span>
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
    ['daily', 'Same map all day', 'Daily challenge', "Today's Assault run with a fixed layout. +200 coins for reaching floor 5.", dailyToday ? "Today's best: floor " + d.daily.best : 'Not played today'],
    ['gungame', 'New gun every kill', 'Gun Game', 'Assault floors, but your gun changes after every kill: ' + GG_LIST.length + ' guns from rifle to pistol. Unlimited ammo. +500 for a full rotation.', 'Best: floor ' + (d.gungame.best || '—')]
  ];
  $('iCards').innerHTML = cards.map(([id, k, n, p, b]) => `<button class="card ${selInf === id ? 'sel' : ''}" data-i="${id}"><span class="k">${k}</span><b>${n}</b><p>${p}</p><p style="color:var(--ink)">${b}</p></button>`).join('');
  $('iCards').querySelectorAll('.card').forEach(c => c.onclick = () => { selInf = c.dataset.i; renderInf(); });
  $('dailyBox2').innerHTML = dailyHtml();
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
  $('deploy').textContent = loadFor === 'campaign' ? 'Deploy · ' + MISSIONS[selM].name : 'Deploy · ' + { assault: 'Assault', defend: 'Defend', daily: 'Daily', gungame: 'Gun Game' }[loadFor];
}
function togglePerk(k) { if (save.perks.includes(k)) save.perks = save.perks.filter(x => x !== k); else { save.perks.push(k); if (save.perks.length > 2) save.perks.shift(); } persist(); }
let armTab = 'guns';
function drawOperator(cv) {
  if (!cv) return; const c = cv.getContext('2d'), W = cv.width, H = cv.height, cam = opGet('camo')[2], hel = opGet('helmet'), glv = opGet('gloves')[2], ch = opGet('charm');
  c.clearRect(0, 0, W, H); const bg = c.createRadialGradient(W / 2, H * .4, 10, W / 2, H * .5, W * .8); bg.addColorStop(0, '#2a3440'); bg.addColorStop(1, '#10141a'); c.fillStyle = bg; c.fillRect(0, 0, W, H);
  const pat = (x, y, w, h) => { c.fillStyle = cam[0]; c.fillRect(x, y, w, h); c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); const r = mulberry(7); for (const col of [cam[1], cam[2]]) { c.fillStyle = col; for (let i = 0; i < 10; i++) { c.beginPath(); c.ellipse(x + r() * w, y + r() * h, 6 + r() * 10, 4 + r() * 6, r() * 3, 0, TAU); c.fill(); } } c.restore(); };
  const cx = W / 2;
  pat(cx - 62, 150, 124, 110); pat(cx - 86, 158, 26, 80); pat(cx + 60, 158, 26, 80);   /* torso, arms */
  c.fillStyle = '#22333d'; c.fillRect(cx - 50, 160, 100, 70); c.fillStyle = '#1a262e'; for (let i = 0; i < 3; i++) c.fillRect(cx - 42 + i * 30, 172, 22, 26);   /* vest + pouches */
  c.fillStyle = glv; c.beginPath(); c.arc(cx - 73, 244, 13, 0, TAU); c.arc(cx + 73, 244, 13, 0, TAU); c.fill();
  c.fillStyle = '#c99a74'; c.fillRect(cx - 14, 128, 28, 26); c.beginPath(); c.ellipse(cx, 104, 34, 40, 0, 0, TAU); c.fill();
  c.fillStyle = '#1b1c1e'; c.fillRect(cx - 18, 98, 10, 5); c.fillRect(cx + 8, 98, 10, 5);
  const hc = hel[2]; c.fillStyle = hc;
  if (hel[0] === 'helmet' || hel[0] === 'ops') { c.beginPath(); c.ellipse(cx, 86, 40, 32, 0, Math.PI, 0); c.fill(); c.fillRect(cx - 41, 84, 82, 8); if (hel[0] === 'ops') { c.fillStyle = '#111'; c.fillRect(cx - 12, 56, 24, 10); c.fillStyle = '#4bd0e0'; c.fillRect(cx - 8, 58, 6, 6); c.fillRect(cx + 2, 58, 6, 6); } }
  else if (hel[0] === 'cap') { c.beginPath(); c.ellipse(cx, 84, 36, 26, 0, Math.PI, 0); c.fill(); c.fillRect(cx - 10, 80, 56, 8); }
  else if (hel[0] === 'beanie') { c.beginPath(); c.ellipse(cx, 86, 37, 34, 0, Math.PI, 0); c.fill(); c.fillRect(cx - 37, 80, 74, 12); }
  else if (hel[0] === 'boonie') { c.fillRect(cx - 52, 82, 104, 7); c.beginPath(); c.ellipse(cx, 82, 34, 26, 0, Math.PI, 0); c.fill(); }
  else { c.beginPath(); c.ellipse(cx, 104, 35, 41, 0, 0, TAU); c.fill(); c.fillStyle = '#c99a74'; c.fillRect(cx - 24, 94, 48, 14); c.fillStyle = '#1b1c1e'; c.fillRect(cx - 18, 98, 10, 5); c.fillRect(cx + 8, 98, 10, 5); }
  if (ch[0]) { c.strokeStyle = '#aaa'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(cx + 40, 196); c.lineTo(cx + 40, 214); c.stroke(); c.fillStyle = ch[2]; c.beginPath(); c.arc(cx + 40, 220, 7, 0, TAU); c.fill(); }
  c.fillStyle = 'rgba(255,255,255,.55)'; c.font = '600 11px sans-serif'; c.textAlign = 'center'; c.fillText(opGet('camo')[1].toUpperCase() + ' · ' + hel[1].toUpperCase(), cx, 20);
}
function renderArm() {
  document.querySelectorAll('#armTabs button').forEach(b => b.classList.toggle('on', b.dataset.t === armTab));
  const body = $('armBody');
  const buyCard = (id, name, desc, price, owned, eq, k) => `<button class="card" data-k="${k}" data-id="${id}">
      <span class="tag ${eq ? 'eq' : owned ? 'own' : ''}">${eq ? 'Equipped' : owned ? 'Owned · tap to equip' : '<i class="cn"></i> ' + fmtN(price)}</span><b>${name}</b><p>${desc}</p></button>`;
  if (armTab === 'guns') {
    const groups = [['Rifle', 'Rifles'], ['SMG', 'SMGs'], ['Shotgun', 'Shotguns'], ['Sniper', 'Snipers'], ['LMG', 'LMG'], ['Special', 'Special'], ['Pistol', 'Pistols'], ['Shield', 'Shield']];
    body.innerHTML = groups.map(([gr, label]) => `<h3>${label}</h3><div class="cards">` + GUN_ORDER.filter(id => WEAPONS[id].cls === gr).map(id => {
      const w = WEAPONS[id], g = gunSave(id), eq = save.prim === id || save.sec === id, lv = g.up.reduce((a, b) => a + b, 0);
      return `<button class="card" data-gun="${id}"><span class="tag ${eq ? 'eq' : g.own ? 'own' : ''}">${eq ? 'Equipped' : g.own ? 'Owned' : '<i class="cn"></i> ' + fmtN(w.price)}</span><b>${w.name}</b><p>${w.desc}</p><p>Level ${gunLvl(g)} · ${g.kills} kills · ${g.heads || 0} headshots${lv ? ' · ' + lv + ' upgrades' : ''}</p></button>`;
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
      + buyCard('clay', 'Claymore', 'Lethal. Place it, it blows when an enemy walks in front.', LETH.clay.price, save.gearOwn.clay, save.leth === 'clay', 'gear')
      + buyCard('fire', 'Incendiary', 'Lethal. Floods a doorway or room with fire for 7 seconds. Enemies burn and avoid it.', LETH.fire.price, save.gearOwn.fire, save.leth === 'fire', 'gear') + '</div>'
      + '<h3>Armor</h3><div class="cards">' + Object.entries(ARMOR).map(([k, a]) => buyCard(k, a.name + ' armor', `${a.ar} armor${a.spd < 1 ? ', ' + Math.round((1 - a.spd) * 100) + '% slower' : ''}`, a.price, save.gearOwn[k], save.armor === k, 'gear')).join('') + '</div>'
      + '<h3>Pouches</h3><div class="cards">' + ups + '</div>';
  } else if (armTab === 'perks') {
    body.innerHTML = '<p class="sub">Own as many as you like. 2 can be equipped at once.</p><div class="cards">' + Object.entries(PERKS).map(([k, p]) => buyCard(k, p.name, p.desc, p.price, save.perksOwn[k], save.perks.includes(k), 'perk')).join('') + '</div>';
  } else if (armTab === 'op') {
    const lv = plv(), o = save.op || {};
    const row = (k, label) => `<h3>${label}</h3><div class="seg wrapseg">` + OP[k].map(x => { const ok = lv >= x[3] || (save.prestige | 0) > 0, on = (o[k] ?? OP[k][0][0]) === x[0], col = Array.isArray(x[2]) ? x[2][0] : x[2];
      return `<button data-op="${k}" data-v="${x[0]}" class="${on ? 'on' : ''}" ${ok ? '' : 'disabled'}>${col ? `<span class="sw" style="background:${Array.isArray(x[2]) ? `linear-gradient(135deg,${x[2].join(',')})` : col}"></span>` : ''}${x[1]}${ok ? '' : ' · Lv ' + x[3]}</button>`; }).join('') + '</div>';
    const pres = lv >= MAXLV && (save.prestige | 0) < MAXPRES;
    body.innerHTML = `<div class="oprow"><canvas id="opPrev" width="220" height="260"></canvas><div style="flex:1;min-width:240px">${cardHtml()}
      <p class="sub" style="font-size:13px;margin:8px 0">${lv >= MAXLV ? 'Max level.' : fmtN(lvXP(lv + 1) - pxp()) + ' XP to level ' + (lv + 1) + '.'} XP comes from kills, stars, medals and challenges. ${(save.prestige | 0) ? 'Prestige ' + save.prestige + ' · everything stays unlocked.' : 'At level 50 you can prestige: back to level 1 with a new emblem and 1,000 coins. You keep all your guns and unlocks.'}</p>
      ${pres ? '<button class="btn pri" id="presBtn">Prestige now</button>' : ''}</div></div>`
      + row('camo', 'Camo') + row('helmet', 'Headgear') + row('gloves', 'Gloves') + row('charm', 'Gun charm')
      + '<h3>Calling cards</h3><div class="cards">' + CARDS.map(c => { const ok = c[3](), on = cardGet()[0] === c[0];
        return `<button class="card ${ok ? '' : 'lock'}" data-card="${c[0]}" ${ok ? '' : 'disabled'}><div class="ccard mini" style="background:${c[2]}"></div><span class="tag ${on ? 'eq' : ok ? 'own' : ''}">${on ? 'Equipped' : ok ? 'Tap to equip' : 'Locked'}</span><b>${c[1]}</b><p>${c[4]}</p></button>`; }).join('') + '</div>'
      + '<h3>Medals</h3><div class="res" style="max-width:520px">' + Object.entries(MEDALS).map(([k, m]) => `<span>${m[0]}<small style="display:block;color:var(--mute);font-size:12px">${m[1]}</small></span><span>× ${medal(k)}</span>`).join('') + '</div>';
    drawOperator($('opPrev'));
    body.querySelectorAll('[data-op]').forEach(b => b.onclick = () => { save.op = save.op || {}; save.op[b.dataset.op] = b.dataset.v; persist(); renderArm(); });
    body.querySelectorAll('[data-card]').forEach(b => b.onclick = () => { save.card = b.dataset.card; persist(); renderArm(); });
    const pb = $('presBtn'); if (pb) pb.onclick = () => { if (confirm('Prestige? You go back to level 1. Guns, coins and unlocks stay.')) { doPrestige(); renderArm(); } };
    return;
  } else {
    const st = save.stats, used = GUN_ORDER.map(id => [id, gunSave(id)]).filter(([, g]) => g.kills || g.shots);
    const fav = used.slice().sort((a, b) => b[1].kills - a[1].kills)[0], tm = st.time || 0;
    const tStr = tm >= 3600 ? Math.floor(tm / 3600) + ' h ' + Math.floor(tm % 3600 / 60) + ' min' : Math.max(0, Math.floor(tm / 60)) + ' min';
    const gunRows = used.map(([id, g]) => `<span>${esc(WEAPONS[id].name)}</span><span>${g.kills} kills · ${g.heads || 0} heads · ${g.shots ? Math.round((g.hits || 0) / g.shots * 100) + '%' : '—'} acc · Lv ${gunLvl(g)}</span>`).join('');
    body.innerHTML = `<h3>Career</h3><div class="res" style="max-width:520px"><span>Time played</span><span>${tStr}</span><span>Favourite gun</span><span>${fav && fav[1].kills ? esc(WEAPONS[fav[0]].name) + ' · ' + fav[1].kills + ' kills' : '—'}</span><span>Longest kill streak</span><span>${st.bestChain || 0}</span><span>Takedowns · ghost missions</span><span>${st.takedowns || 0} · ${st.ghosts || 0}</span></div>`
      + (gunRows ? `<h3>Guns</h3><div class="res" style="max-width:520px">${gunRows}</div><p class="sub" style="font-size:12px">Accuracy counts from this update on.</p>` : '')
      + `<h3>Totals</h3><div class="res" style="max-width:520px"><span>Kills</span><span>${fmtN(st.kills)}</span><span>Tactical kills</span><span>${st.stunKills}</span><span>Knife kills</span><span>${st.knifeKills}</span><span>Explosive kills</span><span>${st.boomKills}</span><span>Bosses</span><span>${st.bosses}</span><span>Best floor · wave</span><span>${st.bestFloor} · ${st.bestWave}</span><span>Coins spent</span><span>${fmtN(st.spent)}</span><span>Headshots · arrests · bounties</span><span>${st.headshots || 0} · ${st.arrests || 0} · ${st.bounties || 0}</span></div><div class="cards">`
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
  const skins = SKINS.map(sk => { const [k, n, need, col] = sk, ok = skinOk(g, sk); return `<button data-skin="${k}" class="${g.skin === k ? 'on' : ''}" ${ok && g.own ? '' : 'disabled'}><span style="display:inline-block;width:12px;height:12px;border-radius:3px;background:${col};vertical-align:-1px;margin-right:6px;border:1px solid #555"></span>${n}${ok ? '' : ' · ' + (sk[5] || need + ' kills')}</button>`; }).join('');
  const glv = gunLvl(g), gxp = g.xp || 0, into = glv >= 20 ? 1 : (gxp % 150) / 150;
  const chs = GUN_CH.map(([cid, name, test, rew]) => `<div class="opt"><span>${name}<small>${(g.ch || {})[cid] ? 'Done' : 'Reward ' + rew + ' coins'}</small></span><span style="color:${(g.ch || {})[cid] ? 'var(--grn)' : 'var(--mute)'};font-weight:700">${(g.ch || {})[cid] ? '✓' : '·'}</span></div>`).join('');
  $('gunBody').innerHTML = `<div class="hdr"><div><span style="color:var(--acc);font-weight:700;text-transform:uppercase;letter-spacing:1px;font-size:13px">${w.cls} · ${w.slot === 1 ? 'Primary' : 'Secondary'}</span><h2>${w.name}</h2></div></div>
    <p class="sub" style="margin-top:0">${w.desc} ${g.kills} kills and ${g.heads || 0} headshots with this gun.</p>
    <div class="stat"><span>Level ${glv}</span><div class="bar"><span style="width:${Math.round(into * 100)}%;background:var(--grn)"></span></div></div>
    <p class="sub" style="margin:2px 0 8px;font-size:13px">${glv >= 20 ? 'Max level' : (150 - gxp % 150) + ' XP to level ' + (glv + 1) + ' · 10 XP a kill, 20 for a headshot kill'}</p>
    ${bars.map(([n, v]) => `<div class="stat"><span>${n}</span><div class="bar"><span style="width:${Math.round(clamp(v, .05, 1) * 100)}%"></span></div></div>`).join('')}
    <div class="row" style="margin:14px 0 4px">${g.own ? (eq ? '<span class="pill"><b>Equipped</b></span>' : `<button class="btn pri" id="gEquip">Equip as ${w.slot === 1 ? 'primary' : 'secondary'}</button>`) : `<button class="btn pri" id="gBuy">Buy · <i class="cn"></i> ${fmtN(w.price)}</button>`}</div>
    <h3>Upgrades</h3>${ups}<h3>Attachments</h3>${att || '<p class="sub">No attachments for this gun.</p>'}
    <h3>Challenges</h3>${chs}
    <h3>Blueprints · unlocked by gun level</h3><div class="cards" id="gBps">${BLUEPRINTS.map(bp => { const ok = g.own && glv >= bp[2], on = (g.bp || '') === bp[0];
      return `<button class="card ${ok ? '' : 'lock'}" data-bp="${bp[0]}" ${ok ? '' : 'disabled'}><span class="tag ${on ? 'eq' : ok ? 'own' : ''}">${on ? 'Equipped' : ok ? 'Tap to equip' : 'Gun level ' + bp[2]}</span><b>${bp[4] ? `<span style="display:inline-block;width:11px;height:11px;border-radius:3px;background:${bp[4]};margin-right:6px"></span>` : ''}${esc(bpName(id, bp[0]))}</b><p>${bp[5]}</p></button>`; }).join('')}</div>
    <h3>Skins · earned with this gun</h3><div class="seg" id="gSkins">${skins}</div>
    <div class="row" style="margin-top:16px"><button class="btn" id="gBack">Back</button></div>`;
  const b = $('gBuy'); if (b) b.onclick = () => { spend(w.price, () => { g.own = true; if (w.slot === 1) save.prim = id; else save.sec = id; }); renderGun(); };
  const e = $('gEquip'); if (e) e.onclick = () => { if (w.slot === 1) save.prim = id; else save.sec = id; persist(); renderGun(); };
  $('gunBody').querySelectorAll('[data-up]').forEach(x => x.onclick = () => { const i = +x.dataset.up; spend(upCost(id, i), () => g.up[i]++); renderGun(); });
  $('gunBody').querySelectorAll('[data-att]').forEach(x => x.onclick = () => { const k = x.dataset.att; spend(ATTACH[k].price, () => g.att[k] = 2); renderGun(); });
  $('gunBody').querySelectorAll('[data-tog]').forEach(x => x.onclick = () => { g.att[x.dataset.tog] = +x.dataset.v; persist(); renderGun(); });
  $('gBps').querySelectorAll('[data-bp]').forEach(x => x.onclick = () => { g.bp = x.dataset.bp; persist(); renderGun(); });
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
  segSet('setMusic', save.music ?? 1, v => { save.music = v; persist(); });
  segSet('setVoice', save.voice ?? 1, v => { save.voice = v; persist(); if (!v && window.speechSynthesis) speechSynthesis.cancel(); });
  segSet('setFb', save.fbMode, v => { save.fbMode = v; persist(); });
  const desc = () => { $('ctlDesc').textContent = (save.view ? CTL_DESC : CTL_DESC_FPV)[ctlMode()]; };
  segSet('setCtl', save.ctl, v => { save.ctl = v; persist(); applyControls(); desc(); }); desc();
  segSet('setBsz', save.bsz, v => { save.bsz = v; persist(); applyControls(); });
  segSet('setHand', save.lefty, v => { save.lefty = v; persist(); applyControls(); });
  segSet('setView', save.view, v => { save.view = v; persist(); applyControls(); desc(); });
  segSet('setLook', save.look, v => { save.look = v; persist(); });
  segSet('setPitch', save.pitch ?? 1, v => { save.pitch = v; persist(); });
  segSet('setAdsS', save.adsS ?? 1, v => { save.adsS = v; persist(); });
  segSet('setCurve', save.curve | 0, v => { save.curve = v; persist(); });
  segSet('setGyro', save.gyro | 0, v => { save.gyro = v; persist(); if (v) gyroStart(true); });
  segSet('setSprint', save.asprint ?? 1, v => { save.asprint = v; persist(); });
  segSet('setBuddy', save.buddy ?? 1, v => { save.buddy = v; persist(); });
  segSet('setRumble', save.rumble ?? 1, v => { save.rumble = v; persist(); if (v) rumble(.6, .6, 200); });
  segSet('setPulse', save.pulse ?? 1, v => { save.pulse = v; persist(); });
  segSet('setGq', save.gq | 0, v => { save.gq = v; persist(); gfxApply(); });
}
/* save backup: a file plus a code you can paste on another phone */
$('bkExport').onclick = () => {
  persist(); const json = JSON.stringify(save), code = btoa(unescape(encodeURIComponent(json)));
  try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' })); a.download = 'breach-save-' + today() + '.json'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); } catch (e) {}
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(code).then(() => toast('Backup saved. The code is copied too'), () => toast('Backup file saved')); else toast('Backup file saved');
};
function importSave(text) {
  let o = null; text = String(text || '').trim();
  try { o = JSON.parse(text); } catch (e) { try { o = JSON.parse(decodeURIComponent(escape(atob(text.replace(/\s+/g, ''))))); } catch (e2) {} }
  if (!o || typeof o !== 'object' || !o.stats || !o.guns) { toast('That is not a Breach & Clear backup'); return; }
  if (!confirm('Replace your progress with this backup?\nCoins: ' + fmtN(o.coins || 0) + ' · kills: ' + fmtN(o.stats.kills || 0))) return;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(o)); } catch (e) { toast('Could not save'); return; }
  location.reload();
}
$('bkFile').onchange = e => { const f = e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => importSave(r.result); r.readAsText(f); e.target.value = ''; };
$('bkImport').onclick = () => $('bkFile').click();
$('bkPaste').onclick = () => { const t = prompt('Paste your backup code'); if (t) importSave(t); };
let resetArm = 0;
$('resetBtn').onclick = () => {
  if (Date.now() - resetArm > 3000) { resetArm = Date.now(); $('resetBtn').textContent = 'Tap again to erase'; setTimeout(() => $('resetBtn').textContent = 'Reset', 3000); return; }
  try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
  location.reload();
};

function showResults() {
  if (G.resDone) { showScreen('sRes'); return; } G.resDone = true;
  const rows = [];
  let title, stars = -1, unlock = '';
  if (RUN.mode === 'campaign') {
    const i = RUN.i, M = MISSIONS[i];
    const acc = G.shots ? Math.round(G.hits / G.shots * 100) : 0, t = G.time;
    stars = 0;
    if (G.won) { stars = 1; if (t <= M.par) stars++; if (acc >= 35 && G.dmg <= 60 && G.civLost === 0) stars++; }
    const saved = G.civs.filter(c => !c.dead).length;
    if (G.won) { earn(150 + 50 * stars + saved * 50, null); save.stars[i] = Math.max(save.stars[i], stars); if (!save.best[i] || t < save.best[i]) save.best[i] = Math.round(t); }
    title = G.won ? 'Mission complete' : 'Mission failed';
    rows.push(['Result', G.reason], ['Time', fmtT(t) + ' (par ' + fmtT(M.par) + ')'], ['Kills', G.kills], ['Accuracy', acc + '%'], ['Damage taken', Math.round(G.dmg)]);
    if (G.civs.length) rows.push(['Civilians safe', saved + ' / ' + G.civs.length]);
    if (G.won && !G.contact) { earn(250, null); save.stats.ghosts = (save.stats.ghosts || 0) + 1; rows.push(['Ghost', 'Never spotted · +250']); }
    rows.push(['Coins earned', '+' + fmtN(G.coins)]);
    if (G.won && stars < 3) unlock = 'Stars: complete · beat par · 35% accuracy with 60 damage or less';
    const next = i + 1 < MISSIONS.length && save.stars[i] > 0;
    $('resNext').textContent = 'Next mission'; $('resNext').classList.toggle('hide', !next);
    $('resRetry').textContent = 'Retry';
  } else {
    const kills = RUN.kills + G.kills, coins = RUN.coins + G.coins, lv = RUN.level, key = RUN.gg ? 'gungame' : RUN.mode;
    let isBest = false;
    if (RUN.daily) {
      if (save.inf.daily.date !== today()) save.inf.daily = { date: today(), best: 0, bonus: 0 };
      if (lv > save.inf.daily.best) { save.inf.daily.best = lv; isBest = true; }
      if (lv >= 5 && !save.inf.daily.bonus) { save.inf.daily.bonus = 1; addCoins(200); unlock = 'Daily challenge bonus +200 coins'; }
    } else if (lv > save.inf[key].best) { save.inf[key].best = lv; isBest = true; }
    if (RUN.mode === 'assault') save.stats.bestFloor = Math.max(save.stats.bestFloor, lv); else save.stats.bestWave = Math.max(save.stats.bestWave, lv);
    title = 'Run over';
    const unit = RUN.mode === 'assault' ? 'Floor ' : 'Wave ';
    rows.push(['Mode', (RUN.daily ? 'Daily · ' : '') + (RUN.gg ? 'Gun Game' : key === 'assault' ? 'Assault' : 'Defend')], ['Reached', unit + lv + (isBest ? ' · new best!' : '')],
      ['Kills', kills], ['Coins earned', '+' + fmtN(coins)], ['Best', unit + (RUN.daily ? save.inf.daily.best : save.inf[key].best)]);
    if (RUN.gg) rows.push(['Gun Game', (RUN.gg.i + 1) + ' / ' + GG_LIST.length + ' · ' + WEAPONS[GG_LIST[RUN.gg.i]].name]);
    $('resNext').textContent = 'Play again'; $('resNext').classList.remove('hide');
    $('resRetry').textContent = 'Loadout';
  }
  if (RUN.mode === 'campaign' && G.won && G.dmg <= 0) giveMedal('flawless');
  if (RUN.mode === 'campaign' && G.won && !G.contact) giveMedal('ghost');
  if (G.medals && G.medals.length) { const cnt = {}; for (const m of G.medals) cnt[m] = (cnt[m] || 0) + 1; rows.push(['Medals', Object.entries(cnt).map(([k, n]) => MEDALS[k][0] + (n > 1 ? ' ×' + n : '')).join(', ')]); }
  checkAch();
  if (G.achGot.length) unlock = (unlock ? unlock + ' · ' : '') + 'Achievements: ' + G.achGot.join(', ');
  persist();
  $('resT').textContent = title; $('resT').style.color = (RUN.mode === 'campaign' && !G.won) ? '#e5484d' : '';
  $('resStars').innerHTML = stars >= 0 ? starStr(stars) : ''; $('resStars').classList.toggle('hide', stars < 0);
  $('resList').innerHTML = rows.map(([a, b]) => `<span>${esc(a)}</span><span>${esc(b)}</span>`).join('');
  $('resUnlock').textContent = unlock;
  $('resCard').innerHTML = cardHtml();
  setTimeout(rpPlay, 30);
  showScreen('sRes');
}
function endRun() { if (!G || G.ended) return; G.ended = true; G.won = false; G.reason = 'Run ended'; running = false; paused = false; showResults(); }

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
$('deploy').onclick = () => { initAudio(); if (save.gyro) gyroStart(true); persist(); launch(); };
function launch() {
  if (loadFor === 'campaign') startCampaign(selM);
  else if (loadFor === 'daily') startInfinity('assault', true);
  else if (loadFor === 'gungame') startInfinity('assault', false, true);
  else startInfinity(loadFor, false);
}
$('pause').onclick = () => pause();
$('pause').addEventListener('pointerdown', e => e.stopPropagation());
$('resume').onclick = () => resume();
$('nvBtn').onclick = () => toggleNV();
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
  if (R3.renderer) { R3.renderer.setSize(W, H, false); R3.cam.aspect = R3.vmCam.aspect = W / H; R3.cam.updateProjectionMatrix(); R3.vmCam.updateProjectionMatrix(); postSize(); }
}
addEventListener('resize', () => { resize(); applyControls(); }); resize(); applyControls();
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - last) / 1000, dt = Math.min(.05, raw); last = now;
  padPoll(dt);
  if (G && running && !paused) { save.stats.time = (save.stats.time || 0) + dt; update(dt); if (G && running) { if (FPV() && R3.scene) { r3Render(dt); gfxSample(Math.min(.2, raw)); } else render(); } }
}
requestAnimationFrame(frame);
showScreen('sMenu');
(function dailyLogin() {
  const d = today(); if (save.lastLogin === d) return;
  const first = !save.lastLogin, dn = x => { const s = String(x); return Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8)) / 864e5; };
  save.streak = !first && dn(d) - dn(save.lastLogin) === 1 ? (save.streak || 1) + 1 : 1; save.streakBest = Math.max(save.streakBest || 0, save.streak);
  save.lastLogin = d;
  const k = save.streak, day7 = k % 7 === 0, amt = first ? 250 : 100 + 50 * Math.min(6, k - 1) + (day7 ? 500 : 0);
  addCoins(amt); save.xpb = (save.xpb || 0) + (day7 ? 50 : 10); persist();
  setTimeout(() => toast(first ? 'Welcome bonus +250 coins' : k > 1 ? 'Day ' + k + ' login streak  +' + amt + (day7 ? ' · week bonus!' : '') : 'Daily bonus +' + amt + ' coins'), 600);
})();
setTimeout(() => { const sp = $('splash'); if (sp) { sp.classList.add('off'); setTimeout(() => sp.remove(), 600); } }, 350);
window.__breach = { R3, get G() { return G; }, get RUN() { return RUN; }, step: (n, dt = 1 / 30) => { for (let i = 0; i < n && G && running; i++) update(dt); }, shots, applyControls, save, startCampaign, startInfinity, genLevel, inp, persist, killEnemy, giveMedal, plv, pxp, showScreen, renderArm, openGun, showResults, weeklyList, nextLevel, losXY, passable, setArmTab: t => { armTab = t; }, xp };
})();
