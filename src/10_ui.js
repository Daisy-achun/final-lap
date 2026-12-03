// ---------------------------------------------------------------- ui: title, garage, HUD, pause, results
const UI = (() => {
  const U = { cur: '', opts: { track: 3, diff: 1, laps: 3, paint: 0 }, outlines: [], app: null };
  const $ = id => document.getElementById(id), el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
  try { Object.assign(U.opts, JSON.parse(localStorage.getItem('fl.opts') || '{}')); } catch (e) { }
  const save = () => { try { localStorage.setItem('fl.opts', JSON.stringify(U.opts)); } catch (e) { } };
  const LAYERS = ['title', 'setup', 'pause', 'results', 'info', 'hud', 'boot'];
  U.show = function (...names) { for (const l of LAYERS) $(l).classList.toggle('on', names.includes(l)); U.cur = names[0] || ''; };
  U.boot = function (on, text) { $('boot').classList.toggle('on', on); if (text) $('bootT').textContent = text; };
  const css = c => 'rgb(' + c.map(x => Math.round(Math.pow(clamp(x, 0, 1), 1 / 2.2) * 255)).join(',') + ')';
  U.css = css;
  const btn = (label, cls, fn) => { const b = el('button', cls, label); b.addEventListener('click', e => { e.stopPropagation(); Sound.start(); Sound.beep(660, 0.05, 0.08, 'triangle'); fn(); }); return b; };
  U.init = function (app) {
    U.app = app; document.documentElement.lang = I18N.lang;
    U.texts();
    $('pauseBtn').addEventListener('click', () => app.pause());
    const r = $('rpm'); for (let i = 0; i < 14; i++) r.appendChild(el('i'));
    Input.bindTouch();
  };
  U.texts = function () {
    $('tA').textContent = T('title'); $('tB2').textContent = T('titleSub'); $('tTag').textContent = T('tagline'); document.title = T('title') + ' · ' + T('titleSub');
    $('hLapK').textContent = T('lap').toUpperCase(); $('hUnit').textContent = T('kmh'); $('hTurbo').textContent = T('turbo');
    $('tB').textContent = I18N.lang === 'zh' ? '刹车' : 'BRK'; $('tD').textContent = I18N.lang === 'zh' ? '漂移' : 'DRIFT'; $('tT').textContent = T('turbo');
    const m = $('mainMenu'); m.innerHTML = '';
    m.appendChild(btn(T('start'), 'pri', () => U.setup(false)));
    m.appendChild(btn(T('trial'), '', () => U.setup(true)));
    m.appendChild(btn(T('help'), '', () => U.help('title')));
    m.appendChild(btn(T('settings'), '', () => U.settings('title')));
  };
  // ---- garage: pick the track, the field, the paint
  U.setup = function (trial) {
    const c = $('setupCard'), o = U.opts; c.innerHTML = '';
    c.appendChild(el('h2', '', trial ? T('trial') : T('start')));
    const row = (label, node) => { const r = el('div', 'row'); r.appendChild(el('label', '', label)); r.appendChild(node); c.appendChild(r); return r; };
    const tr = el('div', 'tracks');
    TRACKS.forEach((d, i) => {
      const b = el('button', 'tk' + (o.track === i ? ' on' : '')); let best = 0; try { best = +localStorage.getItem('fl.best.' + d.id) || 0; } catch (e) { }
      b.innerHTML = '<svg viewBox="0 0 100 60" preserveAspectRatio="xMidYMid meet"><path d="' + (U.outlines[i] || '') + '"/></svg><b>' + T('t' + i) + '</b><span>' + T('t' + i + 's') + '</span>' + (best ? '<em>' + fmtTime(best) + '</em>' : '');
      b.addEventListener('click', () => { o.track = i; save(); U.setup(trial); U.app.preview(i); }); tr.appendChild(b);
    });
    row(T('track'), tr);
    const chips = (vals, cur, lab, set) => { const w = el('div', 'chips'); vals.forEach((v, i) => { const b = el('button', 'chip' + (cur === v ? ' on' : ''), lab(v, i)); b.addEventListener('click', () => { set(v); save(); U.setup(trial); }); w.appendChild(b); }); return w; };
    if (!trial) row(T('diff'), chips([0, 1, 2], o.diff, v => T('d' + v), v => o.diff = v));
    row(T('laps'), chips([2, 3, 5], o.laps, v => v, v => o.laps = v));
    const sw = el('div', 'chips'); LIVERY.forEach((p, i) => { const b = el('button', 'sw' + (o.paint === i ? ' on' : '')); b.style.background = 'linear-gradient(115deg,' + css(p[0]) + ' 0 58%,' + css(p[1]) + ' 58% 100%)'; b.addEventListener('click', () => { o.paint = i; save(); U.setup(trial); }); sw.appendChild(b); });
    row(T('paint'), sw);
    const a = el('div', 'acts'); a.appendChild(btn(T('go'), 'btn pri', () => U.app.startRace(Object.assign({}, o, { trial })))); a.appendChild(btn(T('back'), 'btn', () => U.show('title'))); c.appendChild(a);
    U.show('setup');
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
