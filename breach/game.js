/* Breach & Clear — top-down tactical shooter. Plain canvas, no libraries, works offline. */
(() => {
'use strict';
const T = 32, TAU = Math.PI * 2;
const $ = id => document.getElementById(id);
const cv = $('cv'), ctx = cv.getContext('2d');
const fog = document.createElement('canvas'), fctx = fog.getContext('2d');
let W = 0, H = 0, DPR = 1, ZOOM = 1;
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const fmtT = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

/* ---------------- save ---------------- */
const SAVE_KEY = 'breach-save-v1';
function loadSave() { try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch (e) { return {}; } }
const save = Object.assign({ stars: [0, 0, 0], best: [0, 0, 0], diff: 1, aim: 1, snd: 1, weapon: 'ar', sup: 0, mission: 0 }, loadSave());
function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} }
const totalStars = () => save.stars.reduce((a, b) => a + b, 0);
const RANKS = [[0, 'Recruit'], [2, 'Private'], [4, 'Corporal'], [6, 'Sergeant'], [8, 'Lieutenant'], [9, 'Captain']];
const rankName = (s = totalStars()) => { let r = RANKS[0][1]; for (const [n, name] of RANKS) if (s >= n) r = name; return r; };
const UNLOCKS = [{ stars: 3, what: 'Breacher 12 shotgun', key: 'sg' }, { stars: 5, what: 'Suppressor', key: 'sup' }, { stars: 7, what: 'Third flashbang', key: 'flash3' }];
const has = k => { const u = UNLOCKS.find(u => u.key === k); return !u || totalStars() >= u.stars; };

/* ---------------- weapons ---------------- */
const WEAPONS = {
  ar:     { name: 'Vanguard AR', short: 'AR', rate: .1, dmg: 34, mag: 30, res: 120, spread: .035, reload: 2.0, pellets: 1, speed: 1500, range: 900, noise: 15, kick: 2.5, move: 1, desc: 'Accurate all-rounder.' },
  smg:    { name: 'Viper SMG', short: 'SMG', rate: .066, dmg: 23, mag: 32, res: 160, spread: .075, reload: 1.6, pellets: 1, speed: 1400, range: 650, noise: 13, kick: 1.6, move: 1.1, desc: 'Fast fire, light, best up close.' },
  sg:     { name: 'Breacher 12', short: 'SHOTGUN', rate: .8, dmg: 17, mag: 6, res: 30, spread: .2, reload: 2.6, pellets: 8, speed: 1200, range: 300, noise: 16, kick: 6, move: .95, desc: 'Clears a doorway in one shot.' },
  pistol: { name: 'P9 Pistol', short: 'PISTOL', rate: .22, dmg: 30, mag: 15, res: 60, spread: .03, reload: 1.3, pellets: 1, speed: 1400, range: 800, noise: 12, kick: 1.5, move: 1.08 }
};
const DIFF = { react: [.8, .5, .32], spread: [.15, .1, .065], dmg: [6, 10, 15], hear: [.8, 1, 1.2] };

/* ---------------- missions ---------------- */
function makeMap(w, h, draw) {
  const g = []; for (let y = 0; y < h; y++) { g.push([]); for (let x = 0; x < w; x++) g[y].push(x === 0 || y === 0 || x === w - 1 || y === h - 1 ? '#' : ','); }
  const ents = [];
  const a = {
    room(x1, y1, x2, y2) { for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) g[y][x] = (x === x1 || x === x2 || y === y1 || y === y2) ? '#' : '.'; },
    wh(y, x1, x2) { for (let x = x1; x <= x2; x++) g[y][x] = '#'; },
    wv(x, y1, y2) { for (let y = y1; y <= y2; y++) g[y][x] = '#'; },
    d(x, y) { g[y][x] = 'D'; },
    s(x, y, c) { g[y][x] = c; },
    e(t, x, y) { ents.push({ t, x, y }); }
  };
  draw(a);
  return { w, h, g, ents };
}
const MISSIONS = [
  { name: 'Safehouse', code: 'Op. Silent Dawn', type: 'rescue', par: 150,
    brief: 'Three hostages held in a walled safehouse. Clear every room. Do not hit the hostages.',
    build: () => makeMap(40, 22, a => {
      a.room(8, 4, 32, 19); a.wv(17, 4, 19); a.wh(9, 8, 17); a.wh(14, 8, 17); a.wh(10, 17, 32); a.wv(25, 10, 19); a.wh(15, 17, 25);
      [[25, 4], [8, 11], [32, 14], [17, 7], [12, 9], [12, 14], [20, 10], [28, 10], [17, 17], [21, 15], [25, 13]].forEach(p => a.d(...p));
      [[22, 7], [23, 7], [14, 2], [29, 2], [3, 6], [35, 12], [36, 12]].forEach(p => a.s(p[0], p[1], 'c'));
      a.e('P', 3, 2);
      [[12, 6], [23, 5], [29, 8], [13, 12], [28, 12], [23, 17], [13, 17], [36, 17]].forEach(p => a.e('E', ...p));
      a.e('H', 22, 13); a.e('C', 19, 12); a.e('C', 30, 17); a.e('C', 19, 17);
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
      [[7, 7], [13, 6], [20, 8], [27, 12], [35, 16], [25, 20], [14, 20], [30, 23], [34, 9], [20, 27], [44, 10]].forEach(p => a.e('E', ...p));
      a.e('H', 37, 22); a.e('V', 37, 7);
      a.e('+', 39, 17); a.e('a', 6, 21); a.e('+', 24, 16);
    }) },
  { name: 'Embassy', code: 'Op. Last Light', type: 'bomb', par: 120, timer: 180,
    brief: 'A bomb is armed somewhere in the embassy. Find it and defuse it before the timer runs out.',
    build: () => makeMap(44, 30, a => {
      a.room(3, 3, 40, 26); a.wh(10, 3, 40); a.wh(19, 3, 40); a.wv(14, 3, 10); a.wv(27, 3, 10); a.wv(12, 10, 19); a.wv(31, 10, 19); a.wv(16, 19, 26); a.wv(28, 19, 26);
      [[21, 26], [3, 14], [9, 10], [20, 10], [34, 10], [14, 6], [27, 6], [12, 14], [31, 14], [31, 12], [9, 19], [22, 19], [34, 19], [16, 23], [28, 23]].forEach(p => a.d(...p));
      [[17, 12], [18, 12], [25, 13], [25, 14], [24, 17]].forEach(p => a.s(p[0], p[1], 'c'));
      a.e('P', 21, 28); a.e('X', 37, 5);
      [[18, 15], [26, 16], [7, 13], [35, 13], [37, 17], [8, 6], [20, 5], [31, 5], [10, 22], [22, 23], [34, 22]].forEach(p => a.e('E', ...p));
      a.e('H', 21, 12); a.e('H', 36, 8);
      a.e('C', 5, 24); a.e('C', 16, 7);
      a.e('+', 5, 12); a.e('a', 38, 24); a.e('+', 20, 22);
    }) }
];

/* ---------------- audio (all synthesized) ---------------- */
let AC = null, master = null, noiseBuf = null, ringOsc = null, ringGain = null;
function initAudio() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
  AC = new C();
  master = AC.createGain(); master.gain.value = .7;
  const comp = AC.createDynamicsCompressor(); master.connect(comp); comp.connect(AC.destination);
  noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  ringOsc = AC.createOscillator(); ringOsc.frequency.value = 3300; ringGain = AC.createGain(); ringGain.gain.value = 0;
  ringOsc.connect(ringGain); ringGain.connect(master); ringOsc.start();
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
  if (G && x !== undefined) {
    const d = Math.hypot(x - G.p.x, y - G.p.y);
    vol *= clamp(1 - d / (28 * T), .06, 1); pan = clamp((x - G.p.x) / (12 * T), -.9, .9);
  }
  const o = out(vol, pan), t = AC.currentTime;
  switch (kind) {
    case 'shot': nz(o, t, .16, 'lowpass', 4000, 500, .9); tone(o, t, .12, 'sine', 140, 45, .8); break;
    case 'sup': nz(o, t, .07, 'bandpass', 2600, 1200, .45); break;
    case 'pistol': nz(o, t, .1, 'lowpass', 4500, 700, .7); tone(o, t, .08, 'sine', 180, 60, .5); break;
    case 'sg': nz(o, t, .3, 'lowpass', 2500, 250, 1); tone(o, t, .2, 'sine', 100, 35, 1); break;
    case 'eshot': nz(o, t, .14, 'lowpass', 2400, 400, .7); tone(o, t, .1, 'sine', 120, 45, .5); break;
    case 'kick': tone(o, t, .22, 'sine', 95, 38, 1); nz(o, t, .18, 'lowpass', 1400, 200, .9); nz(o, t + .03, .25, 'bandpass', 600, 300, .4); break;
    case 'boom': nz(o, t, 1.3, 'lowpass', 900, 60, 1); tone(o, t, .8, 'sine', 70, 25, 1); break;
    case 'flash': nz(o, t, .35, 'highpass', 1500, 4000, 1); tone(o, t, .25, 'sine', 90, 40, .8); break;
    case 'reload': tone(o, t, .04, 'square', 900, 600, .15); tone(o, t + .28, .05, 'square', 1200, 700, .18); break;
    case 'empty': tone(o, t, .03, 'square', 1500, 1400, .12); break;
    case 'hit': tone(o, t, .04, 'square', 2200, 1800, .1); break;
    case 'kill': tone(o, t, .06, 'square', 1300, 900, .14); break;
    case 'hurt': tone(o, t, .15, 'sine', 120, 60, .6); nz(o, t, .08, 'lowpass', 800, 300, .4); break;
    case 'door': nz(o, t, .2, 'bandpass', 500, 300, .35); break;
    case 'pick': tone(o, t, .12, 'sine', 600, 1200, .25); break;
    case 'beep': tone(o, t, .07, 'sine', 1300, 1300, .18); break;
    case 'throw': nz(o, t, .12, 'bandpass', 900, 1600, .2); break;
    case 'bounce': tone(o, t, .05, 'triangle', 700, 500, .2); break;
    case 'win': [523, 659, 784, 1046].forEach((f, i) => tone(o, t + i * .12, .3, 'triangle', f, f, .25)); break;
    case 'lose': [400, 300, 200].forEach((f, i) => tone(o, t + i * .18, .35, 'triangle', f, f * .9, .25)); break;
  }
}

/* ---------------- game state ---------------- */
let G = null, running = false, paused = false;
const inp = { mx: 0, my: 0, aim: 0, aiming: false, fire: false, interact: false, interactPress: false, keys: {}, mouse: { x: 0, y: 0, down: false, on: false } };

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
function losXY(x1, y1, x2, y2) { const d = Math.hypot(x2 - x1, y2 - y1); if (d < 1) return true; return ray(x1, y1, (x2 - x1) / d, (y2 - y1) / d, d, blocksSight) >= d - .5; }

function collide(o) {
  const r = o.r;
  for (let pass = 0; pass < 2; pass++) {
    const x0 = Math.floor((o.x - r) / T), x1 = Math.floor((o.x + r) / T), y0 = Math.floor((o.y - r) / T), y1 = Math.floor((o.y + r) / T);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      if (!solidMove(tx, ty)) continue;
      const cx = clamp(o.x, tx * T, tx * T + T), cy = clamp(o.y, ty * T, ty * T + T);
      let dx = o.x - cx, dy = o.y - cy; const d2 = dx * dx + dy * dy;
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

/* ---------------- setup ---------------- */
function startMission(i) {
  const M = MISSIONS[i], map = M.build();
  save.mission = i; persist();
  G = { i, M, w: map.w, h: map.h, g: map.g, doors: new Map(), enemies: [], civs: [], bullets: [], nades: [], parts: [], picks: [],
    time: 0, real: 0, slowT: 0, ts: 1, shake: 0, kick: 0, hurt: 0, ended: false, endT: 0, win: false, reason: '',
    shots: 0, hits: 0, hitIds: new Set(), sid: 0, kills: 0, dmg: 0, civLost: 0, timer: M.timer || 0, defuse: 0, hvtDead: false,
    bomb: null, hitT: 0, killT: 0, contact: false, beepT: 0, vis: [], cam: { x: 0, y: 0 }, prev: new Int32Array(map.w * map.h), q: new Int32Array(map.w * map.h) };
  for (let y = 0; y < G.h; y++) for (let x = 0; x < G.w; x++) if (G.g[y][x] === 'D') {
    const horiz = tile(x - 1, y) === '#' || tile(x + 1, y) === '#';
    G.doors.set(y * G.w + x, { x, y, horiz, open: false, kicked: false, side: 1, swing: 0, rot: 0 });
  }
  const wid = (save.weapon === 'sg' && !has('sg')) ? 'ar' : save.weapon;
  for (const e of map.ents) {
    const px = e.x * T + T / 2, py = e.y * T + T / 2;
    if (e.t === 'P') G.p = { x: px, y: py, r: 11, ang: 0, hp: 100, ar: 50, wi: 0, cd: 0, reloadT: 0, flashT: 0, mf: 0, moving: false, step: 0,
      w: [{ id: wid, mag: WEAPONS[wid].mag, res: WEAPONS[wid].res }, { id: 'pistol', mag: 15, res: 60 }],
      flash: has('flash3') ? 3 : 2, frag: 1, sup: !!(save.sup && has('sup')) };
    else if (e.t === 'E' || e.t === 'H' || e.t === 'V') G.enemies.push(mkEnemy({ E: 'grunt', H: 'heavy', V: 'hvt' }[e.t], px, py));
    else if (e.t === 'C') G.civs.push({ x: px, y: py, r: 10, hp: 50, dead: false, ang: rand(0, TAU) });
    else if (e.t === 'X') G.bomb = { x: px, y: py };
    else G.picks.push({ kind: e.t, x: px, y: py, taken: false });
  }
  G.p.ang = Math.atan2(G.h * T / 2 - G.p.y, G.w * T / 2 - G.p.x);
  inp.aim = G.p.ang;
  G.cam.x = G.p.x; G.cam.y = G.p.y;
  G.mapImg = prerender();
  G.decal = document.createElement('canvas'); G.decal.width = G.w * T; G.decal.height = G.h * T; G.dctx = G.decal.getContext('2d');
  showScreen(null); running = true; paused = false;
  $('hud').classList.remove('hide'); $('touch').classList.remove('hide'); $('rot').classList.add('need');
  msg(M.name, 2.2); setTimeout(() => radio(M.code + ': ' + { rescue: 'rescue the hostages', hvt: 'eliminate the HVT', bomb: 'find and defuse the bomb' }[M.type]), 400);
  hudCache = {};
}
function mkEnemy(kind, x, y) {
  const b = { grunt: { hp: 100, r: 11, spd: 92, col: '#7a5236', vest: '#3f2b1d', head: '#a8392d', gun: 18 },
              heavy: { hp: 240, r: 13.5, spd: 66, col: '#50545a', vest: '#2a2c30', head: '#17181a', gun: 20 },
              hvt: { hp: 200, r: 11, spd: 120, col: '#ddd6c6', vest: '#8a8478', head: '#2a2420', gun: 10 } }[kind];
  return Object.assign({ kind, x, y, maxhp: b.hp, home: { x: (x / T) | 0, y: (y / T) | 0 }, ang: rand(0, TAU), state: 'idle', timer: rand(1, 4), path: null, goalK: -1,
    pathT: 0, seeT: 0, burst: 0, fireCd: rand(.3, 1), stun: 0, alert: false, last: null, inv: null, dead: false, strafe: 0, strafeT: 0, mark: 0, mf: 0, ppath: false, flee: null }, b);
}

/* ---------------- prerender map ---------------- */
function prerender() {
  const c = document.createElement('canvas'); c.width = G.w * T; c.height = G.h * T; const x = c.getContext('2d');
  let seed = 7 + G.i * 13; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const isOut = (tx, ty) => { const ch = tile(tx, ty); if (ch === ',' || ch === 'z') return true; if (ch === '.') return false;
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
  }
  // wall shadows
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

/* ---------------- effects ---------------- */
function part(p) { if (G.parts.length < 500) G.parts.push(p); }
function blood(x, y, a, n) {
  for (let i = 0; i < n; i++) { const s = rand(40, 200), aa = a + rand(-.6, .6); part({ k: 'b', x, y, vx: Math.cos(aa) * s, vy: Math.sin(aa) * s, life: rand(.2, .5), max: .5, size: rand(1.5, 3.5) }); }
  const d = G.dctx; d.fillStyle = 'rgba(110,12,14,.55)';
  for (let i = 0; i < 4; i++) { d.beginPath(); d.arc(x + Math.cos(a) * rand(4, 22) + rand(-5, 5), y + Math.sin(a) * rand(4, 22) + rand(-5, 5), rand(1.5, 4.5), 0, TAU); d.fill(); }
}
function sparks(x, y, a, n, col) {
  for (let i = 0; i < n; i++) { const s = rand(60, 260), aa = a + rand(-1, 1); part({ k: 's', x, y, vx: Math.cos(aa) * s, vy: Math.sin(aa) * s, life: rand(.08, .25), max: .25, col }); }
}
function smoke(x, y, n, sz) { for (let i = 0; i < n; i++) part({ k: 'm', x: x + rand(-10, 10), y: y + rand(-10, 10), vx: rand(-25, 25), vy: rand(-25, 25), life: rand(.8, 1.8), max: 1.8, size: sz * rand(.6, 1.2) }); }
let msgTO = 0, radioTO = 0;
function msg(t, dur = 1.4) { const m = $('msg'); m.textContent = t; m.classList.add('on'); clearTimeout(msgTO); msgTO = setTimeout(() => m.classList.remove('on'), dur * 1000); }
function radio(t) { const r = $('radio'); r.textContent = '▸ ' + t; r.classList.add('on'); clearTimeout(radioTO); radioTO = setTimeout(() => r.classList.remove('on'), 2600); }

/* ---------------- noise & alerting ---------------- */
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

/* ---------------- combat ---------------- */
function shoot(o, team, ang, dmg, speed, range, sid) {
  G.bullets.push({ x: o.x + Math.cos(ang) * 16 + Math.cos(ang + 1.57) * 4, y: o.y + Math.sin(ang) * 16 + Math.sin(ang + 1.57) * 4,
    vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, life: range / speed, dmg, team, sid, dead: false });
}
const curW = () => G.p.w[G.p.wi];
function pFire() {
  const P = G.p, w = curW(), wd = WEAPONS[w.id];
  if (P.reloadT > 0 || P.cd > 0 || G.ended) return;
  if (w.mag <= 0) { if (w.res > 0) startReload(); else { snd('empty'); P.cd = .3; } return; }
  w.mag--; P.cd = wd.rate; G.shots++; const sid = ++G.sid;
  const spr = wd.spread * (P.moving ? 1.5 : 1), dmg = wd.dmg * (P.sup ? .88 : 1);
  for (let i = 0; i < wd.pellets; i++) shoot(P, 'p', P.ang + rand(-spr, spr) + (wd.pellets > 1 ? rand(-.03, .03) : 0), dmg, wd.speed * rand(.95, 1.05), wd.range * (wd.pellets > 1 ? rand(.8, 1.1) : 1), sid);
  P.mf = .05; G.kick = wd.kick; G.shake = Math.max(G.shake, wd.kick * .6);
  const a = P.ang + 1.57; part({ k: 'c', x: P.x + Math.cos(P.ang) * 8, y: P.y + Math.sin(P.ang) * 8, vx: Math.cos(a) * rand(60, 120), vy: Math.sin(a) * rand(60, 120), life: .6, max: .6, rot: rand(0, 6) });
  snd(P.sup ? 'sup' : w.id === 'sg' ? 'sg' : w.id === 'pistol' ? 'pistol' : 'shot');
  noise(P.x, P.y, wd.noise * (P.sup ? .3 : 1));
  if (w.mag === 0 && w.res > 0) setTimeout(() => { if (G && curW() === w && w.mag === 0) startReload(); }, 180);
}
function startReload() {
  const P = G.p, w = curW(), wd = WEAPONS[w.id];
  if (P.reloadT > 0 || w.mag >= wd.mag || w.res <= 0) return;
  P.reloadT = wd.reload; snd('reload'); radio('Reloading');
}
function swapW() { const P = G.p; P.wi = 1 - P.wi; P.reloadT = 0; P.cd = .3; snd('reload'); }
function throwNade(kind) {
  const P = G.p; if (G.ended || P[kind] <= 0) return;
  P[kind]--; snd('throw');
  G.nades.push({ kind, x: P.x + Math.cos(P.ang) * 14, y: P.y + Math.sin(P.ang) * 14, vx: Math.cos(P.ang) * 330, vy: Math.sin(P.ang) * 330, t: kind === 'flash' ? 1.3 : 2.0, rot: 0, r: 4 });
  radio(kind === 'flash' ? 'Flashbang out!' : 'Frag out!');
}
function hurtEnemy(e, dmg, ang, sid) {
  if (e.dead) return;
  if (e.kind === 'heavy') dmg *= .65;
  e.hp -= dmg;
  blood(e.x, e.y, ang, 6);
  if (sid !== undefined && !G.hitIds.has(sid)) { G.hitIds.add(sid); G.hits++; }
  G.hitT = .15; snd('hit');
  if (e.state !== 'combat' && e.stun <= 0) { e.state = 'hunt'; e.alert = true; e.last = { x: G.p.x, y: G.p.y }; e.path = null; e.ang = Math.atan2(G.p.y - e.y, G.p.x - e.x); }
  if (e.hp <= 0) killEnemy(e, ang);
}
function killEnemy(e, ang) {
  e.dead = true; G.kills++; G.killT = .3; snd('kill');
  drawBody(G.dctx, e.x + Math.cos(ang) * 6, e.y + Math.sin(ang) * 6, ang, e.col, e.vest, e.head, e.r, true);
  const d = G.dctx; d.fillStyle = 'rgba(100,10,12,.5)'; d.beginPath(); d.arc(e.x + Math.cos(ang) * 6, e.y + Math.sin(ang) * 6, rand(10, 15), 0, TAU); d.fill();
  if (e.kind === 'hvt') { G.hvtDead = true; msg('HVT down', 2); radio('Jackpot. HVT eliminated, get to extraction.'); }
  else radio(['Tango down', 'Hostile down', 'Got him', 'Target neutralized'][(Math.random() * 4) | 0]);
  const alive = G.enemies.filter(x => !x.dead).length;
  if (alive === 0) { msg('Area secure', 2); if (G.M.type === 'rescue') endMission(true, 'Hostages rescued'); }
  else if (alive === 1) radio('One hostile left');
}
function hurtPlayer(dmg, ang) {
  const P = G.p; if (P.hp <= 0 || G.ended && G.win) return;
  const a = Math.min(P.ar, dmg * .6); P.ar -= a; P.hp -= dmg - a; G.dmg += dmg;
  G.hurt = Math.min(1, G.hurt + .45); G.shake = Math.max(G.shake, 5); snd('hurt');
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
    else radio(byPlayer ? 'Civilian down. Watch your fire!' : 'Civilian casualty');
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
    if (dd < 3.4 * T && losXY(cx, cy, e.x, e.y)) { e.stun = Math.max(e.stun, 2.4 - dd / (3.4 * T)); e.last = { x: P.x, y: P.y }; e.alert = true; if (dd < 1.4 * T) hurtEnemy(e, 30, Math.atan2(e.y - cy, e.x - cx)); }
    if (dd < 7 * T) slow = true;
  }
  if (slow) { G.slowT = 1.1; msg('Breach!', .9); } else radio('Breaching');
}
function detonate(n) {
  const P = G.p;
  if (n.kind === 'flash') {
    snd('flash', n.x, n.y); part({ k: 'f', x: n.x, y: n.y, vx: 0, vy: 0, life: .35, max: .35, size: 7 * T }); smoke(n.x, n.y, 6, 10); sparks(n.x, n.y, 0, 14, '#fff');
    for (const e of G.enemies) {
      if (e.dead) continue; const d = Math.hypot(e.x - n.x, e.y - n.y);
      if (d < 8 * T && losXY(e.x, e.y, n.x, n.y)) { e.stun = Math.max(e.stun, 1.3 + 3 * (1 - d / (8 * T))); e.alert = true; e.last = { x: P.x, y: P.y }; }
    }
    const d = Math.hypot(P.x - n.x, P.y - n.y);
    if (P.hp > 0 && d < 7 * T && losXY(P.x, P.y, n.x, n.y)) {
      const facing = Math.cos(angDiff(P.ang, Math.atan2(n.y - P.y, n.x - P.x)));
      const k = (1 - d / (7 * T)) * (facing > 0 ? 1 : .4);
      P.flashT = Math.max(P.flashT, 3.2 * k);
    }
    noise(n.x, n.y, 16);
  } else {
    const R = 3.8 * T;
    snd('boom', n.x, n.y); G.shake = Math.max(G.shake, 16 - Math.min(10, Math.hypot(P.x - n.x, P.y - n.y) / T));
    part({ k: 'x', x: n.x, y: n.y, vx: 0, vy: 0, life: .4, max: .4, size: R });
    for (let i = 0; i < 26; i++) { const a = rand(0, TAU), s = rand(80, 320); part({ k: 'e', x: n.x, y: n.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(.25, .6), max: .6, size: rand(3, 7) }); }
    smoke(n.x, n.y, 14, 22);
    const d = G.dctx; const g = d.createRadialGradient(n.x, n.y, 2, n.x, n.y, R * .55); g.addColorStop(0, 'rgba(10,10,10,.75)'); g.addColorStop(1, 'rgba(10,10,10,0)');
    d.fillStyle = g; d.beginPath(); d.arc(n.x, n.y, R * .55, 0, TAU); d.fill();
    const hit = (o, fn) => { const dd = Math.hypot(o.x - n.x, o.y - n.y); if (dd < R && losXY(n.x, n.y, o.x, o.y)) fn(170 * (1 - dd / R) + 25, Math.atan2(o.y - n.y, o.x - n.x)); };
    G.enemies.forEach(e => { if (!e.dead) hit(e, (dm, a) => { e.stun = Math.max(e.stun, .5); hurtEnemy(e, dm, a, n.sid); }); });
    G.civs.forEach(c => hit(c, (dm, a) => hurtCiv(c, dm, a, true)));
    if (P.hp > 0) hit(P, (dm, a) => hurtPlayer(dm * .6, a));
    for (const dr of G.doors.values()) if (!dr.open && Math.hypot(dr.x * T + T / 2 - n.x, dr.y * T + T / 2 - n.y) < 1.7 * T) { dr.open = dr.kicked = true; dr.side = 1; dr.rot = rand(-.6, .6); dr.off = 18; }
    noise(n.x, n.y, 22);
  }
}
function endMission(win, reason) {
  if (G.ended) return;
  G.ended = true; G.win = win; G.reason = reason; G.endT = 2.2; G.slowT = 1.2;
  msg(win ? 'Mission complete' : reason, 2.2); snd(win ? 'win' : 'lose');
}

/* ---------------- enemy AI ---------------- */
function turnTo(e, a, dt, spd) { const d = angDiff(e.ang, a); e.ang += clamp(d, -spd * dt, spd * dt); }
function stepToward(e, x, y, dt, mul, face) {
  const a = Math.atan2(y - e.y, x - e.x), s = e.spd * mul * dt;
  move(e, Math.cos(a) * Math.min(s, Math.hypot(x - e.x, y - e.y)), Math.sin(a) * Math.min(s, Math.hypot(x - e.x, y - e.y)));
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
  const spr = DIFF.spread[save.diff] + (G.p.moving ? .035 : 0), dmg = DIFF.dmg[save.diff];
  if (e.kind === 'heavy') { for (let i = 0; i < 5; i++) shoot(e, 'e', toP + rand(-spr * 1.8, spr * 1.8), dmg * .5, 1050, 420); e.fireCd = rand(1.0, 1.4); snd('sg', e.x, e.y, .8); }
  else if (e.kind === 'hvt') { shoot(e, 'e', toP + rand(-spr, spr), dmg, 1200, 800); e.fireCd = rand(.45, .8); snd('pistol', e.x, e.y, .8); }
  else { if (e.burst <= 0) e.burst = 3; shoot(e, 'e', toP + rand(-spr, spr), dmg, 1200, 850); e.burst--; e.fireCd = e.burst > 0 ? .1 : rand(.7, 1.2); snd('eshot', e.x, e.y); }
  e.mf = .05;
}
function updEnemy(e, dt) {
  if (e.dead) return;
  e.mark = Math.max(0, e.mark - dt); e.mf = Math.max(0, e.mf - dt);
  if (e.stun > 0) { e.stun -= dt; e.ang += dt * 2.5; if (e.stun <= 0) { e.state = 'hunt'; e.path = null; e.seeT = 0; } return; }
  const P = G.p, d = dist(e, P), toP = Math.atan2(P.y - e.y, P.x - e.x);
  const fov = e.alert ? 1.9 : 1.1;
  let sees = P.hp > 0 && d < 13 * T && (Math.abs(angDiff(e.ang, toP)) < fov || d < 2.2 * T) && losXY(e.x, e.y, P.x, P.y);
  if (sees) {
    if (e.state !== 'combat') { e.state = 'combat'; e.alert = true; e.mark = 1; if (!G.contact) { G.contact = true; radio('Contact!'); } alertNear(e); }
    e.last = { x: P.x, y: P.y }; e.seeT += dt;
    turnTo(e, toP, dt, 7);
    if (e.kind === 'hvt' && d < 9 * T) {
      if (!e.flee || Math.hypot(e.flee.x - e.x, e.flee.y - e.y) < T) {
        for (let i = 0; i < 30; i++) { const tx = (rand(1, G.w - 1)) | 0, ty = (rand(1, G.h - 1)) | 0; if (passable(tx, ty) && Math.hypot(tx * T - P.x, ty * T - P.y) > 12 * T) { e.flee = { x: tx * T + T / 2, y: ty * T + T / 2 }; break; } }
      }
      if (e.flee) goTo(e, e.flee.x, e.flee.y, dt, 1, false);
    } else if ((e.kind === 'heavy' && d > 3 * T) || d > 7 * T) goTo(e, P.x, P.y, dt, .9, false);
    else {
      e.strafeT -= dt; if (e.strafeT <= 0) { e.strafe = rand(-1, 1); e.strafeT = rand(.6, 1.6); }
      const a = toP + 1.57; move(e, Math.cos(a) * e.strafe * e.spd * .5 * dt, Math.sin(a) * e.strafe * e.spd * .5 * dt);
    }
    if (e.seeT > DIFF.react[save.diff] && Math.abs(angDiff(e.ang, toP)) < .35) enemyFire(e, dt, toP);
    return;
  }
  e.seeT = Math.max(0, e.seeT - dt * .5);
  if (e.state === 'combat') { e.state = 'hunt'; e.path = null; }
  if (e.state === 'hunt' || e.state === 'investigate') {
    const tg = e.state === 'hunt' ? e.last : e.inv;
    if (!tg || goTo(e, tg.x, tg.y, dt, e.state === 'hunt' ? 1 : .75)) { e.state = 'search'; e.timer = rand(3, 5); }
  } else if (e.state === 'search') {
    e.timer -= dt; e.ang += dt * 1.8 * Math.sin(G.time * 1.3 + e.home.x);
    if (e.timer <= 0) { e.state = 'idle'; e.timer = rand(1, 3); }
  } else {
    if (e.ppath) { if (goTo(e, e.pt.x, e.pt.y, dt, .45)) { e.ppath = false; e.timer = rand(1.5, 4); } }
    else {
      e.timer -= dt; e.ang += Math.sin(G.time * .7 + e.home.x) * dt * .5;
      if (e.timer <= 0 && e.kind !== 'hvt') {
        const tx = e.home.x + ((rand(-4, 5)) | 0), ty = e.home.y + ((rand(-4, 5)) | 0);
        if (passable(tx, ty) && tile(tx, ty) !== 'D') { e.pt = { x: tx * T + T / 2, y: ty * T + T / 2 }; e.ppath = true; e.path = null; } else e.timer = .5;
      }
    }
  }
}

/* ---------------- update ---------------- */
function update(rdt) {
  G.real += rdt;
  if (G.slowT > 0) { G.slowT -= rdt; G.ts = .32; } else G.ts = Math.min(1, G.ts + rdt * 3);
  const dt = rdt * G.ts, P = G.p;
  G.time += dt;
  if (G.ended) { G.endT -= rdt; if (G.endT <= 0 && running) { running = false; showResults(); } }

  // ---- player
  if (P.hp > 0 && !(G.ended && G.win)) {
    let mx = inp.mx, my = inp.my;
    const k = inp.keys; if (k.KeyW || k.ArrowUp) my -= 1; if (k.KeyS || k.ArrowDown) my += 1; if (k.KeyA || k.ArrowLeft) mx -= 1; if (k.KeyD || k.ArrowRight) mx += 1;
    const ml = Math.hypot(mx, my); if (ml > 1) { mx /= ml; my /= ml; }
    const wd = WEAPONS[curW().id];
    const defusing = G.bomb && inp.interact && Math.hypot(G.bomb.x - P.x, G.bomb.y - P.y) < 1.5 * T;
    const spd = 150 * wd.move * (inp.fire ? .82 : 1) * (defusing ? 0 : 1);
    P.moving = ml > .15;
    move(P, mx * spd * dt, my * spd * dt);
    // aim
    if (inp.mouse.on) { const sx = (P.x - G.cam.x) * ZOOM + W / 2, sy = (P.y - G.cam.y) * ZOOM + H / 2; inp.aim = Math.atan2(inp.mouse.y - sy, inp.mouse.x - sx); }
    let aim = inp.aim;
    if (save.aim && !inp.mouse.on && (inp.aiming || inp.fire)) {
      let best = null, bd = .26;
      for (const e of G.enemies) {
        if (e.dead) continue; const d = dist(e, P); if (d > 12 * T) continue;
        const a = Math.atan2(e.y - P.y, e.x - P.x), df = Math.abs(angDiff(aim, a));
        if (df < bd && losXY(P.x, P.y, e.x, e.y)) { bd = df; best = a; }
      }
      if (best !== null) aim = aim + angDiff(aim, best) * .7;
    }
    if (inp.aiming || inp.mouse.on) P.ang = P.ang + angDiff(P.ang, aim) * Math.min(1, rdt * 22);
    else if (P.moving) P.ang = P.ang + angDiff(P.ang, Math.atan2(my, mx)) * Math.min(1, rdt * 10);
    P.cd -= dt; P.mf = Math.max(0, P.mf - dt);
    if (P.reloadT > 0) { P.reloadT -= dt; if (P.reloadT <= 0) { const w = curW(), take = Math.min(WEAPONS[w.id].mag - w.mag, w.res); w.mag += take; w.res -= take; P.reloadT = 0; } }
    if (inp.fire && !defusing) pFire();
    // interact
    G.near = null;
    let bestD = 1.45 * T;
    for (const d of G.doors.values()) { if (d.open) continue; const dd = Math.hypot(d.x * T + T / 2 - P.x, d.y * T + T / 2 - P.y); if (dd < bestD) { bestD = dd; G.near = d; } }
    if (inp.interactPress && G.near) breach(G.near);
    inp.interactPress = false;
    if (G.bomb && !G.ended) {
      if (defusing) { G.defuse += dt; if (G.defuse >= 4) { G.defuse = 4; endMission(true, 'Bomb defused'); } }
      else G.defuse = Math.max(0, G.defuse - dt * 2);
    }
    // pickups
    for (const p of G.picks) {
      if (p.taken || Math.hypot(p.x - P.x, p.y - P.y) > 20) continue;
      if (p.kind === '+' && (P.hp < 100 || P.ar < 50)) { P.hp = Math.min(100, P.hp + 45); P.ar = Math.min(50, P.ar + 25); p.taken = true; radio('Patched up'); snd('pick'); }
      if (p.kind === 'a') { P.w.forEach(w => w.res = WEAPONS[w.id].res); P.frag++; p.taken = true; radio('Ammo + frag'); snd('pick'); }
    }
    if (G.M.type === 'hvt' && G.hvtDead && tile((P.x / T) | 0, (P.y / T) | 0) === 'z') endMission(true, 'Extracted');
  }
  P.flashT = Math.max(0, P.flashT - rdt);
  if (ringGain) ringGain.gain.value = save.snd ? Math.min(.05, P.flashT * .02) : 0;

  // ---- bomb timer
  if (G.M.type === 'bomb' && !G.ended) {
    G.timer -= dt; G.beepT -= dt;
    if (G.beepT <= 0) { snd('beep', G.bomb.x, G.bomb.y, 1.4); G.beepT = G.timer < 20 ? .35 : G.timer < 60 ? .7 : 1.2; }
    if (G.timer <= 0) { G.timer = 0; detonate({ kind: 'frag', x: G.bomb.x, y: G.bomb.y }); G.shake = 25; endMission(false, 'The bomb went off'); }
  }

  // ---- enemies
  for (const e of G.enemies) updEnemy(e, dt);
  // separation
  const bodies = [P, ...G.enemies.filter(e => !e.dead), ...G.civs.filter(c => !c.dead)];
  for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) {
    const a = bodies[i], b = bodies[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), m = a.r + b.r;
    if (d > 0 && d < m) { const push = (m - d) / 2, ux = dx / d, uy = dy / d; a.x -= ux * push; a.y -= uy * push; b.x += ux * push; b.y += uy * push; collide(a); collide(b); }
  }

  // ---- bullets
  for (const b of G.bullets) {
    const sp = Math.hypot(b.vx, b.vy) * dt, steps = Math.max(1, Math.ceil(sp / 7)), sx = b.vx * dt / steps, sy = b.vy * dt / steps, ang = Math.atan2(b.vy, b.vx);
    b.px = b.x; b.py = b.y;
    for (let i = 0; i < steps && !b.dead; i++) {
      b.x += sx; b.y += sy;
      const tx = Math.floor(b.x / T), ty = Math.floor(b.y / T);
      if (blocksBullet(tx, ty)) {
        b.dead = true; sparks(b.x - sx, b.y - sy, ang + Math.PI, 4, tile(tx, ty) === '#' ? '#ffe7a8' : '#d8a060');
        G.dctx.fillStyle = 'rgba(15,15,15,.6)'; G.dctx.fillRect(b.x - sx - 1.5, b.y - sy - 1.5, 3, 3);
        break;
      }
      if (b.team === 'p') {
        for (const e of G.enemies) if (!e.dead && Math.hypot(e.x - b.x, e.y - b.y) < e.r + 2) { hurtEnemy(e, b.dmg, ang, b.sid); b.dead = true; break; }
      } else if (P.hp > 0 && Math.hypot(P.x - b.x, P.y - b.y) < P.r + 1) { hurtPlayer(b.dmg, ang); b.dead = true; }
      if (!b.dead) for (const c of G.civs) if (!c.dead && Math.hypot(c.x - b.x, c.y - b.y) < c.r + 1) { hurtCiv(c, b.dmg, ang, b.team === 'p'); b.dead = true; break; }
    }
    b.life -= dt; if (b.life <= 0) b.dead = true;
  }
  G.bullets = G.bullets.filter(b => !b.dead);

  // ---- grenades
  for (const n of G.nades) {
    const nx = n.x + n.vx * dt; if (blocksBullet(Math.floor(nx / T), Math.floor(n.y / T))) { n.vx *= -.45; if (Math.abs(n.vx) > 40) snd('bounce', n.x, n.y, .6); } else n.x = nx;
    const ny = n.y + n.vy * dt; if (blocksBullet(Math.floor(n.x / T), Math.floor(ny / T))) { n.vy *= -.45; if (Math.abs(n.vy) > 40) snd('bounce', n.x, n.y, .6); } else n.y = ny;
    const f = Math.pow(.2, dt); n.vx *= f; n.vy *= f; n.rot += Math.hypot(n.vx, n.vy) * dt * .05;
    n.t -= dt; if (n.t <= 0) { n.dead = true; detonate(n); }
  }
  G.nades = G.nades.filter(n => !n.dead);

  // ---- particles
  for (const p of G.parts) { p.x += p.vx * dt; p.y += p.vy * dt; const f = Math.pow(p.k === 'm' ? .5 : .02, dt); p.vx *= f; p.vy *= f; p.life -= dt; if (p.rot !== undefined) p.rot += dt * 10 * (p.life / p.max); }
  G.parts = G.parts.filter(p => p.life > 0);
  for (const d of G.doors.values()) if (d.open && d.swing < 1) d.swing = Math.min(1, d.swing + dt * 5);

  // ---- camera & fx
  const look = (inp.aiming || inp.mouse.on) ? 70 : 30;
  const tx = P.x + Math.cos(P.ang) * look - Math.cos(P.ang) * G.kick * 2, ty = P.y + Math.sin(P.ang) * look - Math.sin(P.ang) * G.kick * 2;
  const k = 1 - Math.exp(-7 * rdt); G.cam.x += (tx - G.cam.x) * k; G.cam.y += (ty - G.cam.y) * k;
  G.kick = Math.max(0, G.kick - rdt * 30); G.shake = Math.max(0, G.shake - rdt * 40); G.hurt = Math.max(0, G.hurt - rdt * 1.2);
  G.hitT = Math.max(0, G.hitT - rdt); G.killT = Math.max(0, G.killT - rdt);
}

/* ---------------- drawing ---------------- */
function drawBody(c, x, y, ang, col, vest, head, r, dead, gun) {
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
  if (gun) { c.fillStyle = '#121416'; c.fillRect(2, 2, gun + 4, 4.5); c.fillStyle = '#2a2d31'; c.fillRect(2, 1.5, 7, 5.5); }
  c.fillStyle = col; c.beginPath(); c.ellipse(0, 0, r * .75, r * 1.12, 0, 0, TAU); c.fill();
  c.fillStyle = vest; c.beginPath(); c.roundRect ? c.roundRect(-r * .55, -r * .72, r * 1.0, r * 1.44, 3) : c.rect(-r * .55, -r * .72, r * 1.0, r * 1.44); c.fill();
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
function render() {
  const P = G.p, wt = worldT();
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#0a0c0f'; ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.setTransform(...wt);
  ctx.drawImage(G.mapImg, 0, 0); ctx.drawImage(G.decal, 0, 0);
  for (const d of G.doors.values()) drawDoor(d);
  // pickups
  for (const p of G.picks) {
    if (p.taken) continue;
    ctx.save(); ctx.translate(p.x, p.y + Math.sin(G.real * 3 + p.x) * 1.5);
    if (p.kind === '+') { ctx.fillStyle = '#eee'; ctx.fillRect(-8, -6, 16, 12); ctx.fillStyle = '#d33'; ctx.fillRect(-1.8, -4.5, 3.6, 9); ctx.fillRect(-4.5, -1.8, 9, 3.6); }
    else { ctx.fillStyle = '#4b5a33'; ctx.fillRect(-9, -6, 18, 12); ctx.fillStyle = '#d8b84a'; for (let i = 0; i < 4; i++) ctx.fillRect(-6 + i * 3.5, -3.5, 2, 7); }
    ctx.restore();
  }
  if (G.bomb) {
    const b = G.bomb; ctx.fillStyle = '#1b1d20'; ctx.fillRect(b.x - 12, b.y - 8, 24, 16); ctx.fillStyle = '#3b4a3a'; ctx.fillRect(b.x - 10, b.y - 6, 9, 12);
    ctx.fillStyle = (G.real * (G.timer < 20 ? 6 : 2)) % 1 < .5 ? '#ff3b3b' : '#5a1010'; ctx.beginPath(); ctx.arc(b.x + 5, b.y, 3, 0, TAU); ctx.fill();
    if (G.defuse > 0) { ctx.strokeStyle = '#46c37b'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(b.x, b.y, 22, -1.57, -1.57 + TAU * G.defuse / 4); ctx.stroke(); }
  }
  for (const n of G.nades) { ctx.save(); ctx.translate(n.x, n.y); ctx.rotate(n.rot); ctx.fillStyle = n.kind === 'flash' ? '#9aa3ad' : '#3f5a32'; ctx.fillRect(-4, -3, 8, 6); ctx.fillStyle = '#222'; ctx.fillRect(2, -2, 3, 4); ctx.restore(); }
  // laser
  if (P.hp > 0) {
    const L = ray(P.x, P.y, Math.cos(P.ang), Math.sin(P.ang), 9 * T, blocksBullet);
    const g = ctx.createLinearGradient(P.x, P.y, P.x + Math.cos(P.ang) * L, P.y + Math.sin(P.ang) * L);
    g.addColorStop(0, 'rgba(255,70,70,.45)'); g.addColorStop(1, 'rgba(255,70,70,0)');
    ctx.strokeStyle = g; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(P.x + Math.cos(P.ang) * 22, P.y + Math.sin(P.ang) * 22); ctx.lineTo(P.x + Math.cos(P.ang) * L, P.y + Math.sin(P.ang) * L); ctx.stroke();
  }
  // characters
  const seen = o => Math.hypot(o.x - P.x, o.y - P.y) < 17 * T && losXY(P.x, P.y, o.x, o.y);
  for (const c of G.civs) if (!c.dead && seen(c)) drawCiv(c);
  for (const e of G.enemies) {
    if (e.dead || !seen(e)) continue;
    drawBody(ctx, e.x, e.y, e.ang, e.col, e.vest, e.head, e.r, false, e.gun);
    if (e.mf > 0) muzzle(e);
    if (e.stun > 0) { ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(e.x, e.y - 2, 15, G.real * 6, G.real * 6 + 4); ctx.stroke(); }
    else if (e.mark > 0 || e.state === 'investigate') { ctx.fillStyle = e.state === 'investigate' ? '#f2b632' : '#ff4a4a'; ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(e.state === 'investigate' ? '?' : '!', e.x, e.y - 18); }
    if (e.hp < e.maxhp) { ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(e.x - 12, e.y + 16, 24, 3); ctx.fillStyle = '#e5484d'; ctx.fillRect(e.x - 12, e.y + 16, 24 * e.hp / e.maxhp, 3); }
    if (e.kind === 'hvt') { ctx.strokeStyle = '#f2b632'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(e.x, e.y, 18, 0, TAU); ctx.stroke(); }
  }
  if (P.hp > 0) { drawBody(ctx, P.x, P.y, P.ang, '#3a5566', '#22333d', '#5c7a61', 11, false, WEAPONS[curW().id].pellets > 1 ? 20 : curW().id === 'pistol' ? 9 : curW().id === 'smg' ? 15 : 20); if (P.mf > 0) muzzle(P); }
  // bullets
  ctx.lineCap = 'round';
  for (const b of G.bullets) {
    ctx.strokeStyle = b.team === 'p' ? 'rgba(255,236,170,.95)' : 'rgba(255,150,110,.95)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(b.px ?? b.x, b.py ?? b.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  // particles
  for (const p of G.parts) {
    const a = clamp(p.life / p.max, 0, 1);
    if (p.k === 'b') { ctx.fillStyle = `rgba(150,15,18,${a})`; ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size); }
    else if (p.k === 's') { ctx.strokeStyle = p.col; ctx.globalAlpha = a; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * .03, p.y - p.vy * .03); ctx.stroke(); ctx.globalAlpha = 1; }
    else if (p.k === 'm') { ctx.fillStyle = `rgba(150,155,160,${a * .35})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1.6 - a * .6), 0, TAU); ctx.fill(); }
    else if (p.k === 'c') { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = '#d8b84a'; ctx.fillRect(-2, -1, 4, 2); ctx.restore(); }
    else if (p.k === 'd') { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = '#6a4826'; ctx.fillRect(-3, -1.5, 6, 3); ctx.restore(); }
    else if (p.k === 'e') { ctx.fillStyle = `rgba(255,${(140 + 100 * a) | 0},60,${a})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.size * a, 0, TAU); ctx.fill(); }
    else if (p.k === 'x') { const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size); g.addColorStop(0, `rgba(255,240,180,${a})`); g.addColorStop(.4, `rgba(255,140,40,${a * .8})`); g.addColorStop(1, 'rgba(255,80,20,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.fill(); }
    else if (p.k === 'f') { const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.fill(); }
  }

  // ---- fog of war
  const N = 300, R = 18 * T; G.vis.length = 0;
  for (let i = 0; i < N; i++) { const a = i / N * TAU, dx = Math.cos(a), dy = Math.sin(a), d = Math.min(R, ray(P.x, P.y, dx, dy, R, blocksSight) + 9); G.vis.push(P.x + dx * d, P.y + dy * d); }
  fctx.setTransform(1, 0, 0, 1, 0, 0); fctx.globalCompositeOperation = 'source-over'; fctx.clearRect(0, 0, fog.width, fog.height);
  fctx.fillStyle = 'rgba(5,7,10,.86)'; fctx.fillRect(0, 0, fog.width, fog.height);
  fctx.globalCompositeOperation = 'destination-out'; fctx.setTransform(...wt);
  fctx.beginPath(); fctx.moveTo(G.vis[0], G.vis[1]); for (let i = 2; i < G.vis.length; i += 2) fctx.lineTo(G.vis[i], G.vis[i + 1]); fctx.closePath(); fctx.fill();
  fctx.globalCompositeOperation = 'source-over';
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(fog, 0, 0);

  // ---- screen space overlays
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.max(W, H) * .75);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.55)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  // objective arrow
  let tgt = null;
  if (G.M.type === 'bomb' && G.bomb) tgt = G.bomb;
  if (G.M.type === 'hvt' && G.hvtDead) tgt = { x: 43 * T + T / 2, y: 27 * T + T / 2 };
  if (tgt && !G.ended) {
    const sx = (tgt.x - G.cam.x) * ZOOM + W / 2, sy = (tgt.y - G.cam.y) * ZOOM + H / 2;
    if (sx < 30 || sy < 30 || sx > W - 30 || sy > H - 30) {
      const a = Math.atan2(sy - H / 2, sx - W / 2), rx = W / 2 - 50, ry = H / 2 - 50, k = Math.min(rx / Math.abs(Math.cos(a)), ry / Math.abs(Math.sin(a)));
      const ax = W / 2 + Math.cos(a) * k, ay = H / 2 + Math.sin(a) * k;
      ctx.save(); ctx.translate(ax, ay); ctx.rotate(a); ctx.fillStyle = '#f2b632'; ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-8, -10); ctx.lineTo(-3, 0); ctx.lineTo(-8, 10); ctx.fill(); ctx.restore();
    }
  }
  // hitmarker
  if (G.hitT > 0 && P.hp > 0) {
    const L = Math.min(ray(P.x, P.y, Math.cos(P.ang), Math.sin(P.ang), 6 * T, blocksBullet), 6 * T);
    const hx = (P.x + Math.cos(P.ang) * L - G.cam.x) * ZOOM + W / 2, hy = (P.y + Math.sin(P.ang) * L - G.cam.y) * ZOOM + H / 2;
    ctx.strokeStyle = G.killT > 0 ? '#ff4a4a' : '#fff'; ctx.lineWidth = 2; ctx.beginPath();
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { ctx.moveTo(hx + a * 5, hy + b * 5); ctx.lineTo(hx + a * 11, hy + b * 11); } ctx.stroke();
  }
  if (G.slowT > 0) { ctx.fillStyle = 'rgba(0,0,0,.9)'; const bh = Math.min(1, G.slowT * 4) * H * .07; ctx.fillRect(0, 0, W, bh); ctx.fillRect(0, H - bh, W, bh); }
  if (P.hp > 0 && P.hp < 35) G.hurt = Math.max(G.hurt, .25 + Math.sin(G.real * 5) * .1);
  if (G.hurt > 0) { const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .3, W / 2, H / 2, Math.max(W, H) * .7); g.addColorStop(0, 'rgba(160,0,0,0)'); g.addColorStop(1, `rgba(160,0,0,${G.hurt * .7})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  if (P.flashT > 0) { ctx.fillStyle = `rgba(255,255,255,${Math.min(1, P.flashT / 1.4)})`; ctx.fillRect(0, 0, W, H); }
  updHud();
}
function muzzle(o) {
  ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.ang);
  const L = (o.gun || 20) + 8;
  ctx.fillStyle = 'rgba(255,220,120,.95)'; ctx.beginPath(); ctx.moveTo(L, 4); ctx.lineTo(L + 14, 1); ctx.lineTo(L + 10, 4); ctx.lineTo(L + 14, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,200,80,.35)'; ctx.beginPath(); ctx.arc(L + 4, 4, 12, 0, TAU); ctx.fill();
  ctx.restore();
}

/* ---------------- HUD ---------------- */
let hudCache = {};
function setTxt(id, v) { if (hudCache[id] !== v) { hudCache[id] = v; $(id).textContent = v; } }
function setW(id, v) { v = Math.round(v); if (hudCache[id] !== v) { hudCache[id] = v; $(id).style.width = v + '%'; } }
function updHud() {
  const P = G.p, w = curW(), wd = WEAPONS[w.id];
  setW('hpBar', P.hp); setW('arBar', P.ar * 2);
  setTxt('amMag', P.reloadT > 0 ? '··' : String(w.mag)); setTxt('amRes', '/ ' + w.res); setTxt('amW', wd.short + (P.sup && w.id !== 'pistol' ? ' · SUPP' : ''));
  setTxt('nFlash', String(P.flash)); setTxt('nFrag', String(P.frag));
  const alive = G.enemies.filter(e => !e.dead).length;
  if (G.M.type === 'rescue') { setTxt('objT', 'Rescue the hostages'); setTxt('objS', alive + ' hostile' + (alive === 1 ? '' : 's') + ' left'); }
  else if (G.M.type === 'hvt') { setTxt('objT', G.hvtDead ? 'Reach extraction' : 'Eliminate the HVT'); setTxt('objS', alive + ' hostile' + (alive === 1 ? '' : 's') + ' left'); }
  else { setTxt('objT', G.defuse > 0 ? 'Defusing…' : 'Defuse the bomb'); setTxt('objS', fmtT(G.timer)); $('objS').style.color = G.timer < 30 ? '#ff5a5a' : ''; }
  const nearBomb = G.bomb && Math.hypot(G.bomb.x - P.x, G.bomb.y - P.y) < 1.5 * T;
  const lab = nearBomb ? 'DEFUSE' : 'BREACH';
  setTxt('bBreach', lab);
  const on = !!(nearBomb || G.near);
  if (hudCache.bon !== on) { hudCache.bon = on; $('bBreach').classList.toggle('off', !on); }
  $('bFlash').classList.toggle('off', P.flash <= 0); $('bFrag').classList.toggle('off', P.frag <= 0);
}

/* ---------------- input ---------------- */
const sticks = { l: null, r: null };
const STICK_R = 55;
function stickEl(s) { return $(s === 'l' ? 'sl' : 'sr'); }
function bindZone(side) {
  $(side === 'l' ? 'zl' : 'zr').addEventListener('pointerdown', e => {
    e.preventDefault(); initAudio(); if (sticks[side]) return;
    sticks[side] = { id: e.pointerId, ox: e.clientX, oy: e.clientY };
    const el = stickEl(side); el.style.display = 'block'; el.style.left = e.clientX + 'px'; el.style.top = e.clientY + 'px'; el.firstElementChild.style.transform = '';
  });
}
bindZone('l'); bindZone('r');
function stickMove(side, x, y) {
  const s = sticks[side]; let dx = x - s.ox, dy = y - s.oy, l = Math.hypot(dx, dy);
  if (l > STICK_R * 1.6) { const k = (l - STICK_R * 1.6) / l; s.ox += dx * k; s.oy += dy * k; dx = x - s.ox; dy = y - s.oy; l = Math.hypot(dx, dy); const el = stickEl(side); el.style.left = s.ox + 'px'; el.style.top = s.oy + 'px'; }
  const m = Math.min(1, l / STICK_R), kx = l ? dx / l : 0, ky = l ? dy / l : 0;
  stickEl(side).firstElementChild.style.transform = `translate(${kx * m * STICK_R}px,${ky * m * STICK_R}px)`;
  if (side === 'l') { const dz = m < .12 ? 0 : m; inp.mx = kx * dz; inp.my = ky * dz; }
  else { if (l > 10) { inp.aim = Math.atan2(dy, dx); inp.aiming = true; } inp.fire = m > .62; stickEl('r').classList.toggle('fire', inp.fire); }
}
function stickEnd(side) {
  sticks[side] = null; stickEl(side).style.display = 'none';
  if (side === 'l') { inp.mx = inp.my = 0; } else { inp.aiming = false; inp.fire = false; stickEl('r').classList.remove('fire'); }
}
addEventListener('pointermove', e => {
  for (const s of ['l', 'r']) if (sticks[s] && sticks[s].id === e.pointerId) stickMove(s, e.clientX, e.clientY);
  if (e.pointerType === 'mouse') { inp.mouse.x = e.clientX; inp.mouse.y = e.clientY; if (running) inp.mouse.on = true; }
}, { passive: true });
const endPtr = e => { for (const s of ['l', 'r']) if (sticks[s] && sticks[s].id === e.pointerId) stickEnd(s); if (e.pointerType === 'mouse' && inp.mouse.down) { inp.mouse.down = false; inp.fire = false; } };
addEventListener('pointerup', endPtr); addEventListener('pointercancel', endPtr);
cv.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && running) { initAudio(); inp.mouse.on = true; inp.mouse.down = true; inp.fire = true; } });
function tbtn(id, down, up) {
  const el = $(id);
  el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); initAudio(); el.classList.add('dn'); if (running && !paused) down(); });
  const u = e => { el.classList.remove('dn'); if (up) up(); };
  el.addEventListener('pointerup', u); el.addEventListener('pointercancel', u); el.addEventListener('pointerleave', u);
}
tbtn('bReload', () => startReload());
tbtn('bSwap', () => swapW());
tbtn('bFlash', () => throwNade('flash'));
tbtn('bFrag', () => throwNade('frag'));
tbtn('bBreach', () => { inp.interact = true; inp.interactPress = true; }, () => { inp.interact = false; });
addEventListener('keydown', e => {
  if (e.repeat) return;
  inp.keys[e.code] = true;
  if (!G || !running) return;
  if (e.code === 'Escape' || e.code === 'KeyP') { paused ? resume() : pause(); return; }
  if (paused) return;
  if (e.code === 'KeyR') startReload();
  if (e.code === 'KeyQ') swapW();
  if (e.code === 'KeyF') throwNade('flash');
  if (e.code === 'KeyG') throwNade('frag');
  if (e.code === 'KeyE' || e.code === 'Space') { inp.interact = true; inp.interactPress = true; }
});
addEventListener('keyup', e => { inp.keys[e.code] = false; if (e.code === 'KeyE' || e.code === 'Space') inp.interact = false; });
document.addEventListener('touchmove', e => { if (!e.target.closest('.scr')) e.preventDefault(); }, { passive: false });
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('visibilitychange', () => { if (document.hidden && running && !paused) pause(); });
addEventListener('blur', () => { inp.keys = {}; });

/* ---------------- screens ---------------- */
function showScreen(id) {
  document.querySelectorAll('.scr').forEach(s => s.classList.toggle('hide', s.id !== id));
  if (id === 'sMenu') renderMenu(); if (id === 'sMissions') renderMissions(); if (id === 'sLoad') renderLoad(); if (id === 'sSet') renderSet();
}
function leaveGame() {
  running = false; paused = false; G = null;
  $('hud').classList.add('hide'); $('touch').classList.add('hide'); $('rot').classList.remove('need');
  stickEnd('l'); stickEnd('r'); if (ringGain) ringGain.gain.value = 0;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
}
function pause() { if (!running) return; paused = true; showScreen('sPause'); stickEnd('l'); stickEnd('r'); inp.interact = false; inp.fire = false; }
function resume() { paused = false; showScreen(null); last = performance.now(); }
function starStr(n) { return '★'.repeat(n) + '<i>' + '★'.repeat(3 - n) + '</i>'; }
function renderMenu() { $('rankPill').innerHTML = `Rank <b>${rankName()}</b> · ${totalStars()} / 9 stars`; }
let selM = save.mission || 0;
function renderMissions() {
  if (!(selM === 0 || save.stars[selM - 1] > 0)) selM = 0;
  $('mCards').innerHTML = MISSIONS.map((m, i) => {
    const open = i === 0 || save.stars[i - 1] > 0;
    return `<button class="card ${i === selM ? 'sel' : ''} ${open ? '' : 'lock'}" data-m="${i}" ${open ? '' : 'disabled'}>
      <span class="k">${m.code} · ${{ rescue: 'Hostage rescue', hvt: 'High value target', bomb: 'Bomb defusal' }[m.type]}</span>
      <b>${m.name}</b><p>${open ? m.brief : 'Complete the previous mission to unlock.'}</p>
      <span class="stars">${starStr(save.stars[i])}</span>
      <p>${save.best[i] ? 'Best time ' + fmtT(save.best[i]) + ' · ' : ''}Par ${fmtT(m.par)}</p></button>`;
  }).join('');
  $('mCards').querySelectorAll('.card').forEach(c => c.onclick = () => { selM = +c.dataset.m; renderMissions(); });
}
function renderLoad() {
  const list = ['ar', 'smg', 'sg'];
  if (save.weapon === 'sg' && !has('sg')) save.weapon = 'ar';
  const mx = { dmg: 40, rate: 16, acc: 1, mag: 32 };
  $('wCards').innerHTML = list.map(id => {
    const w = WEAPONS[id], open = has(id), u = UNLOCKS.find(u => u.key === id);
    const bars = [['Damage', w.dmg * w.pellets / 140], ['Fire rate', (1 / w.rate) / mx.rate], ['Accuracy', 1 - w.spread * 3.5], ['Range', w.range / 900], ['Mobility', w.move - .3]];
    return `<button class="card ${save.weapon === id ? 'sel' : ''} ${open ? '' : 'lock'}" data-w="${id}" ${open ? '' : 'disabled'}>
      <span class="k">${open ? 'Primary' : 'Unlocks at ' + u.stars + ' stars'}</span><b>${w.name}</b><p>${w.desc}</p>
      ${bars.map(([n, v]) => `<div class="stat"><span>${n}</span><div class="bar"><span style="width:${Math.round(clamp(v, .05, 1) * 100)}%"></span></div></div>`).join('')}
      <p>${w.mag} round mag</p></button>`;
  }).join('');
  $('wCards').querySelectorAll('.card').forEach(c => c.onclick = () => { save.weapon = c.dataset.w; persist(); renderLoad(); });
  const supOk = has('sup');
  $('supNote').textContent = supOk ? 'Quieter shots, enemies hear less. Slightly less damage.' : 'Unlocks at 5 stars';
  segSet('supSeg', supOk ? save.sup : 0, v => { if (supOk) { save.sup = v; persist(); } });
  $('supSeg').style.opacity = supOk ? 1 : .4;
  $('gNote').textContent = (has('flash3') ? 3 : 2) + ' flashbangs and 1 frag';
}
function segSet(id, val, fn) {
  const el = $(id);
  el.querySelectorAll('button').forEach(b => { b.classList.toggle('on', +b.dataset.v === +val); b.onclick = () => { fn(+b.dataset.v); el.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); }; });
}
function renderSet() {
  segSet('setDiff', save.diff, v => { save.diff = v; persist(); });
  segSet('setAim', save.aim, v => { save.aim = v; persist(); });
  segSet('setSnd', save.snd, v => { save.snd = v; persist(); });
}
let resetArm = 0;
$('resetBtn').onclick = () => {
  if (Date.now() - resetArm > 3000) { resetArm = Date.now(); $('resetBtn').textContent = 'Tap again'; setTimeout(() => $('resetBtn').textContent = 'Reset', 3000); return; }
  save.stars = [0, 0, 0]; save.best = [0, 0, 0]; save.weapon = 'ar'; save.sup = 0; persist(); $('resetBtn').textContent = 'Done';
};
function showResults() {
  const i = G.i, M = G.M, before = totalStars();
  const acc = G.shots ? Math.round(G.hits / G.shots * 100) : 0;
  const t = G.time;
  let stars = 0;
  if (G.win) { stars = 1; if (t <= M.par) stars++; if (acc >= 35 && G.dmg <= 60 && G.civLost === 0) stars++; }
  const saved = G.civs.filter(c => !c.dead).length;
  const score = Math.max(0, Math.round((G.win ? 1000 : 0) + G.kills * 100 + (G.win ? Math.max(0, M.par - t) * 10 : 0) + acc * 5 + saved * 250 - G.dmg * 2 - G.civLost * 500));
  if (G.win) { save.stars[i] = Math.max(save.stars[i], stars); if (!save.best[i] || t < save.best[i]) save.best[i] = Math.round(t); persist(); }
  const after = totalStars(), newly = UNLOCKS.filter(u => before < u.stars && after >= u.stars).map(u => u.what);
  if (rankName(before) !== rankName(after)) newly.unshift('Promoted to ' + rankName(after));
  $('resT').textContent = G.win ? 'Mission complete' : 'Mission failed';
  $('resT').style.color = G.win ? '' : '#e5484d';
  $('resStars').innerHTML = starStr(stars);
  const rows = [['Result', G.reason], ['Time', fmtT(t) + ' (par ' + fmtT(M.par) + ')'], ['Kills', G.kills], ['Accuracy', acc + '%'], ['Damage taken', Math.round(G.dmg)]];
  if (G.civs.length) rows.push(['Civilians safe', saved + ' / ' + G.civs.length]);
  rows.push(['Score', score.toLocaleString()]);
  $('resList').innerHTML = rows.map(([a, b]) => `<span>${a}</span><span>${b}</span>`).join('');
  $('resUnlock').textContent = newly.length ? 'Unlocked: ' + newly.join(' · ') : (G.win && stars < 3 ? 'Stars: complete · beat par · 35% accuracy with ≤60 damage' : '');
  const next = i + 1 < MISSIONS.length && save.stars[i] > 0;
  $('resNext').classList.toggle('hide', !next);
  $('resRetry').classList.toggle('pri', !next);
  showScreen('sRes');
}
document.querySelectorAll('[data-back]').forEach(b => b.onclick = () => showScreen(b.dataset.back));
$('goPlay').onclick = () => { initAudio(); showScreen('sMissions'); };
$('goSet').onclick = () => showScreen('sSet');
$('goHow').onclick = () => showScreen('sHow');
$('goLoad').onclick = () => showScreen('sLoad');
$('deploy').onclick = () => { initAudio(); startMission(selM); };
$('pause').onclick = () => pause();
$('pause').addEventListener('pointerdown', e => e.stopPropagation());
$('resume').onclick = () => resume();
$('restart').onclick = () => { const i = G.i; leaveGame(); startMission(i); };
$('quit').onclick = () => { leaveGame(); showScreen('sMenu'); };
$('resMenu').onclick = () => { leaveGame(); showScreen('sMenu'); };
$('resRetry').onclick = () => { const i = G.i; leaveGame(); startMission(i); };
$('resNext').onclick = () => { const i = G.i + 1; leaveGame(); selM = i; showScreen('sLoad'); };

/* ---------------- loop ---------------- */
function resize() {
  W = innerWidth; H = innerHeight; DPR = Math.min(2, devicePixelRatio || 1);
  cv.width = fog.width = Math.round(W * DPR); cv.height = fog.height = Math.round(H * DPR);
  ZOOM = clamp(Math.min(W, H) / 350, .85, 2.2);
}
addEventListener('resize', resize); resize();
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (G && running && !paused) { update(dt); if (G) render(); }
}
requestAnimationFrame(frame);
showScreen('sMenu');
window.__breach = { get G() { return G; }, startMission, inp };
})();
