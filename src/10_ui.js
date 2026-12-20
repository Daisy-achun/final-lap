// ---------------------------------------------------------------- ui: title, garage, HUD, pause, results
const UI = (() => {
  const U = { cur: '', opts: { track: 0, diff: 1, laps: 3, paint: 0, car: 0 }, outlines: [], app: null, trial: false };
  const $ = id => document.getElementById(id), el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
  try { Object.assign(U.opts, JSON.parse(localStorage.getItem('fl.opts') || '{}')); } catch (e) { }
  const save = () => { try { localStorage.setItem('fl.opts', JSON.stringify(U.opts)); } catch (e) { } };
  const LAYERS = ['title', 'setup', 'pause', 'results', 'info', 'hud', 'boot'];
  U.show = function (...names) { for (const l of LAYERS) $(l).classList.toggle('on', names.includes(l)); U.cur = names[0] || ''; $('setup').classList.toggle('garage-ui', names.includes('setup')); };
  U.boot = function (on, text) { $('boot').classList.toggle('on', on); if (text) $('bootT').textContent = text; };
  const css = c => 'rgb(' + c.map(x => Math.round(Math.pow(clamp(x, 0, 1), 1 / 2.2) * 255)).join(',') + ')';
  U.css = css;
  const btn = (label, cls, fn) => { const b = el('button', cls, label); b.addEventListener('click', e => { e.stopPropagation(); Sound.start(); Sound.beep(660, 0.05, 0.08, 'triangle'); fn(); }); return b; };
  U.init = function (app) {
    U.app = app; document.documentElement.lang = I18N.lang;
    U.texts();
    $('pauseBtn').addEventListener('click', () => app.pause());
    const begin = () => { if (U.cur !== 'title' || app.state !== 'title') return; Sound.start(); Sound.beep(660, 0.05, 0.08, 'triangle'); U.setup(false); };
    $('title').addEventListener('click', begin);
    $('title').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); begin(); } });
    const r = $('rpm'); for (let i = 0; i < 14; i++) r.appendChild(el('i'));
    Input.bindTouch();
  };
  U.texts = function () {
    $('tA').textContent = T('title'); $('tB2').textContent = T('titleSub'); $('tTag').textContent = T('tagline'); document.title = T('title') + ' · ' + T('titleSub');
    $('tTap').textContent = T('tapStart');
    $('hLapK').textContent = T('lap').toUpperCase(); $('hUnit').textContent = T('kmh'); $('hTurbo').textContent = T('turbo');
    $('tB').textContent = I18N.lang === 'zh' ? '刹车' : 'BRK'; $('tD').textContent = I18N.lang === 'zh' ? '漂移' : 'DRIFT'; $('tT').textContent = T('turbo');
  };
  // ---- 3D garage HUD (Fast & Furious style): live WebGL car + orbit drag, thin chrome overlay
  U.setup = function (trial) {
    U.trial = !!trial;
    const o = U.opts; if (o.car == null) o.car = 0;
    U.app.openGarage(Object.assign({}, o, { trial: false })); // showcase always solo; real trial flag applied on GO
    U.refreshGarage();
    U.show('setup');
  };
  U.refreshGarage = function () {
    const c = $('setupCard'), o = U.opts, i = clamp(o.car | 0, 0, ROSTER.length - 1); c.innerHTML = '';
    const top = el('div', 'gTop');
    top.appendChild(el('div', 'gHint', T('garageHint')));
    const nav = el('div', 'gNav');
    nav.appendChild(btn('‹', '', () => U.cycleCar(-1)));
    nav.appendChild(btn('›', '', () => U.cycleCar(1)));
    top.appendChild(nav); c.appendChild(top);
    c.appendChild(el('div', 'gStage'));
    const bottom = el('div', 'gBottom');
    bottom.appendChild(el('div', 'gName', T('car' + i) + '<small>' + T('car' + i + 's') + ' · ' + T('garageDrag') + '</small>'));
    const dots = el('div', 'gDots');
    ROSTER.forEach((r, k) => {
      const d = el('button', 'gDot' + (k === i ? ' on' : '')); d.style.background = css(r.paint[0]); d.title = T('car' + k);
      d.addEventListener('click', () => { o.car = k; o.paint = k; save(); U.app.setGarageCar(k); U.refreshGarage(); });
      dots.appendChild(d);
    });
    bottom.appendChild(dots);
    const tr = el('div', 'gRow'); tr.appendChild(el('label', '', T('track')));
    const tracks = el('div', 'gTracks');
    TRACKS.forEach((d, ti) => {
      const b = el('button', (o.track === ti ? 'on' : ''), T('t' + ti));
      b.addEventListener('click', () => { o.track = ti; save(); U.app.openGarage(Object.assign({}, o, { trial: false })); U.refreshGarage(); });
      tracks.appendChild(b);
    });
    tr.appendChild(tracks); bottom.appendChild(tr);
    const chip = (on, label, fn) => { const b = el('button', 'chip' + (on ? ' on' : ''), label); b.style.cssText = 'font-family:var(--f-d);font-weight:700;font-size:14px;letter-spacing:.08em;padding:.3em .85em;border:1px solid var(--hair);background:rgba(10,11,14,.5);color:var(--dim)'; if (on) b.style.cssText += ';color:#fff;border-color:var(--red);background:rgba(232,40,28,.45)'; b.addEventListener('click', fn); return b; };
    const mode = el('div', 'gRow'); mode.appendChild(el('label', '', I18N.lang === 'zh' ? '模式' : 'Mode'));
    mode.appendChild(chip(!U.trial, T('start'), () => { U.trial = false; U.refreshGarage(); }));
    mode.appendChild(chip(!!U.trial, T('trial'), () => { U.trial = true; U.refreshGarage(); }));
    bottom.appendChild(mode);
    const row2 = el('div', 'gRow');
    if (!U.trial) {
      row2.appendChild(el('label', '', T('diff')));
      [0, 1, 2].forEach(v => row2.appendChild(chip(o.diff === v, T('d' + v), () => { o.diff = v; save(); U.refreshGarage(); })));
    }
    row2.appendChild(el('label', '', T('laps')));
    [2, 3, 5].forEach(v => row2.appendChild(chip(o.laps === v, '' + v, () => { o.laps = v; save(); U.refreshGarage(); })));
    bottom.appendChild(row2);
    const acts = el('div', 'gActs');
    acts.appendChild(btn(T('go'), 'btn pri', () => U.app.startRace(Object.assign({}, o, { trial: U.trial }))));
    acts.appendChild(btn(T('back'), 'btn', () => U.app.toTitle()));
    bottom.appendChild(acts); c.appendChild(bottom);
  };
  U.cycleCar = function (dir) {
    const o = U.opts, n = ROSTER.length; o.car = (o.car + dir + n) % n; o.paint = o.car; save();
    U.app.setGarageCar(o.car); U.refreshGarage();
  };
  U.help = function (back) {
    const c = $('infoCard'); c.innerHTML = ''; c.appendChild(el('h2', '', T('help')));
    const g = el('div', 'help'); for (const [k, v] of T('helpRows')) { g.appendChild(el('b', '', k)); g.appendChild(el('span', '', v)); } c.appendChild(g);
    const a = el('div', 'acts'); a.appendChild(btn(T('back'), 'btn pri', () => back === 'pause' ? U.pause() : U.show('title'))); c.appendChild(a); U.show('info');
  };
  U.settings = function (back) {
    const c = $('infoCard'); c.innerHTML = ''; c.appendChild(el('h2', '', T('settings')));
    const row = (label, node) => { const r = el('div', 'row'); r.appendChild(el('label', '', label)); r.appendChild(node); c.appendChild(r); };
    const chips = (vals, cur, lab, set) => { const w = el('div', 'chips'); vals.forEach(v => { const b = el('button', 'chip' + (cur === v ? ' on' : ''), lab(v)); b.addEventListener('click', () => { set(v); U.settings(back); }); w.appendChild(b); }); return w; };
    row(T('quality'), chips([0, 1, 2], U.app.quality, v => T('q' + v), v => U.app.setQuality(v)));
    const slider = (val, fn) => { const s = el('input'); s.type = 'range'; s.min = 0; s.max = 1; s.step = 0.05; s.value = val; s.addEventListener('input', () => { Sound.start(); fn(+s.value); Sound.vol(); }); return s; };
    row(T('music'), slider(Sound.musVol, v => Sound.musVol = v)); row(T('sfx'), slider(Sound.sfxVol, v => Sound.sfxVol = v));
    row(T('lang'), chips(['zh', 'en'], I18N.lang, v => v === 'zh' ? '中文' : 'English', v => { I18N.set(v); U.texts(); }));
    const a = el('div', 'acts'); a.appendChild(btn(T('back'), 'btn pri', () => back === 'pause' ? U.pause() : U.show('title'))); c.appendChild(a); U.show('info');
  };
  U.pause = function () {
    const c = $('pauseCard'); c.innerHTML = ''; c.appendChild(el('h2', '', T('paused')));
    const m = el('div', 'menu'); m.appendChild(btn(T('resume'), 'pri', () => U.app.resume())); m.appendChild(btn(T('restart'), '', () => U.app.restart()));
    m.appendChild(btn(T('help'), '', () => U.help('pause'))); m.appendChild(btn(T('settings'), '', () => U.settings('pause'))); m.appendChild(btn(T('quit'), '', () => U.app.toTitle())); c.appendChild(m);
    U.show('pause');
  };
  U.results = function (race) {
    const c = $('resCard'), P = Cars.player, lead = race.order[0]; c.innerHTML = '';
    const head = race.trial ? T('fin') : P.place === 1 ? T('won') : P.place <= 3 ? T('podium') : T('fin');
    const line = P.place <= 3 && !race.trial ? T('lines')[(P.place - 1) % 3] : '';
    const bestLap = Math.min(...P.lapT);
    c.appendChild(el('h2', '', (race.trial ? '' : 'P' + P.place + ' · ') + head + '<small>' + [line, T('best') + ' ' + fmtTime(bestLap) + (race.best && Math.abs(race.best - bestLap) < 1e-6 ? ' · ' + T('newBest') : '')].filter(Boolean).join(' — ') + '</small>'));
    const t = el('table', 'res');
    race.order.forEach((car, i) => {
      const tr = el('tr', car === P ? 'me' : ''), bl = car.lapT.length ? fmtTime(Math.min(...car.lapT)) : '';
      const tot = car.finished ? (car === lead ? fmtTime(car.finishT) : '+' + (car.finishT - lead.finishT).toFixed(3)) : '+' + Math.max(0.1, (race.laps * Track.len - car.prog) / Math.max(30, car.vT) + race.t - lead.finishT).toFixed(1);
      tr.innerHTML = '<td>' + (i + 1) + '</td><td><i style="background:' + css(car.paint[0][0] + car.paint[0][1] + car.paint[0][2] < 0.12 ? car.paint[1] : car.paint[0]) + '"></i></td><td>' + car.name + '</td><td>' + bl + '</td><td>' + tot + '</td>'; t.appendChild(tr);
    });
    c.appendChild(t);
    const a = el('div', 'acts'); a.appendChild(btn(T('retry'), 'btn pri', () => U.app.restart())); a.appendChild(btn(T('menu'), 'btn', () => U.app.toTitle())); c.appendChild(a);
    U.show('results');
  };
  // ---- HUD
  const cache = {}; const put = (id, v) => { if (cache[id] !== v) { cache[id] = v; $(id).textContent = v; } };
  let mapPath = null, mapT = null, towerKey = '';
  U.trackChanged = function () { mapPath = null; };
  U.outline = function () {          // the current track as an SVG path, for the garage cards
    const P = Track.P; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of P) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[2]); z1 = Math.max(z1, p[2]); }
    const sc = Math.min(92 / (z1 - z0), 52 / (x1 - x0)); let d = '';
    for (let i = 0; i < P.length; i += 6) d += (i ? 'L' : 'M') + (50 + (P[i][2] - (z0 + z1) / 2) * sc).toFixed(1) + ' ' + (30 + (P[i][0] - (x0 + x1) / 2) * sc).toFixed(1);
    return d + 'Z';
  };
  function drawMap(race) {
    const cv = $('map'), dpr = Math.min(devicePixelRatio || 1, 2), w = cv.clientWidth * dpr | 0; if (!w) return;
    if (cv.width !== w) { cv.width = cv.height = w; mapPath = null; }
    const g = cv.getContext('2d'), P = Track.P;
    if (!mapPath) {
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of P) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[2]); z1 = Math.max(z1, p[2]); }
      const sc = (w - 20 * dpr) / Math.max(x1 - x0, z1 - z0); mapT = p => [w / 2 - (p[0] - (x0 + x1) / 2) * sc, w / 2 - (p[2] - (z0 + z1) / 2) * sc];
      mapPath = new Path2D(); P.forEach((p, i) => { const q = mapT(p); i ? mapPath.lineTo(q[0], q[1]) : mapPath.moveTo(q[0], q[1]); }); mapPath.closePath();
    }
    g.clearRect(0, 0, w, w); g.lineJoin = 'round';
    g.strokeStyle = 'rgba(10,11,14,.6)'; g.lineWidth = 7 * dpr; g.stroke(mapPath); g.strokeStyle = 'rgba(245,242,234,.9)'; g.lineWidth = 2.6 * dpr; g.stroke(mapPath);
    const s0 = mapT(Track.P[0]); g.fillStyle = '#fff'; g.fillRect(s0[0] - 4 * dpr, s0[1] - 1.5 * dpr, 8 * dpr, 3 * dpr);
    for (const c of race.order.slice().reverse()) { const q = mapT(c.pos); g.beginPath(); g.arc(q[0], q[1], (c === Cars.player ? 4.6 : 3.2) * dpr, 0, 7); g.fillStyle = c === Cars.player ? '#ff2a1c' : css(c.paint[1]); g.fill(); if (c === Cars.player) { g.strokeStyle = '#fff'; g.lineWidth = 1.6 * dpr; g.stroke(); } }
  }
  U.hud = function (race, dt) {
    const p = Cars.player; if (!p) return;
    put('hPos', race.trial ? '' : p.place); put('hOf', race.trial ? '' : '/' + Cars.list.length);
    put('hLap', Math.min(race.laps, Math.max(1, p.lap + 1))); put('hLaps', '/' + race.laps);
    put('hTime', race.state === 'grid' ? fmtTime(0.0001).replace('0.000', '0.000') : fmtTime(p.finished ? p.finishT : race.t));
    put('hBest', race.best ? T('best') + ' ' + fmtTime(race.best) : '');
    put('hSpd', Math.round(Math.abs(p.vx) * 3.6)); put('hGear', p.vx < -0.5 ? 'R' : p.gear);
    const lit = Math.round(clamp((p.rpm - 1000) / 7800, 0, 1) * 14); if (cache.rpm !== lit) { cache.rpm = lit; const k = $('rpm').children; for (let i = 0; i < 14; i++) k[i].className = i < lit ? (i >= 11 ? 'on hot' : 'on') : ''; }
    $('hBar').style.width = (p.boost * 100).toFixed(1) + '%';
    const tb = $('turbo'); tb.classList.toggle('go', p.boosting); tb.classList.toggle('full', p.boost > 0.98);
    const ch = p.draft > 0.25 && p.vT > 30 ? T('draft') : (p.slip > 0.11 && Math.abs(p.vx) > 18 && !p.off ? T('drift') : ''); if (ch) put('hCharge', ch); $('hCharge').classList.toggle('on', !!ch);
    const L = $('lights'); L.classList.toggle('on', race.state === 'grid' || (race.state === 'run' && race.t < 1.2));
    if (cache.lights !== race.lights) { cache.lights = race.lights; [...L.children].forEach((e, i) => e.className = race.lights === 6 ? 'g' : i < race.lights ? 'r' : ''); }
    const wrong = race.state === 'run' && p.vT < -4; if (cache.wrong !== wrong) { cache.wrong = wrong; $('wrong').style.display = wrong ? 'block' : 'none'; $('wrong').textContent = T('wrong'); }
    // the timing tower: rebuilt only when the order changes, gaps a few times a second
    U.tw = (U.tw || 0) + dt;
    const key = race.order.map(c => c.i).join(',');
    if (!race.trial && (key !== towerKey || U.tw > 0.5)) {
      towerKey = key; U.tw = 0; const lead = race.order[0]; let h = '';
      race.order.forEach((c, i) => { h += '<div class="' + (c === p ? 'me' : '') + '"><b>' + (i + 1) + '</b><i style="background:' + css(c.paint[0][0] + c.paint[0][1] + c.paint[0][2] < 0.12 ? c.paint[1] : c.paint[0]) + '"></i><span>' + c.name + '</span><u>' + (i === 0 ? '' : '+' + Math.max(0, Race.gapTo(c, lead)).toFixed(1)) + '</u></div>'; });
      $('tower').innerHTML = h;
    } else if (race.trial && towerKey !== 'trial') { towerKey = 'trial'; $('tower').innerHTML = ''; }
    drawMap(race);
  };
  U.msg = function (text, sub) { const m = $('msg'); m.innerHTML = text + (sub ? '<small>' + sub + '</small>' : ''); m.classList.remove('show'); void m.offsetWidth; m.classList.add('show'); };
  U.fail = function (text) { const f = $('fail'); f.style.display = 'flex'; f.textContent = text; U.show(); };
  return U;
})();
