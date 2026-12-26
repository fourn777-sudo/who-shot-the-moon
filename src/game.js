'use strict';
// ---------- player, guns, spells, enemies, bosses ----------
const K = {};                                                // keys held down
const G = { mode: 'load', t: 0, dt: 0, day: .285, shake: 0, stop: 0, boss: null, foes: [], shots: [], parts: [], rings: [], marks: [], holes: [], graves: [], orbs: [], later: [], mx: 0, my: 0, fire: false, cast: false, biome: 'heath', spawnT: 3, hitT: 0, critT: 0 };
const NEW_SAVE = () => ({ v: 1, stage: 0, shards: [], bells: ['village'], spl: [], guns: [], spells: [], flags: {}, gun: null, spell: null, kills: 0, x: -150, z: 907.5, yaw: 0, day: .285, ending: null, deaths: 0, played: 0 });
let S = NEW_SAVE();
const P = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, hp: 100, mp: 100, ground: true, jumps: 0, glide: false, clip: {}, cd: 0, reload: 0, reloadMax: 1, scd: 0, kick: 0, swing: 0, bob: 0, inv: 0, sinceHit: 9, castT: 0, swapT: 0, eyeY: 1.65, jaw: 0, spin: 0, moving: 0, lean: 0 };
const maxHp = () => 100 + (S.spl.length / 4 | 0) * 12 + (S.flags.horse === 2 ? 25 : 0);
const maxMp = () => 100 + (S.flags.pell === 2 ? 40 : 0);
const power = () => 1 + (S.spl.length / 4 | 0) * .09;

const GUNS = {
  molar: { name: 'Molar', sub: 'talks too much', clip: 6, rate: .24, reload: .9, dmg: 27 },
  hymnal: { name: 'The Hymnal', sub: 'three pipes, one scream', clip: 2, rate: .42, reload: 1.25, dmg: 11 },
  nursery: { name: 'The Nursery', sub: 'the eyes know where to go', clip: 5, rate: .34, reload: 1.7, dmg: 36 },
  regret: { name: 'Regret', sub: 'takes everything back', clip: 1, rate: .9, reload: 4.6, dmg: 170 }
};
const SPELLS = {
  ember: { name: 'Ember', mp: 18, cd: .4, col: [1, .5, .15], sub: 'a fist of fire' }, step: { name: 'Moonstep', mp: 20, cd: .5, col: [.8, .8, 1.2], sub: 'be somewhere else' },
  grave: { name: 'Gravebloom', mp: 38, cd: 1, col: [.4, 1.1, .6], sub: 'the dead lend a hand' }, winter: { name: 'Long Winter', mp: 38, cd: 1, col: [.45, .85, 1.3], sub: 'freeze everything near you' }
};
const after = (t, f) => G.later.push({ t, f });
const look = () => { const c = Math.cos(P.pitch); return [-Math.sin(P.yaw) * c, Math.sin(P.pitch), -Math.cos(P.yaw) * c]; };
const pd = (x, z) => hyp(x - P.x, z - P.z);

// ---------- effects ----------
function burst(x, y, z, n, col, sp = 5, o = {}) {
  for (let i = 0; i < n && G.parts.length < 520; i++) { const a = rnd(TAU), u = rnd(-1, 1), q = Math.sqrt(1 - u * u), s = sp * rnd(.3, 1); G.parts.push({ x, y, z, vx: Math.cos(a) * q * s + (o.vx || 0), vy: u * s + (o.up || 0), vz: Math.sin(a) * q * s + (o.vz || 0), t: 0, l: (o.life || .7) * rnd(.6, 1.2), s: (o.s || .13) * rnd(.6, 1.4), c: col, g: o.g === undefined ? 9 : o.g, glow: o.glow || 0, r: rnd(6) }); }
}
function updParts(dt) {
  const a = G.parts; let j = 0;
  for (const p of a) { p.t += dt; if (p.t >= p.l) continue; p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.g > 0) { const h = World.height(p.x, p.z) + .05; if (p.y < h) { p.y = h; p.vy *= -.35; p.vx *= .6; p.vz *= .6; } } a[j++] = p; const s = p.s * (1 - (p.t / p.l) ** 2); R.draw(p.glow ? 'glow' : 'cube', T(p.x, p.y, p.z, p.r + p.t * 4, p.t * 5, 0, s), ...p.c, p.glow); } a.length = j;
}
function boom(x, y, z, r, dmg, col, o = {}) {
  Snd.play(o.snd || 'boom', hyp(x - P.x, y - P.y, z - P.z)); burst(x, y, z, 34, col, r * 2.2, { glow: 1, s: .3, life: .6, g: 3 }); burst(x, y, z, 14, [.3, .27, .33], r * 1.4, { s: .4, life: 1, g: -1 }); G.lightsT.push({ x, y, z, r: r * 5, c: col, t: 0, l: .35 });
  shake(clamp(r / (3 + pd(x, z) * .25)) * .5); for (const e of G.foes) { const d = hyp(e.x - x, e.y + e.hh * .4 - y, e.z - z) - e.r; if (d < r) hurt(e, dmg * (1 - clamp(d / r) * .5), { burn: o.burn, kx: e.x - x, kz: e.z - z, k: 6 }); }
}
G.lightsT = [];
const shake = v => { G.shake = Math.min(1.2, Math.max(G.shake, v)); };
function shot(o) { G.shots.push(Object.assign({ r: .3, dmg: 10, life: 6, g: 0, mesh: 'orb', s: .25, c: [1, 1, 1], glow: 0, t: 0, en: false }, o)); }
function wave(x, z, max, sp, dmg, col = [1, .5, .3]) { G.rings.push({ x, z, y: World.height(x, z), r: 1, max, sp, dmg, c: col, hit: false }); Snd.play('slam', pd(x, z)); shake(.6 / (1 + pd(x, z) * .04)); }
function mark(x, z, r, t, f, col = [1, .3, .3]) { G.marks.push({ x, z, r, t, t0: t, f, c: col }); }

// ---------- shooting ----------
function foeOnRay(ox, oy, oz, d, max) {
  let best = null, bt = max; const hl = d[0] * d[0] + d[2] * d[2];
  for (const e of G.foes) {
    if (e.dead) continue; const lx = e.x - ox, lz = e.z - oz, t = hl > 1e-6 ? (lx * d[0] + lz * d[2]) / hl : 0; if (t < 0 && hyp(lx, lz) > e.r) continue; const px = ox + d[0] * t - e.x, pz = oz + d[2] * t - e.z, q = px * px + pz * pz, r = e.r + .12; if (q > r * r) continue;
    const tt = Math.max(0, t - Math.sqrt((r * r - q) / Math.max(hl, .01)) * .7), y = oy + d[1] * tt; if (y > e.y - .2 && y < e.y + e.hh && tt < bt) { bt = tt; best = e; }
  } return best && { e: best, t: bt, y: oy + d[1] * bt };
}
function bullet(d, dmg, range, col) {
  const oy = P.y + P.eyeY, wall = World.ray(P.x, oy, P.z, ...d, range), h = foeOnRay(P.x, oy, P.z, d, wall), t = h ? h.t : wall, x = P.x + d[0] * t, y = oy + d[1] * t, z = P.z + d[2] * t;
  if (h) { const head = h.y > h.e.y + h.e.hh * .76 && !h.e.nohead; hurt(h.e, dmg * (head ? 2 : 1), { kx: d[0], kz: d[2], k: 3, crit: head, x, y, z }); } else if (t < range - 1) burst(x, y, z, 5, [.7, .65, .6], 3, { s: .09, life: .4 });
  const C = G.cam, m = [P.x + C[0] * .16 - C[1] * .1 + d[0] * .7, oy + C[4] * .16 - C[5] * .1 + d[1] * .7, P.z + C[8] * .16 - C[9] * .1 + d[2] * .7]; G.trace.push({ a: m, b: [x, y, z], t: 0, c: col }); return h;
}
G.trace = [];
function muzzle(col, r = 14) { G.lightsT.push({ x: P.x + look()[0], y: P.y + 1.6, z: P.z + look()[2], r, c: col, t: 0, l: .09 }); P.flash = .05; P.flashC = col; }
function fire() {
  const id = S.gun, w = GUNS[id]; if (!w || P.cd > 0 || P.reload > 0 || P.swapT > 0) return; if (P.clip[id] <= 0) { reload(); return; }
  P.clip[id]--; P.cd = w.rate; Snd.play(id); const d = look(), pw = power();
  if (id === 'molar') { P.kick = 1; shake(.12); muzzle([1.6, 1, .4]); bullet(d, w.dmg * pw, 170, [1, .85, .5]); P.jaw = 1; }
  else if (id === 'hymnal') { P.kick = 2.1; shake(.35); muzzle([1.8, .8, .3], 22); P.jaw = 1; for (let i = 0; i < 11; i++) { const a = rnd(TAU), r = Math.sqrt(rnd()) * .085; const C = G.cam, x = Math.cos(a) * r, y = Math.sin(a) * r; const q = [d[0] + C[0] * x + C[1] * y, d[1] + C[4] * x + C[5] * y, d[2] + C[8] * x + C[9] * y], l = hyp(...q); bullet(q.map(v => v / l), w.dmg * pw, 60, [1, .6, .25]); } if (!P.ground) { P.vx -= d[0] * 9; P.vy -= d[1] * 9; P.vz -= d[2] * 9; } }
  else if (id === 'nursery') { P.kick = .9; P.jaw = 1; shot({ x: P.x + d[0], y: P.y + 1.5 + d[1], z: P.z + d[2], vx: d[0] * 30, vy: d[1] * 30 + 1.5, vz: d[2] * 30, mesh: 'eye', s: .2, home: 5.5, dmg: w.dmg * pw, r: .5, life: 5, bounce: 3, c: [1, 1, 1], light: [.5, .2, .7] }); burst(P.x + d[0], P.y + 1.4 + d[1], P.z + d[2], 5, [.8, .25, .35], 3, { s: .07 }); }
  else if (id === 'regret') { P.kick = 3; shake(.7); muzzle([1.2, .4, 2], 30); shot({ x: P.x + d[0], y: P.y + 1.5 + d[1], z: P.z + d[2], vx: d[0] * 42, vy: d[1] * 42, vz: d[2] * 42, mesh: 'orb', s: .4, c: [.6, .2, 1], glow: 1, hole: true, dmg: 0, r: .5, life: 1.6, light: [.8, .3, 1.6] }); }
  if (P.clip[id] <= 0) after(.18, reload);
}
function reload() { const w = GUNS[S.gun]; if (!w || P.reload > 0 || P.clip[S.gun] >= w.clip) return; P.reload = P.reloadMax = w.reload; if (S.gun === 'molar') Snd.play('chomp'); else Snd.play('dry'); }
function setGun(id) { if (!S.guns.includes(id) || S.gun === id) return; S.gun = id; P.swapT = .28; P.reload = 0; if (P.clip[id] === undefined) P.clip[id] = GUNS[id].clip; UI.gun(); }
function setSpell(id) { if (S.spells.includes(id)) { S.spell = id; UI.gun(); } }

// ---------- spells ----------
function castSpell() {
  const id = S.spell, s = SPELLS[id]; if (!s || P.scd > 0) return; if (P.mp < s.mp) { Snd.play('dry'); UI.noMana(); P.scd = .3; return; }
  P.mp -= s.mp; P.scd = s.cd; P.castT = .35; const d = look(), pw = power(), y = P.y + 1.5;
  if (id === 'ember') { Snd.play('ember'); shot({ x: P.x + d[0], y: y + d[1], z: P.z + d[2], vx: d[0] * 34, vy: d[1] * 34, vz: d[2] * 34, mesh: 'orb', s: .34, c: [1.2, .55, .15], glow: 1, r: .55, life: 3, dmg: 20 * pw, boom: 4.6, bdmg: 46 * pw, burn: 4, trail: [1.2, .45, .1], light: [2, .8, .2] }); }
  if (id === 'step') {
    Snd.play('blink'); burst(P.x, P.y + 1, P.z, 26, [.8, .8, 1.3], 5, { glow: 1, g: 0 }); let q = 0; const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw); while (q < 16) { const x = P.x + fx * (q + .5), z = P.z + fz * (q + .5); if (World.blocked(x, z, .5) || World.height(x, z) > P.y + 3 + q * .9) break; q += .5; }
    for (const e of G.foes) { const lx = e.x - P.x, lz = e.z - P.z, t = clamp(lx * fx + lz * fz, 0, q); if (hyp(lx - fx * t, lz - fz * t) < e.r + 1.6 && Math.abs(e.y - P.y) < 6) hurt(e, 42 * pw, { kx: fx, kz: fz, k: 5 }); }
    for (let i = 0; i < q; i += .7) burst(P.x + fx * i, P.y + 1, P.z + fz * i, 2, [.9, .85, 1.3], 1, { glow: 1, g: 0, life: .5 }); P.x += fx * q; P.z += fz * q; P.y = Math.max(P.y, World.height(P.x, P.z)); P.vy = Math.max(P.vy, 2); P.inv = .45; P.warp = .5;
  }
  if (id === 'grave') { const t = Math.min(30, World.ray(P.x, y, P.z, ...d, 30)), x = P.x + d[0] * t, z = P.z + d[2] * t, hs = []; for (let i = 0; i < 17; i++) { const a = i * 2.4, r = Math.sqrt(i) * 1.6; hs.push([x + Math.cos(a) * r, z + Math.sin(a) * r, rnd(.8, 1.7), rnd(TAU), rnd(.3)]); } G.graves.push({ x, z, r: 7.2, t: 0, hs, pw }); Snd.play('hands', t); burst(x, World.height(x, z), z, 24, [.3, .24, .2], 7, { up: 4, s: .25 }); }
  if (id === 'winter') { Snd.play('frost'); shake(.2); G.rings.push({ x: P.x, z: P.z, y: P.y, r: 1, max: 15, sp: 34, dmg: 0, c: [.5, .9, 1.4], hit: true }); burst(P.x, P.y + 1, P.z, 50, [.6, .9, 1.4], 15, { glow: .8, g: 5 }); for (const e of G.foes) if (pd(e.x, e.z) < 15 + e.r) { e.ice = e.boss ? 1.1 : 4.5; hurt(e, 30 * pw, {}); } }
}

// ---------- player ----------
function hurtP(d, x, z) {
  if (P.inv > 0 || G.mode !== 'play') return; P.hp -= d; P.inv = .4; P.sinceHit = 0; P.hurtT = 1; shake(.3); Snd.play('hurt'); if (x !== undefined) { const l = pd(x, z) || 1; P.vx += (P.x - x) / l * 5; P.vz += (P.z - z) / l * 5; }
  if (P.hp <= 0) { P.hp = 0; Story.died(); } else if (P.hp < 30) Story.bark('low', 14);
}
function updPlayer(dt) {
  const f = (K.KeyW || K.ArrowUp ? 1 : 0) - (K.KeyS || K.ArrowDown ? 1 : 0), s = (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0), l = hyp(f, s) || 1, sy = Math.sin(P.yaw), cy = Math.cos(P.yaw), wx = (-sy * f + cy * s) / l, wz = (-cy * f - sy * s) / l;
  const wet = P.y < -.75 && World.height(P.x, P.z) < -.8, run = K.ShiftLeft || K.ShiftRight; let sp = wet ? 5 : run ? 13 : 7.6; if (P.glide) sp = 17; const ac = P.ground ? 11 : 3.2, k = 1 - Math.exp(-ac * dt);
  if (P.ground || f || s) { P.vx += (wx * sp - P.vx) * k; P.vz += (wz * sp - P.vz) * k; }
  P.moving = lerp(P.moving, P.ground ? hyp(P.vx, P.vz) : 0, .2); P.lean = lerp(P.lean, -s * .012, .12);
  // move, sliding along steep ground and solid things
  const tryMove = (nx, nz) => { const h0 = World.height(P.x, P.z), h1 = World.height(nx, nz), d = hyp(nx - P.x, nz - P.z); if (d > 1e-5 && h1 > P.y - .05 && (h1 - Math.max(h0, P.y - .4)) / d > 1.75 && h1 > .5) return false; P.x = nx; P.z = nz; return true; };
  const n = Math.ceil(hyp(P.vx, P.vz) * dt / .3) || 1; for (let i = 0; i < n; i++) { const dx = P.vx * dt / n, dz = P.vz * dt / n; tryMove(P.x + dx, P.z + dz) || tryMove(P.x + dx, P.z) || tryMove(P.x, P.z + dz); const a = World.colAt(P.x, P.z); if (a) for (const c of a) { const X = P.x - c.x, Z = P.z - c.z, d = hyp(X, Z), r = c.r + .4; if (d < r && P.y < c.h) { const q = (r - d) / (d || 1); P.x += X * q; P.z += Z * q; } } }
  const rr = hyp(P.x, P.z); if (rr > 1215) { P.x *= 1215 / rr; P.z *= 1215 / rr; Story.bark('sea', 20); }
  const h = World.height(P.x, P.z); if (G.jumpQ > 0) { G.jumpQ -= dt; if (P.ground || wet) { P.vy = wet ? 7 : 8.8; P.ground = false; P.jumps = 1; G.jumpQ = 0; Snd.play('jump'); } else if (P.jumps < 2) { P.vy = 8.6; P.jumps = 2; G.jumpQ = 0; Snd.play('flap'); burst(P.x, P.y, P.z, 8, [.6, .5, .7], 3, { g: 2 }); } }
  P.vy -= 21 * dt; const g0 = P.glide; P.glide = !P.ground && !wet && K.Space && P.vy < -1.5 && P.y - h > 1; if (P.glide) { P.vy = Math.max(P.vy, -2.7); if (!g0) Snd.play('flap'); }
  P.y += P.vy * dt; if (wet || (h < -.8 && P.y < -.9)) { if (P.y < -1.05) { P.vy = lerp(P.vy, 2.4, .25); } P.jumps = 0; }
  const was = P.ground; if (P.y <= h || (was && P.vy <= 0 && P.y - h < .55)) { if (!was && P.vy < -7) { Snd.play('land'); shake(clamp(-P.vy / 70)); P.dip = clamp(-P.vy / 60, 0, .35); } P.y = h; P.vy = 0; P.ground = true; P.jumps = 0; } else P.ground = false; P.dip = (P.dip || 0) * Math.exp(-9 * dt);
  const b0 = P.bob; P.bob += P.moving * dt * .82; if (Math.floor(b0 / Math.PI) !== Math.floor(P.bob / Math.PI) && P.moving > 2) Snd.play('step');
  // look, timers, healing
  P.yaw -= G.mx; P.pitch = clamp(P.pitch - G.my, -1.5, 1.5); P.swayX = lerp(P.swayX || 0, clamp(G.mx * .6, -.05, .05), .15); P.swayY = lerp(P.swayY || 0, clamp(G.my * .6, -.05, .05), .15);
  for (const q of ['cd', 'scd', 'inv', 'castT', 'swapT', 'flash']) P[q] = Math.max(0, (P[q] || 0) - dt); P.sinceHit += dt; P.hurtT = Math.max(0, (P.hurtT || 0) - dt * 2); P.kick *= Math.exp(-10 * dt); P.jaw *= Math.exp(-7 * dt); P.warp = (P.warp || 0) * Math.exp(-6 * dt);
  if (P.reload > 0) { P.reload -= dt; if (P.reload <= 0) { P.clip[S.gun] = GUNS[S.gun].clip; Snd.play('dry'); UI.gun(); } } P.mp = Math.min(maxMp(), P.mp + dt * (S.flags.pell === 2 ? 10 : 7)); if (P.sinceHit > 7) P.hp = Math.min(maxHp(), P.hp + dt * 5);
  if (G.fire && S.gun) { fire(); if (S.gun === 'molar') G.fire = G.auto; } if (G.cast) { castSpell(); G.cast = false; }
}
function camera(dt) {
  G.shake = Math.max(0, G.shake - dt * 1.7); const q = G.shake * G.shake * .09, b = clamp(P.moving / 12), y = P.y + P.eyeY + Math.abs(Math.sin(P.bob)) * .075 * b - (P.dip || 0);
  return T(P.x, y, P.z, P.yaw + rnd(-q, q), P.pitch + rnd(-q, q) + P.kick * .013, P.lean + Math.cos(P.bob) * .004 * b + (P.glide ? P.swayX * -2 : 0));
}
function drawHands(C, t) {
  R.layer = 2; const b = clamp(P.moving / 12), bx = Math.cos(P.bob) * .012 * b, by = -Math.abs(Math.sin(P.bob)) * .014 * b, sw = P.swapT / .28, rl = P.reload > 0 ? Math.sin(clamp(1 - P.reload / P.reloadMax) * Math.PI) : 0;
  if (S.gun) {
    const k = P.kick, A = mulA(C, T(.2 + bx - P.swayX, -.18 + by - P.swayY - sw * .25 - rl * .07, -.54 + k * .045, P.swayX * 2 + .035, k * .16 - sw * .8 - rl * .5 + P.swayY * 2, rl * .55)), id = S.gun, talk = Story.talking() ? Math.abs(Math.sin(t * 17)) * .2 : 0; let mz = -.4;
    if (id === 'molar') { R.draw('molar', A); const chew = P.reload > 0 ? Math.abs(Math.sin(P.reload * 14)) * .3 : 0; R.draw('molarJaw', mulA(A, T(0, .002, .03, 0, -.1 - P.jaw * .45 - talk - chew))); }
    if (id === 'hymnal') { mz = -.62; R.draw('hymnal', mulA(A, T(0, -.02, .02, 0, 0, 0, 1 + P.jaw * .04))); }
    if (id === 'nursery') { R.draw('nursery', mulA(A, T(0, 0, 0, 0, 0, 0, 1 + Math.sin(t * 2.4) * .02 + P.jaw * .12, 1 + Math.sin(t * 2.4) * .03 + P.jaw * .1, 1))); [[-.075, .05, .02], [.03, .1, .03], [-.03, .095, .1], [-.085, 0, .09], [.07, .06, -.02]].forEach(([x, y, z], i) => { if (i < P.clip.nursery) { const bl = Math.sin(t * 1.3 + i * 2) > .985 ? .15 : 1; R.draw('eye', mulA(A, T(x, y, z, Math.sin(t * .9 + i) * .6 + 2.9, Math.cos(t * .7 + i * 2) * .4, 0, .027, .027 * bl, .027))); } }); }
    if (id === 'regret') { mz = -.45; R.draw('regret', A); P.spin += G.dt * (2 + (P.clip.regret ? 1 : 0) * 3 + P.jaw * 20); const on = P.clip.regret ? 1 : clamp(1 - P.reload / P.reloadMax); for (let i = 0; i < 3; i++)R.draw('rring', mulA(A, T(0, .02, -.08 - i * .11, 0, 0, P.spin * (i % 2 ? -1 : 1), .7 - i * .07))); R.draw('orb', mulA(A, T(0, .02, -.19, t, t * 2, 0, .035 * on + Math.sin(t * 9) * .003)), .75, .35, 1.4, 1); }
    if (P.flash > 0) { for (let i = 0; i < 4; i++)R.draw('glow', mulA(A, T(rnd(-.02, .02), .035 + rnd(-.02, .02), mz - i * .04, rnd(3), rnd(3), 0, rnd(.03, .075))), ...P.flashC.map(v => Math.min(1.6, v)), 1); }
  }
  if (S.spell) {
    const c = SPELLS[S.spell].col, k = P.castT / .35, H = mulA(C, T(-.24 + bx - P.swayX, -.235 + by - P.swayY + k * .05, -.47 - k * .12, -.25, .25 + k * .5, .3)); R.draw('hand', H); const ok = P.mp >= SPELLS[S.spell].mp; for (let i = 0; i < 6; i++) { const a = t * (2 + i * .2) + i * 1.05, r = .03 + .008 * Math.sin(t * 3 + i); R.draw('glow', mulA(H, T(Math.cos(a) * r, .085 + Math.sin(a * 1.4) * .018, -.06 + Math.sin(a) * r, a, a, 0, ok ? .013 + .005 * Math.sin(t * 8 + i) : .005)), c[0], c[1], c[2], 1); } if (ok) R.draw('orb', mulA(H, T(0, .085, -.06, t * 2, t, 0, .021 + k * .02)), c[0] * 1.1, c[1] * 1.1, c[2] * 1.1, 1);
  } R.layer = 1;
}

// ---------- enemies ----------
const FOES = {
  husk: { hp: 58, r: .5, hh: 1.95, sp: 6.2, dmg: 11 }, capling: { hp: 24, r: .5, hh: 1, sp: 7.6, dmg: 20, nohead: 1 }, hound: { hp: 44, r: .6, hh: 1.2, sp: 10.5, dmg: 9, nohead: 1 },
  moth: { hp: 38, r: .75, hh: 1.1, sp: 7, dmg: 9, fly: 1, nohead: 1 }, wight: { hp: 60, r: .75, hh: 1.9, sp: 5, dmg: 10, fly: 1, nohead: 1 }, stilt: { hp: 210, r: 1.1, hh: 5.4, sp: 5, dmg: 24 },
  choir: { hp: 1500, r: 2.7, hh: 9, sp: 1.8, dmg: 20, boss: 'The Choirmother', nohead: 1 }, king: { hp: 2300, r: 1.4, hh: 7.6, sp: 6.2, dmg: 24, boss: 'Old King Marrow' },
  stag: { hp: 2100, r: 1.5, hh: 4.6, sp: 11, dmg: 24, boss: 'The Pale Stag', nohead: 1 }, moonhand: { hp: 2900, r: 2.6, hh: 2.6, sp: 12, dmg: 22, boss: "The Moon's Left Hand", fly: 1, nohead: 1 }
};
function spawn(type, x, z, o = {}) { const d = FOES[type], e = Object.assign({ type, x, z, y: World.height(x, z), vx: 0, vz: 0, vy: 0, yaw: rnd(TAU), hp: d.hp, max: d.hp, r: d.r, hh: d.hh, sp: d.sp, dmg: d.dmg, fly: d.fly, boss: d.boss, nohead: d.nohead, an: rnd(9), st: 'idle', tm: rnd(1, 3), cd: 1, flash: 0, ice: 0, burn: 0, awake: false, home: [x, z], side: rnd() < .5 ? 1 : -1, seq: 0 }, o); if (d.fly) e.y += 3; G.foes.push(e); return e; }
function hurt(e, d, o = {}) {
  if (e.dead || e.guard) return; if (e.ice > 0 && !e.boss) d *= 1.5; e.hp -= d; e.flash = .09; e.awake = true; G.hitT = .12; if (o.crit) { G.critT = .2; Snd.play('crit'); } else if (d > 3) Snd.play('hit', pd(e.x, e.z)); if (o.burn) e.burn = Math.max(e.burn, o.burn);
  const c = e.type === 'capling' || e.type === 'choir' ? [.85, .25, .45] : e.type === 'king' || e.type === 'hound' ? [.9, .85, .7] : e.type === 'stag' || e.type === 'wight' ? [.7, .9, 1.2] : [.75, .7, .95]; if (d > 3) burst(o.x === undefined ? e.x : o.x, o.y === undefined ? e.y + e.hh * .55 : o.y, o.z === undefined ? e.z : o.z, o.crit ? 9 : 4, c, 4, { s: .11 });
  if (o.k && !e.boss) { const l = hyp(o.kx, o.kz) || 1; e.vx += o.kx / l * o.k; e.vz += o.kz / l * o.k; }
  if (!e.boss) for (const q of G.foes) if (!q.awake && hyp(q.x - e.x, q.z - e.z) < 14) q.awake = true;
  if (e.hp <= 0) kill(e);
}
function kill(e) {
  e.dead = true; S.kills++; Snd.play('die', pd(e.x, e.z)); const m = e.y + e.hh * .5; burst(e.x, m, e.z, e.boss ? 120 : 20, [.72, .68, .9], e.boss ? 14 : 5, { s: e.boss ? .4 : .2, life: 1.2 }); burst(e.x, m, e.z, e.boss ? 80 : 8, [1.1, .85, .5], e.boss ? 10 : 2.5, { glow: 1, g: -3, life: 1.8, s: .13 });
  if (e.type === 'capling') boom(e.x, e.y + .5, e.z, 3.4, 30, [1, .4, .6]); if (e.boss) { shake(1); G.stop = .25; Story.bossDown(e); } else { const n = rnd() < .5 ? 2 : 1; for (let i = 0; i < n; i++)G.orbs.push({ x: e.x, y: m, z: e.z, vx: rnd(-3, 3), vy: 5, vz: rnd(-3, 3), k: rnd() < (P.hp < 50 ? .75 : .45) ? 'hp' : 'mp', t: 0 }); if (S.kills % 9 === 4) Story.bark('kill', 25); }
}
const aimAt = (x, y, z, sp, lead = .6) => { const t = hyp(P.x - x, P.z - z) / sp * lead, X = P.x + P.vx * t - x, Y = P.y + 1.1 - y, Z = P.z + P.vz * t - z, l = hyp(X, Y, Z) || 1; return [X / l * sp, Y / l * sp, Z / l * sp]; };
function foeShot(x, y, z, sp, o = {}) { const v = aimAt(x, y, z, sp, o.lead); if (o.spread) { const a = o.spread, c = Math.cos(a), s = Math.sin(a), vx = v[0]; v[0] = vx * c - v[2] * s; v[2] = vx * s + v[2] * c; } shot(Object.assign({ x, y, z, vx: v[0], vy: v[1], vz: v[2], en: true, dmg: 10, s: .28, c: [1.1, .5, .25], glow: 1, r: .35, light: [1, .4, .2] }, o)); }
function updFoe(e, dt) {
  e.flash = Math.max(0, e.flash - dt); e.an += dt; if (e.burn > 0) { e.burn -= dt; if (rnd() < dt * 14) burst(e.x + rnd(-e.r, e.r), e.y + rnd(e.hh), e.z + rnd(-e.r, e.r), 1, [1.2, .5, .12], 1, { g: -4, glow: 1 }); e.bt = (e.bt || 0) + dt; if (e.bt > .5) { e.bt = 0; hurt(e, 5 * power()); if (e.dead) return; } }
  if (e.held > 0) { e.held -= dt; e.vx = e.vz = 0; if (!e.boss) { physics(e, dt); return; } } if (e.ice > 0) { e.ice -= dt; e.vx *= .8; e.vz *= .8; if (!e.fly || !e.boss) physics(e, dt); return; }
  const dx = P.x - e.x, dz = P.z - e.z, d = hyp(dx, dz) || 1, ux = dx / d, uz = dz / d;
  if (e.boss) { BOSS[e.type](e, dt, d, ux, uz); return; }
  if (!e.awake) { const near = d < (e.scripted || 30) && Math.abs(P.y - e.y) < 22; if (near) { e.awake = true; if (rnd() < .3) Snd.play('hiss', d); } e.tm -= dt; if (e.tm < 0) { e.tm = rnd(2, 5); e.wy = rnd(TAU); e.go = rnd() < .6; } if (e.go) { e.vx = lerp(e.vx, -Math.sin(e.wy) * 1.5, .1); e.vz = lerp(e.vz, -Math.cos(e.wy) * 1.5, .1); e.yaw += angDiff(e.yaw, e.wy) * dt * 3; } else { e.vx *= .9; e.vz *= .9; } physics(e, dt); return; }
  if (Story.safe(P.x, P.z) && d > 6) { e.vx = lerp(e.vx, -ux * 5, .05); e.vz = lerp(e.vz, -uz * 5, .05); e.yaw += angDiff(e.yaw, yawTo(-ux, -uz)) * dt * 5; physics(e, dt); return; }
  const go = (x, z, sp, k = 5) => { e.vx += (x * sp - e.vx) * Math.min(1, k * dt); e.vz += (z * sp - e.vz) * Math.min(1, k * dt); }; e.yaw += angDiff(e.yaw, yawTo(ux, uz)) * Math.min(1, dt * 8); e.cd -= dt; const flat = Math.abs(P.y - e.y) < 3.2;
  if (e.type === 'husk' || e.type === 'hound') {
    const reach = e.type === 'hound' ? 2.6 : 2.1; if (e.st === 'wind') { go(0, 0, 0, 9); e.tm -= dt; if (e.tm < 0) { e.st = 'hit'; e.tm = .4; e.vx = ux * 11; e.vz = uz * 11; e.did = false; } }
    else if (e.st === 'hit') { e.tm -= dt; if (!e.did && d < reach && flat) { e.did = true; hurtP(e.dmg, e.x, e.z); } if (e.tm < 0) { e.st = 'run'; e.cd = rnd(.6, 1.2); } }
    else { const w = e.type === 'hound' ? Math.sin(e.an * 2) * .9 : Math.sin(e.an + e.side) * .35; go(ux - uz * w, uz + ux * w, e.sp * (e.cd > 0 && d < 4 ? .3 : 1)); if (d < reach + 1.2 && e.cd <= 0 && flat) { e.st = 'wind'; e.tm = e.type === 'hound' ? .25 : .38; } }
  } else if (e.type === 'capling') { if (e.st === 'fuse') { go(0, 0, 0, 9); e.tm -= dt; e.flash = Math.sin(e.tm * 40) > 0 ? .05 : 0; if (e.tm < 0) { if (d < 4 && Math.abs(P.y - e.y) < 3.5) hurtP(e.dmg, e.x, e.z); e.hp = 0; kill(e); } } else { go(ux, uz, e.sp); if (d < 2.3) { e.st = 'fuse'; e.tm = .55; Snd.play('hiss', d); } } }
  else if (e.type === 'moth' || e.type === 'wight') {
    const want = 13, r = d > want + 3 ? 1 : d < want - 3 ? -1 : 0; go(ux * r - uz * e.side * .8, uz * r + ux * e.side * .8, e.sp, 2.5); if (rnd() < dt * .3) e.side *= -1; e.ty = Math.max(P.y, World.height(e.x, e.z)) + 3.2 + Math.sin(e.an * 1.7) * 1.1;
    if (e.cd < 0 && d < 45) { e.cd = rnd(1.9, 3.1); if (e.type === 'moth') { Snd.play('shot', d); foeShot(e.x, e.y + .4, e.z, 17); } else { Snd.play('frost', d); for (const a of [-.16, 0, .16]) foeShot(e.x, e.y + .8, e.z, 23, { spread: a, mesh: 'icicle', s: .3, c: [1, 1, 1], glow: 0, dmg: 9, light: [.3, .7, 1.3] }); } }
  } else if (e.type === 'stilt') { if (e.st === 'wind') { go(0, 0, 0, 6); e.tm -= dt; if (e.tm < 0) { wave(e.x + ux * 2, e.z + uz * 2, 9, 15, e.dmg * .7, [1, .35, .3]); if (d < 4.4 && P.y < e.y + 2) hurtP(e.dmg, e.x, e.z); e.st = 'run'; e.cd = 2.2; } } else { go(ux, uz, d < 3 ? 0 : e.sp); if (d < 5 && e.cd < 0) { e.st = 'wind'; e.tm = .8; Snd.play('warn', d); } } }
  for (const q of G.foes) if (q !== e && !q.dead) { const X = e.x - q.x, Z = e.z - q.z, D = hyp(X, Z), m = e.r + q.r + .2; if (D < m && D > .01) { e.vx += X / D * 14 * dt * 3; e.vz += Z / D * 14 * dt * 3; } } physics(e, dt);
}
function physics(e, dt) {
  const nx = e.x + e.vx * dt, nz = e.z + e.vz * dt, h1 = World.height(nx, nz); if (e.fly || (h1 > -.6 && !(Story.inVillage(nx, nz)))) { e.x = nx; e.z = nz; } else { e.vx *= -.5; e.vz *= -.5; }
  if (!e.boss || e.type === 'king') { const a = World.colAt(e.x, e.z); if (a) for (const c of a) { const X = e.x - c.x, Z = e.z - c.z, D = hyp(X, Z), r = c.r + e.r * .7; if (D < r && e.y < c.h) { const q = (r - D) / (D || 1); e.x += X * q; e.z += Z * q; } } }
  const h = World.height(e.x, e.z); if (e.fly) { if (e.ice > 0 && !e.boss) e.y = Math.max(h, e.y - dt * 6); else e.y = lerp(e.y, e.ty || h + 3, Math.min(1, dt * 2)); } else { e.vy -= 22 * dt; e.y += e.vy * dt; if (e.y < h || (e.vy < 0 && e.y - h < .4)) { e.y = h; e.vy = 0; } }
}

// ---------- boss behaviour ----------
const BOSS = {
  begin(e) { if (e.st === 'idle') { e.st = 'think'; e.tm = 1.6; e.awake = true; G.boss = e; Snd.play('roar', 5); shake(.6); UI.title(e.boss, { choir: 'She sings what she eats', king: 'He outlived his own body', stag: 'Winter, with antlers', moonhand: 'It wants its trigger finger back' }[e.type]); Story.bark(e.type, 0); } },
  reset(e) { e.st = 'idle'; e.hp = e.max; e.x = e.home[0]; e.z = e.home[1]; e.y = World.height(e.x, e.z) + (e.fly ? 9 : 0); e.awake = false; e.spin = 0; if (G.boss === e) G.boss = null; for (const f of G.foes) if (f.minion) f.dead = true; },
  face(e, ux, uz, dt, k = 4) { e.yaw += angDiff(e.yaw, yawTo(ux, uz)) * Math.min(1, dt * k); },
  gate(e, d) { if (e.st === 'idle') { if (d < 40) BOSS.begin(e); return true; } if (hyp(P.x - e.home[0], P.z - e.home[1]) > 115) { BOSS.reset(e); return true; } return false; },
  minions(e, type, n) { if (G.foes.filter(f => f.minion && !f.dead).length > 5) return; for (let i = 0; i < n; i++) { const a = rnd(TAU), q = spawn(type, e.x + Math.cos(a) * 9, e.z + Math.sin(a) * 9, { minion: true, awake: true }); burst(q.x, q.y + .5, q.z, 14, [.5, .4, .5], 5, { up: 3 }); } },
  choir(e, dt, d, ux, uz) {
    if (BOSS.gate(e, d)) return; const rage = e.hp < e.max * .5 ? 1.45 : 1; BOSS.face(e, ux, uz, dt, 1.6); e.tm -= dt * rage; e.vx = ux * (d > 10 ? e.sp * rage : 0); e.vz = uz * (d > 10 ? e.sp * rage : 0); physics(e, dt); if (d < 4) hurtP(14, e.x, e.z);
    if (e.tm < 0) {
      e.seq++; const k = d < 11 ? 2 : e.seq % 4, y = e.y + 3.4, C = [1.2, .35, .7]; e.pulse = 1;
      if (k === 0) { Snd.play('hymnal', d * .4); for (let w = 0; w < 3; w++)after(w * .55, () => { if (e.dead) return; Snd.play('shot', d); for (let i = 0; i < 15; i++) { const a = (i + w * .5) / 15 * TAU; shot({ x: e.x, y: e.y + 1.5, z: e.z, vx: Math.cos(a) * 11, vy: 0, vz: Math.sin(a) * 11, en: true, dmg: 13, s: .4, c: C, glow: 1, r: .5, life: 5, hug: 1.1 }); } }); e.tm = 3; }
      if (k === 1) { BOSS.minions(e, 'capling', 3); Snd.play('roar', d); e.tm = 2.4; }
      if (k === 2) { Snd.play('warn', 0); e.squash = .7; after(.7, () => { if (!e.dead) { wave(e.x, e.z, 32, 17, 20, C); if (rage > 1) after(.5, () => wave(e.x, e.z, 32, 17, 20, C)); } }); e.tm = 2.6; }
      if (k === 3) { Snd.play('hymnal', d * .4); for (let i = 0; i < 11; i++)after(i * .13, () => { if (!e.dead) { Snd.play('shot', d); foeShot(e.x + ux * 3, y, e.z + uz * 3, 24, { c: C, dmg: 11, s: .33, spread: rnd(-.09, .09) }); } }); e.tm = 3; }
    }
  },
  king(e, dt, d, ux, uz) {
    if (BOSS.gate(e, d)) return; const rage = e.hp < e.max * .5 ? 1.35 : 1; e.tm -= dt * rage; const go = s => { e.vx = lerp(e.vx, ux * s, .1); e.vz = lerp(e.vz, uz * s, .1); };
    if (e.st === 'think') { BOSS.face(e, ux, uz, dt); go(d > 5 ? e.sp * rage : 0); if (e.tm < 0) { e.seq++; if (d < 8) { e.st = 'wind'; e.tm = .62; Snd.play('warn', 0); } else if (e.seq % 3 === 0) { e.st = 'throw'; e.tm = 1.5; e.n = 0; } else if (rage > 1 && e.seq % 4 === 1) { Snd.play('roar', d); BOSS.minions(e, 'hound', 3); e.tm = 1.4; } else { e.st = 'leapw'; e.tm = .6; Snd.play('warn', 0); } } }
    else if (e.st === 'wind') { go(3); BOSS.face(e, ux, uz, dt, 3); if (e.tm < 0) { e.st = 'swing'; e.tm = .5; Snd.play('land'); Snd.play('hiss', d); e.did = 0; } }
    else if (e.st === 'swing') { go(9); const f = Math.abs(angDiff(e.yaw, yawTo(ux, uz))); if (!e.did && d < 8.3 && f < 1.3 && P.y < e.y + 4) { e.did = 1; hurtP(e.dmg, e.x, e.z); } if (e.tm < 0) { e.st = 'think'; e.tm = rnd(.5, 1); if (rage > 1 && !e.combo) { e.combo = 1; e.st = 'wind'; e.tm = .4; } else e.combo = 0; } }
    else if (e.st === 'throw') { go(0); BOSS.face(e, ux, uz, dt, 8); if (e.tm < 1.1 - e.n * .35 && e.n < 3) { e.n++; Snd.play('shot', d); for (const a of rage > 1 ? [-.13, 0, .13] : [0]) foeShot(e.x + ux * 2, e.y + 5, e.z + uz * 2, 36, { mesh: 'spear', s: 1, c: [1, 1, 1], glow: 0, dmg: 18, spread: a, r: .5, lead: .9 }); } if (e.tm < 0) { e.st = 'think'; e.tm = .8; } }
    else if (e.st === 'leapw') { go(0); BOSS.face(e, ux, uz, dt, 9); if (e.tm < 0) { e.st = 'leap'; e.vy = 15; const t = 1.36; e.jx = (P.x + P.vx * .5 - e.x) / t; e.jz = (P.z + P.vz * .5 - e.z) / t; e.tm = 9; e.y += .5; Snd.play('roar', d); mark(P.x + P.vx * .5, P.z + P.vz * .5, 6, t, () => { }, [1, .4, .2]); } }
    else if (e.st === 'leap') { e.vx = e.jx; e.vz = e.jz; if (e.vy <= 0 && e.y - World.height(e.x, e.z) < .5) { e.vx = e.vz = 0; e.st = 'think'; e.tm = 1.3; wave(e.x, e.z, 26, 18, 18, [1, .5, .2]); if (d < 6) hurtP(26, e.x, e.z); burst(e.x, e.y + .5, e.z, 40, [.9, .65, .45], 11, { s: .35, up: 3 }); } }
    physics(e, dt);
  },
  stag(e, dt, d, ux, uz) {
    if (BOSS.gate(e, d)) return; const rage = e.hp < e.max * .5 ? 1.4 : 1; e.tm -= dt * rage;
    if (e.st === 'think') { const r = d > 22 ? .8 : d < 14 ? -.7 : 0, X = ux * r - uz * e.side, Z = uz * r + ux * e.side, l = hyp(X, Z); e.vx = lerp(e.vx, X / l * e.sp, .06); e.vz = lerp(e.vz, Z / l * e.sp, .06); BOSS.face(e, e.vx, e.vz, dt, 6); if (e.tm < 0) { const k = ++e.seq % 3; if (k === 1) { e.st = 'aim'; e.tm = .75; Snd.play('warn', 0); } else if (k === 2) { Snd.play('roar', d); const n = rage > 1 ? 20 : 13; for (let i = 0; i < n; i++)after(i * .1, () => { const x = P.x + rnd(-7, 7) + P.vx * .5, z = P.z + rnd(-7, 7) + P.vz * .5; mark(x, z, 1.9, .95, () => { Snd.play('frost', pd(x, z)); burst(x, World.height(x, z) + .5, z, 12, [.7, .95, 1.4], 6, { glow: .6 }); if (pd(x, z) < 2.3 && P.y < World.height(x, z) + 3) hurtP(16, x, z); }, [.4, .8, 1.4]); }); e.tm = 2.6; e.side *= -1; } else { Snd.play('frost', d); for (let i = 0; i < 3; i++)after(i * .32, () => { if (!e.dead) for (const a of [-.3, -.15, 0, .15, .3]) foeShot(e.x, e.y + 4, e.z, 25, { mesh: 'icicle', s: .42, c: [1, 1, 1], glow: 0, dmg: 13, spread: a, light: [.3, .7, 1.4] }); }); e.tm = 2; } } }
    else if (e.st === 'aim') { e.vx *= .85; e.vz *= .85; BOSS.face(e, ux, uz, dt, 12); if (rnd() < .5) burst(e.x, e.y + .3, e.z, 1, [.9, .95, 1.1], 5, { up: 3 }); if (e.tm < 0) { e.st = 'dash'; e.tm = 1.15; e.jx = ux; e.jz = uz; e.did = 0; Snd.play('blink'); } }
    else if (e.st === 'dash') { e.vx = e.jx * 33 * Math.sqrt(rage); e.vz = e.jz * 33 * Math.sqrt(rage); e.yaw = yawTo(e.jx, e.jz); burst(e.x, e.y + 1, e.z, 1, [.7, .9, 1.4], 2, { glow: 1, g: 1 }); if (!e.did && d < 3.4 && P.y < e.y + 3.4) { e.did = 1; hurtP(e.dmg, e.x - e.jx * 3, e.z - e.jz * 3); P.vy = 8; P.ground = false; } if (e.tm < 0 || hyp(e.x - e.home[0], e.z - e.home[1]) > 58) { e.n = (e.n || 0) + 1; if (rage > 1 && e.n % 3) { e.st = 'aim'; e.tm = .5; } else { e.st = 'think'; e.tm = 1.3; } } }
    physics(e, dt); const q = hyp(e.x - e.home[0], e.z - e.home[1]); if (q > 60) { e.x = e.home[0] + (e.x - e.home[0]) * 60 / q; e.z = e.home[1] + (e.z - e.home[1]) * 60 / q; }
  },
  moonhand(e, dt, d, ux, uz) {
    if (e.st === 'idle') { if (d < 60 && e.go) BOSS.begin(e); return; } const rage = e.hp < e.max * .33 ? 1.7 : e.hp < e.max * .66 ? 1.3 : 1; e.tm -= dt * rage; const g = World.height(e.x, e.z);
    const to = (x, y, z, k) => { e.x = lerp(e.x, x, Math.min(1, dt * k)); e.y = lerp(e.y, y, Math.min(1, dt * k)); e.z = lerp(e.z, z, Math.min(1, dt * k)); };
    if (e.st === 'think') { const a = e.an * .5; to(P.x + Math.sin(a) * 17, Math.max(g, P.y) + 8 + Math.sin(e.an * 1.4), P.z + Math.cos(a) * 17, 1.6); BOSS.face(e, ux, uz, dt); e.curl = lerp(e.curl || 0, .25, .05); e.pit = lerp(e.pit || 0, 0, .1); if (e.tm < 0) { const k = ++e.seq % 4; if (k === 1 || k === 3) { e.st = 'track'; e.tm = 1.1; Snd.play('warn', 0); } else if (k === 2) { e.st = 'fan'; e.tm = 2.4; e.n = 0; } else { Snd.play('roar', d); BOSS.minions(e, S.stage > 4 && rage > 1.2 ? 'moth' : 'husk', 3); const n = 9; for (let i = 0; i < n; i++)after(.3 + i * .16, () => { const x = P.x + P.vx * .7 + rnd(-5, 5), z = P.z + P.vz * .7 + rnd(-5, 5); mark(x, z, 2.4, 1, () => { boom(x, World.height(x, z) + .4, z, 2.6, 0, [1, .75, .6]); if (pd(x, z) < 2.9 && P.y < World.height(x, z) + 3) hurtP(18, x, z); }, [1.2, .6, .5]); }); e.tm = 2.6; } } }
    else if (e.st === 'track') { to(P.x + P.vx * .15, P.y + 11, P.z + P.vz * .15, 6); e.curl = lerp(e.curl, e.seq % 4 === 3 ? 1.3 : -.1, .1); if (e.tm < 0) { e.st = 'drop'; e.vy = -8; e.tm = 3; mark(e.x, e.z, 4.5, .4, () => { }); } }
    else if (e.st === 'drop') { e.vy -= 130 * dt; e.y += e.vy * dt; if (e.y < g + .7) { e.y = g + .7; e.st = 'rest'; e.tm = 1.7; wave(e.x, e.z, 34, 19, 19, [1, .8, .7]); burst(e.x, g + .5, e.z, 50, [.7, .68, .85], 13, { s: .4, up: 4 }); if (d < 4.6 && P.y < g + 4) hurtP(e.dmg, e.x, e.z); if (rage > 1.5) after(.45, () => { if (!e.dead) wave(e.x, e.z, 34, 19, 19, [1, .4, .3]); }); } }
    else if (e.st === 'rest') { if (e.tm < 0) { e.st = 'think'; e.tm = .9; } }
    else if (e.st === 'fan') { BOSS.face(e, ux, uz, dt, 8); e.pit = lerp(e.pit || 0, 1.2, .1); e.curl = lerp(e.curl, -.1, .1); to(e.x, Math.max(g, P.y) + 6, e.z, 2); if (e.tm < 1.8 - e.n * .4 && e.n < 4) { e.n++; Snd.play('shot', d * .5); for (let i = -2; i < 3; i++)foeShot(e.x + ux * 3 + uz * i * .8, e.y + 1, e.z + uz * 3 - ux * i * .8, 23, { spread: i * .12 + (e.n % 2 ? .06 : 0), c: [1.2, .8, .7], dmg: 12, s: .34, lead: .4 }); } if (e.tm < 0) { e.st = 'think'; e.tm = 1; } }
  }
};

// ---------- drawing enemies ----------
function drawFoe(e, t) {
  let c = [1, 1, 1, 0]; if (e.flash > 0) c = [2.4, 2.2, 2, .75]; else if (e.ice > 0) c = [.55, .95, 1.7, .15]; const D = (m, A) => R.draw(m, A, ...c), sp = hyp(e.vx, e.vz), w = e.ice > 0 ? 0 : e.an;
  if (e.type === 'husk') {
    const g = Math.sin(w * 9) * clamp(sp / 5), A = T(e.x, e.y + .93 + Math.abs(g) * .06, e.z, e.yaw, -(e.awake ? .25 : .08), Math.sin(w * 2) * .08); D('hTorso', A); D('hHead', mulA(A, T(0, .6, -.05, Math.sin(w * 1.7) * .3, Math.sin(w * 2.3) * .12 + .1, Math.sin(w * 1.1) * .25))); const up = e.st === 'wind' ? 2.7 : e.st === 'hit' ? 1 : e.awake ? 1.45 : .15;
    for (const s of [-1, 1]) { D('hLimb', mulA(A, T(s * .3, .52, 0, 0, up + Math.sin(w * 3 + s) * .15 + (e.awake ? 0 : g * s * .4), s * .12))); D('hLimb', mulA(T(e.x, e.y + .95, e.z, e.yaw), T(s * .13, 0, 0, 0, g * s * .75))); } R.light(e.x, e.y + 1.4, e.z, 4, .5, .35, .2);
  } else if (e.type === 'moth') { const A = T(e.x, e.y + .5, e.z, e.yaw, 0, Math.sin(w * 2) * .15); D('mBody', A); const f = Math.sin(w * 22) * .75; D('mWing', mulA(A, T(.15, .15, 0, 0, 0, f))); D('mWing', mulA(A, T(-.15, .15, 0, 0, 0, -f, -1, 1, 1))); R.light(e.x, e.y + .5, e.z, 9, 1.2, .55, .2); }
  else if (e.type === 'wight') { D('wight', T(e.x, e.y + .9, e.z, e.yaw + Math.sin(w) * .3, 0, 0)); R.light(e.x, e.y + 1, e.z, 9, .3, .7, 1.3); }
  else if (e.type === 'stilt') { const l = e.st === 'wind' ? -.3 : 0, A = T(e.x, e.y + 4.3 + Math.sin(w * 5) * .1 * clamp(sp), e.z, e.yaw, l); D('sBody', A); for (let i = 0; i < 4; i++) { const a = i * 1.57 + .78, g = Math.sin(w * 5 + (i % 2) * 3.1) * .35 * clamp(sp / 3); D('sLeg', mulA(A, T(Math.sin(a) * .6, 0, Math.cos(a) * .6, a, -.28 + g * .6 + (e.st === 'wind' && i > 0 && i < 3 ? -1.1 : 0)))); } }
  else if (e.type === 'capling') { const h = Math.abs(Math.sin(w * 8)) * .5 * clamp(sp / 3), s = e.st === 'fuse' ? 1.3 + Math.sin(e.tm * 40) * .15 : 1; D('cap', T(e.x, e.y + h, e.z, e.yaw, 0, Math.sin(w * 8) * .15, s, s * (1 + h * .3), s)); }
  else if (e.type === 'hound') { const g = Math.sin(w * 15) * clamp(sp / 6), A = T(e.x, e.y + .9 + Math.abs(g) * .1, e.z, e.yaw, g * .12 + (e.st === 'wind' ? .25 : 0)); D('dBody', A); for (const x of [-1, 1]) for (const z of [-1, 1]) D('dLeg', mulA(A, T(x * .16, 0, z * .4, 0, g * z * .9))); }
  else if (e.type === 'choir') { e.pulse = Math.max(0, (e.pulse || 0) - G.dt * 1.5); e.squash = Math.max(0, (e.squash || 0) - G.dt); const s = 1 + Math.sin(w * 1.8) * .015 + e.pulse * .06, y = 1 - Math.sin(clamp(e.squash / .7) * Math.PI) * .3; D('choir', T(e.x, e.y - .3, e.z, e.yaw, 0, Math.sin(w * .9) * .03, s, s * y, s)); R.light(e.x, e.y + 5, e.z, 22, 1.3, .4, .8); }
  else if (e.type === 'king') {
    const g = Math.sin(w * 5) * clamp(sp / 5) * (e.st === 'leap' ? 0 : 1), wind = e.st === 'wind' ? 1 : 0, sw = e.st === 'swing', lp = e.st === 'leapw' ? .8 : 0, A = T(e.x, e.y + 3.05 - lp + Math.abs(g) * .15, e.z, e.yaw + (wind ? .7 : sw ? lerp(.9, -1, 1 - e.tm / .5) : 0), -.12 - lp * .3); D('kTorso', A); D('kHead', mulA(A, T(0, 2.7, -.15, Math.sin(w) * .15, .1)));
    const arm = mulA(A, T(1.55, 2.35, 0, 0, wind ? 2.5 : sw ? 1.4 : e.st === 'throw' ? 2.2 : .5 + g * .2, wind ? -.7 : .15)); D('kLimb', arm); D('kSword', mulA(arm, T(0, -2.9, -.2, 0, wind ? .5 : -.35))); D('kLimb', mulA(A, T(-1.55, 2.35, 0, 0, e.st === 'throw' ? 2.8 : .4 - g * .5, -.2))); for (const s of [-1, 1]) D('kLimb', mulA(T(e.x, e.y + 3.05 - lp, e.z, e.yaw), T(s * .45, 0, 0, 0, e.st === 'leap' ? .7 * s : g * s * .6, 0, 1, 1 - lp * .25, 1))); R.light(e.x, e.y + 4, e.z, 16, 1.4, .6, .2);
  } else if (e.type === 'stag') { const g = Math.sin(w * 11) * clamp(sp / 10), A = T(e.x, e.y + 2.6 + Math.abs(g) * .25, e.z, e.yaw, g * .06 + (e.st === 'aim' ? -.12 : 0)); D('gBody', A); D('gHead', mulA(A, T(0, 1.75, -2.6, 0, e.st === 'dash' || e.st === 'aim' ? -.75 : Math.sin(w) * .06, 0, 1.15))); for (const x of [-1, 1]) for (const z of [-1, 1]) D('gLeg', mulA(A, T(x * .5, -.15, z * 1.15, 0, g * z * (x > 0 ? .9 : .7)))); R.light(e.x, e.y + 5, e.z, 20, .4, .9, 1.6); }
  else if (e.type === 'moonhand') {
    const A = T(e.x, e.y + .8, e.z, e.yaw, e.pit || 0, Math.sin(w * .8) * .1), cu = -(e.curl || .2) + Math.sin(w * 2) * .06; D('palm', A); for (let i = 0; i < 4; i++) { let F = mulA(A, T(-1.25 + i * .83, 0, -1.8, (i - 1.5) * -.09, cu + Math.sin(w * 3 + i) * .08, 0, 1, 1, i === 0 || i === 3 ? .85 : 1.05)); D('finger', F); F = mulA(F, T(0, 0, -1.7, 0, cu)); D('finger', F); D('fingertip', mulA(F, T(0, 0, -1.7, 0, cu))); }
    let F = mulA(A, T(1.8, 0, .5, -1, cu * .6)); D('finger', F); D('fingertip', mulA(F, T(0, 0, -1.7, .5, cu * .6))); R.light(e.x, e.y - 1, e.z, 24, 1.2, .7, .6);
  }
  if (e.held > 0 || e.ice > 0) R.light(e.x, e.y + 1, e.z, 6, .2, .6, .8);
}

// ---------- everything that moves ----------
function updShots(dt, t) {
  for (const s of G.shots) {
    s.t += dt; s.life -= dt; if (s.home) { let b = null, bd = 40; for (const e of G.foes) if (!e.dead && e.st !== 'idle' || !e.boss && !e.dead) { const d = hyp(e.x - s.x, e.y + e.hh * .5 - s.y, e.z - s.z); if (d < bd) { bd = d; b = e; } } if (b) { const v = hyp(s.vx, s.vy, s.vz), k = Math.min(1, s.home * dt); s.vx = lerp(s.vx, (b.x - s.x) / bd * 32, k); s.vy = lerp(s.vy, (b.y + b.hh * .5 - s.y) / bd * 32, k); s.vz = lerp(s.vz, (b.z - s.z) / bd * 32, k); } else s.vy -= 9 * dt; }
    s.vy -= s.g * dt; const n = Math.ceil(hyp(s.vx, s.vy, s.vz) * dt / .5) || 1; for (let i = 0; i < n && !s.gone; i++) {
      s.x += s.vx * dt / n; s.y += s.vy * dt / n; s.z += s.vz * dt / n; const h = World.height(s.x, s.z); if (s.hug) s.y = h + s.hug;
      if (s.en) { if (hyp(s.x - P.x, s.z - P.z) < s.r + .42 && s.y > P.y - .2 && s.y < P.y + 1.9) { hurtP(s.dmg, s.x - s.vx, s.z - s.vz); s.gone = 1; } } else for (const e of G.foes) if (!e.dead && hyp(s.x - e.x, s.z - e.z) < s.r + e.r && s.y > e.y - s.r && s.y < e.y + e.hh + s.r) { s.gone = 1; hurt(e, s.dmg, { kx: s.vx, kz: s.vz, k: 5, burn: s.burn, x: s.x, y: s.y, z: s.z }); break; }
      if (!s.gone && (s.y < h || (!s.hug && World.blockedAt(s.x, s.y, s.z)))) { if (s.bounce > 0) { s.bounce--; s.y = Math.max(s.y, h + .1); s.vy = Math.abs(s.vy) * .7 + 3; } else s.gone = 1; }
    }
    if (s.life <= 0) s.gone = 1; if (s.gone) { if (s.boom) boom(s.x, s.y, s.z, s.boom, s.bdmg, s.c, { burn: s.burn }); else if (s.hole) { G.holes.push({ x: s.x, y: Math.max(s.y, World.height(s.x, s.z) + 2), z: s.z, t: 0, pw: power() }); Snd.play('regret', pd(s.x, s.z)); } else burst(s.x, s.y, s.z, 7, s.mesh === 'eye' ? [.9, .3, .4] : s.c, 4, { glow: s.mesh === 'eye' ? 0 : s.glow, s: .1 }); }
    if (s.trail && rnd() < .8) burst(s.x, s.y, s.z, 1, s.trail, 1, { glow: 1, g: -2, s: .2, life: .4 }); if (s.light) R.light(s.x, s.y, s.z, 9, ...s.light); R.draw(s.mesh, aim(s.x, s.y, s.z, s.vx, s.vy, s.vz, s.t * 7, s.s * (s.glow ? 1 + Math.sin(s.t * 20) * .12 : 1)), ...s.c, s.glow);
  } G.shots = G.shots.filter(s => !s.gone);
  for (const r of G.trace) { r.t += dt; const [a, b] = [r.a, r.b], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = hyp(dx, dy, dz), w = .035 * (1 - r.t / .09); if (r.t < .09 && l > .5) { const f = r.t / .09 * .6; R.draw('beam', aim(a[0] + dx * f, a[1] + dy * f, a[2] + dz * f, dx, dy, dz, 0, w, w, l * (1 - f)), ...r.c, 1); } } G.trace = G.trace.filter(r => r.t < .09);
  for (const r of G.rings) { r.r += r.sp * dt; const n = Math.min(64, 14 + r.r * 2 | 0), k = 1 - r.r / r.max; for (let i = 0; i < n; i++) { const a = i / n * TAU + r.r * .1, x = r.x + Math.cos(a) * r.r, z = r.z + Math.sin(a) * r.r, h = World.height(x, z); R.draw('glow', T(x, h + .3, z, -a, 0, 0, .5, .5 + k * 1.1, TAU * r.r / n * .8), ...r.c, 1); } if (!r.hit && Math.abs(pd(r.x, r.z) - r.r) < 1 && P.y - World.height(P.x, P.z) < .75 && Math.abs(P.y - r.y) < 7) { r.hit = true; hurtP(r.dmg, r.x, r.z); } } G.rings = G.rings.filter(r => r.r < r.max);
  for (const m of G.marks) { m.t -= dt; const k = 1 - m.t / m.t0, h = World.height(m.x, m.z); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU + t; R.draw('glow', T(m.x + Math.cos(a) * m.r * (1.5 - k * .5), World.height(m.x + Math.cos(a) * m.r, m.z + Math.sin(a) * m.r) + .12, m.z + Math.sin(a) * m.r * (1.5 - k * .5), -a, 0, 0, .16, .1, m.r * .35), ...m.c, 1); } R.draw('beam', T(m.x, h + 26 * (1 - k), m.z, 0, Math.PI / 2, 0, .12 + k * .25, .12 + k * .25, 5), ...m.c, 1); if (m.t <= 0) m.f(); } G.marks = G.marks.filter(m => m.t > 0);
  for (const h of G.holes) { h.t += dt; const L = 2.7, s = Math.sin(clamp(h.t / L) * Math.PI) ** .4 * 1.7; R.draw('ball', T(h.x, h.y, h.z, t, t, 0, s), 0, 0, 0, 0); for (let i = 0; i < 26; i++) { const a = t * 7 + i * .242, r = s * (1.35 + (i % 4) * .28 + Math.sin(t * 3 + i) * .1); R.draw('glow', T(h.x + Math.cos(a) * r, h.y + Math.sin(a + i) * .16 + Math.cos(a) * r * .35, h.z + Math.sin(a) * r, a, a, 0, .17), 1, .5 + (i % 3) * .2, 1.4, 1); } R.light(h.x, h.y, h.z, 26, 1.3, .5, 2); for (const e of G.foes) { if (e.dead) continue; const X = h.x - e.x, Z = h.z - e.z, d = hyp(X, Z); if (d < 20) { const f = e.boss ? 3 : 26; e.vx += X / (d + 1) * f * dt * 3; e.vz += Z / (d + 1) * f * dt * 3; e.awake = true; if (d < 5 + e.r) { h.tick = (h.tick || 0); if (Math.floor(h.t * 5) !== Math.floor((h.t - dt) * 5)) hurt(e, 13 * h.pw); } if (!e.boss && d < 8) { e.held = .1; e.x += X * dt * 2.4; e.z += Z * dt * 2.4; e.y = lerp(e.y, h.y - .8, dt * 3); e.vy = 0; } } } P.warp = Math.max(P.warp || 0, clamp(1 - pd(h.x, h.z) / 30) * -.35); if (h.t >= L) { boom(h.x, h.y, h.z, 11, 180 * h.pw, [1, .5, 1.6]); shake(.9); } } G.holes = G.holes.filter(h => h.t < 2.7);
  for (const g of G.graves) { g.t += dt; const L = 4.2; for (const h of g.hs) { const k = clamp((g.t - h[4]) * 4) * clamp((L - g.t) * 3); if (k > 0) R.draw('ghand', T(h[0], World.height(h[0], h[1]) - (1 - k) * 2.4, h[1], h[3] + Math.sin(t * 2 + h[3]) * .4, Math.sin(t * 5 + h[3]) * .25, Math.cos(t * 4 + h[3]) * .2, h[2])); } R.light(g.x, World.height(g.x, g.z) + 2, g.z, 16, .3, 1.2, .5); const tick = Math.floor(g.t * 3) !== Math.floor((g.t - dt) * 3); for (const e of G.foes) if (!e.dead && hyp(e.x - g.x, e.z - g.z) < g.r + e.r && e.y - World.height(e.x, e.z) < 7) { if (!e.boss) e.held = .3; else { e.vx *= .8; e.vz *= .8; } if (e.fly && !e.boss) e.y = lerp(e.y, World.height(e.x, e.z), dt * 4); if (tick) hurt(e, (e.boss ? 11 : 9) * g.pw); } } G.graves = G.graves.filter(g => g.t < 4.2);
  for (const o of G.orbs) { o.t += dt; const X = P.x - o.x, Y = P.y + 1 - o.y, Z = P.z - o.z, d = hyp(X, Y, Z); if (o.t > .5 && d < 9) { const k = 22 / (d + .5) * dt; o.x += X * k; o.y += Y * k; o.z += Z * k; } else { o.vy -= 14 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; const h = World.height(o.x, o.z) + .35; if (o.y < h) { o.y = h; o.vy = 0; o.vx *= .8; o.vz *= .8; } } if (d < 1.1) { o.gone = 1; Snd.play('orb'); if (o.k === 'hp') P.hp = Math.min(maxHp(), P.hp + 14); else P.mp = Math.min(maxMp(), P.mp + 25); } const c = o.k === 'hp' ? [1.2, .3, .35] : [.35, .6, 1.4]; R.draw('orb', T(o.x, o.y + Math.sin(t * 4 + o.x) * .08, o.z, t * 3, t, 0, .15), ...c, 1); if (o.t > 40) o.gone = 1; } G.orbs = G.orbs.filter(o => !o.gone);
  for (const l of G.lightsT) { l.t += dt; const k = 1 - l.t / l.l; if (k > 0) R.light(l.x, l.y, l.z, l.r, l.c[0] * 2 * k, l.c[1] * 2 * k, l.c[2] * 2 * k); } G.lightsT = G.lightsT.filter(l => l.t < l.l); G.fight = 0;
}
World.blockedAt = function (x, y, z) { const a = this.colAt(x, z); if (a) for (const c of a) if (y < c.h && (x - c.x) ** 2 + (z - c.z) ** 2 < c.r * c.r) return true; return false; };
function director(dt) {                                       // keeps the island populated
  for (const e of G.foes) if (!e.boss && !e.dead && pd(e.x, e.z) > 150) e.dead = true; G.foes = G.foes.filter(e => !e.dead);
  if (S.ending || S.stage < 2) return; G.spawnT -= dt; if (G.spawnT > 0) return; G.spawnT = rnd(1.6, 3.4); const night = G.E.night, cap = G.boss ? 0 : 5 + night * 5; if (G.foes.filter(e => !e.boss).length >= cap) return;
  const a = rnd(TAU), d = rnd(48, 82), x = P.x + Math.cos(a) * d, z = P.z + Math.sin(a) * d; if (Story.safe(x, z, 35) || World.height(x, z) < 1 || World.normal(x, z)[1] < .75 || hyp(x, z) > 1080) return; for (const b of G.foes) if (b.boss && hyp(b.x - x, b.z - z) < 85) return;
  const B = World.biome(x, z), r = rnd(); const t = B[0] > .5 ? (r < .5 ? 'capling' : r < .8 ? 'husk' : 'moth') : B[1] > .5 ? (r < .6 ? 'hound' : r < .85 ? 'husk' : 'stilt') : B[2] > .45 ? (r < .5 ? 'wight' : r < .8 ? 'husk' : 'hound') : B[3] > .4 ? (r < .4 ? 'husk' : r < .7 ? 'moth' : 'stilt') : r < .62 ? 'husk' : r < .9 ? 'moth' : 'stilt';
  const n = t === 'stilt' ? 1 : 1 + (rnd(3) | 0); for (let i = 0; i < n; i++) { const X = x + rnd(-6, 6), Z = z + rnd(-6, 6); if (!World.blocked(X, Z, 1) && World.height(X, Z) > .5) spawn(t, X, Z); }
}
function updWorld(dt, t) {
  for (const l of G.later) l.t -= dt; const due = G.later.filter(l => l.t <= 0); G.later = G.later.filter(l => l.t > 0); for (const l of due) l.f();
  for (const e of G.foes) if (!e.dead) updFoe(e, dt); updShots(dt, t); for (const e of G.foes) if (!e.dead && pd(e.x, e.z) < 260) drawFoe(e, t); director(dt); G.hitT = Math.max(0, G.hitT - dt); G.critT = Math.max(0, G.critT - dt);
  const near = G.foes.some(e => e.awake && !e.dead && !e.boss && pd(e.x, e.z) < 32); Snd.fight = G.boss ? 2 : near ? 1 : 0; updParts(dt);
}
