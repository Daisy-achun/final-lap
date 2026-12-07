// ---------------------------------------------------------------- main: loading, the frame loop, cameras, drawing
const App = (() => {
  const A = { state: 'boot', quality: 2, time: 0, cam: 0, shake: 0, flash: 0, cheer: 0, attract: false, opts: null };
  let gl, canvas, P = {}, W = {}, carMesh = [], wheelMesh, atlas, crowdMesh, partMesh, blobMesh, lampR, lampG, shadowRT, shadowSize = 2048;
  let eye = [0, 30, -60], at = [0, 0, 0], upV = [0, 1, 0], fov = 60, camDir = [0, 0, 1], tv = { s: 0, side: 1, t: 0 }, orbit = 0;
  const garage = { yaw: 0.85, pitch: 0.26, dist: 7.4, auto: true, dragging: false, lastX: 0, lastY: 0 };
  A.garage = garage; // exposed for HUD / tests
  let VP = M4.ident(), lightVP = M4.ident();
  const ID = M4.ident();
  let autoQ = true, slow = 0;
  try { const q = localStorage.getItem('fl.q'); if (q !== null) { A.quality = +q; autoQ = false; } else A.quality = matchMedia('(pointer: coarse)').matches ? 1 : 2; } catch (e) { }
  if (QS.get('quality')) A.quality = +QS.get('quality');
  const QL = [{ dpr: 1, msaa: 0, shadow: 1024, px: 1.2e6 }, { dpr: 1.5, msaa: 2, shadow: 2048, px: 2.4e6 }, { dpr: 2, msaa: 4, shadow: 2048, px: 4.2e6 }];

  A.init = function () {
    canvas = document.getElementById('gl');
    if (!GL.init(canvas)) { UI.fail('WebGL2 is not available in this browser. 这个浏览器不支持 WebGL2。'); return; }
    gl = GL.gl;
    P.sky = GL.program('sky', SL.skyVS, SL.skyFS); P.lit = GL.program('lit', SL.litVS, SL.litFS); P.depth = GL.program('depth', SL.depthVS, SL.depthFS);
    P.track = GL.program('track', SL.trackVS, SL.trackFS); P.terr = GL.program('terr', SL.terrVS, SL.terrFS); P.sea = GL.program('sea', SL.terrVS, SL.seaFS);
    P.car = GL.program('car', SL.carVS, SL.carFS); P.crowd = GL.program('crowd', SL.crowdVS, SL.crowdFS); P.part = GL.program('part', SL.partVS, SL.partFS);
    P.skid = GL.program('skid', SL.skidVS, SL.skidFS); P.blob = GL.program('blob', SL.blobVS, SL.blobFS);
    Post.init(); Skid.init();
    carMesh = [Meshes.car(0), Meshes.car(1)]; wheelMesh = Meshes.wheel(); atlas = Meshes.atlas(NUMS); blobMesh = Meshes.blob();
    partMesh = GL.mesh([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], [[0, 3]], [0, 1, 2, 0, 2, 3], { inst: [[4, 4], [5, 4], [6, 4]], cap: 3000 });
    { const b = MB(); b.cyl(0, -0.35, 0, 0.35, 0.35, 0.7, [1, 0.08, 0.04, 2.6], 10); lampR = b.mesh(); const c = MB(); c.cyl(0, -0.35, 0, 0.35, 0.35, 0.7, [0.1, 1, 0.3, 2.6], 10); lampG = c.mesh(); }
    setShadow();
    UI.init(A);
    // garage orbit: drag anywhere on the canvas (HUD buttons still receive their own clicks)
    canvas.addEventListener('pointerdown', e => {
      if (A.state !== 'garage') return;
      garage.dragging = true; garage.auto = false; garage.lastX = e.clientX; garage.lastY = e.clientY;
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { }
    });
    canvas.addEventListener('pointermove', e => {
      if (A.state !== 'garage' || !garage.dragging) return;
      garage.yaw -= (e.clientX - garage.lastX) * 0.005;
      garage.pitch = clamp(garage.pitch + (e.clientY - garage.lastY) * 0.0025, -0.05, 0.55);
      garage.lastX = e.clientX; garage.lastY = e.clientY;
    });
    const endDrag = e => { if (!garage.dragging) return; garage.dragging = false; garage.auto = true; };
    canvas.addEventListener('pointerup', endDrag); canvas.addEventListener('pointercancel', endDrag);
    canvas.addEventListener('wheel', e => {
      if (A.state !== 'garage') return; e.preventDefault();
      garage.dist = clamp(garage.dist + e.deltaY * 0.005, 4.5, 14); garage.auto = true;
    }, { passive: false });
    Input.on.pause = () => A.state === 'race' ? A.pause() : A.state === 'pause' ? A.resume() : 0;
    Input.on.cam = () => { if (A.state === 'race') { A.cam = (A.cam + 1) % 3; UI.msg(T('c' + A.cam)); } };
    Input.on.restart = () => { if (A.state === 'race' || A.state === 'results') A.restart(); };
    Input.on.ok = () => { if (A.state === 'results') A.restart(); else if (A.state === 'title') UI.setup(false); };
    Input.on.any = () => { };
    const wake = () => { Sound.start(); if (Sound.on && !Music.playing) Music.play(A.state === 'race' ? 1 : 0.2, Music.lead); };
    addEventListener('pointerdown', wake); addEventListener('keydown', wake);
    document.addEventListener('visibilitychange', () => { if (document.hidden && A.state === 'race') A.pause(); });
    // the shapes of all the tracks for the garage, then the one behind the title
    setTimeout(() => {
      TRACKS.forEach((d, i) => { Track.build(d); UI.outlines[i] = UI.outline(); });
      const t = QS.get('track') !== null ? +QS.get('track') : UI.opts.track;
      loadTrack(clamp(t | 0, 0, TRACKS.length - 1));
      if (QS.get('race')) A.startRace(Object.assign({}, UI.opts, { track: clamp(t | 0, 0, TRACKS.length - 1), trial: false }), true);
      else A.toTitle(true);
      UI.boot(false);
      requestAnimationFrame(frame);
    }, 30);
  };
  function setShadow() { GL.freeTarget(shadowRT); shadowSize = QL[A.quality].shadow; shadowRT = GL.target(shadowSize, shadowSize, { noColor: true, depthTex: true, compare: true }); }
  A.setQuality = function (q, auto) { A.quality = q; if (!auto) { autoQ = false; try { localStorage.setItem('fl.q', q); } catch (e) { } } setShadow(); };
  function freeMesh(m) { if (!m) return; gl.deleteVertexArray(m.vao); gl.deleteBuffer(m.vb); if (m.ib) gl.deleteBuffer(m.ib); if (m.iv) gl.deleteBuffer(m.iv); }
  function loadTrack(i) {
    if (W.id === i && Track.def === TRACKS[i]) return;
    [W.track, W.terrain, W.scenery, W.sea, crowdMesh].forEach(freeMesh);
    Track.build(TRACKS[i]); W.id = i;
    W.track = Meshes.track(); W.terrain = Meshes.terrain(); W.sea = TRACKS[i].env.look === 2 ? Meshes.sea() : null;
    const sc = Meshes.scenery(); W.scenery = sc.mesh; W.lamps = sc.lamps; W.gantry = Meshes.gantry;
    const n = sc.crowd.length / 8;
    crowdMesh = GL.mesh([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], [[0, 3]], [0, 1, 2, 0, 2, 3], { inst: [[4, 4], [5, 4]], cap: Math.max(1, n) });
    if (n) GL.setInstances(crowdMesh, sc.crowd, n);
    UI.trackChanged(); FX.clear();
  }
  // ---- states
  A.preview = function (i) { if (W.id === i) return; UI.boot(true, T('loading')); setTimeout(() => { loadTrack(i); attract(); UI.boot(false); }, 40); };
  A.toTitle = function () { A.freeCam = null; attract(); UI.show('title'); };
  function attract() {
    A.state = 'title'; A.attract = true;
    Race.setup({ track: W.id, laps: 999, diff: 1, trial: false, paint: UI.opts.paint, car: UI.opts.car }); Race.count = 0.01;
    const p = Cars.player; p.isPlayer = false; p.ai = { skill: 0.93, band: 0, power: 1, off: 0, wobble: 0.2, pref: 1, passSide: 0, passT: 0 };
    for (const c of Cars.list) { c.vx = 40; c.prog += 300; c.s = Track.mod(c.s + 300); }
    tv.t = 0; tv.pos = null; if (Sound.on) Music.play(0.2, false); Music.level = 0.2; Music.lead = false;
  };
  // Fast & Furious style showroom: one car on the start straight, camera orbits 360°
  A.openGarage = function (opts) {
    A.attract = false; A.freeCam = null; Sound.start();
    const go = () => {
      loadTrack(opts.track | 0); FX.clear();
      Race.setup(Object.assign({}, opts, { trial: true, laps: 3 })); // solo showcase
      const p = Cars.player; p.s = 12; p.prog = 12; p.d = 0; p.vx = p.vy = p.r = 0; p.psi = 0; p.steer = 0; Cars.pose(p, 0.016);
      Cars.list = [p]; Race.order = [p];
      garage.yaw = Math.PI - 0.7; garage.pitch = 0.16; garage.dist = 6.9; garage.auto = true; garage.dragging = false; // open on a hero front 3/4
      A.state = 'garage'; A.shake = 0; A.flash = 0; Music.play(0.35, false); Music.level = 0.35; UI.boot(false);
    };
    if (W.id === (opts.track | 0)) go(); else { UI.boot(true, T('loading')); setTimeout(go, 50); }
  };
  A.setGarageCar = function (i) {
    if (A.state !== 'garage' || !Cars.player) return;
    const R0 = ROSTER[clamp(i, 0, ROSTER.length - 1)], c = Cars.player;
    c.paint = R0.paint; c.num = R0.num; c.kind = R0.kind; c.style = R0.style; c.name = T('car' + clamp(i, 0, ROSTER.length - 1));
    garage.yaw = Math.PI - 0.7; garage.pitch = 0.14; garage.dist = 6.8; // front 3/4 hero, then auto-orbit
    garage.auto = true;
  };
  A.startRace = function (opts, instant) {
    A.opts = opts; Sound.start(); A.freeCam = null;
    const go = () => {
      loadTrack(opts.track); A.attract = false; FX.clear();
      Race.setup(opts); A.state = 'race'; A.shake = 0; A.flash = 0; A.cheer = 0; A.resT = 0; orbit = 0;
      camDir = Cars.player.fwd.slice(); UI.show('hud'); UI.boot(false); Music.play(1, false); Music.level = 1; Music.lead = false;
    };
    if (instant || W.id === opts.track) go(); else { UI.boot(true, T('loading')); setTimeout(go, 60); }
  };
  A.restart = function () { A.startRace(A.opts, true); };
  A.pause = function () { if (A.state !== 'race') return; A.state = 'pause'; UI.pause(); Music.level = 0.2; };
  A.resume = function () { A.state = 'race'; UI.show('hud'); Music.level = 1; };

  // ---- one frame
  let last = 0, acc = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    if (A.state === 'boot') return;
    const running = A.state !== 'pause' && !A.frozen;
    // the governor: if the frame rate cannot be held for a few seconds, step the quality down one level (unless the player picked one)
    if (autoQ && A.quality > 0 && !QS.get('shot')) { slow = dt > 1 / 42 ? slow + dt : Math.max(0, slow - dt * 2); if (slow > 3.5) { slow = 0; A.setQuality(A.quality - 1, true); } }
    if (running) { A.time += dt; step(dt); }
    camera(running ? dt : 0);
    render(running ? dt : 0);
  }
  function step(dt) {
    if (A.state === 'garage') {
      if (garage.auto && !garage.dragging) garage.yaw += dt * 0.38;
      const p = Cars.player; if (p) { p.vx = p.vy = p.r = 0; p.wheel += dt * 1.2; Cars.pose(p, dt); }
      Sound.update(p, Cars.list, eye, { attract: true, crowd: 0.15, cheer: 0, silent: false });
      return;
    }
    const inp = Input.poll(), H = 1 / 120; acc += dt; let n = 0;
    while (acc >= H && n++ < 8) { acc -= H; Race.step(H, inp); }
    if (acc > H) acc = 0;
    const p = Cars.player, env = Track.def.env;
    for (const c of Cars.list) FX.car(c, dt, env);
    for (const e of Cars.events) {
      if (e.t === 'wall' && !A.attract) { const c = e.c, pt = V3.madd(V3.madd(c.pos, c.left, -e.side * 1.0), c.up, 0.5); FX.sparks(pt, c.fwd, Math.min(30, 6 + e.v * 2.5) | 0, Math.abs(c.vx) * 0.5);
        if (c.isPlayer) { Sound.thump(e.v / 14); A.shake = Math.max(A.shake, Math.min(1, e.v / 10)); } }
      else if ((e.t === 'rub' || e.t === 'bump') && !A.attract) { if (e.v > 1.2 && (A.rubT || 0) < A.time) { A.rubT = A.time + 0.25; Sound.thump(Math.min(0.6, e.v / 14)); A.shake = Math.max(A.shake, 0.3); const c = e.c; FX.sparks(V3.madd(V3.madd(c.pos, c.left, -e.side), c.up, 0.5), c.fwd, 8, Math.abs(c.vx) * 0.5); } }
      else if (e.t === 'beep' && !A.attract) Sound.beep(440, 0.16, 0.2);
      else if (e.t === 'go' && !A.attract) { Sound.beep(880, 0.5, 0.25); A.cheer = 1; }
      else if (e.t === 'lap' && !A.attract) {
        if (e.final) { UI.msg(T('final'), fmtTime(e.time)); Music.lead = true; A.cheer = 1; } else if (e.lap < Race.laps) UI.msg(fmtTime(e.time), e.best ? T('newBest') : T('lap') + ' ' + e.lap);
        Sound.beep(e.best ? 1320 : 990, 0.12, 0.15, 'triangle');
      } else if (e.t === 'finish' && !A.attract) {
        UI.msg(T('finish'), Race.trial ? fmtTime(p.finishT) : 'P' + e.place); A.cheer = 1.6; A.flash = 0.5; A.resT = 3.4; Sound.beep(1320, 0.4, 0.2, 'triangle');
      }
    }
    Cars.events.length = 0;
    if (p.boosting && !A.wasBoost && !A.attract) { Sound.whoosh(); A.flash = Math.max(A.flash, 0.12); A.shake = Math.max(A.shake, 0.35); }
    A.wasBoost = p.boosting;
    A.shake = Math.max(0, A.shake - dt * 2.2); A.flash = Math.max(0, A.flash - dt * 1.6); A.cheer = Math.max(0, A.cheer - dt * 0.25);
    if (A.state === 'race' && Race.state === 'done') {
      if (p.place <= 3 && Math.random() < dt * 2.2) { const f = Track.frame(p.s + 30 + Math.random() * 80); FX.firework([f.p[0] + (Math.random() - 0.5) * 120, f.p[1] + 35 + Math.random() * 30, f.p[2] + (Math.random() - 0.5) * 120]); if (Math.random() < 0.5) Sound.boom(); }
      if (A.resT > 0 && (A.resT -= dt) <= 0) { A.state = 'results'; UI.results(Race); Music.level = 0.2; }
    }
    if (A.state === 'results' && p.place <= 3 && Math.random() < dt * 1.5) { const f = Track.frame(p.s + 30 + Math.random() * 80); FX.firework([f.p[0] + (Math.random() - 0.5) * 120, f.p[1] + 35 + Math.random() * 30, f.p[2] + (Math.random() - 0.5) * 120]); }
    // how near the stands are: the crowd is heard from the main straight
    const near = 1 - smooth(120, 420, Math.abs(Track.delta(p.s, 0)));
    Sound.update(p, Cars.list, eye, { attract: A.attract, crowd: near * (A.attract ? 0.5 : 1), cheer: A.cheer, silent: false });
    if (A.state === 'race') UI.hud(Race, dt);
  }

  // The title lens sits just outside the wall, on the outside of a bend, and only where the
  // line back to the pack stays above the road. A perch 130 m ahead used to aim through
  // a café or a rock face; at a narrow field of view that face filled the whole screen.
  function titleViewClear(eye, target, perch) {
    if (Meshes.terrainHeight(eye[0], eye[2]) > eye[1] - 1.4) return false;
    const home = Track.near(eye[0], eye[2]);
    if (!home || home.dist > Track.wallD + (perch ? 5.2 : 1.2)) return false;
    for (let i = perch ? 2 : 0; i <= 8; i++) {
      const p = i === 0 ? eye : V3.lerp(eye, target, i / 9);
      const nr = Track.near(p[0], p[2]);
      if (!nr || nr.dist > Track.wallD + (perch ? 0.8 : 1.2)) return false;
      if (Meshes.terrainHeight(p[0], p[2]) > p[1] - 1) return false;
    }
    return true;
  }
  function placeTitleCam(leadS) {
    const wd = Track.wallD, hw = Track.def.hw, target = Track.at(leadS, 0, 1);
    for (let k = 0; k < 8; k++) {
      const ahead = 52 + Math.random() * 48, ss = Track.mod(leadS + ahead), f = Track.frame(ss);
      const side = Math.abs(f.k) < 0.0025 ? (Math.random() < 0.5 ? -1 : 1) : (Math.sign(f.k) || 1);
      const eyeP = Track.at(ss, side * (wd + 1.8 + Math.random() * 2.4), 8 + Math.random() * 7);
      if (titleViewClear(eyeP, target, true)) return { s: ss, pos: eyeP };
    }
    for (let k = 0; k < 4; k++) {
      const ahead = 36 + Math.random() * 24, ss = Track.mod(leadS + ahead);
      const eyeP = Track.at(ss, (Math.random() * 2 - 1) * hw * 0.45, 10 + Math.random() * 5);
      if (titleViewClear(eyeP, target, false)) return { s: ss, pos: eyeP };
    }
    const ss = Track.mod(leadS + 42);
    return { s: ss, pos: Track.at(ss, 0, 14) };
  }
  // ---- cameras: chase, far chase, hood; trackside TV for the title; an orbit after the flag
  function camera(dt) {
    const p = Cars.player; if (!p) return;
    if (A.freeCam) { eye = A.freeCam.e; at = A.freeCam.a; fov = A.freeCam.f; upV = [0, 1, 0]; return; }
    if (A.state === 'garage') {
      // orbit in the car's frame: yaw 0 = behind the tail, yaw π = face-on (eyes)
      const cy = Math.cos(garage.yaw), sy = Math.sin(garage.yaw), cp = Math.cos(garage.pitch), sp = Math.sin(garage.pitch);
      const focus = [p.pos[0] + p.up[0] * 0.55, p.pos[1] + p.up[1] * 0.55, p.pos[2] + p.up[2] * 0.55];
      const back = [-p.fwd[0], -p.fwd[1], -p.fwd[2]], right = p.left;
      const dir = V3.norm([
        back[0] * cy * cp + right[0] * sy * cp + 0 * sp,
        back[1] * cy * cp + right[1] * sy * cp + 1 * sp,
        back[2] * cy * cp + right[2] * sy * cp + 0 * sp,
      ]);
      eye = V3.madd(focus, dir, garage.dist);
      at = focus; upV = [0, 1, 0]; fov = 36; return;
    }
    const f = Track.frame(p.s), sp = Math.abs(p.vx), k = sp / 90;
    if (A.attract) {
      const lead = Race.order[Math.min(2, Race.order.length - 1)]; tv.t -= dt;
      const gap = Track.delta(tv.s, lead.s);
      if (tv.t <= 0 || gap < -48 || gap > 140 || !tv.pos) {
        const spot = placeTitleCam(lead.s);
        tv.s = spot.s; tv.pos = spot.pos; tv.t = 8;
      }
      eye = tv.pos; const tgt = V3.madd(lead.pos, lead.up, 0.8); at = dt ? V3.lerp(at, tgt, 1 - Math.exp(-6 * dt)) : tgt; if (tv.t > 7.85) at = tgt;
      const d = V3.len(V3.sub(tgt, eye)); fov = clamp(Math.atan(13 / Math.max(8, d)) * 2 * 180 / PI, 18, 56); upV = [0, 1, 0]; return;
    }
    const vel = V3.norm(V3.madd(V3.mul(p.fwd, Math.max(p.vx, 3)), p.left, -p.vy));
    const want = V3.norm(V3.lerp(p.fwd, vel, 0.55));
    camDir = V3.norm(V3.lerp(camDir, want, dt ? 1 - Math.exp(-6.5 * dt) : 0));
    upV = V3.norm(V3.lerp([0, 1, 0], f.n, 0.6));
    const done = Race.state === 'done';
    if (done) orbit += dt * 0.5;
    const intro = Race.state === 'grid' ? smooth(1.0, 4.4, Race.count) : 0;
    const ang = intro * 2.6 + (done ? orbit : 0);
    let dir = camDir;
    if (ang) { const c = Math.cos(ang), s = Math.sin(ang), r = V3.norm(V3.cross(camDir, upV)); dir = V3.norm(V3.add(V3.mul(camDir, c), V3.mul(r, s))); }
    if (A.cam === 2 && !done && !intro) {
      eye = V3.madd(V3.madd(p.pos, p.up, 1.06), p.fwd, 0.25); at = V3.madd(V3.madd(eye, p.fwd, 20), p.up, -1.2); upV = p.up; fov = 70 + 14 * k + (p.boosting ? 6 : 0);
    } else {
      const far = A.cam === 1, dist = (far ? 9.6 : 6.3) * (1 + 0.1 * k) - (p.boosting ? 0.9 : 0) + intro * 2 + (done ? 2 : 0), h = (far ? 3.5 : 2.15) + intro * 0.8;
      const tgtEye = V3.madd(V3.madd(p.pos, dir, -dist), upV, h);
      eye = tgtEye; at = V3.madd(V3.madd(p.pos, dir, 5 + 6 * k), upV, 0.9 + 0.5 * k);
      fov = damp(fov, 56 + 20 * smooth(0.15, 1.05, k) + (p.boosting ? 15 : 0), p.boosting ? 9 : 5, dt || 0.016);
    }
    // the lens trembles with speed, on rough ground and after a hit
    const sh = (A.shake * 0.25 + (p.rough || 0) * 0.03 * Math.min(1, sp / 30) + Math.pow(k, 3) * 0.014 + (p.boosting ? 0.045 : 0));
    if (sh > 0 && dt) { eye = V3.add(eye, [(Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh]); }
  }

  const TR = (x, y, z, ry, rx) => { const c = Math.cos(ry), s = Math.sin(ry), cb = Math.cos(rx), sb = Math.sin(rx), m = new Float32Array(16);
    m[0] = c; m[1] = 0; m[2] = -s; m[4] = s * sb; m[5] = cb; m[6] = c * sb; m[8] = s * cb; m[9] = -sb; m[10] = c * cb; m[12] = x; m[13] = y; m[14] = z; m[15] = 1; return m; };
  const tmpM = new Float32Array(16);
  function common(pr, env, vp) {
    pr.use().u('uVP', vp || VP).u('uCam', eye).u('uSun', W.sun).u('uSunCol', env.sunCol).u('uSkyZ', env.skyZ).u('uSkyH', env.skyH).u('uBounce', env.bounce)
      .u('uFog', env.fog).u('uTime', A.time).u('uNight', env.night).u('uCloud', env.cloud).u('uShadowVP', lightVP).u('uShadowOn', 1).u('uShadow', shadowRT.depth);
    return pr;
  }
  function drawCars(pr, shadow) {
    for (const c of Cars.list) {
      if (!shadow) { if (V3.len(V3.sub(c.pos, eye)) > 600) continue;
        pr.u('uPaintA', c.paint[0]).u('uPaintB', c.paint[1]).u('uPaintC', c.paint[2]).u('uStyle', c.style).u('uNum', c.num).u('uBrake', c.brk > 0.3 && c.vx > 2 ? 1 : 0).u('uHead', A.state === 'garage' ? 1 : (Track.def.env.night ? 1 : 0.35)).u('uBoost', c.boosting ? 1 : 0).u('uKind', c.kind).u('uSpin', smooth(12, 45, Math.abs(c.vx))); }
      pr.u('uModel', c.M); GL.draw(carMesh[c.kind]);
      for (let w = 0; w < 4; w++) {
        const left = w % 2 === 0, front = w < 2, st = front ? -c.steer * 0.36 : 0;
        const m = TR(left ? 0.815 : -0.815, 0.345, front ? 1.45 : -1.45, (left ? 0 : PI) + st, (left ? 1 : -1) * c.wheel);
        pr.u('uModel', M4.mul(c.M, m, tmpM)); GL.draw(wheelMesh);
      }
    }
  }
  function render(dt) {
    const env = Track.def.env, q = QL[A.quality];
    // size: the drawing buffer follows the window, within the level's pixel budget
    let dpr = Math.min(window.devicePixelRatio || 1, q.dpr); const cw = canvas.clientWidth, ch = canvas.clientHeight; if (!cw || !ch) return;
    if (cw * ch * dpr * dpr > q.px) dpr = Math.sqrt(q.px / (cw * ch));
    const w = Math.max(2, Math.round(cw * dpr)), h = Math.max(2, Math.round(ch * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    Post.resize(w, h, q.msaa);
    W.sun = V3.norm(env.sun);
    const proj = M4.persp(fov * PI / 180, w / h, 0.35, 7000), view = M4.lookAt(eye, at, upV); VP = M4.mul(proj, view);
    const fwdV = V3.norm(V3.sub(at, eye));
    // shadow map: an orthographic box round the ground ahead of the lens, snapped to its own texels so the edges do not crawl
    {
      const R = A.state === 'garage' ? 18 : A.attract ? 90 : 62, D = env.look === 0 ? 900 : 320, focus = A.state === 'garage' && Cars.player ? Cars.player.pos.slice() : V3.madd(eye, [fwdV[0], 0, fwdV[2]], R * 0.72);
      const lv = M4.lookAt(V3.madd(focus, W.sun, D), focus, Math.abs(W.sun[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0]), lp = M4.ortho(-R, R, -R, R, 1, D * 2);
      lightVP = M4.mul(lp, lv); const half = shadowSize / 2, ox = lightVP[12] * half, oy = lightVP[13] * half;
      lightVP[12] += (Math.round(ox) - ox) / half; lightVP[13] += (Math.round(oy) - oy) / half;
      GL.bind(shadowRT); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2.2, 5);
      P.depth.use().u('uVP', lightVP).u('uModel', ID);
      if (env.look !== 1 && env.look !== 3) GL.draw(W.terrain);
      GL.draw(W.track); GL.draw(W.scenery); drawCars(P.depth, true);
      gl.disable(gl.POLYGON_OFFSET_FILL);
    }
    GL.bind(Post.scene); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(false); common(P.sky, env).u('uInvVP', M4.invert(VP)); gl.bindVertexArray(A.triVao || (A.triVao = gl.createVertexArray())); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.depthMask(true);
    common(P.terr, env).u('uT0', env.t0).u('uT1', env.t1).u('uT2', env.t2).u('uLook', env.look).u('uSea', env.sea); GL.draw(W.terrain);
    if (W.sea) { common(P.sea, env); GL.draw(W.sea); }
    common(P.track, env).u('uShoulder', env.shoulderCol).u('uWallCol', env.wallCol).u('uLen', Track.len).u('uGrass', env.grass).u('uAccent', env.accent).u('uWet', env.wet || 0); GL.draw(W.track);
    common(P.lit, env).u('uModel', ID).u('uGlow', 1); GL.draw(W.scenery);
    // the start lights on the gantry
    if (W.gantry) { const g = W.gantry, L = Race.lights, on = Race.state === 'grid' || (Race.state === 'run' && Race.t < 3);
      for (let i = 0; i < 5; i++) { const x = (i - 2) * 1.5, lit = on && (L === 6 || i < L); const m = M4.basis(V3.madd(V3.madd(g.o, g.ex, x), [0, 1, 0], 6.9), g.ex, g.ez, [0, -1, 0]); m[12] -= g.ez[0] * 0.55; m[13] -= 0; m[14] -= g.ez[2] * 0.55;
        P.lit.u('uModel', m).u('uGlow', lit ? 1 : 0.02); GL.draw(L === 6 && on ? lampG : lampR); } P.lit.u('uGlow', 1); }
    const right = V3.norm(V3.cross(fwdV, upV)), up2 = V3.cross(right, fwdV);
    if (crowdMesh.instances) { common(P.crowd, env).u('uRight', V3.norm([right[0], 0, right[2]])).u('uCheer', Math.min(1, A.cheer + 0.25)); GL.draw(crowdMesh); }
    // contact shadows, then the cars
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -3);
    common(P.blob, env).u('uTint', [0, 0, 0, 0.62]);
    for (const c of Cars.list) { const m = Float32Array.from(c.M); m[12] += c.up[0] * 0.03; m[13] += c.up[1] * 0.03; m[14] += c.up[2] * 0.03; P.blob.u('uModel', m); GL.draw(blobMesh); }
    if (env.night) {                 // light on the road: the pool of the head lamps, and on the street the glow under the sills
      gl.blendFunc(gl.ONE, gl.ONE);
      for (const c of Cars.list) { if (V3.len(V3.sub(c.pos, eye)) > 260) continue;
        const m = Float32Array.from(c.M); for (let k = 0; k < 3; k++) { m[k] *= 2.1; m[8 + k] *= 2.6; m[12 + k] += c.fwd[k] * 9.5 + c.up[k] * 0.04; }
        P.blob.u('uModel', m).u('uTint', [0.5, 0.46, 0.36, 0.34]); GL.draw(blobMesh);
        if (env.city) { const u = Float32Array.from(c.M), g = c.isPlayer || c === Cars.player ? [1, 0.25, 0.05] : c.paint[2]; for (let k = 0; k < 3; k++) { u[k] *= 1.25; u[8 + k] *= 1.08; u[12 + k] += c.up[k] * 0.05; }
          P.blob.u('uModel', u).u('uTint', [g[0], g[1], g[2], c.boosting ? 1.5 : 0.8]); GL.draw(blobMesh); } }
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); P.blob.u('uTint', [0, 0, 0, 0.62]);
    }
    Skid.flush(); if (Skid.mesh.count) { common(P.skid, env); GL.draw(Skid.mesh); }
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.BLEND); gl.depthMask(true);
    common(P.car, env).u('uAtlas', atlas); drawCars(P.car, false);
    // particles
    const inst = FX.update(dt);
    if (FX.n) { GL.setInstances(partMesh, inst, FX.n); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      common(P.part, env).u('uRight', right).u('uUp', up2); GL.draw(partMesh); gl.disable(gl.BLEND); gl.depthMask(true); }
    // lens: where the sun sits in the frame
    let sunS = [0, 0, 0, w / h];
    if (!env.night) { const sp = M4.xform(VP, V3.madd(eye, W.sun, 1000)); if (sp[3] > 0) { const x = sp[0] / sp[3], y = sp[1] / sp[3]; const vis = smooth(1.25, 0.8, Math.max(Math.abs(x), Math.abs(y))); sunS = [x * 0.5 + 0.5, y * 0.5 + 0.5, vis, w / h]; } }
    const p = Cars.player, sp = p ? Math.abs(p.vx) : 0;
    Post.run({ exposure: env.exposure * (A.state === 'garage' ? 1.18 : 1), speed: A.attract || A.state === 'pause' || A.state === 'garage' ? 0 : smooth(45, 100, sp) * (A.cam === 2 ? 0.7 : 1), time: A.time, turbo: p && p.boosting && !A.attract ? 1 : 0,
      bloom: A.state === 'garage' ? 0.28 : env.city ? 0.22 : env.night ? 0.16 : 0.11, vignette: A.state === 'garage' ? 0.58 : 0.55, flash: A.flash, sat: A.state === 'garage' ? 1.28 : 1.12, sun: sunS });
  }
  // ---- for scripts and tests: window.__race
  window.__race = { A, Cars, Race, Track, FX, get eye() { return eye; }, sim(sec, fn) { const H = 1 / 120; for (let t = 0; t < sec; t += H) { const i = fn ? fn(Cars.player, t) : { thr: 1, brk: 0, steer: 0, drift: false, boost: false }; Race.step(H, i); Cars.events.length = 0; } },
    tick(sec, fn) { const old = Input.poll; if (fn) Input.poll = () => fn(Cars.player); for (let t = 0; t < sec; t += 1 / 60) { A.time += 1 / 60; step(1 / 60); camera(1 / 60); FX.update(1 / 60); } Input.poll = old; },
    snap() { camDir = Cars.player.fwd.slice(); fov = 70; }, view(e, a, f) { A.freeCam = e ? { e, a, f: f || 50 } : null; } };
  return A;
})();
if (document.readyState === 'loading') addEventListener('DOMContentLoaded', () => App.init()); else App.init();
