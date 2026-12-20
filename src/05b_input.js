// ---------------------------------------------------------------- input: keyboard, touch buttons, game pad
const Input = (() => {
  const I = { keys: {}, touch: { l: 0, r: 0, brk: 0, drift: 0, boost: 0 }, isTouch: false, st: { thr: 0, brk: 0, steer: 0, drift: false, boost: false }, on: {} };
  const map = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'drift', ShiftLeft: 'boost', ShiftRight: 'boost', KeyN: 'boost' };
  addEventListener('keydown', e => {
    const k = map[e.code]; if (k) { I.keys[k] = 1; e.preventDefault(); }
    if (e.repeat) return;
    const h = { KeyC: 'cam', Escape: 'pause', KeyP: 'pause', Enter: 'ok', KeyR: 'restart', KeyM: 'mute' }[e.code]; if (h && I.on[h]) I.on[h]();
    if (I.on.any) I.on.any();
  });
  addEventListener('keyup', e => { const k = map[e.code]; if (k) I.keys[k] = 0; });
  addEventListener('blur', () => { I.keys = {}; });
  I.bindTouch = function () {
    const bind = (id, key) => { const el = document.getElementById(id); if (!el) return;
      const dn = e => { e.preventDefault(); I.touch[key] = 1; el.classList.add('on'); }, up = e => { e.preventDefault(); I.touch[key] = 0; el.classList.remove('on'); };
      el.addEventListener('pointerdown', dn); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('pointerleave', up); };
    bind('tL', 'l'); bind('tR', 'r'); bind('tB', 'brk'); bind('tD', 'drift'); bind('tT', 'boost');
    addEventListener('touchstart', () => { if (!I.isTouch) { I.isTouch = true; document.body.classList.add('touch'); } }, { passive: true });
  };
  let padPrev = {};
  I.poll = function () {
    const k = I.keys, t = I.touch, s = I.st;
    s.steer = (k.right ? 1 : 0) - (k.left ? 1 : 0) + t.r - t.l;
    s.thr = k.up ? 1 : 0; s.brk = k.down ? 1 : 0 || t.brk;
    if (I.isTouch && !t.brk && !k.down) s.thr = 1;
    s.drift = !!(k.drift || t.drift); s.boost = !!(k.boost || t.boost);
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads) {
      if (!p || !p.connected) continue; const ax = p.axes[0] || 0, b = i => (p.buttons[i] ? p.buttons[i].value : 0);
      if (Math.abs(ax) > 0.18) s.steer = clamp(s.steer + Math.sign(ax) * Math.pow((Math.abs(ax) - 0.18) / 0.82, 1.9), -1, 1);
      if (b(14)) s.steer = -1; if (b(15)) s.steer = 1;
      s.thr = Math.max(s.thr, b(7), b(0)); s.brk = Math.max(s.brk, b(6), b(1) * 0); s.drift = s.drift || b(2) > 0.5 || b(1) > 0.5; s.boost = s.boost || b(5) > 0.5 || b(3) > 0.5;
      const edge = (i, name) => { const d = b(i) > 0.5; if (d && !padPrev[i] && I.on[name]) I.on[name](); if (d && !padPrev[i] && I.on.any) I.on.any(); padPrev[i] = d; };
      edge(9, 'pause'); edge(4, 'cam'); edge(0, 'ok'); break;
    }
    s.steer = clamp(s.steer, -1, 1);
    return s;
  };
  return I;
})();
