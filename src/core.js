'use strict';
// ---------- maths, random numbers, noise, mesh building ----------
const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hyp = Math.hypot;
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const pick = a => a[Math.random() * a.length | 0];
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const yawTo = (dx, dz) => Math.atan2(-dx, -dz);           // yaw 0 looks down -z
const hex = c => [(c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255];
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

function RNG(seed) {                                       // repeatable random, so the island is always the same
  let s = seed >>> 0;
  const f = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  f.r = (a, b) => a + f() * (b - a);
  return f;
}
function hash2(x, y) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + 1337 | 0;
  h = Math.imul(h ^ h >>> 13, 1274126177);
  return ((h ^ h >>> 16) >>> 0) / 4294967296;
}
function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  return lerp(lerp(hash2(xi, yi), hash2(xi + 1, yi), fx), lerp(hash2(xi, yi + 1), hash2(xi + 1, yi + 1), fx), fy);
}
function fbm(x, y, o = 4) { let s = 0, a = .5, n = 0; for (let i = 0; i < o; i++) { s += a * noise(x, y); n += a; x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; a *= .5; } return s / n; }
function ridge(x, y, o = 4) { let s = 0, a = .5, n = 0; for (let i = 0; i < o; i++) { const v = 1 - Math.abs(noise(x, y) * 2 - 1); s += a * v * v; n += a; x = x * 2.03 + 31.1; y = y * 2.03 + 5.7; a *= .5; } return s / n; }

// Affine transform: three rows of four. Rotation order is yaw, pitch, roll.
function T(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  const cY = Math.cos(ry), sY = Math.sin(ry), cX = Math.cos(rx), sX = Math.sin(rx), cZ = Math.cos(rz), sZ = Math.sin(rz);
  const b0 = cX * sZ, b1 = cX * cZ, c0 = sX * sZ, c1 = sX * cZ;
  return [(cY * cZ + sY * c0) * sx, (-cY * sZ + sY * c1) * sy, sY * cX * sz, x,
  b0 * sx, b1 * sy, -sX * sz, y,
  (-sY * cZ + cY * c0) * sx, (sY * sZ + cY * c1) * sy, cY * cX * sz, z];
}
function mulA(a, b) {
  const o = new Array(12);
  for (let r = 0; r < 3; r++) {
    const i = r * 4, x = a[i], y = a[i + 1], z = a[i + 2];
    o[i] = x * b[0] + y * b[4] + z * b[8]; o[i + 1] = x * b[1] + y * b[5] + z * b[9];
    o[i + 2] = x * b[2] + y * b[6] + z * b[10]; o[i + 3] = x * b[3] + y * b[7] + z * b[11] + a[i + 3];
  }
  return o;
}
const ap = (a, x, y, z) => [a[0] * x + a[1] * y + a[2] * z + a[3], a[4] * x + a[5] * y + a[6] * z + a[7], a[8] * x + a[9] * y + a[10] * z + a[11]];
// Transform whose -z axis points along a direction.
function aim(x, y, z, dx, dy, dz, roll = 0, sx = 1, sy = sx, sz = sx) { return T(x, y, z, yawTo(dx, dz), Math.atan2(dy, hyp(dx, dz)), roll, sx, sy, sz); }

// 4x4 matrices, column major
function mul4(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++)for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++)s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; }
function persp(fov, asp, n, f) { const t = 1 / Math.tan(fov / 2), o = new Float32Array(16); o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f); return o; }
function viewFrom(A) {                                     // inverse of a rigid affine
  const o = new Float32Array(16), x = A[3], y = A[7], z = A[11];
  for (let i = 0; i < 3; i++) { o[i] = A[i]; o[4 + i] = A[4 + i]; o[8 + i] = A[8 + i]; o[12 + i] = -(A[i] * x + A[4 + i] * y + A[8 + i] * z); }
  o[15] = 1; return o;
}
function ortho(s, n, f) { const o = new Float32Array(16); o[0] = 1 / s; o[5] = 1 / s; o[10] = -2 / (f - n); o[14] = -(f + n) / (f - n); o[15] = 1; return o; }

// ---------- mesh builder: flat shaded, coloured per face ----------
const ICO = (() => {
  const t = (1 + Math.sqrt(5)) / 2;
  const v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(p => p.map(c => c / hyp(1, t)));
  const f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const l0 = f.map(a => a.map(i => v[i])), n = p => { const l = hyp(...p); return p.map(c => c / l); };
  const l1 = []; for (const [a, b, c] of l0) { const m = (p, q) => n(p.map((x, i) => x + q[i])), ab = m(a, b), bc = m(b, c), ca = m(c, a); l1.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]); }
  return [l0, l1];
})();
class MB {
  constructor(seed = 1) { this.d = []; this.R = RNG(seed); this.sway = 0; this.vary = .16; }
  // One face. c is the centre of the solid, used to point the face outward.
  tri(a, b, d, col, e = 0, c = null, shade = 0) {
    let ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = hyp(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    if (c && nx * (a[0] - c[0]) + ny * (a[1] - c[1]) + nz * (a[2] - c[2]) < 0) { nx = -nx; ny = -ny; nz = -nz; const t = b; b = d; d = t; }
    const s = shade || 1 - this.vary / 2 + this.R() * this.vary, r = (col >> 16 & 255) * s, g = (col >> 8 & 255) * s, bl = (col & 255) * s;
    for (const p of [a, b, d]) this.d.push(p[0], p[1], p[2], nx, ny, nz, this.sway * Math.max(0, p[1]), r, g, bl, e * 255);
  }
  quad(a, b, c, d, col, e, ctr) { const s = 1 - this.vary / 2 + this.R() * this.vary; this.tri(a, b, c, col, e, ctr, s); this.tri(a, c, d, col, e, ctr, s); }
  two(a, b, c, col, e) { this.tri(a, b, c, col, e); this.tri(a, c, b, col, e); }
  box(A, w, h, d, col, e = 0) {
    w /= 2; h /= 2; d /= 2; const p = []; for (let i = 0; i < 8; i++)p.push(ap(A, i & 1 ? w : -w, i & 2 ? h : -h, i & 4 ? d : -d));
    const c = [A[3], A[7], A[11]];
    for (const [i, j, k, l] of [[0, 1, 3, 2], [4, 5, 7, 6], [0, 1, 5, 4], [2, 3, 7, 6], [0, 2, 6, 4], [1, 3, 7, 5]]) this.quad(p[i], p[j], p[k], p[l], col, e, c);
    return this;
  }
  cyl(A, r0, r1, h, n, col, e = 0, caps = true) {          // stands on y=0
    const c = ap(A, 0, h / 2, 0), t = ap(A, 0, h, 0), b = ap(A, 0, 0, 0);
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU, q = (i + 1) / n * TAU, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(q), sb = Math.sin(q);
      const p0 = ap(A, ca * r0, 0, sa * r0), p1 = ap(A, cb * r0, 0, sb * r0), p2 = ap(A, cb * r1, h, sb * r1), p3 = ap(A, ca * r1, h, sa * r1);
      if (r1 > .001) { if (r0 > .001) this.quad(p0, p1, p2, p3, col, e, c); else this.tri(b, p2, p3, col, e, c); } else this.tri(p0, p1, t, col, e, c);
      if (caps) { if (r1 > .001) this.tri(p3, p2, t, col, e, c); if (r0 > .001) this.tri(p0, p1, b, col, e, c); }
    }
    return this;
  }
  sph(A, r, det, col, e = 0, jit = 0) {
    const c = [A[3], A[7], A[11]], off = this.R() * 99 | 0;
    const f = p => { const k = r * (1 + (hash2(Math.round(p[0] * 50) + off, Math.round(p[1] * 50 + p[2] * 333)) - .5) * jit); return ap(A, p[0] * k, p[1] * k, p[2] * k); };
    for (const t of ICO[det]) this.tri(f(t[0]), f(t[1]), f(t[2]), col, e, c); return this;
  }
  ring(A, R, r, n, col, e = 0) {                            // torus made of boxes, lies in xy
    for (let i = 0; i < n; i++) { const a = i / n * TAU; this.box(mulA(A, T(Math.cos(a) * R, Math.sin(a) * R, 0, 0, 0, a)), r * 2, TAU * R / n * 1.12, r * 2, col, e); } return this;
  }
  pack() {
    const n = this.d.length / 11, buf = new ArrayBuffer(n * 20), f = new Float32Array(buf), i8 = new Int8Array(buf), u8 = new Uint8Array(buf);
    for (let i = 0, s = 0; i < n; i++, s += 11) {
      const d = this.d; f[i * 5] = d[s]; f[i * 5 + 1] = d[s + 1]; f[i * 5 + 2] = d[s + 2];
      const o = i * 20 + 12; i8[o] = d[s + 3] * 127; i8[o + 1] = d[s + 4] * 127; i8[o + 2] = d[s + 5] * 127; i8[o + 3] = clamp(d[s + 6], 0, 1) * 127;
      u8[o + 4] = clamp(d[s + 7], 0, 255); u8[o + 5] = clamp(d[s + 8], 0, 255); u8[o + 6] = clamp(d[s + 9], 0, 255); u8[o + 7] = d[s + 10];
    }
    return { buf, n };
  }
}
