// Playtest helpers. Not part of the built game: load it from the console while developing.
window.dev = {
  init() { G.noLock = true; UI.lock = () => { }; UI.play(null); G.introT = 99; show('cap', 0); step(.016); step(.016); S.stage = 3; S.guns = ['molar', 'hymnal', 'nursery', 'regret']; S.spells = ['ember', 'step', 'grave', 'winter']; S.spell = 'ember'; for (const g of S.guns) P.clip[g] = GUNS[g].clip; setGun('molar'); Story.bosses(); UI.quest(); show('hud', 1); },
  go(x, z, yaw, p = 0, day) { document.body.classList.remove('talking'); show('talk', 0); UI.lines = []; UI.choices = null; UI.done = null; G.mode = 'play'; Story.goto(x, z, yaw); P.pitch = p; P.hp = maxHp(); P.mp = maxMp(); if (day) G.day = day; World.warm = true; step(.016); World.warm = false; },
  aimAt(e, up = .5) { const dx = e.x - P.x, dz = e.z - P.z; P.yaw = yawTo(dx, dz); P.pitch = Math.atan2(e.y + e.hh * up - P.y - 1.65, hyp(dx, dz)); },
  // run n steps quickly with a callback each step
  run(n, f) { for (let i = 0; i < n; i++) { f && f(i); step(1 / 60); } }
};
