/* AUDIBLE (deckbuilder) — retro top-down field: shows the defense's look and animates each play. */
(function (D) {
  'use strict';
  var W = 480, H = 164, XS = 10, YS = 2.75, VIEW = W / XS, FV = {}, cam = 0, raf = null;
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function camFor(yd) { return clamp(yd + 10 - 13, 0, 120 - VIEW); }

  // Players for a formation. Positions are [lateral, yards past the line of scrimmage].
  FV.scene = function (los, look, pkg) {
    var off = [], def = [], P = D.PACKAGES[pkg], i, tell = look.tell || '';
    function o(k, lat, d) { off.push({ k: k, lat: lat, yd: los + d }); }
    function d(k, lat, dep) { def.push({ k: k, lat: lat, yd: Math.min(109, los + dep) }); }
    [-5, -2.5, 0, 2.5, 5].forEach(function (l) { o('OL', l, -0.7); });
    o('QB', 0, -4); o('RB', 0, -6.5); o('X', -22, -0.7); o('Z', 22, -1.3); o('Y', 8, -0.7); o('H', -14, -1.6);
    var wide = tell.indexOf('wide') >= 0, creep = tell.indexOf('creeping toward') >= 0;
    for (i = 0; i < P.dl; i++) {
      var l = (i - (P.dl - 1) / 2) * (P.dl === 6 ? 2.8 : 3.4);
      if (wide && (i === 0 || i === P.dl - 1)) l *= 1.9;
      d('DL', l, 0.9);
    }
    for (i = 0; i < P.lb; i++) d('LB', (i - (P.lb - 1) / 2) * 6.5, creep ? 2.2 : 4.5);
    var cd = look.corners === 'press' ? 1.3 : (tell.indexOf('cushion') >= 0 ? 9 : 6.5);
    d('CB', -22, cd); d('CB', 22, cd);
    if (P.cb >= 3) d('CB', -14, look.corners === 'press' ? 1.6 : 5);
    if (P.cb >= 4) d('CB', 13, look.corners === 'press' ? 1.6 : 5);
    if (P.s === 2) {
      var deep = tell.indexOf('very deep') >= 0 ? 17 : 13;
      if (look.shell === 2) { d('S', -11, deep); d('S', 11, tell.indexOf('creeping down') >= 0 ? 9.5 : deep); }
      else if (look.shell === 1) { d('S', 0, 14); d('S', 8, look.box > P.box ? 3.4 : 7.5); }
      else { d('S', -8, 6); d('S', 8, 6); }
    }
    return { off: off, def: def };
  };

  function draw(cv, st) {
    var ctx = cv.getContext('2d'), k, yd;
    function X(y) { return Math.round((y + 10 - st.cam) * XS); }
    function Y(l) { return Math.round(H / 2 + l * YS); }
    ctx.fillStyle = '#145c20'; ctx.fillRect(0, 0, W, H);
    for (k = 0; k < 20; k++) { ctx.fillStyle = k % 2 ? '#1f8f2e' : '#2aa53b'; ctx.fillRect(X(k * 5), Y(-27), 5 * XS, Y(27) - Y(-27)); }
    ctx.fillStyle = '#1c2f5e'; ctx.fillRect(X(-10), Y(-27), 10 * XS, Y(27) - Y(-27));
    ctx.fillStyle = st.color || '#8a1f1f'; ctx.fillRect(X(100), Y(-27), 10 * XS, Y(27) - Y(-27));
    ctx.fillStyle = 'rgba(255,255,255,.8)';
    for (yd = 0; yd <= 100; yd += 5) ctx.fillRect(X(yd), Y(-27), yd % 10 ? 1 : 2, Y(27) - Y(-27));
    ctx.fillRect(X(-10), Y(-27), 120 * XS, 2); ctx.fillRect(X(-10), Y(27) - 2, 120 * XS, 2);
    ctx.font = '10px "Press Start 2P", "Courier New", monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = 'rgba(255,255,255,.6)';
    for (yd = 10; yd <= 90; yd += 10) { ctx.fillText(String(yd <= 50 ? yd : 100 - yd), X(yd), Y(-20)); ctx.fillText(String(yd <= 50 ? yd : 100 - yd), X(yd), Y(20)); }
    ctx.fillStyle = '#3aa0ff'; ctx.fillRect(X(st.los) - 1, Y(-27), 3, Y(27) - Y(-27));
    if (st.fd && st.fd < 100) { ctx.fillStyle = '#ffd91a'; ctx.fillRect(X(st.fd) - 1, Y(-27), 3, Y(27) - Y(-27)); }
    function man(p, fill, edge) {
      var x = X(p.yd), y = Y(p.lat), big = p.k === 'OL' || p.k === 'DL', s = big ? 7 : 6;
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(x - s / 2 + 1, y - s / 2 + 2, s, s);
      ctx.fillStyle = edge; ctx.fillRect(x - s / 2 - 1, y - s / 2 - 1, s + 2, s + 2);
      ctx.fillStyle = fill; ctx.fillRect(x - s / 2, y - s / 2, s, s);
      if (p.hl) { ctx.fillStyle = p.hl; ctx.fillRect(x - 1, y - s / 2 - 6, 3, 3); }
    }
    st.def.forEach(function (p) { man(p, st.color === '#2a2a2a' ? '#777' : '#ff5a5a', '#400'); });
    st.off.forEach(function (p) { man(p, p.k === 'QB' ? '#ffd91a' : '#f4f1e8', '#14213d'); });
    if (st.ball) {
      var b = st.ball, bx = X(b.yd), by = Y(b.lat) - Math.round((b.h || 0) * 14);
      if (b.h) { ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(bx - 2, Y(b.lat) + 1, 4, 2); }
      ctx.fillStyle = '#5a2c0e'; ctx.fillRect(bx - 3, by - 2, 6, 4); ctx.fillStyle = '#c9772f'; ctx.fillRect(bx - 2, by - 1, 4, 2);
    }
    ctx.fillStyle = 'rgba(0,0,0,.14)'; for (k = 1; k < H; k += 2) ctx.fillRect(0, k, W, 1);
  }

  FV.show = function (cv, b) {
    if (raf) { cancelAnimationFrame(raf); raf = null; }
    var sc = FV.scene(b.ballOn, b.intent.look, b.intent.pkg);
    cam = camFor(b.ballOn);
    draw(cv, { cam: cam, los: b.ballOn, fd: b.ballOn + b.dist, off: sc.off, def: sc.def, ball: { lat: 0, yd: b.ballOn - 0.3 }, color: FV.color });
  };

  function path(pts) { // pts: [t, lat, yd]...
    return function (t) {
      if (t <= pts[0][0]) return { lat: pts[0][1], yd: pts[0][2] };
      for (var i = 1; i < pts.length; i++) if (t <= pts[i][0]) { var a = pts[i - 1], c = pts[i], u = (t - a[0]) / Math.max(1e-6, c[0] - a[0]); return { lat: lerp(a[1], c[1], u), yd: lerp(a[2], c[2], u) }; }
      var l = pts[pts.length - 1]; return { lat: l[1], yd: l[2] };
    };
  }
  // pre: { ballOn, dist, look, pkg }  res: result from D.snap
  FV.animate = function (cv, pre, res, fast) {
    var los = pre.ballOn, sc = FV.scene(los, pre.look, pre.pkg), ev = res.ev, tag = ev.tag, side = Math.random() < 0.5 ? -1 : 1;
    function get(k, s2) { var c = sc.off.filter(function (p) { return p.k === k; }); return c[s2 || 0]; }
    var qb = get('QB'), paths = [], ballFn, end, yards = Math.max(-8, res.yards || 0), carrier = null;
    function move(p, pts) { paths.push({ p: p, f: path([[0, p.lat, p.yd]].concat(pts)) }); }
    sc.off.forEach(function (p) { if (p.k === 'OL') move(p, [[0.3, p.lat, p.yd + (ev.run ? 1.2 : -1)]]); });
    if (res.type === 'sack') {
      move(qb, [[0.35, 0, los - 6], [0.8, side * 1.5, los - 6.5]]); carrier = qb; end = { lat: side * 1.5, yd: los - 6.5 };
      ballFn = function (t) { var q = paths[paths.length - 1].f(t); return { lat: q.lat, yd: q.yd }; };
    } else if (ev.run) {
      carrier = (ev.card.id === 'sneak' || ev.card.id === 'scramble') ? qb : get('RB');
      var lane = tag === 'run-in' ? side * 1.5 : tag === 'run-opt' ? side * 9 : side * 17;
      if (ev.card.id === 'scramble') lane = side * 12;
      end = { lat: clamp(lane * 1.1, -24, 24), yd: los + yards };
      move(carrier, [[0.35, lane, los - 0.8], [1, end.lat, end.yd]]);
      var cf = paths[paths.length - 1].f; ballFn = function (t) { return cf(Math.max(t, 0.12)); };
    } else {
      var recv = tag === 'screen' ? get('RB') : tag === 'deep' ? get(side < 0 ? 'X' : 'Z') : get(side < 0 ? 'H' : 'Y');
      var depth = tag === 'screen' ? -2 : Math.max(2, (res.type === 'gain' ? yards : ev.yards) * 0.75);
      var cp = { lat: tag === 'screen' ? side * 11 : recv.lat * 0.8, yd: Math.min(108, los + depth) };
      move(qb, [[0.3, 0, los - 7]]);
      var qf = paths[paths.length - 1].f;
      end = res.type === 'gain' ? { lat: cp.lat * 0.85, yd: los + yards } : cp;
      move(recv, res.type === 'gain' ? [[0.62, cp.lat, cp.yd], [1, end.lat, end.yd]] : [[0.62, cp.lat + (res.type === 'inc' ? 1.5 : 0), cp.yd - (res.type === 'inc' ? 1 : 0)], [1, cp.lat, cp.yd + 3]]);
      var rf = paths[paths.length - 1].f; carrier = res.type === 'gain' ? recv : null;
      ballFn = function (t) {
        if (t < 0.36) return qf(t);
        if (t < 0.62) { var u = (t - 0.36) / 0.26, a = qf(0.36); return { lat: lerp(a.lat, cp.lat, u), yd: lerp(a.yd, cp.yd, u), h: Math.sin(u * Math.PI) }; }
        if (res.type === 'gain') return rf(t);
        if (res.type === 'int' && picker) return pf(t);
        return { lat: cp.lat + 1, yd: cp.yd + Math.min(2, (t - 0.62) * 8) };
      };
    }
    // defense converges
    var order = sc.def.slice().sort(function (a, c) { return Math.hypot(a.lat - end.lat, (a.yd - end.yd) * 2) - Math.hypot(c.lat - end.lat, (c.yd - end.yd) * 2); });
    var picker = null, pf = null;
    order.forEach(function (p, i) {
      if (res.type === 'int' && i === 0) { picker = p; move(p, [[0.62, end.lat, end.yd], [1, end.lat * 0.8, end.yd - 6]]); pf = paths[paths.length - 1].f; return; }
      if (i < 2 && res.type !== 'inc' && !res.td) move(p, [[0.3, p.lat, p.yd], [1, end.lat + (i ? 1.2 : -1.2), end.yd + 0.6]]);
      else if (p.k === 'DL' && !ev.run) move(p, [[1, lerp(p.lat, qb.lat, 0.5), lerp(p.yd, los - 6, 0.45)]]);
      else move(p, [[0.3, p.lat, p.yd], [1, lerp(p.lat, end.lat, 0.45), lerp(p.yd, end.yd, 0.45)]]);
    });
    var dur = fast ? 1 : (tag === 'deep' && res.type !== 'sack' ? 1500 : 1150), t0 = null;
    if (carrier) carrier.hl = '#ffd91a';
    return new Promise(function (resolve) {
      function frame(ts) {
        if (t0 === null) t0 = ts;
        var t = Math.min(1, (ts - t0) / dur);
        paths.forEach(function (m) { var q = m.f(t); m.p.lat = q.lat; m.p.yd = q.yd; });
        var bl = ballFn(t);
        cam += (camFor(clamp(bl.yd, los - 4, 100)) - cam) * 0.12;
        draw(cv, { cam: cam, los: los, fd: los + pre.dist, off: sc.off, def: sc.def, ball: bl, color: FV.color });
        if (t < 1) raf = requestAnimationFrame(frame); else { raf = null; resolve(); }
      }
      raf = requestAnimationFrame(frame);
    });
  };
  D.FV = FV;
})(window.AD = window.AD || {});
