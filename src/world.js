'use strict';
// ---------- the island: shape, colours, plants, buildings, landmarks ----------
const GUN = [0, -70];                                        // foot of the Long Gun
const SITES = {                                              // flattened places: x, z, radius, height
  grave: { x: -150, z: 905, r: 30, h: 17 }, village: { x: 30, z: 700, r: 74, h: 11 }, sill: { x: -240, z: 640, r: 22, h: 9 },
  rot: { x: -760, z: 30, r: 46, h: 6 }, hymnal: { x: -590, z: 130, r: 13, h: 8 }, ribs: { x: 790, z: 60, r: 50, h: 14 }, nursery: { x: 610, z: 160, r: 13, h: 12 },
  frost: { x: 0, z: -850, r: 48, h: 122 }, crater: { x: 0, z: -20, r: 112, h: 5 }, wreck: { x: 330, z: 1010, r: 26, h: 2.2 },
  circle: { x: -400, z: 390, r: 24, h: 16 }, tower: { x: 400, z: 430, r: 20, h: 28 }, sword: { x: -440, z: -430, r: 20, h: 18 }, skull: { x: 450, z: -400, r: 28, h: 13 },
  gallows: { x: 190, z: 560, r: 14, h: 16 }, throne: { x: 860, z: -330, r: 18, h: 20 }, frostbell: { x: 60, z: -620, r: 15, h: 64 }
};
const BELLS = [
  { id: 'village', name: "Lantern's End", x: 52, z: 674 }, { id: 'cross', name: 'The Crossroads', x: 10, z: 338 }, { id: 'rot', name: 'Edge of the Rotwood', x: -520, z: 186 },
  { id: 'ribs', name: 'Edge of the Ribs', x: 540, z: 214 }, { id: 'frost', name: "Widow's Stair", x: 60, z: -622 }, { id: 'gun', name: 'Crater Rim', x: 16, z: 178 }];
const PATHS = [
  [[-150, 905, 17], [-90, 830, 14], [0, 770, 11], [30, 700, 11], [40, 600, 13], [20, 470, 14], [0, 330, 12], [0, 190, 27], [0, 80, 5]],
  [[30, 700, 11], [-110, 680, 10], [-240, 640, 9]],
  [[0, 330, 12], [-200, 300, 14], [-370, 240, 12], [-520, 180, 9], [-590, 130, 8], [-690, 70, 6], [-760, 30, 6]],
  [[0, 330, 12], [180, 330, 15], [360, 270, 13], [540, 210, 13], [610, 160, 12], [710, 100, 15], [790, 60, 14]],
  [[0, -110, 5], [30, -215, 27], [90, -330, 32], [90, -480, 46], [60, -620, 64], [-20, -720, 92], [0, -850, 122]]];

const World = {
  S: 2560, N: 640, C: 4, CS: 64, grassR: 88, cells: [], col: new Map(), lights: [], grass: new Map(), splinters: [],
  biome(x, z) {
    const w = (fbm(x / 170 + 5, z / 170, 3) - .5) * 260, f = (cx, cz, r) => smooth(r, r * .62, hyp(x - cx, z - cz) + w);
    return [f(-760, 40, 430), f(790, 50, 430), f(0, -830, 470), smooth(225, 150, hyp(x, z + 20) + w * .12)];
  },
  pathAt(x, z) {
    const X = x + (noise(x / 38, z / 38) - .5) * 20, Z = z + (noise(x / 38 + 50, z / 38) - .5) * 20; let bd = 1e9, bh = 0;
    for (const s of this.segs) { const t = clamp(((X - s[0]) * s[6] + (Z - s[1]) * s[7]) / s[8]), dx = X - s[0] - s[6] * t, dz = Z - s[1] - s[7] * t, d = dx * dx + dz * dz; if (d < bd) { bd = d; bh = lerp(s[2], s[5], t); } }
    return [Math.sqrt(bd), bh];
  },
  raw(x, z) {
    const d = hyp(x, z), B = this.biome(x, z), isl = smooth(1235, 960, d + (fbm(x / 210, z / 210, 3) - .5) * 330);
    let m = (fbm(x / 270, z / 270, 5) - .5) * 74 + 11 + (fbm(x / 60, z / 60, 3) - .5) * 9;
    m = m < 3 ? 3 - (3 - m) * .7 : m;
    const rot = 5 + (fbm(x / 70, z / 70, 4) - .47) * 34 + smooth(.6, .8, noise(x / 90, z / 90)) * 16;
    const dune = 12 + (1 - Math.abs(Math.sin(x / 47 + z / 90 + fbm(x / 120, z / 120, 3) * 7))) * 17 + (fbm(x / 200, z / 200, 3) - .5) * 26;
    const fr = 22 + smooth(480, 0, hyp(x, z + 850)) * 92 + ridge(x / 210, z / 210, 5) * 150 * smooth(500, 200, hyp(x, z + 850)) - 26;
    m = lerp(m, rot, B[0]); m = lerp(m, dune, B[1]); m = lerp(m, fr, B[2]);
    const cd = hyp(x, z + 20); m = lerp(m, 5 + (fbm(x / 30, z / 30, 3) - .5) * 5, smooth(180, 130, cd)); m += Math.exp(-(((cd - 186) / 32) ** 2)) * (27 + (noise(x / 25, z / 25) - .5) * 24);
    m = lerp(-24, m, isl);
    const [pd, ph] = this.pathAt(x, z); m = lerp(m, ph + (noise(x / 9, z / 9) - .5) * .5, smooth(30, 5, pd) * smooth(-10, 0, m + 12));
    for (const k in SITES) { const s = SITES[k], q = hyp(x - s.x, z - s.z); if (q < s.r * 1.75) m = lerp(m, s.h, smooth(s.r * 1.75, s.r * .95, q)); }
    this._p = pd; return m;
  },
  h(ix, iz) { const n = this.N + 1; return this.H[clamp(iz, 0, n - 1) * n + clamp(ix, 0, n - 1)]; },
  height(x, z) {
    const u = (x + this.S / 2) / this.C, v = (z + this.S / 2) / this.C, i = Math.floor(u), j = Math.floor(v), fx = u - i, fz = v - j;
    const a = this.h(i, j), b = this.h(i + 1, j), c = this.h(i, j + 1), d = this.h(i + 1, j + 1);
    return fx + fz < 1 ? a + (b - a) * fx + (c - a) * fz : d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
  },
  normal(x, z) { const e = 1.5, a = this.height(x - e, z) - this.height(x + e, z), b = this.height(x, z - e) - this.height(x, z + e), l = hyp(a, 2 * e, b); return [a / l, 2 * e / l, b / l]; },
  pathW(x, z) { const n = this.N + 1, i = clamp(Math.round((x + this.S / 2) / this.C), 0, n - 1), j = clamp(Math.round((z + this.S / 2) / this.C), 0, n - 1); return this.PD[j * n + i]; },
  color(x, z, h, ny) {
    const B = this.biome(x, z), n = noise(x / 34, z / 34), n2 = noise(x / 11 + 9, z / 11), n3 = noise(x / 80, z / 80 + 40);
    let c = mix3([.27, .56, .33], [.5, .68, .3], n); c = mix3(c, [.8, .69, .3], smooth(.55, .8, n3) * .8); c = mix3(c, [.58, .4, .66], smooth(.7, .85, n2) * smooth(.4, .6, 1 - n3) * .75);
    let rock = [.47, .43, .48];
    if (B[0] > 0) c = mix3(c, mix3([.34, .19, .42], [.13, .4, .41], smooth(.35, .7, n)), B[0]);
    if (B[1] > 0) { c = mix3(c, mix3([.86, .5, .32], [.97, .74, .5], n * .6 + n2 * .4), B[1]); rock = mix3(rock, [.66, .36, .3], B[1]); }
    if (B[2] > 0) { c = mix3(c, mix3([.8, .84, .97], [.96, .95, 1], n2), smooth(.15, .5, B[2])); rock = mix3(rock, [.37, .35, .5], B[2]); }
    if (B[3] > 0) c = mix3(c, mix3([.27, .26, .38], [.55, .55, .68], smooth(.5, .8, n2)), B[3]);
    c = mix3(c, rock, smooth(.84, .72, ny + (n2 - .5) * .08) * (1 - B[1] * .5));
    if (h < 2.6) c = mix3(c, mix3([.92, .82, .6], [.36, .24, .4], B[0]), smooth(2.8, 1.2, h + n2));
    const p = this.pathW(x, z) + (n2 - .5) * 3; c = mix3(c, mix3([.74, .6, .45], [.6, .6, .72], Math.max(B[2], B[3])), smooth(5.2, 3.2, p) * .85);
    const v = SITES.village, q = hyp(x - v.x, z - v.z); if (q < 34) c = mix3(c, [.62, .52, .44], smooth(34, 22, q + n2 * 8) * .8);
    return c;
  },
  async build(progress) {
    this.segs = []; for (const p of PATHS) for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1], dx = b[0] - a[0], dz = b[1] - a[1]; this.segs.push([...a, ...b, dx, dz, dx * dx + dz * dz]); }
    const n = this.N + 1; this.H = new Float32Array(n * n); this.PD = new Float32Array(n * n);
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) { this.H[j * n + i] = this.raw(i * this.C - this.S / 2, j * this.C - this.S / 2); this.PD[j * n + i] = this._p; }
      if (j % 24 === 0) await progress(j / n * .7);
    }
    const t8 = new Uint8Array(n * n); for (let i = 0; i < n * n; i++)t8[i] = clamp(1 + this.H[i] / 14) * 255;
    this.hTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.hTex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, n, n, 0, gl.RED, gl.UNSIGNED_BYTE, t8);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    this.nc = this.S / this.CS; this.chunks = [];
    for (let j = 0; j < this.nc; j++)for (let i = 0; i < this.nc; i++) {
      let lo = 1e9, hi = -1e9; for (let b = 0; b <= 16; b++)for (let a = 0; a <= 16; a++) { const h = this.h(i * 16 + a, j * 16 + b); lo = Math.min(lo, h); hi = Math.max(hi, h); }
      if (hi > -9) this.chunks.push({ i, j, x: (i + .5) * this.CS - this.S / 2, z: (j + .5) * this.CS - this.S / 2, y: (lo + hi) / 2, r: hyp(46, (hi - lo) / 2 + 8), lod: [] });
    }
    await progress(.74); this.place(); await progress(.9);
  },
  chunkMesh(c, l) {
    if (c.lod[l]) return c.lod[l];
    const st = 1 << l, m = 16 / st, bw = [], hs = this.S / 2, buf = new ArrayBuffer((m * m * 6 + m * 24) * 20), f = new Float32Array(buf), i8 = new Int8Array(buf), u8 = new Uint8Array(buf); let k = 0;
    const V = (i, j) => { const a = c.i * 16 + i * st, b = c.j * 16 + j * st; return [a * this.C - hs, this.h(a, b), b * this.C - hs]; };
    const put = (p, nx, ny, nz, cr) => { f[k * 5] = p[0]; f[k * 5 + 1] = p[1]; f[k * 5 + 2] = p[2]; const o = k * 20 + 12; i8[o] = nx * 127; i8[o + 1] = ny * 127; i8[o + 2] = nz * 127; u8[o + 4] = cr[0] * 255; u8[o + 5] = cr[1] * 255; u8[o + 6] = cr[2] * 255; k++; };
    const tri = (a, b, d) => {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const L = hyp(nx, ny, nz); nx /= L; ny /= L; nz /= L;
      const mx = (a[0] + b[0] + d[0]) / 3, mz = (a[2] + b[2] + d[2]) / 3, s = .95 + hash2(mx * 3 | 0, mz * 3 | 0) * .1, cr = this.color(mx, mz, (a[1] + b[1] + d[1]) / 3, ny).map(v => clamp(v * s)); put(a, nx, ny, nz, cr); put(b, nx, ny, nz, cr); put(d, nx, ny, nz, cr); return cr;
    };
    const G = []; for (let j = 0; j <= m; j++)for (let i = 0; i <= m; i++)G.push(V(i, j)); const g = (i, j) => G[j * (m + 1) + i];
    const skirt = (a, b, cr) => { const d = 3 * st, a2 = [a[0], a[1] - d, a[2]], b2 = [b[0], b[1] - d, b[2]]; for (const p of [a, a2, b, b, a2, b2]) put(p, 0, 1, 0, cr); };
    for (let j = 0; j < m; j++)for (let i = 0; i < m; i++) {
      const c1 = tri(g(i, j), g(i, j + 1), g(i + 1, j)), c2 = tri(g(i + 1, j), g(i, j + 1), g(i + 1, j + 1));
      if (i === 0) skirt(g(0, j), g(0, j + 1), c1); if (j === 0) skirt(g(i + 1, 0), g(i, 0), c1); if (i === m - 1) skirt(g(m, j + 1), g(m, j), c2); if (j === m - 1) skirt(g(i, m), g(i + 1, m), c2);
    }
    return c.lod[l] = R.static(buf.slice(0, k * 20), k);
  },
  drawTerrain(cam, P, maxd) {
    let budget = this.warm ? 1e9 : 6;
    for (const c of this.chunks) {
      const d = hyp(c.x - cam[0], c.z - cam[2]); if (d > maxd || !R.vis(P, c.x, c.y, c.z, c.r)) continue;
      const v = R.opt.view; let l = d < 230 * v ? 0 : d < 520 * v ? 1 : d < 950 * v ? 2 : 3;
      if (!c.lod[l]) { if (budget > 0) budget--; else { const q = c.lod.findIndex(x => x); if (q >= 0) l = q; else continue; } }
      const m = this.chunkMesh(c, l); gl.bindVertexArray(m.vao); this.fixAttr(); gl.drawArrays(gl.TRIANGLES, 0, m.n); R.stats.calls++; R.stats.tris += m.n / 3;
    }
  },
  fixAttr() { R.identity(); },
  gather(cam, P, maxd) {
    for (const c of this.cells) {
      const d = Math.max(0, hyp(c.x - cam[0], c.z - cam[2]) - 80); if (d > maxd || !R.vis(P, c.x, c.y, c.z, c.r)) continue;
      for (const k in c.t) if (d < R.meshes[k].far * R.opt.view) R.drawMany(k, c.t[k]);
    }
  },
  grassChunk(i, j) {
    const x0 = i * 64 - this.S / 2, z0 = j * 64 - this.S / 2, r = RNG(i * 7919 + j * 104729), A = { grass: [], bloom: [] };
    for (let k = 0; k < 1500; k++) {
      const x = x0 + r() * 64, z = z0 + r() * 64, h = this.height(x, z), a = r(), b = r(), e = r(); if (h < 1.6 || this.pathW(x, z) < 4 + a * 2) continue;
      const ny = this.normal(x, z)[1]; if (ny < .8) continue; const B = this.biome(x, z); if (B[2] > .22 || B[3] > .3 || B[1] * 1.25 > b || (B[0] > .5 && a < .4)) continue;
      if (hyp(x - 30, z - 700) < 26 + a * 6) continue;
      const c = this.color(x, z, h, 1), s = .65 + e * .75, t = T(x, h - .05, z, a * TAU, 0, 0, s, s * (.8 + b * .6), s), g = 1.15 + b * .35;
      A.grass.push(...t, c[0] * g, c[1] * g, c[2] * g, 0);
      if (r() < .06 + smooth(.55, .8, noise(x / 23, z / 23)) * .3) { const w = B[0] > .5 ? [.3, 1.2, 1.1] : pick2(r, [[1, .5, .7], [1, .95, .8], [.75, .55, 1.1], [1.1, .75, .25]]); A.bloom.push(...T(x + .3, h, z, b * TAU, 0, 0, .7 + e * .6), ...w, B[0] > .5 ? .55 : 0); }
    }
    const o = { sets: [], x: x0 + 32, z: z0 + 32, y: this.height(x0 + 32, z0 + 32) }; for (const k in A) if (A[k].length) o.sets.push(R.instSet(k, new Float32Array(A[k]))); return o;
  },
  drawGrass(cam, P) {
    const ci = Math.floor((cam[0] + this.S / 2) / 64), cj = Math.floor((cam[2] + this.S / 2) / 64), q = Math.ceil(this.grassR / 64); let made = 0;
    for (let j = cj - q; j <= cj + q; j++)for (let i = ci - q; i <= ci + q; i++) {
      if (i < 0 || j < 0 || i >= this.nc || j >= this.nc) continue; const cx = i * 64 + 32 - this.S / 2, cz = j * 64 + 32 - this.S / 2;
      if (hyp(Math.max(0, Math.abs(cx - cam[0]) - 32), Math.max(0, Math.abs(cz - cam[2]) - 32)) > this.grassR) continue;
      const k = j * 100 + i; let g = this.grass.get(k); if (!g) { if (made++ && !this.warm) continue; g = this.grassChunk(i, j); this.grass.set(k, g); }
      if (!R.vis(P, g.x, g.y, g.z, 60)) continue;
      for (const s of g.sets) { gl.bindVertexArray(s.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, s.n, s.c); R.stats.calls++; R.stats.tris += s.n / 3 * s.c; }
    }
    if (this.grass.size > 40) for (const [k, g] of this.grass) if (hyp(g.x - cam[0], g.z - cam[2]) > 260) { g.sets.forEach(s => s.free()); this.grass.delete(k); }
  },
  // --- objects ---
  addCol(x, z, r, h) { const o = { x, z, r, h }; for (let i = Math.floor((x - r) / 8); i <= Math.floor((x + r) / 8); i++)for (let j = Math.floor((z - r) / 8); j <= Math.floor((z + r) / 8); j++) { const k = (i + 512) * 2048 + j + 512; let a = this.col.get(k); if (!a) this.col.set(k, a = []); a.push(o); } return o; },
  colAt(x, z) { return this.col.get((Math.floor(x / 8) + 512) * 2048 + Math.floor(z / 8) + 512); },
  put(m, x, z, o = {}) {
    const s = o.s || 1, y = o.y !== undefined ? o.y : this.height(x, z) + (o.dy || 0), A = o.A || T(x, y, z, o.ry || 0, o.rx || 0, o.rz || 0, s, s * (o.sy || 1), s), t = o.t || [1, 1, 1];
    const n = this.S / 128, i = clamp(Math.floor((x + this.S / 2) / 128), 0, n - 1), j = clamp(Math.floor((z + this.S / 2) / 128), 0, n - 1), c = this.tmp[j * n + i] || (this.tmp[j * n + i] = { x: i * 128 + 64 - this.S / 2, z: j * 128 + 64 - this.S / 2, lo: 1e9, hi: -1e9, t: {} });
    (c.t[m] || (c.t[m] = [])).push(...A, t[0], t[1], t[2], o.e || 0); c.lo = Math.min(c.lo, y); c.hi = Math.max(c.hi, y + (o.big || 24));
    if (o.r) this.addCol(x, z, o.r * s, y + (o.ch || 5) * s); return y;
  },
  lamp(x, y, z, rad, r, g, b) { this.lights.push([x, y, z, rad, r, g, b, Math.random() * 9]); },
  nearLights(x, z, t) { for (const l of this.lights) if (Math.abs(l[0] - x) < 110 && Math.abs(l[2] - z) < 110) { const f = .9 + .1 * Math.sin(t * 7 + l[7]) * Math.sin(t * 3.1 + l[7] * 2); R.light(l[0], l[1], l[2], l[3], l[4] * f, l[5] * f, l[6] * f); } },
  free(x, z, pad = 0) { for (const k in SITES) { const s = SITES[k]; if (k !== 'crater' && hyp(x - s.x, z - s.z) < s.r * .95 + pad) return false; } for (const b of BELLS) if (hyp(x - b.x, z - b.z) < 9 + pad) return false; return this.pathW(x, z) > 5.5 + pad; },
  place() {
    this.tmp = []; const r = RNG(4242), S = SITES, P = (m, x, z, o) => this.put(m, x, z, o);
    // wild growth on a jittered grid
    for (let gz = -1240; gz < 1240; gz += 9)for (let gx = -1240; gx < 1240; gx += 9) {
      const x = gx + r() * 9, z = gz + r() * 9, a = r(), b = r(), c = r(), h = this.height(x, z), ry = c * TAU; if (h < 1.2) { if (h > -1.6 && h < .3 && a < .1 && this.biome(x, z)[0] > .4) P('reed', x, z, { ry, s: 1 + b }); continue; }
      const B = this.biome(x, z), ny = this.normal(x, z)[1], cr = hyp(x, z + 20); if (!this.free(x, z, a * 2)) continue;
      const wood = noise(x / 75 + 3, z / 75), v = .85 + b * .35;
      if (B[3] > .35) { if (cr > 118) { if (a < .13) P('moonrock', x, z, { ry, s: .5 + b * b * 3.2, rx: b, r: 1.1, ch: 1.4 }); } else if (a < .05) P('moonrock', x, z, { ry, s: .25 + b * .5 }); }
      else if (B[2] > .45) { if (ny < .78) continue; if (a < .11 + smooth(.5, .8, wood) * .3) P('snowpine', x, z, { ry, s: .8 + b * .9, r: .5, ch: 9 }); else if (a > .96) P('ice', x, z, { ry, s: .6 + b * 2, r: 1, ch: 4 }); else if (a > .93) P('rock', x, z, { ry, s: .7 + b * 1.7, r: 1, ch: 1.4, t: [.85, .85, 1.1] }); }
      else if (B[1] > .5) { if (a < .012) P('rib', x, z, { ry, s: .7 + b * 1.6, r: .8, ch: 9 }); else if (a < .035) P('bonebush', x, z, { ry, s: .7 + b }); else if (a < .05) P('rock', x, z, { ry, s: .6 + b * 2.4, r: 1, ch: 1.4, t: [1.6, .95, .75] }); else if (a < .062) P('skullrock', x, z, { ry, s: .6 + b * 1.3, r: 1.2, ch: 2 }); else if (a < .09) P('thorn', x, z, { ry, s: .8 + b * .8 }); }
      else if (B[0] > .45) { if (ny < .7) continue; if (a < .075) P('mushA', x, z, { ry, s: .8 + b * 1.5, r: .8, ch: 12, t: [v, v, v] }); else if (a < .12) P('mushB', x, z, { ry, s: .7 + b * 1.4, r: .6, ch: 12, t: [v, v, v] }); else if (a < .27) P('mushS', x, z, { ry, s: .6 + b * 1.6, t: c < .5 ? [1, 1, 1] : [1.6, .5, 1.3] }); else if (a < .31) P('deadtree', x, z, { ry, s: .8 + b * .7, r: .5, ch: 8, t: [.8, .7, 1.1] }); else if (a < .35) P('fern', x, z, { ry, s: 1 + b, t: [.5, .7, 1.3] }); }
      else {
        if (ny < .8) { if (a < .1) P('rock', x, z, { ry, s: .8 + b * 2, r: 1, ch: 1.4 }); continue; }
        const f = smooth(.5, .72, wood) * .5;
        if (a < .012 + f) { const q = noise(x / 160 + 80, z / 160); if (q < .4) P('pine', x, z, { ry, s: .8 + b * .8, r: .5, ch: 9, t: [v, v, v] }); else { const t = q < .55 ? [1.15 * v, .75 * v, .2 * v] : q < .68 ? [1.25 * v, .5 * v, .62 * v] : [.4 * v, .8 * v, .42 * v]; P('tree', x, z, { ry, s: .8 + b * .8, r: .45, ch: 8, t }); } }
        else if (a > .975) P('rock', x, z, { ry, s: .4 + b * 1.5, r: 1, ch: 1.4 }); else if (a > .95) P('bush', x, z, { ry, s: .7 + b * .8, t: [v * .5, v * .8, v * .4] }); else if (a > .943) P('grave', x, z, { ry, rz: (b - .5) * .4, s: 1 });
        else if (a > .925 && wood > .5) P('fern', x, z, { ry, s: 1 + b * .6, t: [.7, 1, .6] });
      }
    }
    // the graveyard
    const g = S.grave; for (let i = 0; i < 26; i++) { const a = r() * TAU, d = 7 + r() * 24, x = g.x + Math.cos(a) * d, z = g.z + Math.sin(a) * d; if (this.pathW(x, z) > 4) P('grave', x, z, { ry: r() * .5 - .25, rz: (r() - .5) * .3, s: 1 + r() * .4, r: .4, ch: 1.2 }); }
    P('pit', g.x, g.z, { dy: .02 }); P('deadtree', g.x - 9, g.z - 6, { s: 1.6, r: .6, ch: 8 }); P('deadtree', g.x + 13, g.z + 9, { s: 1.2, ry: 2, r: .6, ch: 8 }); P('lamppost', g.x + 5, g.z - 7, { r: .3, ch: 4 }); this.lamp(g.x + 5, 20.4, g.z - 7, 17, 1.5, .8, .3);
    // Lantern's End
    const v = S.village; P('biglantern', v.x, v.z, { r: 3.2, ch: 12, big: 30 }); this.lamp(v.x, v.h + 9, v.z, 52, 2.3, 1.25, .5);
    for (let i = 0; i < 11; i++) { const a = i / 11 * TAU + .2, d = 44 + (i % 3) * 8, x = v.x + Math.cos(a) * d, z = v.z + Math.sin(a) * d; if (this.pathW(x, z) < 9) continue; P(i % 2 ? 'houseA' : 'houseB', x, z, { ry: yawTo(v.x - x, v.z - z) + (r() - .5) * .4, s: 1.05 + r() * .25, r: 4.3, ch: 9, t: i % 3 ? [1, 1, 1] : [1.1, .95, .85] }); }
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, x = v.x + Math.cos(a) * 24, z = v.z + Math.sin(a) * 24; P('lamppost', x, z, { ry: a, r: .3, ch: 4 }); if (i % 2) this.lamp(x, v.h + 3.6, z, 15, 1.4, .75, .3); }
    for (let i = 0; i < 14; i++) { const a = r() * TAU, d = 15 + r() * 40, x = v.x + Math.cos(a) * d, z = v.z + Math.sin(a) * d; if (this.pathW(x, z) > 5) P(pick2(r, ['crate', 'barrel', 'cart']), x, z, { ry: r() * TAU, r: .8, ch: 1.4 }); }
    for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, x = v.x + Math.cos(a) * 71, z = v.z + Math.sin(a) * 71; if (this.pathW(x, z) > 7) P('fence', x, z, { ry: -a, r: .5, ch: 1.2 }); }
    // lamps along the south road
    for (const [x, z] of [[-112, 862], [-52, 803], [46, 628], [22, 540], [15, 430], [-128, 690]]) { P('lamppost', x + 5, z, { r: .3, ch: 4 }); this.lamp(x + 5, this.height(x + 5, z) + 3.6, z, 15, 1.4, .75, .3); }
    P('hut', S.sill.x - 7, S.sill.z - 6, { ry: yawTo(7, 6), r: 4.4, ch: 9 }); P('cauldron', S.sill.x + 3, S.sill.z - 1, { r: 1, ch: 1.5 }); this.lamp(S.sill.x + 3, S.sill.h + 2, S.sill.z - 1, 16, .5, 1.6, .7); for (let i = 0; i < 8; i++)P('mushS', S.sill.x + Math.cos(i) * 11, S.sill.z + Math.sin(i) * 11, { s: 1 + r() });
    // bells
    for (const b of BELLS) { b.y = P('bell', b.x, b.z, { r: .5, ch: 5 }); }
    // boss grounds
    const ring = (s, m, n, d, o = {}) => { for (let i = 0; i < n; i++) { const a = i / n * TAU + .13, x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d; if (this.pathW(x, z) > 7) P(m, x, z, { ry: yawTo(s.x - x, s.z - z), ...o, s: (o.s || 1) * (.85 + r() * .4) }); } };
    ring(S.rot, 'mushA', 16, 50, { s: 1.9, r: .8, ch: 12 }); ring(S.rot, 'mushS', 26, 42, { s: 2.2 }); for (let i = 0; i < 4; i++)this.lamp(S.rot.x + Math.cos(i * 1.57) * 34, 11, S.rot.z + Math.sin(i * 1.57) * 34, 34, .2, 1.1, 1.1);
    ring(S.ribs, 'rib', 14, 54, { s: 2.3, r: .8, ch: 9 }); P('skullrock', S.ribs.x + 38, S.ribs.z + 30, { s: 5, r: 1.2, ch: 2, ry: .8 }); ring(S.ribs, 'brazier', 6, 34, { r: .6, ch: 2 }); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .13; this.lamp(S.ribs.x + Math.cos(a) * 34, 17.5, S.ribs.z + Math.sin(a) * 34, 24, 1.7, .7, .2); }
    ring(S.frost, 'ice', 18, 47, { s: 2.4, r: 1, ch: 4 }); ring(S.frost, 'pillar', 8, 36, { s: 1.5, r: .9, ch: 7, t: [.8, .85, 1.1] }); for (let i = 0; i < 4; i++)this.lamp(S.frost.x + Math.cos(i * 1.57) * 30, 126, S.frost.z + Math.sin(i * 1.57) * 30, 32, .3, .8, 1.7);
    for (const k of ['hymnal', 'nursery']) { P('altar', S[k].x, S[k].z, { r: 1.2, ch: 1.2 }); ring(S[k], 'pillar', 5, 10, { r: .9, ch: 7 }); this.lamp(S[k].x, S[k].h + 3, S[k].z, 18, 1.3, .9, .5); }
    // the crater and the Long Gun
    P('longgun', GUN[0], GUN[1], { big: 170, y: 4 }); this.addCol(GUN[0], GUN[1], 17, 40); P('altar', 0, 12, { r: 1.2, ch: 1.2, s: 1.4 }); this.lamp(0, 13, -48, 60, 1.6, .5, .3); this.lamp(0, 8.5, 12, 22, .8, .4, 1.5);
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + .3, d = 74 + r() * 26; P('moonrock', Math.cos(a) * d, -20 + Math.sin(a) * d, { s: 4 + r() * 5, ry: r() * 6, rx: r(), r: 1.1, ch: 1.4, dy: -1 }); }
    for (let i = 0; i < 5; i++) { const a = i * 1.3 + .4; this.lamp(Math.cos(a) * 80, 9, -20 + Math.sin(a) * 80, 34, .55, .55, .95); }
    // things to find
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; P('menhir', S.circle.x + Math.cos(a) * 15, S.circle.z + Math.sin(a) * 15, { ry: -a, s: 1.4 + r() * .5, r: 1, ch: 6 }); } P('altar', S.circle.x, S.circle.z, { r: 1.2, ch: 1.2 }); this.lamp(S.circle.x, 19, S.circle.z, 22, .3, 1.2, .9);
    P('tower', S.tower.x, S.tower.z, { r: 5, ch: 26, big: 40 }); this.lamp(S.tower.x, 56, S.tower.z, 40, 1.8, .9, .3);
    P('sword', S.sword.x, S.sword.z, { r: 2.2, ch: 30, big: 60, rx: .16, rz: .1 }); P('skullrock', S.skull.x, S.skull.z, { s: 9, r: 1.1, ch: 2, ry: 2.6, big: 30 }); for (let i = 0; i < 9; i++)P('rib', S.skull.x + 18 + i * 8.5, S.skull.z - 16 - i * 5, { s: 2.6 - Math.abs(i - 3) * .24, ry: 2.6 + 1.57 });
    P('deadtree', S.gallows.x, S.gallows.z, { s: 3, r: .6, ch: 8 }); P('cage', S.gallows.x + 5.5, S.gallows.z, { dy: 4 }); P('cage', S.gallows.x - 4, S.gallows.z + 4, { dy: 6 });
    P('throne', S.throne.x, S.throne.z, { r: 5, ch: 8, big: 40, ry: 2 }); P('wreck', S.wreck.x, S.wreck.z, { ry: .7, rz: .25, r: 4, ch: 6, big: 30 }); P('crate', S.wreck.x + 7, S.wreck.z - 3, { ry: 1 });
    // floating islands
    for (const [x, z, y, s] of [[-300, 120, 105, 1.3], [-420, 60, 130, .8], [330, 90, 120, 1.4], [250, -190, 140, .9], [-250, -260, 125, 1.5], [600, 470, 120, 1.2], [-560, 560, 115, 1.4], [150, 860, 110, 1], [-900, 330, 120, 1.1], [420, -640, 175, 1.5], [-380, -720, 185, 1.2]]) P('isle', x, z, { y, s, ry: r() * TAU, big: 60, t: [1, 1, 1] });
    // moon splinters: near landmarks and hidden around the island
    for (const [x, z] of [[-165, 890], [-6, 690], [-258, 655], [330, 1022], [-400, 397], [408, 436], [-446, -424], [462, -390], [196, 566], [868, -318], [-20, 340], [-640, 210], [-860, 120], [-700, -160], [640, 40], [900, 180], [700, 330], [110, -470], [-150, -700], [190, -780], [-70, 60], [70, -90], [-330, 760], [560, 700]]) { let X = x, Z = z; for (let i = 0; i < 60 && (this.height(X, Z) < 1.5 || this.blocked(X, Z)); i++) { X += (r() - .5) * 14; Z += (r() - .5) * 14; } this.splinters.push({ x: X, z: Z, y: this.height(X, Z) + 1.2 }); }
    for (const c of this.tmp) if (c) { for (const k in c.t) c.t[k] = new Float32Array(c.t[k]); c.y = (c.lo + c.hi) / 2; c.r = hyp(92, (c.hi - c.lo) / 2) + 10; if (c.t.longgun) c.r = 260; this.cells.push(c); } this.tmp = null;
  },
  blocked(x, z, pad = .4) { const a = this.colAt(x, z); if (a) for (const c of a) if (hyp(x - c.x, z - c.z) < c.r + pad) return true; return false; },
  ray(ox, oy, oz, dx, dy, dz, max) {                          // first hit with ground or a solid thing
    let t = 0; while (t < max) { const x = ox + dx * t, y = oy + dy * t, z = oz + dz * t, h = this.height(x, z); if (y < h) return Math.max(0, t - .3); const a = this.colAt(x, z); if (a) for (const c of a) if (y < c.h && (x - c.x) ** 2 + (z - c.z) ** 2 < c.r * c.r * .8) return t; t += clamp((y - h) * .5, .45, 6); } return max;
  }
};
const pick2 = (r, a) => a[r() * a.length | 0];
