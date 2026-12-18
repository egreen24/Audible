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
  // ---- Play designs. Waypoints are [lateral, yards past the line]; 'Y' means "wherever the play ends". ----
  // Start spots: X (-22), H (-14, slot), Y (8, tight end), Z (22), QB (0,-4), RB (0,-6.5).
  var RUNS = {
    dive:     { car: 'RB', path: [[1, -2], [1.5, 'Y']] },
    wear:     { car: 'RB', path: [[-1, -2], [-1.5, 'Y']] },
    power:    { car: 'RB', path: [[-1, -5], [3.5, -1], [4, 'Y']], o: { Y: [[6, 0.5], [5, 2]], H: [[-10, -1.5], [3, -1.5], [4, 2]] } },
    counter:  { car: 'RB', path: [[-2.5, -5.5], [-1, -5], [3.5, -1], [4, 'Y']], o: { Y: [[9, 1], [10, 3]], QB: [[-1.5, -4.5], [-5, -7]] } },
    sneak:    { car: 'QB', path: [[0, -1], [0.3, 'Y']], o: { RB: [[0, -3], [0.5, 0]] } },
    rpo:      { car: 'RB', path: [[-1, -2.5], [-1.5, 'Y']], o: { H: [[-14, 3], [-8, 8]], QB: [[-0.8, -4.3], [-1.5, -5]] } },
    draw:     { car: 'RB', delay: 0.3, path: [[0, -6], [0.5, -2], [0.5, 'Y']], o: { QB: [[0, -6.5], [-1.5, -7]], X: [[-22, 14]], Z: [[22, 14]], H: [[-14, 12]], Y: [[8, 10]] } },
    sweep:    { car: 'RB', path: [[8, -5.5], [15, -1.5], [17, 'Y']], o: { Y: [[11, 1], [13, 3]], Z: [[21, 3], [19, 6]] } },
    stretch:  { car: 'RB', path: [[6, -5], [11, -1], [12.5, 'Y']], o: { Y: [[11, 0.5], [13, 3]] } },
    toss:     { car: 'RB', path: [[-8, -7], [-16, -2], [-18, 'Y']], o: { H: [[-16, 1], [-17, 4]], X: [[-21, 3], [-19, 6]], QB: [[-1, -4.5], [2, -6]] } },
    option:   { car: 'RB', path: [[6, -6], [13, -4], [15, -1], [16, 'Y']], o: { QB: [[5, -3.5], [9, -2], [9.5, 0]], Y: [[11, 1], [13, 4]] } },
    reverse:  { car: 'Z', path: [[12, -5], [-6, -5.5], [-16, -2], [-19, 'Y']], o: { RB: [[6, -5.5], [12, -3], [14, -1]], QB: [[2, -5], [4, -6], [0, -7]], H: [[-16, 2], [-17, 5]], X: [[-21, 4], [-19, 7]] } },
    scramble: { car: 'QB', delay: 0.25, path: [[0, -7], [9, -4], [12, 'Y']], o: { X: [[-21, 4], [-12, 9]], Z: [[21, 8], [20, 6.5]], H: [[-14, 3], [-7, 7]], Y: [[8, 5.5]], RB: [[-3, -6], [-9, 0]] } },
  };
  var PASSES = {
    slant:     { tgt: 'Z', r: { Z: [[21, 2], [13, 7]], X: [[-21, 2], [-13, 7]], H: [[-14, 2], [-8, 6]], Y: [[8, 4], [9, 4.2]], RB: [[4, -5], [9, -1]] } },
    checkdown: { tgt: 'RB', r: { RB: [[3, -5], [6, 0], [7, 2]], X: [[-22, 14]], Z: [[22, 14]], H: [[-14, 8], [-8, 10]], Y: [[8, 8], [4, 10]] } },
    curl:      { tgt: 'Z', r: { Z: [[21, 9], [19.5, 7.5]], X: [[-21, 9], [-19.5, 7.5]], H: [[-14, 2], [-22, 3]], Y: [[8, 11]], RB: [[4, -5], [11, 0.5]] } },
    mesh:      { tgt: 'H', r: { H: [[-13, 2], [0, 5], [12, 5.5]], Y: [[7, 2], [0, 4], [-10, 4.5]], X: [[-22, 20]], Z: [[22, 10], [25, 17]], RB: [[4, -5], [10, 2], [12, 11]] } },
    paboot:    { tgt: 'Y', qb: [[-1, -5], [5, -7.5], [10, -6.5]], r: { Y: [[8, 2], [16, 6]], X: [[-21, 8], [0, 12], [10, 13]], Z: [[22, 19]], H: [[-14, 4], [-15, 5]], RB: [[-2, -3.5], [-5, -1]] } },
    screen:    { tgt: 'RB', behind: true, r: { RB: [[4, -7], [9, -3.5]], X: [[-22, 15]], Z: [[22, 13]], H: [[-14, 11]], Y: [[8, 1], [11, 3]] } },
    bubble:    { tgt: 'H', behind: true, r: { H: [[-16, -2.5], [-19.5, -2.5]], X: [[-21, 1.5], [-20, 3]], Z: [[22, 10]], Y: [[8, 6]], RB: [[3, -5.5]] } },
    go:        { tgt: 'Z', r: { Z: [[22, 26]], X: [[-22, 26]], H: [[-13, 24]], Y: [[7, 22]], RB: [[-3, -5], [-8, 0]] } },
    seam:      { tgt: 'Y', r: { Y: [[7, 6], [5, 17]], X: [[-22, 14], [-17, 14]], Z: [[22, 14], [17, 14]], H: [[-14, 5], [-20, 6]], RB: [[-4, -5], [-9, 0]] } },
    post:      { tgt: 'Z', r: { Z: [[21, 10], [9, 22]], X: [[-21, 12], [-10, 13]], H: [[-14, 4], [-19, 5]], Y: [[8, 5], [2, 6]], RB: [[4, -5], [9, 0]] } },
    shot:      { tgt: 'X', r: { X: [[-21, 10], [-9, 22]], Z: [[22, 25]], H: [[-13, 12], [-4, 13]], Y: [[8, 4], [9, 4.5]], RB: [[1.5, -5.5]] } },
    fade:      { tgt: 'X', r: { X: [[-22, 8], [-25, 17]], Z: [[22, 5], [18, 7]], H: [[-14, 6], [-9, 8]], Y: [[8, 4]], RB: [[4, -5], [9, 0]] } },
    pashot:    { tgt: 'Z', qb: [[0.6, -5], [0, -8]], r: { Z: [[21, 10], [10, 24]], X: [[-22, 24]], H: [[-13, 10], [-4, 12]], Y: [[8.5, 0.3]], RB: [[1, -3.5], [1.5, -0.5]] } },
    flea:      { tgt: 'Z', qb: [[0.5, -4.5], [0, -8]], r: { Z: [[22, 12], [8, 30]], X: [[-22, 22]], H: [[-13.5, 0.5]], Y: [[8.5, 0.3]], RB: [[1, -3.5], [1, -3], [-1, -5.5]] } },
    bomb:      { tgt: 'X', r: { X: [[-21, 32]], Z: [[21, 32]], H: [[-12, 30]], Y: [[7, 28]], RB: [[1.5, -5.5]] } },
  };
  var FALLBACK = { 'run-in': 'dive', 'run-out': 'sweep', 'run-opt': 'option', short: 'slant', deep: 'go', screen: 'screen' };

  // spread waypoints over [t0, t1] in proportion to distance
  function timed(start, pts, t0, t1) {
    var all = [start].concat(pts), d = [0], tot = 0, i;
    for (i = 1; i < all.length; i++) { tot += Math.hypot(all[i][0] - all[i - 1][0], (all[i][1] - all[i - 1][1]) * 1.6); d.push(tot); }
    return pts.map(function (q, j) { return [tot ? t0 + (t1 - t0) * d[j + 1] / tot : t1, q[0], q[1]]; });
  }
  // pre: { ballOn, dist, look, pkg }  res: result from D.snap
  FV.animate = function (cv, pre, res, fast) {
    var los = pre.ballOn, sc = FV.scene(los, pre.look, pre.pkg), ev = res.ev, tag = ev.tag, id = ev.card.id;
    function get(k) { return sc.off.filter(function (p) { return p.k === k; })[0]; }
    var qb = get('QB'), paths = [], ballFn, end, yards = Math.max(-8, res.yards || 0), carrier = null, sack = res.type === 'sack';
    function move(p, pts) { p.moved = true; paths.push({ p: p, f: path([[0, p.lat, p.yd]].concat(pts)) }); return paths[paths.length - 1].f; }
    // design waypoints -> absolute, timed
    function route(k, wps, t0, t1) {
      var p = get(k); if (!p || p.moved || !wps) return null;
      var abs = wps.map(function (q) { return [clamp(q[0], -25.5, 25.5), Math.min(108.5, los + q[1])]; });
      return move(p, timed([p.lat, p.yd], abs, t0, t1));
    }
    sc.off.forEach(function (p) { if (p.k === 'OL') move(p, [[0.3, p.lat, p.yd + (ev.run && !sack ? 1.2 : tag === 'screen' ? 0.4 : -1)]]); });
    var cp = null;
    if (ev.run && !sack) {
      var R = RUNS[id] || RUNS[FALLBACK[tag]];
      carrier = get(R.car);
      var wps = R.path.map(function (q) { return [q[0], q[1] === 'Y' ? yards : q[1]]; });
      // don't run backwards past the finish on short gains
      wps = wps.filter(function (q, i) { return i === wps.length - 1 || q[1] <= yards || q[1] < 0; });
      var cf = route(R.car, wps, R.delay || 0.08, 1), last = wps[wps.length - 1];
      end = { lat: last[0], yd: los + yards };
      var o = R.o || {}, k;
      for (k in o) route(k, o[k], 0, 0.9);
      // anyone the design doesn't mention blocks
      route('X', [[-20, 4], [-19, 6]], 0, 1); route('Z', [[20, 4], [19, 6]], 0, 1); route('H', [[-12, 3.5], [-11, 6]], 0, 1); route('Y', [[8, 1.5], [9, 4]], 0, 1);
      route('RB', [[2, -1], [2.5, Math.max(1, yards * 0.5)]], 0, 1);
      var hand = R.car === 'QB' ? 0 : (R.delay || 0.08) + 0.08, qf0 = route('QB', [[0.8, -4.6], [-3, -6.5], [-6, -6]], 0, 0.8);
      ballFn = function (t) { return (t < hand && qf0) ? qf0(t) : cf(Math.max(t, hand)); };
    } else {
      var P = PASSES[id] || PASSES[FALLBACK[tag]] || PASSES.slant, rts = P.r, rEnd = sack ? 0.75 : 1;
      var qf = route('QB', P.qb || [[0, -7]], 0, 0.32) || function () { return { lat: qb.lat, yd: qb.yd }; };
      var qbEnd = qf(1);
      if (sack) {
        end = { lat: qbEnd.lat + 1.2, yd: los - 6.5 }; carrier = qb;
        paths.pop(); qb.moved = false;
        qf = route('QB', (P.qb || [[0, -7]]).concat([[end.lat, -6.5]]), 0, 0.8);
        ballFn = function (t) { return qf(t); };
      } else {
        var tk = P.tgt, tp = get(tk), tw = rts[tk].map(function (q) { return q.slice(); }), lastD = tw[tw.length - 1][1];
        var comp = res.type === 'gain', depth = Math.max(2, (comp ? yards : ev.yards) * 0.75);
        if (!P.behind && lastD > 0) { var f = Math.min(1.25, depth / lastD); tw.forEach(function (q) { if (q[1] > 0) q[1] *= f; }); }
        var c = tw[tw.length - 1]; cp = { lat: clamp(c[0], -25.5, 25.5), yd: Math.min(108.5, los + c[1]) };
        var catchT = 0.62, tpts = timed([tp.lat, tp.yd], tw.map(function (q) { return [clamp(q[0], -25.5, 25.5), Math.min(108.5, los + q[1])]; }), 0, catchT);
        if (comp) { end = { lat: clamp(cp.lat + (cp.lat > 0 ? -1 : 1) * Math.min(4, Math.abs(los + yards - cp.yd) * 0.25), -25, 25), yd: los + yards }; tpts.push([1, end.lat, end.yd]); carrier = tp; }
        else { end = cp; tpts.push([1, cp.lat + (res.type === 'inc' ? 1 : 0), Math.min(108.5, cp.yd + 3)]); }
        var rf = move(tp, tpts);
        ballFn = function (t) {
          if (t < 0.36) return qf(t);
          if (t < catchT) { var u = (t - 0.36) / (catchT - 0.36), a0 = qf(0.36), miss = res.type === 'inc' ? 1.6 : 0; return { lat: lerp(a0.lat, cp.lat + miss, u), yd: lerp(a0.yd, cp.yd + miss, u), h: Math.sin(u * Math.PI) }; }
          if (comp) return rf(t);
          if (res.type === 'int' && pf) return pf(t);
          return { lat: cp.lat + 1.6, yd: cp.yd + 1.6 + Math.min(2, (t - catchT) * 8) };
        };
      }
      for (var rk in rts) route(rk, rts[rk], 0, rEnd);
    }
    // defense converges
    var order = sc.def.slice().sort(function (a, c2) { return Math.hypot(a.lat - end.lat, (a.yd - end.yd) * 2) - Math.hypot(c2.lat - end.lat, (c2.yd - end.yd) * 2); });
    var pf = null;
    order.forEach(function (p, i) {
      if (res.type === 'int' && i === 0) { pf = move(p, [[0.62, end.lat, end.yd], [1, end.lat * 0.8, end.yd - 6]]); return; }
      if (i < 2 && res.type !== 'inc' && !res.td) move(p, [[0.3, p.lat, p.yd], [sack ? 0.8 : 1, end.lat + (i ? 1.2 : -1.2), end.yd + 0.6]]);
      else if (p.k === 'DL' && !ev.run) move(p, [[1, lerp(p.lat, qb.lat, 0.5), lerp(p.yd, los - 6, 0.45)]]);
      else move(p, [[0.3, p.lat, p.yd], [1, lerp(p.lat, end.lat, 0.45), lerp(p.yd, end.yd, 0.45)]]);
    });
    var dur = fast ? 1 : (tag === 'deep' && !sack ? 1600 : 1250), t0 = null;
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
  FV.designs = { runs: RUNS, passes: PASSES };
  D.FV = FV;
})(window.AD = window.AD || {});
