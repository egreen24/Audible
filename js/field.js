/* AUDIBLE — field rendering, formations, defensive alignments and play animation (canvas). */
(function (G) {
  'use strict';

  var W = 1200, H = 560, PX = 14, MID = 280, VIEW = W / PX;
  var cam = 0; // left edge of view, in field yards (0 = back of own end zone)
  var OFF_COLOR = '#f4f1e8', OFF_EDGE = '#14213d';
  var canvas, ctx, state = { ballOn: 25, dist: 10, goalToGo: false, offense: [], defense: [], ball: null, oppColor: '#c0392b', oppName: '', trail: [], label: null };
  var speed = 1;

  function X(yd) { return (10 + yd - cam) * PX; }
  // compress wide splits so the full formation and both sidelines fit the zoomed view
  function L(lat) { var a = Math.abs(lat); return a <= 4 ? lat : Math.sign(lat) * (4 + (a - 4) * 0.7); }
  function Y(lat) { return MID + L(lat) * PX; }
  function camTarget() {
    var t = state.ballOn + 10 - 30;
    if (state.ball && state.ball.yd + 10 > t + VIEW - 14) t = state.ball.yd + 10 - VIEW + 14;
    if (state.ball && state.ball.yd + 10 < t + 8) t = state.ball.yd + 10 - 8;
    return Math.max(0, Math.min(120 - VIEW, t));
  }

  G.Field = {};
  G.Field.init = function (cv) {
    canvas = cv; ctx = cv.getContext('2d');
    resize();
    window.addEventListener('resize', resize);
  };
  function resize() {
    if (!canvas) return;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }
  G.Field.setSpeed = function (s) { speed = s; };
  G.Field.setTeams = function (oppName, oppColor) { state.oppName = oppName; state.oppColor = oppColor; draw(); };
  G.Field.setSituation = function (ballOn, dist) {
    state.ballOn = ballOn; state.dist = dist; state.goalToGo = ballOn + dist >= 100;
    panCamera();
  };
  var panning = false;
  function panCamera() {
    if (panning) return;
    if (!speed) { easeCams(1); draw(); return; }
    panning = true;
    (function step() {
      var d = easeCams(0.16);
      draw();
      if (d < 0.05) { easeCams(1); draw(); panning = false; return; }
      requestAnimationFrame(step);
    })();
  }
  G.Field.setFocus = function (role) { state.focus = role; draw(); };
  G.Field.clearPlayers = function () {
    state.focus = null; state.offense = []; state.defense = []; state.ball = null; state.trail = []; state.label = null; state.carrier = null; state.picker = null; draw(); };

  // ---------- Formation & alignment ----------
  G.Field.offenseFor = function (formName, ballOn) {
    var f = G.FORMATIONS[formName], list = [];
    [-2.4, -1.2, 0, 1.2, 2.4].forEach(function (l, i) { list.push({ role: 'OL' + i, lat: l, yd: ballOn - 0.6 }); });
    Object.keys(f.slots).forEach(function (k) {
      var s = f.slots[k];
      list.push({ role: k, lat: s[0], yd: ballOn + s[1] - (s[1] === 0 ? 0.6 : 0) });
    });
    return list;
  };

  var PKG = G.PACKAGES;
  // look: {shell, press, blitz}
  G.Field.defenseFor = function (defId, look, formName, ballOn) {
    var d = G.DEFENSES[defId], pk = PKG[d.pkg], f = G.FORMATIONS[formName], out = [];
    var maxYd = 109.5;
    function add(role, lat, depth) { out.push({ role: role, lat: lat, yd: Math.min(maxYd, ballOn + depth) }); }
    var dl = pk.dl === 6 ? [-6, -3.6, -1.2, 1.2, 3.6, 6] : (defId === 'bear' ? [-3, -1, 1, 3] : [-3.6, -1.2, 1.2, 3.6]);
    dl.forEach(function (l, i) { add('DL' + i, l, 1); });
    var lbLat = pk.lb === 3 ? (defId === 'bear' ? [-5, -1.5, 2.5] : [-4, 0, 4]) : (pk.lb === 2 ? [-2.5, 2.5] : [0]);
    lbLat.forEach(function (l, i) { add('LB' + i, look.blitz ? l * 0.6 : l, look.blitz ? 2.2 : (pk.dl === 6 ? 3 : 4.5)); });
    // receivers by width
    var wr = Object.keys(f.slots).filter(function (k) { return ['QB', 'RB', 'F'].indexOf(k) < 0 && Math.abs(f.slots[k][0]) > 6; })
      .map(function (k) { return f.slots[k][0]; });
    var left = wr.filter(function (l) { return l < 0; }).sort(function (a, b) { return a - b; });
    var right = wr.filter(function (l) { return l > 0; }).sort(function (a, b) { return b - a; });
    var cbSpots = [];
    cbSpots.push(left.length ? left.shift() : -12);
    cbSpots.push(right.length ? right.shift() : 12);
    var rest = left.concat(right).sort(function (a, b) { return Math.abs(b) - Math.abs(a); });
    for (var i = 2; i < pk.cb; i++) cbSpots.push(rest.length ? rest.shift() : (i % 2 ? 7 : -7));
    cbSpots.forEach(function (l, i) {
      var inside = l > 0 ? -0.6 : 0.6;
      var depth = look.press ? 1.5 : (i >= 2 ? 4.5 : 6.5);
      if (pk.dl === 6) depth = 2;
      add('CB' + i, l + inside, depth);
    });
    var strong = 1;
    if (pk.s === 2) {
      if (look.shell === 2) { add('S0', -10, 12); add('S1', 10, 12); }
      else if (look.shell === 1) { add('S0', 0, 13); add('S1', 6 * strong, 7); }
      else { add('S0', -5, 6.5); add('S1', 5, 6.5); }
    }
    return out;
  };
  G.Field.boxCount = function (def) {
    return def.filter(function (p) { return Math.abs(p.lat) <= 6 && p.yd - state.ballOn < 8; }).length;
  };

  G.Field.showPresnap = function (formName, defId, look) {
    state.offense = G.Field.offenseFor(formName, state.ballOn);
    state.defense = G.Field.defenseFor(defId, look, formName, state.ballOn);
    state.ball = { lat: 0, yd: state.ballOn, carried: null };
    state.trail = []; state.label = null; state.carrier = null; state.picker = null; state.focus = null;
    draw();
    return G.Field.boxCount(state.defense);
  };

  // ---------- Animation core ----------
  function lerp(a, b, t) { return a + (b - a) * t; }
  function ease(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  // path: [{t, lat, yd}] sorted by t
  function at(path, t) {
    if (!path || !path.length) return null;
    if (t <= path[0].t) return path[0];
    for (var i = 1; i < path.length; i++) {
      if (t <= path[i].t) {
        var a = path[i - 1], b = path[i], u = (t - a.t) / Math.max(1e-6, b.t - a.t);
        return { lat: lerp(a.lat, b.lat, u), yd: lerp(a.yd, b.yd, u) };
      }
    }
    return path[path.length - 1];
  }
  // spreads points over [t0,t1] by distance
  function timed(points, t0, t1) {
    var dists = [0], tot = 0;
    for (var i = 1; i < points.length; i++) { tot += Math.hypot(points[i].lat - points[i - 1].lat, points[i].yd - points[i - 1].yd); dists.push(tot); }
    return points.map(function (p, i) { return { t: tot ? t0 + (t1 - t0) * dists[i] / tot : t0 + (t1 - t0) * i / Math.max(1, points.length - 1), lat: p.lat, yd: p.yd }; });
  }
  function run(duration, frame) {
    return new Promise(function (resolve) {
      if (!speed) { frame(1); easeCams(1); draw(); resolve(); return; }
      var start = null, dur = duration / speed;
      function step(ts) {
        if (start === null) start = ts;
        var t = Math.min(1, (ts - start) / dur);
        frame(t);
        easeCams(0.12);
        draw();
        if (t < 1) requestAnimationFrame(step); else resolve();
      }
      requestAnimationFrame(step);
    });
  }
  G.Field.wait = function (ms) { return new Promise(function (r) { setTimeout(r, speed ? ms / speed : 0); }); };

  function find(list, role) { for (var i = 0; i < list.length; i++) if (list[i].role === role) return list[i]; return null; }
  function snapshot(list) { return list.map(function (p) { return { role: p.role, lat: p.lat, yd: p.yd }; }); }

  // ---------- Motion / fake-snap reveal ----------
  G.Field.animateMotion = function (card, read) {
    var off0 = snapshot(state.offense), def0 = snapshot(state.defense), LOS = state.ballOn;
    var moves = {}; // role -> {lat, yd} target (offense)
    var dmoves = {};
    var ms = card.motion, mover = ms !== 'cadence' ? find(off0, ms) : null;
    if (card.reveal === 'man' && mover) {
      var target = mover.lat > 0 ? -5 : 5;
      if (ms === 'Z') target = 9; // bunch motion: tighten
      moves[ms] = { lat: target, yd: LOS - 1 };
      // nearest DB to mover
      var db = nearest(def0.filter(function (p) { return /CB/.test(p.role); }), mover);
      if (read === 'MAN' && db) dmoves[db.role] = { lat: target + (target > 0 ? -0.6 : 0.6), yd: db.yd };
      else def0.forEach(function (p) { if (/S|LB/.test(p.role)) dmoves[p.role] = { lat: p.lat + (target < mover.lat ? -2 : 2), yd: p.yd }; });
    } else if (card.reveal === 'box' && mover) {
      moves[ms] = { lat: -7, yd: LOS - 5 };
      def0.forEach(function (p) {
        if (read === 'LIGHT' && (/LB0|S1/.test(p.role))) dmoves[p.role] = { lat: p.lat - 5, yd: p.yd + 1.5 };
        if (read === 'HEAVY' && /S/.test(p.role) && Math.abs(p.lat) > 6) dmoves[p.role] = { lat: p.lat * 0.5, yd: LOS + 7 };
      });
    } else if (card.reveal === 'shell' && mover) {
      moves[ms] = { lat: -9, yd: LOS - 1 };
      var s0 = find(def0, 'S0'), s1 = find(def0, 'S1');
      if (read === 'SINGLE') { if (s0) dmoves.S0 = { lat: 0, yd: LOS + 13 }; if (s1) dmoves.S1 = { lat: 6, yd: LOS + 7 }; }
      else { if (s0) dmoves.S0 = { lat: -10, yd: LOS + 12 }; if (s1) dmoves.S1 = { lat: 10, yd: LOS + 12 }; }
    }
    var cadence = card.reveal === 'blitz';
    if (cadence) state.label = { text: 'HUT-HUT!', lat: 0, yd: LOS - 7 };
    return run(1400, function (t) {
      var e = ease(t);
      state.offense.forEach(function (p, i) {
        var m = moves[p.role], o = off0[i];
        if (m) { p.lat = lerp(o.lat, m.lat, e); p.yd = lerp(o.yd, m.yd, e); }
      });
      state.defense.forEach(function (p, i) {
        var o = def0[i], m = dmoves[p.role];
        if (cadence) {
          if (read === 'BLITZ' && /LB|S/.test(p.role)) {
            var jump = Math.sin(Math.min(1, t * 1.6) * Math.PI) * (/LB/.test(p.role) ? 2 : 3);
            p.yd = o.yd - jump; p.lat = o.lat * (1 - 0.15 * Math.sin(Math.min(1, t * 1.6) * Math.PI));
          }
          return;
        }
        var lag = Math.max(0, Math.min(1, (t - 0.15) / 0.85));
        if (m) { p.lat = lerp(o.lat, m.lat, ease(lag)); p.yd = lerp(o.yd, m.yd, ease(lag)); }
      });
      if (t >= 1) state.label = null;
    });
  };
  function nearest(list, pt) {
    var best = null, bd = 1e9;
    list.forEach(function (p) { var d = Math.hypot(p.lat - pt.lat, p.yd - pt.yd); if (d < bd) { bd = d; best = p; } });
    return best;
  }

  // ---------- Play animation ----------
  // o: outcome from G.resolve; trueDef: alignment for actual call
  G.Field.animatePlay = function (o, defId, formName) {
    var p = G.PLAYS[o.playId], LOS = state.ballOn;
    var off0 = snapshot(state.offense), def0 = snapshot(state.defense);
    var trueDef = G.Field.defenseFor(defId, { shell: G.DEFENSES[defId].shell, press: G.DEFENSES[defId].man, blitz: G.DEFENSES[defId].blitz }, formName, LOS);
    var paths = {}, dpaths = {}, ballPath = null, carrierRole = null, endYd = LOS + o.yards;
    var routes = p.routes || {};
    var tackleT = 1;

    function routePts(role, start) {
      var r = routes[role];
      if (!r) return [start];
      return [start].concat(r.map(function (pt) { return { lat: pt[0], yd: LOS + pt[1] }; }));
    }

    // Offensive line
    off0.forEach(function (pl) {
      if (/OL/.test(pl.role)) {
        var dy = p.kind === 'run' ? 1.5 : -1.5;
        if (p.prot === 0) dy = 2.5;
        paths[pl.role] = [{ t: 0, lat: pl.lat, yd: pl.yd }, { t: 0.35, lat: pl.lat, yd: pl.yd + dy }];
      }
    });

    var finalLat = 0;
    if (p.kind === 'run') {
      carrierRole = p.carrier;
      var c = find(off0, carrierRole);
      var pts = routePts(carrierRole, c);
      var kept = [pts[0]];
      for (var i = 1; i < pts.length; i++) { if (pts[i].yd < endYd || i === 1) kept.push(pts[i]); }
      var last = kept[kept.length - 1];
      finalLat = Math.max(-25, Math.min(25, last.lat + (o.big ? (last.lat >= 0 ? 6 : -6) : (Math.random() - 0.5) * 3)));
      kept.push({ lat: finalLat, yd: endYd });
      paths[carrierRole] = timed(kept, 0.05, 1);
      var qb = find(off0, 'QB');
      if (carrierRole !== 'QB') paths.QB = [{ t: 0, lat: qb.lat, yd: qb.yd }, { t: 0.15, lat: qb.lat + 0.6, yd: qb.yd - 0.8 }, { t: 0.5, lat: qb.lat - 2, yd: qb.yd - 2 }];
      off0.forEach(function (pl) {
        if (!paths[pl.role] && routes[pl.role]) paths[pl.role] = timed(routePts(pl.role, pl), 0, 0.8);
      });
      ballPath = function (t) { var cp = at(paths[carrierRole], t); return { lat: cp.lat, yd: cp.yd, carried: t > 0.1 }; };
      if (o.type === 'fumble') state.label = null;
    } else {
      var qb2 = find(off0, 'QB');
      var dropYd = Math.min(qb2.yd, LOS - 7);
      var qbPath = routes.QB ? routePts('QB', qb2) : [qb2, { lat: qb2.lat, yd: dropYd }];
      paths.QB = timed(qbPath, 0, 0.32);
      off0.forEach(function (pl) {
        if (pl.role !== 'QB' && !/OL/.test(pl.role)) paths[pl.role] = timed(routePts(pl.role, pl), 0, o.type === 'sack' ? 0.6 : 0.85);
      });
      var tgt = o.target || p.target, tStart = find(off0, tgt);
      var tPts = routePts(tgt, tStart);
      var throwT = p.prot === 0 ? 0.28 : (p.prot === 1 ? 0.34 : (p.prot === 2 ? 0.42 : 0.5)), arriveT = throwT + (p.prot === 0 ? 0.1 : 0.16);
      var qbEnd = paths.QB[paths.QB.length - 1];
      if (o.type === 'sack') {
        var sackPt = { lat: qbEnd.lat + (Math.random() - 0.5) * 2, yd: LOS + o.yards };
        paths.QB = timed([qb2, qbEnd, sackPt], 0, 0.62);
        ballPath = function (t) { var q = at(paths.QB, t); return { lat: q.lat, yd: q.yd, carried: true }; };
        endYd = sackPt.yd; finalLat = sackPt.lat; carrierRole = 'QB'; tackleT = 0.62;
      } else {
        // catch point: along target route where depth reaches catchAt
        var catchYd = LOS + (o.catchAt !== undefined ? o.catchAt : 5);
        var cpt = pointAtDepth(tPts, catchYd);
        var routeTimed = timed(tPts, 0, 0.85);
        // reshape so target reaches catch point at arriveT
        var pre = [], tp = tPts;
        pre.push(tp[0]);
        for (var k = 1; k < tp.length; k++) { if (tp[k].idx === undefined && passedBefore(tp, k, cpt)) pre.push(tp[k]); else break; }
        pre.push(cpt);
        var tgtPath = timed(pre, 0, arriveT);
        if (o.type === 'comp') {
          finalLat = Math.max(-25, Math.min(25, cpt.lat + (cpt.lat > 0 ? -1 : 1) * Math.min(6, (endYd - cpt.yd) * 0.2)));
          tgtPath = tgtPath.concat(timed([cpt, { lat: finalLat, yd: endYd }], arriveT, 1).slice(1));
          carrierRole = tgt;
        } else {
          var rest = routeTimed.filter(function (e) { return e.t > arriveT; });
          tgtPath = tgtPath.concat(rest.length ? rest : [{ t: 1, lat: cpt.lat, yd: cpt.yd + 2 }]);
          finalLat = cpt.lat;
        }
        paths[tgt] = tgtPath;
        var qbAtThrow = at(paths.QB, throwT);
        ballPath = function (t) {
          if (t < throwT) { var q = at(paths.QB, t); return { lat: q.lat, yd: q.yd, carried: true }; }
          if (t < arriveT) {
            var u = (t - throwT) / (arriveT - throwT);
            return { lat: lerp(qbAtThrow.lat, cpt.lat, u), yd: lerp(qbAtThrow.yd, cpt.yd, u), h: Math.sin(u * Math.PI) * Math.min(1, Math.abs(cpt.yd - qbAtThrow.yd) / 25 + 0.3) };
          }
          if (o.type === 'comp') { var c2 = at(paths[tgt], t); return { lat: c2.lat, yd: c2.yd, carried: true }; }
          if (o.type === 'int') { var ip = at(dpaths.__int || [{ t: 0, lat: cpt.lat, yd: cpt.yd }], t); return { lat: ip.lat, yd: ip.yd, carried: true }; }
          var fall = Math.min(1, (t - arriveT) / 0.15);
          return { lat: cpt.lat + fall * 0.8, yd: cpt.yd + fall * 1.5, carried: false, dead: true };
        };
        if (o.type === 'int') {
          var picker = nearest(trueDef.filter(function (d) { return /CB|S|LB/.test(d.role); }), cpt);
          dpaths[picker.role] = [{ t: 0, lat: picker.lat, yd: picker.yd }, { t: 0.18, lat: picker.lat, yd: picker.yd }, { t: arriveT, lat: cpt.lat + 0.5, yd: cpt.yd }, { t: 1, lat: cpt.lat + 2, yd: cpt.yd - 8 }];
          dpaths.__int = dpaths[picker.role];
          dpaths.__pickerRole = picker.role;
        } else {
          var cov = nearest(trueDef.filter(function (d) { return /CB|S|LB/.test(d.role); }), cpt);
          var off = o.type === 'inc' ? 0.6 : 1.8;
          dpaths[cov.role] = [{ t: 0, lat: cov.lat, yd: cov.yd }, { t: 0.18, lat: cov.lat, yd: cov.yd }, { t: arriveT, lat: cpt.lat + off, yd: cpt.yd + off }];
          if (o.type === 'comp') dpaths[cov.role].push({ t: 1, lat: finalLat + 0.8, yd: endYd + (o.td ? -3 : 0.8) });
        }
      }
    }

    // Defense: rotate to true alignment, then pursue
    var ballEnd = { lat: finalLat, yd: endYd };
    var tacklers = trueDef.slice().filter(function (d) { return !dpaths[d.role]; })
      .sort(function (a, b) { return Math.hypot(a.lat - ballEnd.lat, a.yd - ballEnd.yd) - Math.hypot(b.lat - ballEnd.lat, b.yd - ballEnd.yd); });
    var nT = o.type === 'inc' || o.type === 'int' ? 0 : 2;
    def0.forEach(function (d0, i) {
      var td = find(trueDef, d0.role) || d0;
      if (dpaths[d0.role]) { dpaths[d0.role][0] = { t: 0, lat: d0.lat, yd: d0.yd }; dpaths[d0.role][1] = { t: 0.18, lat: td.lat, yd: td.yd }; return; }
      var rank = tacklers.indexOf(td);
      var path = [{ t: 0, lat: d0.lat, yd: d0.yd }, { t: 0.18, lat: td.lat, yd: td.yd }];
      if (o.type === 'sack' && rank >= 0 && rank < 2 && /DL|LB/.test(td.role)) {
        path.push({ t: tackleT, lat: ballEnd.lat + (rank ? 0.9 : -0.6), yd: ballEnd.yd + 0.7 });
      } else if (rank >= 0 && rank < nT) {
        var short = o.td ? 3 + rank * 2 : 0.8;
        path.push({ t: 1, lat: ballEnd.lat + (rank ? 1 : -0.8), yd: ballEnd.yd + short });
      } else {
        var dx = ballEnd.lat - td.lat, dy = ballEnd.yd - td.yd, f = o.type === 'inc' ? 0.25 : 0.55;
        path.push({ t: 1, lat: td.lat + dx * f, yd: td.yd + dy * f + (/DL/.test(td.role) && p.kind === 'pass' ? -1.5 : 0) });
      }
      dpaths[d0.role] = path;
    });

    state.trail = [];
    var dur = p.kind === 'pass' ? 2300 : 2000;
    if (o.big || o.td) dur += 600;
    return run(dur, function (t) {
      state.offense.forEach(function (pl, i) {
        var path = paths[pl.role];
        if (path) { var q = at(path, t); pl.lat = q.lat; pl.yd = q.yd; }
      });
      state.defense.forEach(function (pl) {
        var path = dpaths[pl.role];
        if (path) { var q = at(path, t); pl.lat = q.lat; pl.yd = q.yd; }
      });
      var b = ballPath(t);
      state.ball = b;
      state.carrier = (p.kind === 'run' || (o.type === 'comp' && t > 0.5) || o.type === 'sack') ? carrierRole : null;
      state.picker = o.type === 'int' && t > 0.5 ? dpaths.__pickerRole : null;
      if (b && (b.h || b.carried)) { state.trail.push({ lat: b.lat, yd: b.yd }); if (state.trail.length > 40) state.trail.shift(); }
    }).then(function () {
      if (o.type === 'inc') state.label = { text: 'INCOMPLETE', lat: finalLat, yd: (state.ball && state.ball.yd) || LOS };
      else if (o.type === 'int') state.label = { text: 'INTERCEPTED', lat: finalLat, yd: LOS + (o.catchAt || 10) };
      else if (o.type === 'fumble') state.label = { text: 'FUMBLE', lat: finalLat, yd: endYd };
      else if (o.td) state.label = { text: 'TOUCHDOWN', lat: 0, yd: 105, big: true };
      else if (o.type === 'sack') state.label = { text: 'SACK', lat: finalLat, yd: endYd };
      draw();
    });
  };
  function pointAtDepth(pts, depthYd) {
    if (pts.length === 1) return { lat: pts[0].lat + 3, yd: depthYd };
    for (var i = 1; i < pts.length; i++) {
      var a = pts[i - 1], b = pts[i];
      if ((b.yd - depthYd) * (a.yd - depthYd) <= 0 && b.yd !== a.yd) {
        var u = (depthYd - a.yd) / (b.yd - a.yd);
        return { lat: lerp(a.lat, b.lat, u), yd: depthYd, seg: i };
      }
    }
    var lastP = pts[pts.length - 1];
    return { lat: lastP.lat, yd: depthYd, seg: pts.length };
  }
  function passedBefore(pts, k, cpt) { return cpt.seg !== undefined ? k < cpt.seg : false; }

  G.Field.kickAnim = function (fromYd, toYd, good, lateral) {
    state.offense = G.Field.offenseFor('Singleback 12', fromYd).filter(function (p) { return /OL|Y/.test(p.role); });
    state.offense.push({ role: 'K', lat: 0, yd: fromYd - 7 });
    state.defense = []; state.carrier = null; state.picker = null;
    state.trail = []; state.label = null;
    var start = { lat: 0, yd: fromYd - 7 }, endLat = good ? 0 : (lateral || (Math.random() < 0.5 ? -4 : 4));
    return run(1500, function (t) {
      var e = t;
      state.ball = { lat: lerp(start.lat, endLat, e), yd: lerp(start.yd, toYd, e), h: Math.sin(e * Math.PI) * 1.4 };
      state.trail.push({ lat: state.ball.lat, yd: state.ball.yd });
    }).then(function () {
      state.label = good === null ? null : { text: good ? 'IT\'S GOOD!' : 'NO GOOD', lat: 0, yd: Math.min(105, toYd) };
      draw();
    });
  };

  // ---------- Drawing ----------
  function draw() {
    if (!ctx) return;
    if (mode === 'qb') drawQB(); else drawTop();
  }
  function drawTop() {
    ctx.clearRect(0, 0, W, H);
    // grass
    ctx.fillStyle = '#1f5a2a'; ctx.fillRect(0, 0, W, H);
    for (var i = 0; i < 20; i++) {
      ctx.fillStyle = i % 2 ? '#2f7a3b' : '#348540';
      ctx.fillRect(X(i * 5), Y(-26.65), 5 * PX, Y(26.65) - Y(-26.65));
    }
    // end zones
    var ezH = Y(26.65) - Y(-26.65);
    ctx.fillStyle = '#14213d'; ctx.fillRect(X(-10), Y(-26.65), 10 * PX, ezH);
    ctx.fillStyle = state.oppColor || '#7a1f1f'; ctx.fillRect(X(100), Y(-26.65), 10 * PX, ezH);
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.font = '800 54px "Oswald", Impact, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.translate(X(-5), MID); ctx.rotate(-Math.PI / 2); ctx.fillText('AUDIBLE', 0, 0); ctx.restore();
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.font = '800 40px "Oswald", Impact, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.translate(X(105), MID); ctx.rotate(Math.PI / 2); ctx.fillText((state.oppName || '').toUpperCase().slice(0, 22), 0, 0); ctx.restore();
    // lines
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2;
    ctx.strokeRect(X(-10), Y(-26.65), 120 * PX, ezH);
    for (var yd = 0; yd <= 100; yd += 5) {
      ctx.lineWidth = yd % 10 === 0 ? 2.5 : 1.5;
      ctx.beginPath(); ctx.moveTo(X(yd), Y(-26.65)); ctx.lineTo(X(yd), Y(26.65)); ctx.stroke();
    }
    // hashes
    ctx.lineWidth = 1;
    for (yd = 1; yd < 100; yd++) {
      [-26.65, -3.1, 3.1, 26.65].forEach(function (l) {
        var dir = l < 0 ? 1 : -1;
        ctx.beginPath(); ctx.moveTo(X(yd), Y(l)); ctx.lineTo(X(yd), Y(l) + dir * (Math.abs(l) > 20 ? 8 : 6)); ctx.stroke();
      });
    }
    // numbers
    ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.font = '700 30px "Oswald", Impact, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (yd = 10; yd <= 90; yd += 10) {
      var n = yd <= 50 ? yd : 100 - yd;
      ctx.fillText(String(n), X(yd), Y(-17));
      ctx.save(); ctx.translate(X(yd), Y(17)); ctx.rotate(Math.PI); ctx.fillText(String(n), 0, 0); ctx.restore();
    }
    // LOS & first down
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#3a8dde';
    ctx.beginPath(); ctx.moveTo(X(state.ballOn), Y(-26.65)); ctx.lineTo(X(state.ballOn), Y(26.65)); ctx.stroke();
    if (!state.goalToGo && state.dist > 0) {
      ctx.strokeStyle = '#f7d038';
      ctx.beginPath(); ctx.moveTo(X(state.ballOn + state.dist), Y(-26.65)); ctx.lineTo(X(state.ballOn + state.dist), Y(26.65)); ctx.stroke();
    }
    // trail
    if (state.trail.length > 1) {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2; ctx.setLineDash([4, 5]);
      ctx.beginPath(); ctx.moveTo(X(state.trail[0].yd), Y(state.trail[0].lat));
      state.trail.forEach(function (p) { ctx.lineTo(X(p.yd), Y(p.lat)); });
      ctx.stroke(); ctx.setLineDash([]);
    }
    // players
    state.defense.forEach(function (p) {
      var x = X(p.yd), y = Y(p.lat);
      ctx.fillStyle = state.oppColor; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(x - 4, y - 4); ctx.lineTo(x + 4, y + 4); ctx.moveTo(x + 4, y - 4); ctx.lineTo(x - 4, y + 4); ctx.stroke();
      if (state.picker === p.role) ring(x, y, '#ff5a5a');
    });
    state.offense.forEach(function (p) {
      var x = X(p.yd), y = Y(p.lat);
      ctx.fillStyle = OFF_COLOR; ctx.strokeStyle = OFF_EDGE; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      if (!/OL/.test(p.role)) {
        ctx.fillStyle = OFF_EDGE; ctx.font = '800 9px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(p.role.replace('2', ''), x, y + 0.5);
      }
      if (state.carrier === p.role) ring(x, y, '#f7d038');
      else if (state.focus === p.role) ring(x, y, '#4fb3ff');
    });
    // ball
    if (state.ball) {
      var b = state.ball, bx = X(b.yd), by = Y(b.lat) - (b.h || 0) * 34, r = 1.2 + (b.h || 0) * 0.6;
      if (b.h) { ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(X(b.yd), Y(b.lat), 4, 2, 0, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#8b4a1c'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(bx + (b.carried ? 6 : 0), by - (b.carried ? 6 : 0), 5 * r, 3.2 * r, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    // label
    if (state.label) {
      var LB = state.label, lx = Math.max(110, Math.min(W - 110, X(LB.yd))), ly = Math.max(40, Math.min(H - 40, Y(LB.lat) - 30));
      if (LB.big) { lx = W / 2; ly = MID; }
      ctx.font = (LB.big ? '800 72px' : '800 34px') + ' "Oswald", Impact, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = LB.big ? 8 : 6; ctx.strokeStyle = 'rgba(10,15,30,0.85)'; ctx.strokeText(LB.text, lx, ly);
      ctx.fillStyle = LB.big ? '#f7d038' : '#fff'; ctx.fillText(LB.text, lx, ly);
    }
  }
  function ring(x, y, color) {
    ctx.strokeStyle = color; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(x, y, 13, 0, Math.PI * 2); ctx.stroke();
  }

  // ======================================================================
  // QB VIEW — perspective render from behind the quarterback
  // ======================================================================
  var F3 = 560, HOR = 140, CAMH = 6.4, SHOULDER = 0;
  function L3(lat) { var a = Math.abs(lat); return a <= 4 ? lat : Math.sign(lat) * (4 + (a - 4) * 0.5); }
  var qc = { yd: 12, lat: SHOULDER };
  function qbTarget() {
    var yd = state.ballOn - 16.5, lat = 0;
    if (state.ball) {
      if (state.ball.yd - 16 > yd) yd = state.ball.yd - 16;
      if (state.ball.yd - 10 < yd) yd = state.ball.yd - 10;
      if (state.ball.carried || state.ball.h) lat = Math.max(-6, Math.min(6, L3(state.ball.lat) * 0.35));
    }
    return { yd: Math.max(-18, yd), lat: lat + SHOULDER };
  }
  function easeCams(a) {
    var ct = camTarget(); cam += (ct - cam) * a;
    var qt = qbTarget(); qc.yd += (qt.yd - qc.yd) * a; qc.lat += (qt.lat - qc.lat) * a;
    return Math.abs(ct - cam) + Math.abs(qt.yd - qc.yd) + Math.abs(qt.lat - qc.lat);
  }
  function gp(lat, yd, h) { // ground/height projection, clipped near plane
    var z = Math.max(0.9, yd - qc.yd);
    return { x: W / 2 + F3 * (L3(lat) - qc.lat) / z, y: HOR + F3 * (CAMH - (h || 0)) / z, s: F3 / z, z: z };
  }
  var crowd = null, offCv = null, offCtx = null;
  function shade(hex, amt) {
    var n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, gg = (n >> 8) & 255, b = n & 255;
    function c(v) { return Math.max(0, Math.min(255, Math.round(v + amt * (amt < 0 ? v : 255 - v)))); }
    return 'rgb(' + c(r) + ',' + c(gg) + ',' + c(b) + ')';
  }
  function quad(a, b, c, d, fill) {
    ctx.fillStyle = fill; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.closePath(); ctx.fill();
  }
  function gline(lat1, yd1, lat2, yd2, color, wYd) {
    if (Math.max(yd1, yd2) - qc.yd < 1) return;
    var a = gp(lat1, Math.max(yd1, qc.yd + 0.9)), b = gp(lat2, Math.max(yd2, qc.yd + 0.9));
    ctx.strokeStyle = color; ctx.lineWidth = Math.max(1, (wYd || 0.12) * Math.min(a.s, 60));
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  var SIDE = 26.65;
  function drawQB() {
    ctx.clearRect(0, 0, W, H);
    // sky + stadium
    var sky = ctx.createLinearGradient(0, 0, 0, HOR);
    sky.addColorStop(0, '#03060f'); sky.addColorStop(1, '#16284f');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, HOR);
    if (!crowd) {
      crowd = [];
      for (var i = 0; i < 900; i++) crowd.push({ x: Math.random() * W, y: Math.random(), c: ['#c9d3ea', '#f7d038', '#d65a5a', '#7ea6e0', '#ffffff'][Math.floor(Math.random() * 5)] });
    }
    ctx.fillStyle = '#0b1328'; ctx.fillRect(0, HOR - 78, W, 78);
    crowd.forEach(function (d) { ctx.fillStyle = d.c; ctx.globalAlpha = 0.25 + d.y * 0.35; ctx.fillRect(d.x, HOR - 74 + d.y * 64, 2, 2); });
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#1b2a4a'; ctx.fillRect(0, HOR - 82, W, 5);
    [120, 420, 780, 1080].forEach(function (x) {
      var glow = ctx.createRadialGradient(x, 26, 2, x, 26, 90);
      glow.addColorStop(0, 'rgba(255,250,220,0.95)'); glow.addColorStop(0.15, 'rgba(255,245,200,0.35)'); glow.addColorStop(1, 'rgba(255,245,200,0)');
      ctx.fillStyle = glow; ctx.fillRect(x - 90, 0, 180, 120);
      ctx.fillStyle = '#fffbe6'; ctx.fillRect(x - 22, 20, 44, 10);
    });
    // ground
    ctx.fillStyle = '#173f20'; ctx.fillRect(0, HOR, W, H - HOR);
    var near = qc.yd + 0.9;
    for (var k = -2; k < 22; k++) {
      var a = k * 5, b = a + 5;
      if (b <= near || a > 110) continue;
      var a2 = Math.max(a, near);
      var fill = k < 0 ? '#14213d' : (k >= 20 ? (state.oppColor || '#7a1f1f') : (k % 2 ? '#2f7a3b' : '#358742'));
      quad(gp(-SIDE, a2), gp(SIDE, a2), gp(SIDE, b), gp(-SIDE, b), fill);
    }
    // horizon haze
    var haze = ctx.createLinearGradient(0, HOR, 0, HOR + 40);
    haze.addColorStop(0, 'rgba(10,20,40,0.55)'); haze.addColorStop(1, 'rgba(10,20,40,0)');
    ctx.fillStyle = haze; ctx.fillRect(0, HOR, W, 40);
    // lines
    var wl = 'rgba(255,255,255,0.85)';
    gline(-SIDE, -10, -SIDE, 110, wl, 0.2); gline(SIDE, -10, SIDE, 110, wl, 0.2);
    for (var yd = -10; yd <= 110; yd += 5) if (yd - qc.yd > 1) gline(-SIDE, yd, SIDE, yd, wl, (yd === 0 || yd === 100) ? 0.22 : 0.12);
    for (yd = 1; yd < 100; yd++) {
      if (yd - qc.yd < 1.2 || yd - qc.yd > 45 || yd % 5 === 0) continue;
      gline(-3.6, yd, -2.6, yd, 'rgba(255,255,255,0.6)', 0.1); gline(2.6, yd, 3.6, yd, 'rgba(255,255,255,0.6)', 0.1);
      gline(-SIDE, yd, -SIDE + 0.8, yd, 'rgba(255,255,255,0.6)', 0.1); gline(SIDE - 0.8, yd, SIDE, yd, 'rgba(255,255,255,0.6)', 0.1);
    }
    // numbers
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (yd = 10; yd <= 90; yd += 10) {
      var z = yd - qc.yd;
      if (z < 2.5 || z > 70) continue;
      [-17, 17].forEach(function (l) {
        var p = gp(l, yd);
        ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, 0.38);
        ctx.font = '700 ' + Math.round(p.s * 2.4) + 'px "Oswald", Impact, sans-serif';
        ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillText(String(yd <= 50 ? yd : 100 - yd), 0, 0); ctx.restore();
      });
    }
    // far end zone name
    if (110 - qc.yd > 3) {
      var ez = gp(0, 105);
      ctx.save(); ctx.translate(ez.x, ez.y); ctx.scale(1, 0.32);
      ctx.font = '800 ' + Math.round(ez.s * 4.2) + 'px "Oswald", Impact, sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fillText((state.oppName || '').toUpperCase(), 0, 0); ctx.restore();
    }
    // LOS + first down
    gline(-SIDE, state.ballOn, SIDE, state.ballOn, '#3a8dde', 0.28);
    if (!state.goalToGo && state.dist > 0) gline(-SIDE, state.ballOn + state.dist, SIDE, state.ballOn + state.dist, '#f7d038', 0.28);
    // goalposts
    if (110 - qc.yd > 2) {
      var base = gp(0, 110), cb = gp(0, 110, 3.33), lu = gp(-3.08, 110, 3.33), ru = gp(3.08, 110, 3.33), lt = gp(-3.08, 110, 11), rt = gp(3.08, 110, 11);
      ctx.strokeStyle = '#f2d43a'; ctx.lineWidth = Math.max(1.5, base.s * 0.15); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(cb.x, cb.y); ctx.moveTo(lu.x, lu.y); ctx.lineTo(ru.x, ru.y);
      ctx.moveTo(lu.x, lu.y); ctx.lineTo(lt.x, lt.y); ctx.moveTo(ru.x, ru.y); ctx.lineTo(rt.x, rt.y); ctx.stroke(); ctx.lineCap = 'butt';
    }
    // sprites (painter's order: far first)
    var items = [];
    state.defense.forEach(function (p) { items.push({ p: p, team: 'def', z: p.yd - qc.yd }); });
    state.offense.forEach(function (p) { items.push({ p: p, team: 'off', z: p.yd - qc.yd }); });
    if (state.ball) items.push({ ball: true, z: state.ball.yd - qc.yd - (state.ball.carried ? 0.35 : 0) });
    items.sort(function (a, b) { return b.z - a.z; });
    items.forEach(function (it) {
      if (it.z < 1.1) return;
      if (it.ball) drawBall3D(); else sprite(it.p, it.team);
    });
    // label
    if (state.label) {
      var LB = state.label;
      ctx.font = (LB.big ? '800 76px' : '800 40px') + ' "Oswald", Impact, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(10,15,30,0.85)'; ctx.strokeText(LB.text, W / 2, 112);
      ctx.fillStyle = LB.big ? '#f7d038' : '#fff'; ctx.fillText(LB.text, W / 2, 112);
    }
    // All-22 inset
    if (showInset) drawInset();
  }
  var DEF_LABEL = { CB2: 'NB', CB3: 'DB' };
  function sprite(p, team) {
    var pr = gp(p.lat, p.yd), s = pr.s, x = pr.x, y = pr.y;
    if (x < -120 || x > W + 120) return;
    var big = /OL|DL/.test(p.role);
    var h = 1.95 * s, w = (big ? 0.98 : 0.8) * s;
    var off = team === 'off';
    var jersey = off ? '#f4f1e8' : state.oppColor, trim = off ? '#14213d' : '#ffffff';
    var pants = off ? '#c8a951' : '#e4e4e4', helmet = off ? '#14213d' : shade(state.oppColor, -0.3);
    var lw = Math.max(1, s * 0.05);
    var ghost = off && p.role === 'QB' && !(state.carrier === 'QB');
    ctx.save(); if (ghost) ctx.globalAlpha = 0.55;
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(x, y, w * 0.7, w * 0.2, 0, 0, Math.PI * 2); ctx.fill();
    if (state.carrier === p.role || state.picker === p.role || (off && state.focus === p.role)) {
      ctx.strokeStyle = state.picker === p.role ? '#ff5a5a' : (state.carrier === p.role ? '#f7d038' : '#4fb3ff'); ctx.lineWidth = Math.max(2, s * 0.09);
      ctx.beginPath(); ctx.ellipse(x, y, w * 0.95, w * 0.3, 0, 0, Math.PI * 2); ctx.stroke();
    }
    // legs
    ctx.fillStyle = pants;
    ctx.fillRect(x - w * 0.33, y - h * 0.46, w * 0.27, h * 0.44);
    ctx.fillRect(x + w * 0.06, y - h * 0.46, w * 0.27, h * 0.44);
    ctx.fillStyle = off ? '#14213d' : shade(state.oppColor, -0.2);
    ctx.fillRect(x - w * 0.33, y - h * 0.1, w * 0.27, h * 0.08);
    ctx.fillRect(x + w * 0.06, y - h * 0.1, w * 0.27, h * 0.08);
    ctx.fillStyle = '#111'; ctx.fillRect(x - w * 0.35, y - h * 0.03, w * 0.31, h * 0.04); ctx.fillRect(x + w * 0.04, y - h * 0.03, w * 0.31, h * 0.04);
    // torso
    var t0 = y - h * 0.86, t1 = y - h * 0.44;
    ctx.fillStyle = jersey; ctx.strokeStyle = off ? 'rgba(20,33,61,0.7)' : 'rgba(255,255,255,0.55)'; ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(x - w * 0.62, t0 + h * 0.06);
    ctx.quadraticCurveTo(x - w * 0.6, t0, x - w * 0.3, t0);
    ctx.lineTo(x + w * 0.3, t0);
    ctx.quadraticCurveTo(x + w * 0.6, t0, x + w * 0.62, t0 + h * 0.06);
    ctx.lineTo(x + w * 0.42, t1); ctx.lineTo(x - w * 0.42, t1); ctx.closePath();
    ctx.fill(); ctx.stroke();
    // arms
    ctx.fillRect(x - w * 0.72, t0 + h * 0.05, w * 0.18, h * 0.26);
    ctx.fillRect(x + w * 0.54, t0 + h * 0.05, w * 0.18, h * 0.26);
    ctx.fillStyle = trim; ctx.fillRect(x - w * 0.72, t0 + h * 0.2, w * 0.18, h * 0.03); ctx.fillRect(x + w * 0.54, t0 + h * 0.2, w * 0.18, h * 0.03);
    // helmet
    var hy = y - h * 0.93, hr = w * (big ? 0.27 : 0.31);
    ctx.fillStyle = helmet; ctx.beginPath(); ctx.arc(x, hy, hr, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = lw; ctx.stroke();
    if (off) { ctx.fillStyle = '#f4f1e8'; ctx.fillRect(x - hr * 0.12, hy - hr, hr * 0.24, hr * 1.6); }
    else {
      ctx.strokeStyle = '#bfc5d0'; ctx.lineWidth = Math.max(1, s * 0.05);
      ctx.beginPath(); ctx.moveTo(x - hr * 0.7, hy + hr * 0.25); ctx.lineTo(x + hr * 0.7, hy + hr * 0.25); ctx.moveTo(x - hr * 0.6, hy + hr * 0.55); ctx.lineTo(x + hr * 0.6, hy + hr * 0.55); ctx.stroke();
    }
    // label
    var lab = off ? (/OL/.test(p.role) ? '' : p.role.replace('2', '')) : (DEF_LABEL[p.role] || p.role.replace(/\d/, ''));
    if (lab && (off ? s > 8 : s >= 26)) {
      ctx.font = '800 ' + Math.max(8, Math.round(w * 0.42)) + 'px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = trim; ctx.fillText(lab, x, (t0 + t1) / 2 + h * 0.02);
    }
    // floating tag for small, far defenders so the read stays legible
    if (!off && s < 26 && lab) {
      var tw = 22, ty = hy - hr - 12;
      ctx.fillStyle = 'rgba(6,10,20,0.75)'; ctx.fillRect(x - tw / 2, ty - 7, tw, 13);
      ctx.font = '800 9px system-ui, sans-serif'; ctx.fillStyle = '#fff'; ctx.fillText(lab, x, ty);
    }
    ctx.restore();
  }
  function drawBall3D() {
    var b = state.ball, hgt = b.carried ? 1.05 : (b.h ? b.h * 6 : 0.15);
    var pr = gp(b.lat + (b.carried ? 0.25 : 0), b.yd, hgt), s = pr.s;
    if (b.h) { var sh = gp(b.lat, b.yd); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(sh.x, sh.y, s * 0.25, s * 0.08, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#8b4a1c'; ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(0.8, s * 0.02);
    ctx.beginPath(); ctx.ellipse(pr.x, pr.y, Math.max(3, s * 0.22), Math.max(2, s * 0.14), 0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  function drawInset() {
    if (!offCv) { offCv = document.createElement('canvas'); offCv.width = W; offCv.height = H; offCtx = offCv.getContext('2d'); }
    var main = ctx; ctx = offCtx; ctx.setTransform(1, 0, 0, 1, 0, 0); drawTop(); ctx = main;
    var iw = 330, ih = 154, ix = W - iw - 14, iy = 14;
    ctx.save();
    ctx.fillStyle = 'rgba(5,8,15,0.8)'; ctx.fillRect(ix - 4, iy - 4, iw + 8, ih + 22);
    ctx.drawImage(offCv, ix, iy, iw, ih);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1; ctx.strokeRect(ix, iy, iw, ih);
    ctx.font = '700 11px system-ui, sans-serif'; ctx.fillStyle = '#9fb0d0'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('ALL-22 VIEW', ix + 2, iy + ih + 9);
    ctx.restore();
  }
  var mode = 'qb', showInset = true;
  G.Field.setMode = function (m) { mode = m; draw(); };
  G.Field.getMode = function () { return mode; };
  G.Field.setInset = function (v) { showInset = v; draw(); };

  // Between plays: both teams in huddles; defense shows its personnel package.
  G.Field.showHuddle = function (pkg) {
    var P = G.PACKAGES[pkg], LOS = state.ballOn, def = [], off = [], i;
    var roles = [];
    for (i = 0; i < P.dl; i++) roles.push('DL' + i);
    for (i = 0; i < P.lb; i++) roles.push('LB' + i);
    for (i = 0; i < P.cb; i++) roles.push('CB' + i);
    for (i = 0; i < P.s; i++) roles.push('S' + i);
    roles.forEach(function (r, j) {
      var ang = (j / roles.length) * Math.PI * 2;
      def.push({ role: r, lat: Math.sin(ang) * 3.2, yd: Math.min(109, LOS + 7 + Math.cos(ang) * 2.2) });
    });
    ['OL0', 'OL1', 'OL2', 'OL3', 'OL4', 'QB', 'RB', 'X', 'Y', 'Z', 'H'].forEach(function (r, j) {
      var ang = (j / 11) * Math.PI * 2;
      off.push({ role: r, lat: -15 + Math.sin(ang) * 2.4, yd: LOS - 2 + Math.cos(ang) * 1.6 });
    });
    state.offense = off; state.defense = def; state.ball = { lat: 0, yd: LOS }; state.focus = null; state.carrier = null; state.picker = null; state.label = null; state.trail = [];
    panCamera();
  };

  G.Field.draw = draw;

  // ---------- Mini play diagram (SVG) for cards ----------
  G.diagramSVG = function (playId, opts) {
    opts = opts || {};
    var p = G.PLAYS[playId];
    if (p.kind === 'rpo') {
      var run = G.PLAYS[p.run], pass = G.PLAYS[p.pass];
      p = { form: p.form, kind: 'combo', routes: Object.assign({}, pass.routes, { RB: run.routes.RB }), carrier: 'RB', target: pass.target };
    }
    if (p.kind === 'option') {
      var A = G.PLAYS[p.a.play];
      p = { form: p.form, kind: 'option', routes: A.routes, target: A.target, carrier: A.carrier, motion: p.motion, opt: p };
    }
    var f = G.FORMATIONS[p.form], sx = 3.1, sy = 2.6;
    // diagram is rotated: downfield = up. lateral -> x, depth -> -y
    var w = 160, h = 92, cx = w / 2, los = 66;
    function px(lat) { return cx + lat * sx; }
    function py(d) { return los - d * sy; }
    var s = '<svg viewBox="0 0 ' + w + ' ' + h + '" class="diag" aria-hidden="true">';
    s += '<line x1="4" x2="' + (w - 4) + '" y1="' + los + '" y2="' + los + '" class="los"/>';
    [-2.4, -1.2, 0, 1.2, 2.4].forEach(function (l) { s += '<rect x="' + (px(l) - 2.3) + '" y="' + (los + 1) + '" width="4.6" height="4.6" class="ol"/>'; });
    var routes = p.routes || {};
    Object.keys(f.slots).forEach(function (k) {
      var st = f.slots[k], x0 = px(st[0]), y0 = py(st[1]) + 3.5;
      var r = routes[k];
      if (r) {
        var d = 'M' + x0.toFixed(1) + ' ' + y0.toFixed(1);
        r.forEach(function (pt) { d += ' L' + px(pt[0]).toFixed(1) + ' ' + Math.max(3, py(pt[1])).toFixed(1); });
        var cls = (p.carrier === k && (p.kind === 'run' || p.kind === 'combo')) ? 'rt run' : (p.target === k ? 'rt key' : 'rt');
        if (p.kind === 'run' && p.carrier !== k) cls = 'rt blk';
        s += '<path d="' + d + '" class="' + cls + '" marker-end="url(#ah)"/>';
      }
      if (p.motion && p.motion === k) s += '<path d="M' + x0 + ' ' + (y0 + 2) + ' q -8 4 -18 0" class="rt mo"/>';
      s += '<circle cx="' + x0.toFixed(1) + '" cy="' + y0.toFixed(1) + '" r="2.6" class="sk' + (k === 'QB' ? ' qb' : '') + '"/>';
    });
    s += '<defs><marker id="ah" viewBox="0 0 6 6" refX="4" refY="3" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0 L6 3 L0 6 z" fill="currentColor"/></marker></defs>';
    s += '</svg>';
    return s;
  };

})(window.GD = window.GD || {});
