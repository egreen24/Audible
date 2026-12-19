/* AUDIBLE: Field General — retro QB-view field with an All-22 inset. Draws a scene, tweens reactions, plays back a film. */
(function (G) {
  'use strict';
  var W = 1200, H = 560, PXS = 3, F3 = 630, HOR = 100, CAMH = 10, SIDE = 26.65;
  var cv, ctx, low, lctx, top, tctx, V = {}, raf = null;
  var sc = { los: 25, fd: 35, color: '#c0392b', name: '', off: {}, def: {}, ball: null, routes: null, focus: null, carrier: null, label: null, mode: 'qb', inset: true, tags: {} };
  var cam = { yd: 1 }, speed = 1;
  var PIXEL = '"Press Start 2P", "Courier New", monospace';
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function snap(v) { return Math.round(v / PXS) * PXS; }
  function shade(hex, amt) { var n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255; function c(v) { return Math.max(0, Math.min(255, Math.round(v + amt * (amt < 0 ? v : 255 - v)))); } return 'rgb(' + c(r) + ',' + c(g) + ',' + c(b) + ')'; }
  function gp(lat, yd, h) { var z = Math.max(0.9, yd - cam.yd); return { x: W / 2 + F3 * lat / z, y: HOR + F3 * (CAMH - (h || 0)) / z, s: F3 / z, z: z }; }
  function camTarget() { var yd = sc.los - 24; if (sc.ball && sc.playing) { if (sc.ball[1] - 23 > yd) yd = sc.ball[1] - 23; if (sc.ball[1] - 15 < yd) yd = sc.ball[1] - 15; } return Math.max(-27, yd); }

  V.init = function (canvas) {
    cv = canvas; ctx = cv.getContext('2d');
    low = document.createElement('canvas'); low.width = Math.ceil(W / PXS); low.height = Math.ceil(H / PXS); lctx = low.getContext('2d');
    top = document.createElement('canvas'); top.width = 660; top.height = 308; tctx = top.getContext('2d');
    function rs() { var d = Math.min(2, window.devicePixelRatio || 1); cv.width = W * d; cv.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0); V.draw(); }
    window.addEventListener('resize', rs); rs();
  };
  V.set = function (o) { for (var k in o) sc[k] = o[k]; cam.yd = camTarget(); V.draw(); };
  V.patch = function (o) { for (var k in o) sc[k] = o[k]; V.draw(); };
  V.setSpeed = function (s) { speed = s; };
  V.scene = sc;

  // ---------- sprites ----------
  var TOPS = { back: ['....HHHH....', '...HHSSHH...', '...HHSSHH...', '....HHHH....', '..JJJJJJJJ..', '.JJJJJJJJJJ.', 'AJJTTTTTTJJA', 'AJJTTTTTTJJA', 'A.JJJJJJJJ.A', '..JJJJJJJJ..', '...PPPPPP...'],
    front: ['....HHHH....', '...HHHHHH...', '...HFFFFH...', '....FFFF....', '..JJJJJJJJ..', '.JJJJJJJJJJ.', 'AJJJTTTTJJJA', 'AJJJTTTTJJJA', 'A.JJJJJJJJ.A', '..JJJJJJJJ..', '...PPPPPP...'] };
  var LEGS = [['...PPPPPP...', '...PP..PP...', '...KK..KK...', '...KK..KK...', '..BBB..BBB..'], ['...PPPPPP...', '...PP..PP...', '...KK..KK...', '...KK..BB...', '..BBB.......'], ['...PPPPPP...', '...PP..PP...', '...KK..KK...', '...BB..KK...', '.......BBB..']];
  function runs(rows) { var out = []; rows.forEach(function (row, y) { var x = 0; while (x < row.length) { var c = row[x]; if (c === '.') { x++; continue; } var x1 = x; while (x1 < row.length && row[x1] === c) x1++; out.push({ x: x, y: y, n: x1 - x, c: c }); x = x1; } }); return out; }
  var SPR = { back: LEGS.map(function (l) { return runs(TOPS.back.concat(l)); }), front: LEGS.map(function (l) { return runs(TOPS.front.concat(l)); }) };
  var OFFPAL = { H: '#1c2f5e', S: '#f4f1e8', J: '#f4f1e8', T: '#1c2f5e', A: '#c58c5c', P: '#d4a82a', K: '#f4f1e8', B: '#0c0c0c', F: '#c9ced8' }, palC = {};
  function defPal() { var c = sc.color; if (!palC[c]) { var dk = c === '#111111'; palC[c] = { H: dk ? '#3a3a3a' : shade(c, -0.3), S: '#fff', F: '#d9dde6', J: dk ? '#1b1b1b' : c, T: '#fff', A: '#c58c5c', P: dk ? '#9a9a9a' : '#ececec', K: dk ? '#1b1b1b' : c, B: '#0c0c0c' }; } return palC[c]; }
  var moved = {}, tagList = [];
  function sprite(key, p, off, now) {
    var pr = gp(p[0], p[1]), s = pr.s, x = pr.x, y = pr.y;
    if (pr.z < 3.5 || x < -120 || x > W + 120) return;
    var big = /^(LT|LG|C|RG|RT|E1|E2|T1|T2)$/.test(key), h = 2.0 * s, w = h * 0.75 * (big ? 1.18 : 1);
    var m = moved[key] || (moved[key] = { x: p[0], y: p[1], t: 0 });
    if (Math.abs(m.x - p[0]) + Math.abs(m.y - p[1]) > 0.004) m.t = now; m.x = p[0]; m.y = p[1];
    var fr = now - m.t < 130 ? 1 + (Math.floor(now / 110 + key.charCodeAt(0)) & 1) : 0, rs = SPR[off ? 'back' : 'front'][fr], pal = off ? OFFPAL : defPal();
    var ghost = off && key === 'QB' && sc.carrier !== 'QB';
    c2.save(); if (ghost) c2.globalAlpha = 0.5;
    c2.fillStyle = 'rgba(0,0,0,0.4)'; c2.fillRect(snap(x - w * 0.5), snap(y - Math.max(PXS, h * 0.03)), Math.max(PXS, snap(w)), Math.max(PXS, snap(h * 0.06)));
    var x0 = x - w / 2, y0 = y - h, cw = w / 12, ch = h / 16;
    for (var i = 0; i < rs.length; i++) { var r = rs[i], xa = snap(x0 + r.x * cw), xb = snap(x0 + (r.x + r.n) * cw), ya = snap(y0 + r.y * ch), yb = snap(y0 + (r.y + 1) * ch); if (xb > xa && yb > ya) { c2.fillStyle = pal[r.c]; c2.fillRect(xa, ya, xb - xa, yb - ya); } }
    c2.restore();
    var lab = sc.tags[key], mark = sc.carrier === key ? '#ffd91a' : (off && sc.focus === key ? '#4fb3ff' : (sc.hl && sc.hl[key]) ? sc.hl[key] : null);
    if ((lab && !ghost) || mark) tagList.push({ x: x, y: y0, text: ghost ? '' : lab, off: off, mark: mark, s: s });
  }
  var c2; // current low-res context

  function gline(a, b, color, wYd) {
    if (Math.max(a[1], b[1]) - cam.yd < 1) return;
    var p = gp(a[0], Math.max(a[1], cam.yd + 0.9)), q = gp(b[0], Math.max(b[1], cam.yd + 0.9));
    c2.strokeStyle = color; c2.lineWidth = Math.max(PXS, (wYd || 0.14) * Math.min(p.s, 60)); c2.beginPath(); c2.moveTo(p.x, p.y); c2.lineTo(q.x, q.y); c2.stroke();
  }
  function quad(a, b, c, d, fill) { c2.fillStyle = fill; c2.beginPath(); c2.moveTo(a.x, a.y); c2.lineTo(b.x, b.y); c2.lineTo(c.x, c.y); c2.lineTo(d.x, d.y); c2.closePath(); c2.fill(); }
  var crowd = null;
  function drawQB() {
    c2 = lctx; c2.setTransform(1 / PXS, 0, 0, 1 / PXS, 0, 0); tagList = [];
    var now = performance.now(), k, yd;
    ['#050a1c', '#081231', '#0c1a45', '#11235a'].forEach(function (c, i) { c2.fillStyle = c; c2.fillRect(0, i * HOR / 4, W, HOR / 4 + 1); });
    var tp = HOR - 84; c2.fillStyle = '#0d1530'; c2.fillRect(0, tp, W, 84);
    if (!crowd) { crowd = []; var cols = ['#e8e8f0', '#f7d038', '#d65a5a', '#6fa0e8', '#58c070', '#b9b9c9']; for (var cy = 0; cy < 11; cy++) for (var cx = 0; cx < W / 6; cx++) if (Math.random() < 0.6) crowd.push([cx * 6, cy * 6, cols[Math.floor(Math.random() * 6)], Math.random() * 6]); }
    var hype = sc.label && sc.label.big;
    crowd.forEach(function (d) { c2.fillStyle = d[2]; c2.fillRect(d[0], tp + 6 + d[1] - (hype ? (Math.floor(now / 140 + d[3]) % 2) * 3 : 0), 3, 3); });
    c2.fillStyle = '#20305e'; c2.fillRect(0, HOR - 15, W, 15);
    for (var ax = 0; ax < W; ax += 150) { c2.fillStyle = (ax / 150) % 2 ? '#f7d038' : (sc.color === '#111111' ? '#555' : sc.color); c2.fillRect(ax + 12, HOR - 12, 126, 9); }
    c2.fillStyle = '#145c20'; c2.fillRect(0, HOR, W, H - HOR);
    var near = cam.yd + 0.9;
    for (k = -2; k < 22; k++) { var a = k * 5, b = a + 5; if (b <= near || a > 110) continue; var a2 = Math.max(a, near); quad(gp(-SIDE, a2), gp(SIDE, a2), gp(SIDE, b), gp(-SIDE, b), k < 0 ? '#1c2f5e' : k >= 20 ? (sc.color === '#111111' ? '#2a2a2a' : sc.color) : (k % 2 ? '#1f8f2e' : '#2aa53b')); }
    gline([-SIDE, -10], [-SIDE, 110], '#f4f4f4', 0.3); gline([SIDE, -10], [SIDE, 110], '#f4f4f4', 0.3);
    for (yd = -10; yd <= 110; yd += 5) if (yd - cam.yd > 1) gline([-SIDE, yd], [SIDE, yd], '#f4f4f4', (yd === 0 || yd === 100) ? 0.3 : 0.16);
    for (yd = 1; yd < 100; yd++) { if (yd - cam.yd < 1.2 || yd - cam.yd > 40 || yd % 5 === 0) continue; gline([-3.6, yd], [-2.6, yd], '#f4f4f4', 0.12); gline([2.6, yd], [3.6, yd], '#f4f4f4', 0.12); }
    c2.textAlign = 'center'; c2.textBaseline = 'middle';
    for (yd = 10; yd <= 90; yd += 10) { if (yd - cam.yd < 2.5 || yd - cam.yd > 70) continue; [-17, 17].forEach(function (l) { var p = gp(l, yd); c2.save(); c2.translate(p.x, p.y); c2.scale(1, 0.38); c2.font = '700 ' + Math.round(p.s * 2.6) + 'px "Oswald", Impact, sans-serif'; c2.fillStyle = '#e9f5e9'; c2.fillText(String(yd <= 50 ? yd : 100 - yd), 0, 0); c2.restore(); }); }
    gline([-SIDE, sc.los], [SIDE, sc.los], '#3aa0ff', 0.34);
    if (sc.fd && sc.fd < 100) gline([-SIDE, sc.fd], [SIDE, sc.fd], '#ffd91a', 0.34);
    if (110 - cam.yd > 2) { var bs = gp(0, 110), cb = gp(0, 110, 3.33), lu = gp(-3.08, 110, 3.33), ru = gp(3.08, 110, 3.33), lt = gp(-3.08, 110, 11), rt = gp(3.08, 110, 11); c2.strokeStyle = '#ffd91a'; c2.lineWidth = Math.max(PXS, bs.s * 0.18); c2.beginPath(); c2.moveTo(bs.x, bs.y); c2.lineTo(cb.x, cb.y); c2.moveTo(lu.x, lu.y); c2.lineTo(ru.x, ru.y); c2.moveTo(lu.x, lu.y); c2.lineTo(lt.x, lt.y); c2.moveTo(ru.x, ru.y); c2.lineTo(rt.x, rt.y); c2.stroke(); }
    // routes
    if (sc.routes) sc.routes.forEach(function (r) {
      var col = r.kind === 'run' ? '#ff9f43' : r.kind === 'block' ? 'rgba(255,255,255,0.45)' : (sc.focus === r.role ? '#4fd0ff' : '#ffe66b'), wy = r.kind === 'block' ? 0.16 : 0.3, n = r.pts.length, i;
      for (i = 1; i < n; i++) gline(r.pts[i - 1], r.pts[i], 'rgba(0,0,0,0.55)', wy + 0.22);
      for (i = 1; i < n; i++) gline(r.pts[i - 1], r.pts[i], col, wy);
      if (r.pts[n - 1][1] - cam.yd > 1.5 && r.pts[n - 2][1] - cam.yd > 1.5) { var p = gp(r.pts[n - 2][0], r.pts[n - 2][1]), q = gp(r.pts[n - 1][0], r.pts[n - 1][1]), dx = q.x - p.x, dy = q.y - p.y, m = Math.hypot(dx, dy), sz = Math.max(9, q.s * 0.75); if (m > 0.5) { dx /= m; dy /= m; c2.fillStyle = col; c2.beginPath(); c2.moveTo(q.x + dx * sz, q.y + dy * sz); c2.lineTo(q.x - dy * sz * 0.7, q.y + dx * sz * 0.7); c2.lineTo(q.x + dy * sz * 0.7, q.y - dx * sz * 0.7); c2.closePath(); c2.fill(); } }
    });
    var items = [];
    for (k in sc.def) items.push([k, sc.def[k], false]); for (k in sc.off) items.push([k, sc.off[k], true]);
    items.sort(function (a, b) { return b[1][1] - a[1][1]; });
    var ballDrawn = false;
    function drawBall() { var b = sc.ball; if (!b) return; var hgt = b[2] ? 1.2 + b[2] * 3.2 : (sc.playing ? 1.05 : 0.15), pr = gp(b[0] + (sc.playing && !b[2] ? 0.3 : 0), b[1], hgt), s = pr.s, bw = Math.max(PXS * 2, snap(s * 0.42)), bh = Math.max(PXS, snap(s * 0.26)); if (pr.z < 1.1) return;
      if (b[2]) { var sh = gp(b[0], b[1]); c2.fillStyle = 'rgba(0,0,0,0.4)'; c2.fillRect(snap(sh.x - bw / 2), snap(sh.y), bw, PXS); }
      var bx = snap(pr.x - bw / 2), by = snap(pr.y - bh / 2); c2.fillStyle = '#7a3d14'; c2.fillRect(bx, by, bw, bh); c2.fillStyle = '#b5682c'; c2.fillRect(bx + PXS, by, Math.max(PXS, bw - 2 * PXS), Math.max(PXS, bh - PXS)); }
    items.forEach(function (it) { if (!ballDrawn && sc.ball && sc.ball[1] - 0.35 > it[1][1]) { drawBall(); ballDrawn = true; } sprite(it[0], it[1], it[2], now); });
    if (!ballDrawn) drawBall();
    ctx.imageSmoothingEnabled = false; ctx.drawImage(low, 0, 0, low.width, low.height, 0, 0, low.width * PXS, low.height * PXS); ctx.imageSmoothingEnabled = true;
    ctx.fillStyle = 'rgba(0,0,0,0.13)'; for (var y = PXS - 1; y < H; y += PXS) ctx.fillRect(0, y, W, 1);
    // tags
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    tagList.sort(function (a, b) { return (a.off - b.off) || (a.s - b.s); });
    tagList.forEach(function (t) {
      var fs = t.s > 30 ? 10 : 8, yy = Math.max(12, t.y - 10);
      if (t.text) { ctx.font = fs + 'px ' + PIXEL; var tw = Math.ceil(ctx.measureText(t.text).width) + 8, th = fs + 7; ctx.fillStyle = '#000'; ctx.fillRect(Math.round(t.x - tw / 2) - 2, yy - th / 2 - 2, tw + 4, th + 4); ctx.fillStyle = t.off ? '#f4f1e8' : (sc.color === '#111111' ? '#555' : sc.color); ctx.fillRect(Math.round(t.x - tw / 2), yy - th / 2, tw, th); ctx.fillStyle = t.off ? '#1c2f5e' : '#fff'; ctx.fillText(t.text, Math.round(t.x) + 1, yy + 1); yy -= th / 2 + 4; }
      if (t.mark) { var bob = (Math.floor(now / 180) % 2) * 3, ay = yy - 6 - bob; ctx.fillStyle = '#000'; ctx.fillRect(t.x - 8, ay - 9, 16, 5); ctx.fillRect(t.x - 5, ay - 4, 10, 4); ctx.fillRect(t.x - 2, ay, 4, 3); ctx.fillStyle = t.mark; ctx.fillRect(t.x - 6, ay - 8, 12, 3); ctx.fillRect(t.x - 3, ay - 5, 6, 3); ctx.fillRect(t.x - 1, ay - 2, 2, 3); }
    });
    if (sc.label) { var L = sc.label, size = L.big ? 54 : 30; ctx.font = size + 'px ' + PIXEL; ctx.fillStyle = '#000'; ctx.fillText(L.text, W / 2 + 5, 123); ctx.fillStyle = L.big ? '#ffd91a' : '#fff'; ctx.fillText(L.text, W / 2, 118); }
    if (sc.inset) { drawTop(tctx, 660, 308); var iw = 330, ih = 154, ix = W - iw - 16, iy = 16; ctx.fillStyle = '#000'; ctx.fillRect(ix - 6, iy - 6, iw + 12, ih + 30); ctx.fillStyle = '#f4f1e8'; ctx.fillRect(ix - 3, iy - 3, iw + 6, ih + 6); ctx.drawImage(top, ix, iy, iw, ih); ctx.font = '9px ' + PIXEL; ctx.fillStyle = '#ffd91a'; ctx.textAlign = 'left'; ctx.fillText('ALL-22', ix, iy + ih + 14); }
  }
  // overhead view (inset, or full screen)
  function drawTop(c, w, h) {
    var px = w / 46, camX = clamp(sc.los + 10 - 14, 0, 120 - 46), mid = h / 2, k, yd;
    if (sc.playing && sc.ball) camX = clamp(Math.max(camX, sc.ball[1] + 10 - 30), 0, 120 - 46);
    function X(y) { return (y + 10 - camX) * px; } function Y(l) { return mid + l * (h / 58); }
    if (c === tctx) c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = '#145c20'; c.fillRect(0, 0, w, h);
    for (k = 0; k < 20; k++) { c.fillStyle = k % 2 ? '#1f8f2e' : '#2aa53b'; c.fillRect(X(k * 5), Y(-SIDE), 5 * px, Y(SIDE) - Y(-SIDE)); }
    c.fillStyle = '#1c2f5e'; c.fillRect(X(-10), Y(-SIDE), 10 * px, Y(SIDE) - Y(-SIDE)); c.fillStyle = sc.color === '#111111' ? '#2a2a2a' : sc.color; c.fillRect(X(100), Y(-SIDE), 10 * px, Y(SIDE) - Y(-SIDE));
    c.fillStyle = 'rgba(255,255,255,.8)'; for (yd = 0; yd <= 100; yd += 5) c.fillRect(X(yd), Y(-SIDE), yd % 10 ? 1 : 2, Y(SIDE) - Y(-SIDE));
    c.font = '700 ' + Math.round(h / 16) + 'px "Oswald", Impact, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = 'rgba(255,255,255,.6)';
    for (yd = 10; yd <= 90; yd += 10) { c.fillText(String(yd <= 50 ? yd : 100 - yd), X(yd), Y(-20)); c.fillText(String(yd <= 50 ? yd : 100 - yd), X(yd), Y(20)); }
    c.fillStyle = '#3aa0ff'; c.fillRect(X(sc.los) - 1.5, Y(-SIDE), 3, Y(SIDE) - Y(-SIDE)); if (sc.fd && sc.fd < 100) { c.fillStyle = '#ffd91a'; c.fillRect(X(sc.fd) - 1.5, Y(-SIDE), 3, Y(SIDE) - Y(-SIDE)); }
    if (sc.routes) sc.routes.forEach(function (r) { c.strokeStyle = r.kind === 'run' ? '#ff9f43' : r.kind === 'block' ? 'rgba(255,255,255,.4)' : (sc.focus === r.role ? '#4fd0ff' : '#ffe66b'); c.lineWidth = h / 110; c.beginPath(); r.pts.forEach(function (p, i) { if (i) c.lineTo(X(p[1]), Y(p[0])); else c.moveTo(X(p[1]), Y(p[0])); }); c.stroke(); });
    var r0 = h / 46;
    function dot(key, p, off) {
      var x = X(p[1]), y = Y(p[0]); c.fillStyle = off ? '#14213d' : '#400'; c.fillRect(x - r0 - 1.5, y - r0 - 1.5, 2 * r0 + 3, 2 * r0 + 3); c.fillStyle = off ? (key === 'QB' ? '#ffd91a' : '#f4f1e8') : (sc.color === '#111111' ? '#888' : '#ff5a5a'); c.fillRect(x - r0, y - r0, 2 * r0, 2 * r0);
      var lab = sc.tags[key]; if (lab && w > 500) { c.font = '700 ' + Math.round(h / 24) + 'px system-ui, sans-serif'; c.fillStyle = '#fff'; c.fillText(lab, x, y - r0 * 2.3); }
      if (sc.carrier === key || (off && sc.focus === key)) { c.strokeStyle = sc.carrier === key ? '#ffd91a' : '#4fb3ff'; c.lineWidth = 2; c.strokeRect(x - r0 - 4, y - r0 - 4, 2 * r0 + 8, 2 * r0 + 8); }
    }
    for (k in sc.def) dot(k, sc.def[k], false); for (k in sc.off) dot(k, sc.off[k], true);
    if (sc.ball) { var b = sc.ball; c.fillStyle = '#5a2c0e'; c.fillRect(X(b[1]) - r0 * 0.8, Y(b[0]) - r0 * 0.5 - (b[2] || 0) * h / 20, r0 * 1.6, r0); }
  }
  V.draw = function () {
    if (!ctx) return;
    if (sc.mode === 'top') { drawTop(ctx, W, H); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; if (sc.label) { ctx.font = (sc.label.big ? 54 : 30) + 'px ' + PIXEL; ctx.fillStyle = '#000'; ctx.fillText(sc.label.text, W / 2 + 5, 123); ctx.fillStyle = sc.label.big ? '#ffd91a' : '#fff'; ctx.fillText(sc.label.text, W / 2, 118); } }
    else drawQB();
  };
  function loop(dur, frame) {
    return new Promise(function (resolve) {
      if (raf) cancelAnimationFrame(raf);
      if (!speed) { frame(1); cam.yd = camTarget(); V.draw(); resolve(); return; }
      var t0 = null, d = dur / speed;
      function step(ts) { if (t0 === null) t0 = ts; var t = Math.min(1, (ts - t0) / d); frame(t); cam.yd += (camTarget() - cam.yd) * 0.12; V.draw(); if (t < 1) raf = requestAnimationFrame(step); else { raf = null; resolve(); } }
      raf = requestAnimationFrame(step);
    });
  }
  // Move everyone to new spots (reactions to a shift, motion or hard count). Offense moves first, defense lags slightly.
  V.tweenTo = function (off, def, ms) {
    var o0 = {}, d0 = {}, k; for (k in sc.off) o0[k] = sc.off[k].slice(); for (k in sc.def) d0[k] = sc.def[k].slice();
    function e(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
    return loop(ms || 900, function (t) {
      var a = e(clamp(t / 0.8, 0, 1)), b = e(clamp((t - 0.2) / 0.8, 0, 1)), no = {}, nd = {}, k2;
      for (k2 in off) no[k2] = o0[k2] ? [lerp(o0[k2][0], off[k2][0], a), lerp(o0[k2][1], off[k2][1], a)] : off[k2];
      for (k2 in def) nd[k2] = d0[k2] ? [lerp(d0[k2][0], def[k2][0], b), lerp(d0[k2][1], def[k2][1], b)] : def[k2];
      sc.off = no; sc.def = nd;
    });
  };
  // Play back a film from the engine.
  V.play = function (film) {
    sc.playing = true; sc.routes = null; sc.label = null; sc.focus = null; sc.hl = null;
    return loop(film.tEnd * 1000, function (u) {
      var t = u * film.tEnd, k, o = {}, d = {};
      for (k in film.off) o[k] = film.off[k](t); for (k in film.def) d[k] = film.def[k](t);
      sc.off = o; sc.def = d; sc.ball = film.ball(t);
      sc.carrier = film.carrier && (film.tCatch ? t >= film.tCatch : t > 0.4) ? film.carrier : null;
    }).then(function () { sc.playing = false; });
  };
  V.kick = function (from, good) {
    sc.def = {}; sc.routes = null; sc.label = null; sc.playing = true; var off = {}; G.OL.forEach(function (o) { off[o[0]] = [o[1], from - 0.6]; }); off.K = [0, from - 7]; sc.off = off;
    var endLat = good === false ? 5 : 0;
    return loop(1500, function (t) { sc.ball = [lerp(0, endLat, t), lerp(from - 7, good === null ? from + 44 : 110, t), Math.sin(t * Math.PI) * 1.4]; }).then(function () { sc.playing = false; });
  };
  G.V = V;
})(window.FG = window.FG || {});
