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
  // Pre-snap route overlay for the called play
  G.Field.setRoutes = function (playId) {
    state.routes = null;
    var p = playId && G.PLAYS[playId];
    if (p && p.kind === 'rpo') {
      var rn = G.PLAYS[p.run], ps = G.PLAYS[p.pass], rr = {};
      for (var k in ps.routes) rr[k] = ps.routes[k];
      rr.RB = rn.routes.RB;
      p = { kind: 'combo', routes: rr, carrier: 'RB', target: ps.target };
    }
    if (p && p.routes) {
      var LOS = state.ballOn, list = [];
      state.offense.forEach(function (pl) {
        var r = p.routes[pl.role];
        if (!r || !r.length) return;
        var pts = [{ lat: pl.lat, yd: pl.yd }].concat(r.map(function (q) { return { lat: q[0], yd: Math.min(109, LOS + q[1]) }; }));
        var kind = (p.kind !== 'pass' && p.carrier === pl.role) ? 'run' : (p.kind === 'run' ? 'blk' : 'rt');
        list.push({ role: pl.role, pts: pts, kind: kind, target: p.target === pl.role });
      });
      state.routes = { list: list, hasFocus: p.kind === 'pass' || p.kind === 'combo' };
    }
    draw();
  };
  function routeColor(r) {
    if (r.kind === 'run') return '#ff9f43';
    if (r.kind === 'blk') return 'rgba(255,255,255,0.45)';
    var key = state.focus ? state.focus === r.role : r.target;
    return key ? '#4fd0ff' : '#ffe66b';
  }
  G.Field.clearPlayers = function () {
    state.focus = null; state.routes = null; state.offense = []; state.defense = []; state.ball = null; state.trail = []; state.label = null; state.carrier = null; state.picker = null; draw(); };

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
    state.trail = []; state.label = null; state.carrier = null; state.picker = null; state.focus = null; state.routes = null;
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
    state.routes = null;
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
    state.routes = null;
    var p = G.PLAYS[o.playId], LOS = state.ballOn;
    var off0 = snapshot(state.offense), def0 = snapshot(state.defense);
    var trueDef = G.Field.defenseFor(defId, { shell: G.DEFENSES[defId].shell, press: G.DEFENSES[defId].man, blitz: G.DEFENSES[defId].blitz }, formName, LOS);
    var paths = {}, dpaths = {}, ballPath = null, carrierRole = null, endYd = LOS + o.yards;
    var routes = p.routes || {};
    var tackleT = 1, defDone = false, catchT = 0.5;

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
      defDone = true;
      var qb2 = find(off0, 'QB');
      var dropYd = Math.min(qb2.yd, LOS - 7);
      var qbPath = routes.QB ? routePts('QB', qb2) : [qb2, { lat: qb2.lat, yd: dropYd }];
      paths.QB = timed(qbPath, 0, 0.3);
      var sack = o.type === 'sack', routeEnd = sack ? 0.6 : 0.88;
      off0.forEach(function (pl) {
        if (pl.role !== 'QB' && !/OL/.test(pl.role) && routes[pl.role]) paths[pl.role] = timed(routePts(pl.role, pl), 0, routeEnd);
      });
      var tgt = o.target || p.target, tStart = find(off0, tgt), tPts = routePts(tgt, tStart);
      var reads = o.reads || 1;
      var throwT = Math.min(0.62, (p.prot === 0 ? 0.28 : p.prot === 1 ? 0.32 : p.prot === 2 ? 0.4 : 0.47) + 0.07 * (reads - 1));
      var arriveT = throwT + (p.prot === 0 ? 0.1 : 0.16);
      var qbEnd = paths.QB[paths.QB.length - 1], cpt = null, ballPt = null;
      if (sack) {
        var sackPt = { lat: qbEnd.lat + (Math.random() - 0.5) * 2, yd: LOS + o.yards };
        paths.QB = timed([qb2, qbEnd, sackPt], 0, 0.62);
        ballPath = function (t) { var q = at(paths.QB, t); return { lat: q.lat, yd: q.yd, carried: true }; };
        endYd = sackPt.yd; finalLat = sackPt.lat; carrierRole = 'QB'; tackleT = 0.62; arriveT = 0.5;
      } else {
        if (o.throwaway) {
          cpt = { lat: (tStart && tStart.lat < 0 ? -1 : 1) * 28.5, yd: LOS + 7 }; ballPt = cpt; finalLat = cpt.lat;
        } else {
          if (o.catchIdx !== undefined && tPts[o.catchIdx + 1]) { var c0 = tPts[o.catchIdx + 1]; cpt = { lat: c0.lat, yd: c0.yd, seg: o.catchIdx + 1 }; }
          else cpt = pointAtDepth(tPts, LOS + (o.catchAt !== undefined ? o.catchAt : 5));
          ballPt = o.incKind === 'overthrow' ? { lat: cpt.lat + (cpt.lat > 0 ? 1.5 : -1.5), yd: cpt.yd + 4.5 } : cpt;
          var routeTimed = timed(tPts, 0, routeEnd), pre = [tPts[0]];
          for (var k = 1; k < tPts.length; k++) { if (passedBefore(tPts, k, cpt)) pre.push(tPts[k]); else break; }
          pre.push(cpt);
          var tgtPath = timed(pre, 0, arriveT);
          if (o.type === 'comp') {
            finalLat = Math.max(-25, Math.min(25, cpt.lat + (cpt.lat > 0 ? -1 : 1) * Math.min(6, Math.abs(endYd - cpt.yd) * 0.2)));
            tgtPath = tgtPath.concat(timed([cpt, { lat: finalLat, yd: endYd }], arriveT, 1).slice(1));
            carrierRole = tgt; catchT = arriveT;
          } else {
            var rest = routeTimed.filter(function (e) { return e.t > arriveT + 0.02; });
            tgtPath = tgtPath.concat(rest.length ? rest : [{ t: 1, lat: cpt.lat, yd: cpt.yd + 2 }]);
            finalLat = cpt.lat;
          }
          paths[tgt] = tgtPath;
        }
        var qbAtThrow = at(paths.QB, throwT);
        ballPath = function (t) {
          if (t < throwT) { var q = at(paths.QB, t); return { lat: q.lat, yd: q.yd, carried: true }; }
          if (t < arriveT) {
            var u = (t - throwT) / (arriveT - throwT);
            return { lat: lerp(qbAtThrow.lat, ballPt.lat, u), yd: lerp(qbAtThrow.yd, ballPt.yd, u), h: Math.sin(u * Math.PI) * Math.min(1, Math.abs(ballPt.yd - qbAtThrow.yd) / 25 + 0.3) + 0.05 };
          }
          if (o.type === 'comp') { var c2 = at(paths[tgt], t); return { lat: c2.lat, yd: c2.yd, carried: true }; }
          if (o.type === 'int') { var ip = at(dpaths[pickRole], t); return { lat: ip.lat, yd: ip.yd, carried: true }; }
          var fall = Math.min(1, (t - arriveT) / 0.15);
          return { lat: ballPt.lat + fall * 0.8, yd: ballPt.yd + fall * 1.5, carried: false, dead: true };
        };
      }

      // Coverage: each defender plays his receiver as tightly as that receiver's openness says.
      var defD = G.DEFENSES[defId];
      var pool = trueDef.filter(function (d) {
        var ty = G.defType(d.role);
        if (ty === 'DL') return false;
        if (defD.blitz && ty === 'LB' && (defId === 'c0' || d.role === 'LB0')) return false;
        return true;
      });
      var recvs = off0.filter(function (pl) { return paths[pl.role] && pl.role !== 'QB' && !/OL/.test(pl.role); });
      recvs.sort(function (x, y) { return ((y.role === tgt) - (x.role === tgt)) || (Math.abs(y.lat) - Math.abs(x.lat)); });
      var assign = {}, tgtDef = null;
      recvs.forEach(function (r) {
        var bi = -1, bd = 1e9;
        pool.forEach(function (d, i) { var dd = Math.hypot(d.lat - r.lat, (d.yd - r.yd) * 0.5); if (dd < bd) { bd = dd; bi = i; } });
        if (bi < 0 || (bd > 16 && r.role !== tgt)) return;
        assign[pool[bi].role] = r.role; if (r.role === tgt) tgtDef = pool[bi].role;
        pool.splice(bi, 1);
      });
      function covPos(d, rRole, t, sepO) {
        var rp = at(paths[rRole], t), op = (o.open && o.open[rRole] !== undefined) ? o.open[rRole] : 0.3;
        var sep = sepO !== undefined ? sepO : Math.max(0.6, Math.min(6, 1.1 + op * 1.0));
        var dx = d.lat - rp.lat, dy = d.yd - rp.yd, n = Math.hypot(dx, dy) || 1;
        if (n <= sep) return { lat: d.lat, yd: d.yd };
        return { lat: rp.lat + dx / n * sep, yd: rp.yd + dy / n * sep };
      }
      function pt(t, q) { return { t: t, lat: q.lat, yd: q.yd }; }
      var qbA = at(paths.QB, Math.min(arriveT, 0.5)), pickRole = null;
      trueDef.forEach(function (td) {
        var d0 = find(def0, td.role) || td, path = [pt(0, d0), pt(0.18, td)], rr = assign[td.role];
        if (rr) {
          var isT = rr === tgt && !sack && !o.throwaway, sepO;
          if (isT && o.type === 'int') sepO = 0;
          else if (isT && o.incKind === 'breakup') sepO = 0.4;
          path.push(pt(arriveT, covPos(td, rr, arriveT, sepO)));
          if (sack || o.type === 'inc' || (o.type === 'int' && !isT)) path.push(pt(routeEnd, covPos(td, rr, routeEnd)));
        } else if (pool.indexOf(td) >= 0) {
          path.push(pt(arriveT, { lat: td.lat * 0.85 + (cpt ? cpt.lat * 0.15 : 0), yd: td.yd + 2 }));
        } else {
          var jit = (td.lat > qbA.lat ? 1 : -1) * 0.8;
          var rl = p.prot === 0 ? 0.7 : (G.defType(td.role) === 'DL' ? 0.28 : 0.5);
          path.push(pt(arriveT, { lat: lerp(td.lat, qbA.lat, rl) + jit, yd: lerp(td.yd, qbA.yd, rl) }));
        }
        dpaths[td.role] = path;
      });
      function lastPt(role) { var pa = dpaths[role]; return pa[pa.length - 1]; }
      var ballEnd = { lat: finalLat, yd: endYd };
      function byDist(target, filter) {
        return trueDef.filter(filter || function () { return true; }).map(function (d) { return d.role; })
          .sort(function (x, y) { var a1 = lastPt(x), b1 = lastPt(y); return Math.hypot(a1.lat - target.lat, a1.yd - target.yd) - Math.hypot(b1.lat - target.lat, b1.yd - target.yd); });
      }
      if (sack) {
        byDist(ballEnd, function (d) { return !assign[d.role] && pool.indexOf(d) < 0; }).slice(0, 2).forEach(function (role, i) {
          dpaths[role].push({ t: tackleT, lat: ballEnd.lat + (i ? 0.9 : -0.6), yd: ballEnd.yd + 0.7 });
        });
      } else if (o.type === 'comp') {
        var order = byDist(ballEnd);
        order.forEach(function (role, i) {
          var lp = lastPt(role);
          if (i < 2) dpaths[role].push({ t: 1, lat: ballEnd.lat + (i ? 1 : -0.8), yd: o.td ? endYd - 2.5 - i * 2 : endYd + 0.8 });
          else dpaths[role].push({ t: 1, lat: lerp(lp.lat, ballEnd.lat, 0.5), yd: lerp(lp.yd, ballEnd.yd, 0.5) });
        });
      } else if (o.type === 'int') {
        pickRole = tgtDef || byDist(cpt, function (d) { return G.defType(d.role) !== 'DL'; })[0];
        var pp = dpaths[pickRole].filter(function (e) { return e.t < arriveT; });
        pp.push(pt(arriveT, cpt)); pp.push({ t: 1, lat: cpt.lat + (cpt.lat > 0 ? -3 : 3), yd: cpt.yd - 9 });
        dpaths[pickRole] = pp; dpaths.__pickerRole = pickRole;
      }
    }

    // Defense on runs: rotate to true alignment, then pursue
    if (!defDone) {
    var ballEnd2 = { lat: finalLat, yd: endYd };
    var tacklers = trueDef.slice()
      .sort(function (a, b) { return Math.hypot(a.lat - ballEnd2.lat, a.yd - ballEnd2.yd) - Math.hypot(b.lat - ballEnd2.lat, b.yd - ballEnd2.yd); });
    def0.forEach(function (d0) {
      var td = find(trueDef, d0.role) || d0;
      var rank = tacklers.indexOf(td);
      var path = [{ t: 0, lat: d0.lat, yd: d0.yd }, { t: 0.18, lat: td.lat, yd: td.yd }];
      if (rank >= 0 && rank < 2) {
        path.push({ t: 1, lat: ballEnd2.lat + (rank ? 1 : -0.8), yd: o.td ? endYd - 2.5 - rank * 2 : endYd + 0.8 });
      } else {
        var dx = ballEnd2.lat - td.lat, dy = ballEnd2.yd - td.yd;
        path.push({ t: 1, lat: td.lat + dx * 0.55, yd: td.yd + dy * 0.55 });
      }
      dpaths[d0.role] = path;
    });
    }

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
      state.carrier = (p.kind === 'run' || (o.type === 'comp' && t >= catchT) || o.type === 'sack') ? carrierRole : null;
      state.picker = o.type === 'int' && t > 0.6 ? dpaths.__pickerRole : null;
      if (b && (b.h || b.carried)) { state.trail.push({ lat: b.lat, yd: b.yd }); if (state.trail.length > 40) state.trail.shift(); }
    }).then(function () {
      if (o.type === 'inc') state.label = { text: ({ throwaway: 'THROWN AWAY', drop: 'DROPPED', overthrow: 'OVERTHROWN', breakup: 'BROKEN UP' })[o.incKind] || 'INCOMPLETE', lat: finalLat, yd: (state.ball && state.ball.yd) || LOS };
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
  function drawTop(inset) {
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
    // routes
    if (state.routes) state.routes.list.forEach(function (r) {
      var col = routeColor(r), n = r.pts.length;
      ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = r.kind === 'blk' ? 2 : 3.5; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(X(r.pts[0].yd), Y(r.pts[0].lat));
      for (var i = 1; i < n; i++) ctx.lineTo(X(r.pts[i].yd), Y(r.pts[i].lat));
      ctx.stroke();
      arrowHead(X(r.pts[n - 2].yd), Y(r.pts[n - 2].lat), X(r.pts[n - 1].yd), Y(r.pts[n - 1].lat), 9);
    });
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
    if (!inset) scanlines();
  }
  function arrowHead(x1, y1, x2, y2, size) {
    var dx = x2 - x1, dy = y2 - y1, n = Math.hypot(dx, dy);
    if (n < 0.5) return;
    dx /= n; dy /= n;
    ctx.beginPath(); ctx.moveTo(x2 + dx * size, y2 + dy * size);
    ctx.lineTo(x2 - dy * size * 0.7, y2 + dx * size * 0.7); ctx.lineTo(x2 + dy * size * 0.7, y2 - dx * size * 0.7);
    ctx.closePath(); ctx.fill();
  }
  function ring(x, y, color) {
    ctx.strokeStyle = color; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(x, y, 13, 0, Math.PI * 2); ctx.stroke();
  }

  // ======================================================================
  // QB VIEW — perspective render from behind the quarterback
  // ======================================================================
  var F3 = 630, HOR = 100, CAMH = 10, SHOULDER = 0;
  function L3(lat) { return lat; } // true field width in the QB view
  var qc = { yd: 1, lat: SHOULDER };
  function qbTarget() {
    var yd = state.ballOn - 24, lat = 0;
    if (state.ball) {
      if (state.ball.yd - 23 > yd) yd = state.ball.yd - 23;
      if (state.ball.yd - 16 < yd) yd = state.ball.yd - 16;
      if (state.ball.carried || state.ball.h) lat = Math.max(-6, Math.min(6, L3(state.ball.lat) * 0.35));
    }
    return { yd: Math.max(-27, yd), lat: lat + SHOULDER };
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
    ctx.strokeStyle = color; ctx.lineWidth = Math.max(PXS, (wYd || 0.12) * Math.min(a.s, 60));
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  var SIDE = 26.65;
  // ---- Retro renderer: scene is rasterized at 1/3 resolution and upscaled with hard pixels ----
  var PXS = 3, lowCv = null, lowCtx = null, tags = [];
  var PIXEL_FONT = '"Press Start 2P", "Courier New", monospace';
  function snap(v) { return Math.round(v / PXS) * PXS; }
  var SPR_TOP = {
    back: ['....HHHH....', '...HHSSHH...', '...HHSSHH...', '....HHHH....', '..JJJJJJJJ..', '.JJJJJJJJJJ.', 'AJJTTTTTTJJA', 'AJJTTTTTTJJA', 'A.JJJJJJJJ.A', '..JJJJJJJJ..', '...PPPPPP...'],
    front: ['....HHHH....', '...HHHHHH...', '...HFFFFH...', '....FFFF....', '..JJJJJJJJ..', '.JJJJJJJJJJ.', 'AJJJTTTTJJJA', 'AJJJTTTTJJJA', 'A.JJJJJJJJ.A', '..JJJJJJJJ..', '...PPPPPP...'],
  };
  var SPR_LEGS = [
    ['...PPPPPP...', '...PP..PP...', '...KK..KK...', '...KK..KK...', '..BBB..BBB..'],
    ['...PPPPPP...', '...PP..PP...', '...KK..KK...', '...KK..BB...', '..BBB.......'],
    ['...PPPPPP...', '...PP..PP...', '...KK..KK...', '...BB..KK...', '.......BBB..'],
  ];
  function buildRuns(rows) {
    var runs = [];
    rows.forEach(function (row, y) {
      var x = 0;
      while (x < row.length) {
        var c = row[x]; if (c === '.') { x++; continue; }
        var x1 = x; while (x1 < row.length && row[x1] === c) x1++;
        runs.push({ x: x, y: y, n: x1 - x, c: c }); x = x1;
      }
    });
    return runs;
  }
  var SPRITES = {};
  ['back', 'front'].forEach(function (v) { SPRITES[v] = SPR_LEGS.map(function (l) { return buildRuns(SPR_TOP[v].concat(l)); }); });
  var palCache = {};
  function palette(team) {
    if (team === 'off') return { H: '#1c2f5e', S: '#f4f1e8', J: '#f4f1e8', T: '#1c2f5e', A: '#c58c5c', P: '#d4a82a', K: '#f4f1e8', B: '#0c0c0c', F: '#c9ced8' };
    var c = state.oppColor || '#c0392b';
    if (!palCache[c]) {
      var dark = c === '#111111';
      palCache[c] = { H: dark ? '#3a3a3a' : shade(c, -0.3), S: '#fff', F: '#d9dde6', J: dark ? '#1b1b1b' : c, T: '#ffffff', A: '#c58c5c', P: dark ? '#9a9a9a' : '#ececec', K: dark ? '#1b1b1b' : c, B: '#0c0c0c' };
    }
    return palCache[c];
  }
  function drawQB() {
    if (!lowCv) { lowCv = document.createElement('canvas'); lowCv.width = Math.ceil(W / PXS); lowCv.height = Math.ceil(H / PXS); lowCtx = lowCv.getContext('2d'); }
    var main = ctx; ctx = lowCtx; ctx.setTransform(1 / PXS, 0, 0, 1 / PXS, 0, 0); tags = [];
    var now = (typeof performance !== 'undefined' ? performance.now() : 0);
    // sky in flat bands
    ['#050a1c', '#081231', '#0c1a45', '#11235a'].forEach(function (c, i) { ctx.fillStyle = c; ctx.fillRect(0, i * HOR / 4, W, HOR / 4 + 1); });
    // stands + crowd
    var top = HOR - 84;
    ctx.fillStyle = '#0d1530'; ctx.fillRect(0, top, W, 84);
    if (!crowd) {
      crowd = [];
      var cols = ['#e8e8f0', '#f7d038', '#d65a5a', '#6fa0e8', '#58c070', '#b9b9c9'];
      for (var cy = 0; cy < 11; cy++) for (var cx = 0; cx < W / 6; cx++) if (Math.random() < 0.6) crowd.push({ x: cx * 6, y: cy * 6, c: cols[Math.floor(Math.random() * cols.length)], ph: Math.random() * 6 });
    }
    var excited = state.label && state.label.big;
    crowd.forEach(function (d) {
      var bob = excited ? (Math.floor(now / 140 + d.ph) % 2) * 3 : 0;
      ctx.fillStyle = d.c; ctx.fillRect(d.x, top + 6 + d.y - bob, 3, 3);
    });
    ctx.fillStyle = '#1c2a52'; ctx.fillRect(0, top, W, 3);
    // wall with ad panels
    ctx.fillStyle = '#20305e'; ctx.fillRect(0, HOR - 15, W, 15);
    for (var ax = 0; ax < W; ax += 150) { ctx.fillStyle = (ax / 150) % 2 ? '#f7d038' : (state.oppColor || '#c0392b'); ctx.fillRect(ax + 12, HOR - 12, 126, 9); }
    // light towers
    [150, 450, 750, 1050].forEach(function (x) {
      ctx.fillStyle = '#2a3558'; ctx.fillRect(x - 3, 30, 6, top - 30);
      ctx.fillStyle = '#39456e'; ctx.fillRect(x - 36, 12, 72, 24);
      ctx.fillStyle = '#fffbe0';
      for (var lx = 0; lx < 5; lx++) for (var ly = 0; ly < 2; ly++) ctx.fillRect(x - 33 + lx * 14, 15 + ly * 10, 9, 6);
    });
    // ground
    ctx.fillStyle = '#145c20'; ctx.fillRect(0, HOR, W, H - HOR);
    var near = qc.yd + 0.9;
    for (var k = -2; k < 22; k++) {
      var a = k * 5, b = a + 5;
      if (b <= near || a > 110) continue;
      var a2 = Math.max(a, near);
      var fill = k < 0 ? '#1c2f5e' : (k >= 20 ? (state.oppColor === '#111111' ? '#2a2a2a' : (state.oppColor || '#7a1f1f')) : (k % 2 ? '#1f8f2e' : '#2aa53b'));
      quad(gp(-SIDE, a2), gp(SIDE, a2), gp(SIDE, b), gp(-SIDE, b), fill);
    }
    var wl = '#f4f4f4';
    gline(-SIDE, -10, -SIDE, 110, wl, 0.3); gline(SIDE, -10, SIDE, 110, wl, 0.3);
    for (var yd = -10; yd <= 110; yd += 5) if (yd - qc.yd > 1) gline(-SIDE, yd, SIDE, yd, wl, (yd === 0 || yd === 100) ? 0.3 : 0.16);
    for (yd = 1; yd < 100; yd++) {
      if (yd - qc.yd < 1.2 || yd - qc.yd > 40 || yd % 5 === 0) continue;
      gline(-3.6, yd, -2.6, yd, wl, 0.12); gline(2.6, yd, 3.6, yd, wl, 0.12);
    }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (yd = 10; yd <= 90; yd += 10) {
      var z = yd - qc.yd;
      if (z < 2.5 || z > 70) continue;
      [-17, 17].forEach(function (l) {
        var p = gp(l, yd);
        ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, 0.38);
        ctx.font = '700 ' + Math.round(p.s * 2.6) + 'px "Oswald", Impact, sans-serif';
        ctx.fillStyle = '#e9f5e9'; ctx.fillText(String(yd <= 50 ? yd : 100 - yd), 0, 0); ctx.restore();
      });
    }
    if (110 - qc.yd > 3) {
      var ez = gp(0, 105);
      ctx.save(); ctx.translate(ez.x, ez.y); ctx.scale(1, 0.32);
      ctx.font = '800 ' + Math.round(ez.s * 4.2) + 'px "Oswald", Impact, sans-serif';
      ctx.fillStyle = '#ffffff'; ctx.fillText((state.oppName || '').toUpperCase(), 0, 0); ctx.restore();
    }
    gline(-SIDE, state.ballOn, SIDE, state.ballOn, '#3aa0ff', 0.34);
    if (!state.goalToGo && state.dist > 0) gline(-SIDE, state.ballOn + state.dist, SIDE, state.ballOn + state.dist, '#ffd91a', 0.34);
    if (110 - qc.yd > 2) {
      var base = gp(0, 110), cb = gp(0, 110, 3.33), lu = gp(-3.08, 110, 3.33), ru = gp(3.08, 110, 3.33), lt = gp(-3.08, 110, 11), rt = gp(3.08, 110, 11);
      ctx.strokeStyle = '#ffd91a'; ctx.lineWidth = Math.max(PXS, base.s * 0.18);
      ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(cb.x, cb.y); ctx.moveTo(lu.x, lu.y); ctx.lineTo(ru.x, ru.y);
      ctx.moveTo(lu.x, lu.y); ctx.lineTo(lt.x, lt.y); ctx.moveTo(ru.x, ru.y); ctx.lineTo(rt.x, rt.y); ctx.stroke();
    }
    if (state.routes) state.routes.list.forEach(function (r) {
      var col = routeColor(r), n = r.pts.length, wy = r.kind === 'blk' ? 0.16 : 0.3, i;
      for (i = 1; i < n; i++) gline(r.pts[i - 1].lat, r.pts[i - 1].yd, r.pts[i].lat, r.pts[i].yd, 'rgba(0,0,0,0.55)', wy + 0.22);
      for (i = 1; i < n; i++) gline(r.pts[i - 1].lat, r.pts[i - 1].yd, r.pts[i].lat, r.pts[i].yd, col, wy);
      if (r.pts[n - 1].yd - qc.yd > 1.5 && r.pts[n - 2].yd - qc.yd > 1.5) {
        var a = gp(r.pts[n - 2].lat, r.pts[n - 2].yd), b = gp(r.pts[n - 1].lat, r.pts[n - 1].yd);
        ctx.fillStyle = col; arrowHead(a.x, a.y, b.x, b.y, Math.max(9, b.s * 0.75));
      }
    });
    var items = [];
    state.defense.forEach(function (p) { items.push({ p: p, team: 'def', z: p.yd - qc.yd }); });
    state.offense.forEach(function (p) { items.push({ p: p, team: 'off', z: p.yd - qc.yd }); });
    if (state.ball) items.push({ ball: true, z: state.ball.yd - qc.yd - (state.ball.carried ? 0.35 : 0) });
    items.sort(function (a, b) { return b.z - a.z; });
    items.forEach(function (it) {
      if (it.z < 1.1) return;
      if (it.ball) drawBall3D(); else sprite(it.p, it.team, now);
    });
    // upscale with hard pixels
    ctx = main;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(lowCv, 0, 0, lowCv.width, lowCv.height, 0, 0, lowCv.width * PXS, lowCv.height * PXS);
    ctx.imageSmoothingEnabled = true;
    scanlines();
    drawTags(now);
    if (state.label) bigLabel(state.label, now);
    if (showInset) drawInset();
  }
  function scanlines() {
    ctx.fillStyle = 'rgba(0,0,0,0.13)';
    for (var y = PXS - 1; y < H; y += PXS) ctx.fillRect(0, y, W, 1);
  }
  function bigLabel(LB, now) {
    var size = LB.big ? 54 : 30, y = 118;
    ctx.font = size + 'px ' + PIXEL_FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    var blink = LB.big && Math.floor(now / 260) % 2;
    ctx.fillStyle = '#000'; ctx.fillText(LB.text, W / 2 + 5, y + 5);
    ctx.fillStyle = LB.big ? (blink ? '#ffffff' : '#ffd91a') : '#ffffff'; ctx.fillText(LB.text, W / 2, y);
  }
  var DEF_LABEL = { CB2: 'NB', CB3: 'DB' };
  function sprite(p, team, now) {
    var pr = gp(p.lat, p.yd), s = pr.s, x = pr.x, y = pr.y;
    if (x < -120 || x > W + 120) return;
    var off = team === 'off', big = /OL|DL/.test(p.role);
    var h = 2.0 * s, w = h * 0.75 * (big ? 1.18 : 1);
    // movement → run cycle
    var moved = p._lx !== undefined && (Math.abs(p._lx - p.lat) + Math.abs(p._ly - p.yd)) > 0.004;
    if (moved) p._mv = now;
    p._lx = p.lat; p._ly = p.yd;
    var running = p._mv && now - p._mv < 120;
    var frame = running ? 1 + (Math.floor(now / 110 + (p.lat * 7 | 0)) & 1) : 0;
    var runs = SPRITES[off ? 'back' : 'front'][frame], pal = palette(team);
    var ghost = off && p.role === 'QB' && state.carrier !== 'QB';
    ctx.save(); if (ghost) ctx.globalAlpha = 0.5;
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(snap(x - w * 0.5), snap(y - Math.max(PXS, h * 0.03)), Math.max(PXS, snap(w)), Math.max(PXS, snap(h * 0.06)));
    var x0 = x - w / 2, y0 = y - h, cw = w / 12, ch = h / 16;
    for (var i = 0; i < runs.length; i++) {
      var r = runs[i], xa = snap(x0 + r.x * cw), xb = snap(x0 + (r.x + r.n) * cw), ya = snap(y0 + r.y * ch), yb = snap(y0 + (r.y + 1) * ch);
      if (xb <= xa || yb <= ya) continue;
      ctx.fillStyle = pal[r.c]; ctx.fillRect(xa, ya, xb - xa, yb - ya);
    }
    ctx.restore();
    var lab = off ? (/OL/.test(p.role) ? '' : p.role.replace('2', '')) : (/DL/.test(p.role) ? '' : (DEF_LABEL[p.role] || p.role.replace(/\d/, '')));
    var mark = state.picker === p.role ? '#ff5a5a' : (state.carrier === p.role ? '#ffd91a' : (off && state.focus === p.role ? '#4fb3ff' : null));
    if ((lab && !(ghost)) || mark) tags.push({ x: x, y: y0, text: lab, off: off, mark: mark, s: s });
  }
  function drawTags(now) {
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    tags.sort(function (a, b) { return (a.off - b.off) || (a.s - b.s); });
    tags.forEach(function (t) {
      var fs = t.s > 30 ? 10 : 8, yy = Math.max(12, t.y - 10);
      if (t.text) {
        ctx.font = fs + 'px ' + PIXEL_FONT;
        var tw = Math.ceil(ctx.measureText(t.text).width) + 8, th = fs + 7;
        ctx.fillStyle = '#000'; ctx.fillRect(Math.round(t.x - tw / 2) - 2, yy - th / 2 - 2, tw + 4, th + 4);
        ctx.fillStyle = t.off ? '#f4f1e8' : (state.oppColor === '#111111' ? '#555' : state.oppColor); ctx.fillRect(Math.round(t.x - tw / 2), yy - th / 2, tw, th);
        ctx.fillStyle = t.off ? '#1c2f5e' : '#ffffff'; ctx.fillText(t.text, Math.round(t.x) + 1, yy + 1);
        yy -= th / 2 + 4;
      }
      if (t.mark) {
        var bob = (Math.floor(now / 180) % 2) * 3, ay = yy - 6 - bob;
        ctx.fillStyle = '#000'; ctx.fillRect(t.x - 8, ay - 9, 16, 5); ctx.fillRect(t.x - 5, ay - 4, 10, 4); ctx.fillRect(t.x - 2, ay, 4, 3);
        ctx.fillStyle = t.mark; ctx.fillRect(t.x - 6, ay - 8, 12, 3); ctx.fillRect(t.x - 3, ay - 5, 6, 3); ctx.fillRect(t.x - 1, ay - 2, 2, 3);
      }
    });
  }
  function drawBall3D() {
    var b = state.ball, hgt = b.carried ? 1.05 : (b.h ? 1.2 + b.h * 3.2 : 0.15);
    var pr = gp(b.lat + (b.carried ? 0.3 : 0), b.yd, hgt), s = pr.s;
    var bw = Math.max(PXS * 2, snap(s * 0.42)), bh = Math.max(PXS, snap(s * 0.26));
    if (b.h) { var sh = gp(b.lat, b.yd); ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(snap(sh.x - bw / 2), snap(sh.y), bw, PXS); }
    var bx = snap(pr.x - bw / 2), by = snap(pr.y - bh / 2);
    ctx.fillStyle = '#7a3d14'; ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = '#b5682c'; ctx.fillRect(bx + PXS, by, Math.max(PXS, bw - 2 * PXS), Math.max(PXS, bh - PXS));
    if (bw >= PXS * 4) { ctx.fillStyle = '#fff'; ctx.fillRect(bx + snap(bw / 2) - PXS, by, PXS * 2, PXS); }
  }
  function drawInset() {
    if (!offCv) { offCv = document.createElement('canvas'); offCv.width = W; offCv.height = H; offCtx = offCv.getContext('2d'); }
    var main = ctx; ctx = offCtx; ctx.setTransform(1, 0, 0, 1, 0, 0); drawTop(true); ctx = main;
    var iw = 330, ih = 154, ix = W - iw - 16, iy = 16;
    ctx.fillStyle = '#000'; ctx.fillRect(ix - 6, iy - 6, iw + 12, ih + 30);
    ctx.fillStyle = '#f4f1e8'; ctx.fillRect(ix - 3, iy - 3, iw + 6, ih + 6);
    ctx.drawImage(offCv, ix, iy, iw, ih);
    ctx.font = '9px ' + PIXEL_FONT; ctx.fillStyle = '#ffd91a'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('ALL-22', ix, iy + ih + 14);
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
    state.offense = off; state.defense = def; state.ball = { lat: 0, yd: LOS }; state.focus = null; state.routes = null; state.carrier = null; state.picker = null; state.label = null; state.trail = [];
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
