'use strict';
// ---------- time of day, input, main loop ----------
function environment(t) {
  const a = (G.day - .25) * TAU, l = hyp(1, .38), sun = [Math.cos(a) / l, Math.sin(a) / l, .38 / l], sy = sun[1], day = smooth(-.05, .3, sy), night = 1 - smooth(-.22, .06, sy), dusk = Math.exp(-(((sy - .04) / .17) ** 2));
  let top = mix3([.045, .04, .17], [.13, .37, .8], day), hor = mix3([.17, .12, .36], [.6, .8, .9], day); top = mix3(top, [.27, .22, .52], dusk * .8); hor = mix3(hor, [1.02, .5, .4], dusk * .85);
  const B = bioMix, w = World.biome(G.cx, G.cz), li = .28 + .72 * day + dusk * .25; for (let i = 0; i < 4; i++)B[i] = lerp(B[i], w[i], .02);
  hor = mix3(hor, [.5 * li, .3 * li, .62 * li], B[0] * .8); top = mix3(top, [.2 * li, .13 * li, .4 * li], B[0] * .7); hor = mix3(hor, [1.02 * li, .62 * li, .4 * li], B[1] * .7); top = mix3(top, [.45 * li, .32 * li, .5 * li], B[1] * .4); hor = mix3(hor, [.82 * li, .86 * li, 1.02 * li], B[2] * .6); hor = mix3(hor, [.5 * li, .4 * li, .62 * li], B[3] * .5);
  const s = smooth(-.03, .14, sy), m = smooth(.02, -.12, sy) * (S.ending === 'end' ? .55 : 1), L = sy > -.02 ? sun : MOON, col = sy > -.02 ? mix3([1.5, .72, .4], [1.2, 1.08, .9], smooth(.05, .5, sy)).map(v => v * s) : [.52 * m, .56 * m, .95 * m];
  const amS = mix3(mix3([.25, .24, .46], [.52, .58, .74], day), [.52, .4, .52], dusk * .6), amG = mix3(mix3([.15, .12, .25], [.36, .31, .31], day), [.32, .22, .3], dusk * .6);
  return { top, hor, sun, sunC: mix3([1.3, .5, .25], [1.1, 1, .8], day).map(v => v * smooth(-.16, .05, sy)), L, LC: col, ambS: amS, ambG: amG, night, day, time: t, fog: .00105 + B[0] * .0021 + B[2] * .0007 + B[3] * .0007 + night * .0002, fov: OPT.fov * Math.PI / 180 };
}
const bioMix = [0, 0, 0, 0];
let last = 0, fpsA = 60, slow = 0, fov = 0;
function loop(now) {
  requestAnimationFrame(loop); const raw = (now - last) / 1000 || .016; last = now; if (document.hidden) return; if (raw < .15) fpsA = lerp(fpsA, 1 / raw, .05); step(Math.min(.05, raw));
}
function step(dt) {
  const t = G.t += dt; let C, sim = dt; if (G.stop > 0) { G.stop -= dt; sim = dt * .15; } G.dt = sim;
  if (G.mode === 'play') G.day = (G.day + sim / (G.E && G.E.night > .5 ? 380 : 860)) % 1; else if (G.mode === 'cine') G.day = lerp(G.day, .93, dt * .8);
  if (G.mode === 'menu' || G.mode === 'load') { G.day = .764 + Math.sin(t * .02) * .004; const a = t * .035; const x = 120 + Math.sin(a) * 55, z = 330 + Math.cos(a) * 25; C = aim(x, Math.max(World.height(x, z) + 16, 52), z, -.24 + Math.sin(a) * -.08, .15, -1); }
  G.cx = C ? C[3] : P.x; G.cz = C ? C[11] : P.z; G.E = environment(t); const E = G.E;
  if (!C) {
    if (G.mode === 'play') { updPlayer(sim); Story.update(sim, t); C = G.cam = camera(dt); updWorld(sim, t); if (G.mode === 'play') drawHands(C, t); }
    else if (G.mode === 'intro') { G.introT += dt; P.yaw = 0; P.pitch = lerp(1.35, .12, smooth(6.5, 11, G.introT)); P.eyeY = lerp(-.1, 1.65, smooth(8, 11, G.introT)); Story.update(0, t); C = G.cam = camera(dt); R.fade = smooth(0, 2.5, G.introT - 1.5); if (G.introT > 11.2) { G.mode = 'play'; P.eyeY = 1.65; show('hud', 1); UI.quest(); UI.toast('Move with W A S D', 'Mouse to look, Space to jump, Shift to run'); } }
    else if (G.mode === 'cine' || G.mode === 'end') { C = Story.updCine(G.mode === 'end' ? 0 : dt); updParts(dt); }
    else { C = G.cam || camera(0); G.dt = 0; for (const e of G.foes) if (!e.dead && pd(e.x, e.z) < 260) drawFoe(e, t); Story.npcs(t); updParts(0); if (G.mode === 'talk') drawHands(C, t); }
  }
  if (G.mode !== 'intro') R.fade = 1; const f = clamp(P.moving / 12) * (K.ShiftLeft ? 1 : .2) + (P.glide ? .8 : 0); fov = lerp(fov, G.mode === 'play' ? f : 0, .08); E.fov *= 1 + fov * .09; if (G.mode === 'talk') E.fov *= .92;
  R.hurt = G.mode === 'dead' ? [.7, .05, .1] : P.hurtT > 0 && G.mode === 'play' ? [.9 * P.hurtT, .05, .08] : P.hp < 30 && G.mode === 'play' ? [.35 + .15 * Math.sin(t * 6), 0, .04] : [0, 0, 0]; R.warp = G.mode === 'play' ? (P.warp || 0) + (P.glide ? -.04 : 0) : 0;
  const cur = G.mode === 'play' ? 'none' : ''; if (canvas.style.cursor !== cur) canvas.style.cursor = cur; World.nearLights(C[3], C[11], t); R.frame(E, C); UI.frame(dt); Snd.tick(); G.mx = G.my = 0; if (G.noLock && G.mode === 'play' && G.edge) G.mx = G.edge * dt * 2.4;
  // keep slow machines playable: step the picture down once if it cannot keep up
  if (OPT.auto && G.mode === 'play') { slow = fpsA < 27 ? slow + dt : Math.max(0, slow - dt); if (slow > 4) { slow = 0; if (OPT.px > 270) OPT.px = 270; else if (OPT.shadows) OPT.shadows = false; else if (OPT.view > .6) OPT.view = .6; else OPT.auto = false; UI.applyOpt(); for (const k of ['px', 'view']) $('o-' + k).value = OPT[k]; $('o-shadows').checked = OPT.shadows; } }
}
// ---------- input ----------
const cycle = (arr, cur, d) => arr[(arr.indexOf(cur) + d + arr.length) % arr.length];
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT' && e.code !== 'Escape') return; const c = e.code; if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(c) && G.mode !== 'menu' && G.mode !== 'pause' && G.mode !== 'dead' && G.mode !== 'end') e.preventDefault(); if (e.repeat) return; K[c] = true;
  if (G.mode === 'play') {
    if (c === 'Space') G.jumpQ = .15; if (c === 'KeyE' && Story.near) Story.near.f(); if (c === 'KeyR') reload(); if (c === 'KeyF') G.cast = true; if (c === 'KeyQ' && S.spells.length) { setSpell(cycle(S.spells, S.spell, 1)); Snd.play('orb'); } if (/^Digit[1-4]$/.test(c)) setGun(Object.keys(GUNS)[c[5] - 1]);
    if (c === 'KeyM' || c === 'Tab') UI.openMap(); if (c === 'Escape' || c === 'KeyP') UI.pause();
  } else if (G.mode === 'talk') { if (['Space', 'KeyE', 'Enter'].includes(c) && e.target.tagName !== 'BUTTON') UI.next(); if (/^Digit[1-4]$/.test(c)) UI.choose(c[5] - 1); }
  else if (G.mode === 'map') { if (['KeyM', 'Tab', 'Escape'].includes(c)) UI.closeMap(); } else if (G.mode === 'pause') { if (c === 'Escape' || c === 'KeyP') UI.resume(); } else if (G.mode === 'intro') { if (['Space', 'Enter', 'Escape', 'KeyE'].includes(c)) { G.introT = Math.max(G.introT, 10); show('cap', 0); } }
});
addEventListener('keyup', e => { K[e.code] = false; }); addEventListener('blur', () => { for (const k in K) K[k] = false; G.fire = false; });
addEventListener('mousemove', e => { if (G.mode !== 'play') return; if (document.pointerLockElement || G.noLock) { const s = .0022 * OPT.sens; G.mx += clamp(e.movementX, -200, 200) * s; G.my += clamp(e.movementY, -200, 200) * s; } if (G.noLock) { const u = e.clientX / innerWidth; G.edge = u > .9 ? 1 : u < .1 ? -1 : 0; } });
addEventListener('mousedown', e => { if (G.mode !== 'play') return; if (!document.pointerLockElement) { UI.lock(); if (!G.noLock) return; } if (e.button === 0) { G.fire = true; } if (e.button === 2) G.cast = true; }); addEventListener('mouseup', e => { if (e.button === 0) G.fire = false; });
addEventListener('contextmenu', e => e.preventDefault()); addEventListener('wheel', e => { if (G.mode === 'play' && S.guns.length > 1) setGun(cycle(S.guns, S.gun, e.deltaY > 0 ? 1 : -1)); }, { passive: true });
document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement) { G.noLock = false; G.edge = 0; } if (!document.pointerLockElement && G.mode === 'play' && !G.noLock) UI.pause(); }); document.addEventListener('pointerlockerror', () => { G.noLock = true; });

// ---------- start ----------
(async () => {
  const fail = m => { $('loadt').textContent = m; };
  if (!gl) return fail('This game needs WebGL 2. Try a current version of Chrome, Edge or Firefox, with hardware acceleration switched on.');
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); show('load', 1); fail('The graphics driver restarted. Reload the page to continue from your last save.'); });
  try {
    const wait = () => new Promise(r => setTimeout(r)), prog = async p => { $('loadb').style.width = p * 100 + '%'; await wait(); }; await prog(.02); R.init(); buildModels(); await World.build(prog); UI.buildMap(); UI.init(); await prog(.97); World.warm = true; step(.016); World.warm = false; await prog(1); show('load', 0); UI.menu(); requestAnimationFrame(loop);
  } catch (e) { console.error(e); fail('Something broke while building the world: ' + e.message); }
})();
