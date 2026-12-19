/* AUDIBLE: Field General — engine. Defenders have jobs; alignment, reactions and results all come from those jobs. No DOM. */
(function (G) {
  'use strict';
  var rand = Math.random;
  G.setRandom = function (f) { rand = f; };
  function normal(m, sd) { var u = 0, v = 0; while (!u) u = rand(); while (!v) v = rand(); return m + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function sgn(x) { return x < 0 ? -1 : 1; }
  function pickW(w) { var t = 0, k; for (k in w) t += w[k]; var r = rand() * t; for (k in w) { r -= w[k]; if (r <= 0) return k; } return Object.keys(w)[0]; }
  function dist(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1]); }

  // ======================= OFFENSE =======================
  G.newSet = function (form, playId) {
    var S = { form: form, flip: 1, spots: {}, prot: 'base', hot: {}, moved: {} };
    G.applyForm(S); G.applyPlay(S, playId);
    return S;
  };
  G.applyForm = function (S) {
    var F = G.FORMS[S.form];
    ['QB', 'RB', 'X', 'H', 'Y', 'Z'].forEach(function (r) { S.spots[r] = { lat: F[r][0] * S.flip, d: F[r][1] }; });
    S.moved = {};
  };
  G.applyPlay = function (S, id) {
    var P = G.PLAYS[id], k; S.play = id; S.routes = {}; S.hot = {};
    for (k in P.r) S.routes[k] = P.r[k];
    S.primary = P.primary || null;
  };
  G.inBackfield = function (S, role) { var p = S.spots[role]; return p.d < -3 && Math.abs(p.lat) < 7; };
  G.routeOf = function (S, role) {
    var spec = S.routes[role]; if (!spec) return null;
    var parts = spec.split(':'), p = S.spots[role], s = parts[1] ? (parts[1] === 'R' ? 1 : -1) * S.flip : (Math.abs(p.lat) < 1 ? S.flip : sgn(p.lat));
    var r = G.ROUTES[parts[0]](p.lat, s); r.name = parts[0]; r.role = role; r.s = s;
    return r;
  };
  G.sides = function (S) {
    var L = [], R = [];
    G.SKILL.forEach(function (r) { if (r === 'RB' && G.inBackfield(S, r)) return; (S.spots[r].lat < 0 ? L : R).push(r); });
    L.sort(function (a, b) { return S.spots[a].lat - S.spots[b].lat; }); R.sort(function (a, b) { return S.spots[b].lat - S.spots[a].lat; });
    return { L: L, R: R };
  };
  // Why this play can't be run from the current alignment (null if it can)
  G.playWhyNot = function (S, id) {
    var P = G.PLAYS[id], back = G.inBackfield(S, 'RB');
    if (!back && P.kind === 'run' && P.run.type !== 'sneak') return 'Needs the running back in the backfield';
    if (!back && (P.pa || id === 'rbscreen')) return 'Needs the running back in the backfield';
    return null;
  };

  // ======================= DEFENSE =======================
  G.callDefense = function (g, S) {
    var o = g.opp, pkg = 'Nickel', w = {}, k, toGoal = 100 - g.ballOn;
    if (g.dist <= 2 || toGoal <= 3) pkg = rand() < 0.65 ? 'Base' : 'Nickel';
    else if (g.dist >= 9 && g.down >= 2) pkg = rand() < 0.5 ? 'Dime' : 'Nickel';
    else if (S.form === 'empty') pkg = rand() < 0.5 ? 'Dime' : 'Nickel';
    else if (S.form === 'ace' || S.form === 'pistol') pkg = rand() < 0.35 ? 'Base' : 'Nickel';
    for (k in o.w) w[k] = o.w[k];
    function m(id, f) { if (w[id]) w[id] *= f; }
    if (g.dist <= 2) { m('cover1b', 1.8); m('cover0', 1.8); m('cover1', 1.4); m('cover4', 0.3); m('cover2', 0.6); m('tampa2', 0.5); }
    if (g.dist >= 8 && g.down >= 2) { m('cover4', 1.8); m('cover2', 1.5); m('tampa2', 1.6); m('twoman', 2); m('firezone', 1.5); m('cover0', 0.6); }
    if (toGoal <= 10) { m('cover0', 2); m('cover1', 1.5); m('cover4', 0.5); m('tampa2', 0.5); }
    var h = g.hist.slice(-6), runs = h.filter(function (e) { return e === 'run'; }).length;
    if (h.length >= 4) { if (runs >= 4) { m('cover1b', 1.6); m('cover0', 1.4); m('cover3', 1.3); m('twoman', 0.4); m('cover4', 0.6); } if (runs <= 1) { m('cover4', 1.4); m('twoman', 1.5); m('cover2', 1.3); m('firezone', 1.3); } }
    S.toGoal = toGoal;
    var call = pickW(w), def = { pkg: pkg, call: call, jobs: {}, pos: {}, fake: null, hideBlitz: false, shown: {}, lie: false, trail: null };
    G.assign(def, S);
    if (rand() < o.disguise) { def.lie = true; def.hideBlitz = true; var sh = G.CALLS[call].shell; def.fake = sh === 2 ? 'one' : sh === 1 ? 'two' : (rand() < 0.5 ? 'one' : 'two'); }
    else def.hideBlitz = rand() < o.disguise * 0.6;
    G.align(def, S);
    return def;
  };
  G.forceDefense = function (S, call, pkg, toGoal) { S.toGoal = toGoal === undefined ? 60 : toGoal; var def = { pkg: pkg || 'Nickel', call: call, jobs: {}, pos: {}, fake: null, hideBlitz: false, shown: {}, lie: false, trail: null }; G.assign(def, S); G.align(def, S); return def; };
  // Give every defender a job for this call.
  G.assign = function (def, S) {
    var ids = G.PKG[def.pkg].ids, jobs = {}, sd = G.sides(S), call = def.call, C = G.CALLS[call], free = G.SKILL.slice();
    function has(id) { return ids.indexOf(id) >= 0; }
    function zone(id, z) { if (has(id) && !jobs[id]) { jobs[id] = { t: 'zone', z: z }; return true; } return false; }
    function man(id, role, press) { if (!has(id) || jobs[id] || !role || free.indexOf(role) < 0) return false; jobs[id] = { t: 'man', on: role, press: !!press }; free.splice(free.indexOf(role), 1); return true; }
    ['E1', 'T1', 'T2', 'E2'].forEach(function (id) { jobs[id] = { t: 'rush' }; });
    var strong = sd.R.length >= sd.L.length ? 1 : -1, under = ids.filter(function (id) { return G.DTYPE[id] === 'LB' || G.DTYPE[id] === 'NB'; });
    function slotSide() { // side of the first slot wide receiver
      var l2 = sd.L.slice(1).filter(function (r) { return G.TYPE[r] === 'WR'; }).length, r2 = sd.R.slice(1).filter(function (r) { return G.TYPE[r] === 'WR'; }).length;
      return r2 > l2 ? 1 : l2 > r2 ? -1 : -strong;
    }
    if (C.man) {
      var press = (call === 'cover0' || call === 'twoman') ? true : rand() < 0.5;
      if (call === 'twoman') { zone('FS', 'halfL'); zone('SS', 'halfR'); }
      else if (call !== 'cover0') zone('FS', 'deepM');
      man('C1', sd.L[0] || sd.R[sd.R.length - 1], press); man('C2', sd.R[0] && free.indexOf(sd.R[0]) >= 0 ? sd.R[0] : sd.L[sd.L.length - 1], press);
      var order = call === 'twoman' ? ['N', 'D', 'W', 'S', 'M'] : call === 'cover0' ? ['N', 'D', 'SS', 'FS', 'W', 'S', 'M'] : ['N', 'D', 'SS', 'W', 'S', 'M'];
      order.forEach(function (id) {
        if (!has(id) || jobs[id] || !free.length) return;
        var lb = G.DTYPE[id] === 'LB', pref = lb ? ['RB', 'TE', 'WR'] : ['WR', 'TE', 'RB'], pickR = null;
        pref.forEach(function (ty) { if (!pickR) pickR = free.filter(function (r) { return G.TYPE[r] === ty; })[0]; });
        man(id, pickR, press && !lb && G.TYPE[pickR] === 'WR');
      });
      var extra = ids.filter(function (id) { return !jobs[id]; });
      extra.forEach(function (id, i) {
        if (call === 'cover0' || (call === 'cover1b' && i === 0)) jobs[id] = { t: 'blitz', side: rand() < 0.5 ? -1 : 1 };
        else jobs[id] = { t: 'zone', z: i === 0 ? 'rat' : (i % 2 ? 'hookL' : 'hookR') };
      });
      if (call === 'cover1b' && !ids.some(function (id) { return jobs[id].t === 'blitz'; })) { // nobody spare: send the linebacker covering the back
        var lbm = ids.filter(function (id) { return G.DTYPE[id] === 'LB' && jobs[id].t === 'man'; })[0];
        if (lbm) { free.push(jobs[lbm].on); jobs[lbm] = { t: 'blitz', side: rand() < 0.5 ? -1 : 1 }; if (has('SS') && jobs.SS.t === 'man') { /* safety keeps his man; back is the hot read */ } }
      }
    } else {
      var ns = slotSide(), sideName = function (s) { return s < 0 ? 'L' : 'R'; }, u = under.slice();
      function takeU(pref) { for (var i = 0; i < pref.length; i++) { var j = u.indexOf(pref[i]); if (j >= 0) return u.splice(j, 1)[0]; } return u.shift(); }
      if (call === 'cover2' || call === 'tampa2') {
        zone('C1', 'flatL'); zone('C2', 'flatR'); zone('FS', 'halfL'); zone('SS', 'halfR');
        zone(takeU(['M']), call === 'tampa2' ? 'hole' : 'hookM'); zone(takeU(['N', 'D']), 'curl' + sideName(ns)); zone(takeU(['W', 'D', 'S']), 'curl' + sideName(-ns));
        u.forEach(function (id) { zone(id, 'hook' + sideName(strong)); });
      } else if (call === 'cover3') {
        zone('C1', 'deepL'); zone('C2', 'deepR'); zone('FS', 'deepM');
        var nId = takeU(['N', 'S', 'D']), nSide = has('N') ? ns : strong;
        zone(nId, 'cf' + sideName(nSide)); zone('SS', 'cf' + sideName(-nSide));
        zone(takeU(['M']), 'hook' + sideName(strong)); zone(takeU(['W', 'D', 'S']), 'hook' + sideName(-strong));
        u.forEach(function (id) { zone(id, 'hookM'); });
      } else if (call === 'cover4') {
        zone('C1', 'qOL'); zone('C2', 'qOR'); zone('FS', 'qIL'); zone('SS', 'qIR');
        zone(takeU(['M']), 'hookM'); zone(takeU(['N', 'D']), 'cf' + sideName(ns)); zone(takeU(['W', 'D', 'S']), 'cf' + sideName(-ns));
        u.forEach(function (id) { zone(id, 'hook' + sideName(strong)); });
      } else { // fire zone
        zone('C1', 'deepL'); zone('C2', 'deepR'); zone('FS', 'deepM');
        var bl = takeU(['N', 'W', 'S']), bs = G.DTYPE[bl] === 'NB' ? ns : (rand() < 0.5 ? -1 : 1);
        jobs[bl] = { t: 'blitz', side: bs };
        zone('SS', 'cf' + sideName(bs)); zone(takeU(['M']), 'hookM'); zone(takeU(['W', 'D', 'S', 'N']), 'cf' + sideName(-bs));
        u.forEach(function (id) { zone(id, 'hookM'); });
      }
    }
    ids.forEach(function (id) { if (!jobs[id]) jobs[id] = { t: 'zone', z: 'hookM' }; });
    def.jobs = jobs; def.strong = strong;
  };
  // Where every defender stands before the snap, given jobs, the offense's alignment, and any disguise still in place.
  G.align = function (def, S) {
    var ids = G.PKG[def.pkg].ids, sd = G.sides(S), pos = {}, sp = S.spots, nick = def.pkg !== 'Base';
    var base = { E1: [-4.6, 0.9], T1: [-1.5, 0.9], T2: [1.5, 0.9], E2: [4.6, 0.9], M: [nick ? 1.8 : 0, 4.6], W: [nick ? -2.6 : -4.5, 4.6], S: [4.5, 4.6], FS: [-12, 13], SS: [12, 13] };
    if (def.pkg === 'Dime') base.M = [0, 4.6];
    function over(role, d, shade) { var p = sp[role]; return [p.lat - (shade || 0) * sgn(p.lat), d]; }
    var l1 = sd.L[0], r1 = sd.R[0];
    base.C1 = l1 ? over(l1, 6.5) : [-16, 6.5]; base.C2 = r1 ? over(r1, 6.5) : [16, 6.5];
    var slots = sd.L.slice(1).concat(sd.R.slice(1)).sort(function (a, b) { return (G.TYPE[a] === 'WR' ? 0 : 1) - (G.TYPE[b] === 'WR' ? 0 : 1) || Math.abs(sp[b].lat) - Math.abs(sp[a].lat); });
    base.N = slots[0] ? over(slots[0], 5, 0.5) : [-def.strong * 8, 5]; base.D = slots[1] ? over(slots[1], 5.5, 0.5) : [def.strong * 8, 6];
    ids.forEach(function (id) {
      var j = def.jobs[id], b = base[id].slice(), s2;
      if (j.t === 'man') {
        var t = sp[j.on];
        if (G.inBackfield(S, j.on)) b = G.DTYPE[id] === 'LB' ? b : [t.lat + 4 * sgn(t.lat || 1), 6.5];
        else b = [t.lat - 0.7 * sgn(t.lat), j.press ? 1.3 : (G.DTYPE[id] === 'LB' ? 4.2 : 6)];
      } else if (j.t === 'zone') {
        var z = j.z, side = /L$/.test(z) ? -1 : 1, n1 = side < 0 ? l1 : r1;
        if (G.DTYPE[id] === 'CB') b = n1 ? [sp[n1].lat - (z.indexOf('flat') === 0 ? 0 : 1) * side, z.indexOf('flat') === 0 ? 5 : 7.5] : [side * 16, 7];
        else if (z === 'deepM') b = [0, 14];
        else if (z.indexOf('half') === 0) b = [side * 12, 13];
        else if (z.indexOf('qI') === 0) b = [side * 8, 10.5];
        else if (z.indexOf('cf') === 0 && G.DTYPE[id] === 'S') b = [side * 9, 7.5];
        else if (z.indexOf('cf') === 0 || z.indexOf('curl') === 0) { if (G.DTYPE[id] === 'NB') { s2 = slots.filter(function (r) { return sgn(sp[r].lat) === side; })[0]; b = s2 ? over(s2, 5, 0.5) : [side * 9, 5]; } }
      } else if (j.t === 'blitz' && !(def.hideBlitz && !def.shown.blitz)) {
        b = G.DTYPE[id] === 'NB' ? [b[0] * 0.8, 2.6] : [j.side * (G.DTYPE[id] === 'S' ? 6 : 2.2), 1.7];
      }
      pos[id] = b;
    });
    if (def.fake && !def.shown.shell) { // disguised shell: safeties line up in the wrong picture
      if (def.fake === 'two') { if (pos.FS) pos.FS = [-12, 13]; if (pos.SS) pos.SS = [12, 13]; }
      else { if (pos.FS) pos.FS = [0, 14]; if (pos.SS) pos.SS = [def.strong * 8, 8]; }
    }
    if (def.trail && pos[def.trail.id]) { var tt = sp[def.trail.role]; pos[def.trail.id] = [tt.lat * 0.75 + pos[def.trail.id][0] * 0.25, pos[def.trail.id][1]]; }
    var tg = S.toGoal === undefined ? 99 : S.toGoal;
    ids.forEach(function (id) { pos[id][1] = Math.min(pos[id][1], Math.max(1, tg + 9)); });
    def.pos = pos;
    return pos;
  };
  G.boxCount = function (def) { var n = 0; for (var id in def.pos) if (Math.abs(def.pos[id][0]) <= 7.5 && def.pos[id][1] <= 6) n++; return n; };
  G.deepCount = function (def) { var n = 0; for (var id in def.pos) if (def.pos[id][1] >= 10) n++; return n; };

  // ======================= AT THE LINE =======================
  G.MOTIONS = {
    across: { name: 'Across the formation', to: function (p) { return { lat: -sgn(p.lat) * clamp(Math.abs(p.lat) - 6, 8, 16), d: -1.6 }; } },
    tight:  { name: 'In tight', to: function (p) { return { lat: sgn(p.lat) * Math.max(6.5, Math.abs(p.lat) - 7), d: -1.6 }; } },
    wide:   { name: 'Out wide', to: function (p) { return { lat: sgn(p.lat) * Math.min(23, Math.abs(p.lat) + 7), d: -1.6 }; } },
    outL:   { name: 'Out wide left', rb: true, to: function () { return { lat: -15, d: -1.6 }; } },
    outR:   { name: 'Out wide right', rb: true, to: function () { return { lat: 15, d: -1.6 }; } },
    home:   { name: 'Back to the backfield', rb: true, to: function () { return { lat: 2.2, d: -5 }; } },
  };
  G.motionOptions = function (S, role) {
    if (role === 'RB') return G.inBackfield(S, 'RB') ? ['outL', 'outR'] : ['home'];
    var out = ['across'], p = S.spots[role];
    if (Math.abs(p.lat) > 10) out.push('tight'); if (Math.abs(p.lat) < 17) out.push('wide');
    return out;
  };
  G.motionWhyNot = function (S, role, kind) {
    if (role === 'RB' && kind !== 'home') { var w = (function () { var P = G.PLAYS[S.play]; return (P.kind === 'run' && P.run.type !== 'sneak') || P.pa || S.play === 'rbscreen'; })(); if (w) return 'This play needs the back in the backfield'; }
    return null;
  };
  // Each returns a list of things the defense visibly did (for the optional hints).
  G.doMotion = function (g, S, role, kind) {
    var from = S.spots[role].lat, to = G.MOTIONS[kind].to(S.spots[role]), def = S.def, ev = [], id, followed = null;
    S.spots[role] = to; S.moved[role] = true; def.trail = null;
    for (id in def.jobs) if (def.jobs[id].t === 'man' && def.jobs[id].on === role) followed = id;
    if (!followed && Math.abs(to.lat - from) > 8 && rand() < g.opp.fake) {
      var best = null, bd = 1e9;
      for (id in def.jobs) if (def.jobs[id].t === 'zone' && !G.isDeep(def.jobs[id].z) && G.DTYPE[id] !== 'CB') { var dd = Math.abs(def.pos[id][0] - from); if (dd < bd) { bd = dd; best = id; } }
      if (best) { def.trail = { id: best, role: role }; followed = best; }
    }
    G.align(def, S);
    ev.push(followed ? { k: 'follow', id: followed, role: role } : { k: 'nofollow', role: role });
    return ev;
  };
  G.doShift = function (g, S, form) { S.form = form; G.applyForm(S); S.def.trail = null; G.align(S.def, S); return [{ k: 'shift' }]; };
  G.doFlip = function (g, S) { S.flip *= -1; G.applyForm(S); S.def.trail = null; G.align(S.def, S); return [{ k: 'shift' }]; };
  G.doAudible = function (g, S, id) { G.applyPlay(S, id); return []; };
  G.doHot = function (g, S, role, route) { S.routes[role] = route; S.hot[role] = route; return []; };
  G.doHardCount = function (g, S) {
    var def = S.def, o = g.opp, ev = [], jump = 1 - o.disc, id, anyBlitz = false;
    for (id in def.jobs) if (def.jobs[id].t === 'blitz') anyBlitz = true;
    if (def.fake && !def.shown.shell && rand() < jump * 0.85) { def.shown.shell = true; ev.push({ k: 'rotate' }); }
    if (anyBlitz && def.hideBlitz && !def.shown.blitz && rand() < jump) { def.shown.blitz = true; ev.push({ k: 'creep' }); }
    if (anyBlitz && rand() < 0.1 * jump) ev.push({ k: 'offside' });
    else if (rand() < 0.04) ev.push({ k: 'falsestart' });
    if (!ev.length) ev.push({ k: 'nothing' });
    G.align(def, S);
    return ev;
  };

  // ======================= RESOLUTION =======================
  function zoneAt(def, id, t, pa) {
    var j = def.jobs[id], lm = G.ZONE[j.z], p = def.pos[id], deep = G.isDeep(j.z);
    if (pa && !deep) { if (t < 0.7) return [p[0], p[1] - 1.5 * (t / 0.7)]; t -= 0.7; p = [p[0], p[1] - 1.5]; }
    var u = clamp(t / 1.4, 0, 1), sink = deep ? 0 : clamp((t - 1.4) * 1.5, 0, 3);
    return [lerp(p[0], lm[0], u), lerp(p[1], lm[1], u) + sink];
  }
  var MATCH = { WR: { CB: 0, NB: 0.15, S: 0.7, LB: 1.3 }, TE: { CB: -0.2, NB: 0.1, S: 0.2, LB: 0.6 }, RB: { CB: -0.4, NB: -0.1, S: 0.3, LB: 0.8 } };
  // Separation (yards) each receiver has when his route is ready.
  G.coverage = function (g, S) {
    var def = S.def, o = g.opp, P = G.PLAYS[S.play], out = {}, routes = {}, id, role, pa = !!P.pa;
    G.SKILL.forEach(function (r) { var rt = G.routeOf(S, r); if (rt && rt.cp) routes[r] = rt; });
    var drags = Object.keys(routes).filter(function (r) { return routes[r].name === 'drag'; }).length;
    var deepIds = [], underIds = [];
    for (id in def.jobs) if (def.jobs[id].t === 'zone') (G.isDeep(def.jobs[id].z) ? deepIds : underIds).push(id);
    // how many deep routes land in each deep defender's band
    var bandCount = {}, bandOf = {};
    for (role in routes) {
      var r0 = routes[role]; if (r0.kind !== 'deep') continue;
      var bestD = null, bd = 1e9; deepIds.forEach(function (d) { var x = Math.abs(G.ZONE[def.jobs[d].z][0] - r0.cp[0]); if (x < bd) { bd = x; bestD = d; } });
      if (bestD && bd <= 11) { bandOf[role] = bestD; bandCount[bestD] = (bandCount[bestD] || 0) + 1; }
    }
    // each underneath zone defender can only sit on one route
    var claim = {};
    underIds.forEach(function (d) {
      var best = null, bd2 = 1e9;
      for (var rr in routes) { var q = routes[rr]; if (q.kind === 'deep') continue; var zp = zoneAt(def, d, q.t + (pa ? 0.35 : 0), pa), x = dist(zp, q.cp); if (x < bd2) { bd2 = x; best = rr; } }
      claim[d] = best;
    });
    for (role in routes) {
      var rt = routes[role], t = rt.t + (pa ? 0.35 : 0), manId = null, sep, why;
      for (id in def.jobs) if (def.jobs[id].t === 'man' && def.jobs[id].on === role) manId = id;
      if (rt.kind === 'screen') { out[role] = { sep: 2.2, t: t, by: manId, why: 'screen', route: rt }; continue; }
      if (manId) {
        var jb = def.jobs[manId], dt = G.DTYPE[manId];
        sep = (rt.kind === 'quick' ? 1.5 : rt.kind === 'mid' ? 1.7 : 1.1) + MATCH[G.TYPE[role]][dt];
        if (rt.cross) sep += 0.6;
        if (rt.name === 'drag' && drags >= 2) sep += 1.0;
        if (!jb.press && rt.kind === 'quick' && !rt.cross) sep += 0.7;
        if (jb.press) sep += rt.kind === 'deep' ? (rand() < 0.5 ? 0.6 : -0.5) : -0.3;
        if (def.trail && S.moved[role]) sep += 0.3;
        if (S.moved[role] && Math.abs(def.pos[manId][0] - S.spots[role].lat) > 1.5) sep += 0.4; // defender still trailing the motion
        why = 'man';
        if (pa && rt.kind !== 'quick') sep += 0.4;
        // help over the top or underneath
        deepIds.forEach(function (d) { var lm = G.ZONE[def.jobs[d].z]; if (rt.kind !== 'quick' && rt.cp[1] >= 11 && Math.abs(lm[0] - rt.cp[0]) <= 9) { sep -= 1.0; why = 'man+help'; } });
        underIds.forEach(function (d) { if (rt.cp[1] < 11 && dist(zoneAt(def, d, t, pa), rt.cp) < 5) { sep -= 0.8; why = 'man+rat'; } });
      } else if (rt.kind === 'deep') {
        var bd3 = bandOf[role];
        if (!bd3) { sep = 4; why = 'nobody deep'; }
        else { var lm2 = G.ZONE[def.jobs[bd3].z]; sep = 0.45 + 0.1 * Math.abs(lm2[0] - rt.cp[0]) + 1.4 * (bandCount[bd3] - 1); why = bandCount[bd3] > 1 ? 'deep defender stretched' : 'deep zone'; manId = bd3;
          if (pa) sep += deepIds.length <= 1 ? 0.9 : 0.4; }
      } else {
        var md = 1e9, who = null;
        underIds.concat(deepIds).forEach(function (d) {
          var zp = zoneAt(def, d, t, pa), x = dist(zp, rt.cp);
          if (underIds.indexOf(d) >= 0 && claim[d] && claim[d] !== role) x += 3; // he is sitting on someone else
          if (deepIds.indexOf(d) >= 0) x += 2.5;
          if (x < md) { md = x; who = d; }
        });
        sep = clamp(0.45 * md - 0.2, 0, 3); why = 'zone'; manId = who;
      }
      sep += normal(0, 0.5) - o.cover * 0.9;
      out[role] = { sep: sep, t: t, by: manId, why: why, route: rt };
    }
    return out;
  };
  function protection(g, S) {
    var def = S.def, R = 0, sideR = { '-1': 0, '1': 0 }, id, B = 5, P = G.PLAYS[S.play];
    for (id in def.jobs) { var j = def.jobs[id]; if (j.t === 'rush') R++; if (j.t === 'blitz') { R++; sideR[j.side]++; } }
    var keep = [];
    ['RB', 'Y'].forEach(function (r) {
      var spec = (S.routes[r] || '').split(':')[0], inPos = r === 'RB' ? G.inBackfield(S, 'RB') : (Math.abs(S.spots.Y.lat) < 6.5);
      if (!inPos) return;
      if (S.prot === 'max' || spec === 'block') { B++; keep.push(r); }
      else if (spec === 'check' && R > 5) { B++; keep.push(r); }
    });
    var free = Math.max(0, R - B);
    if (S.prot === 'slideL' || S.prot === 'slideR') { var s = S.prot === 'slideL' ? -1 : 1; if (sideR[s] && free) free = Math.max(0, free - 1); else if (sideR[-s]) free += (R >= B ? 1 : 0); }
    var tp = free > 0 ? 1.95 - 0.2 * (free - 1) : 3.35 + 0.25 * clamp(B - R, 0, 3);
    tp += normal(0, 0.22) - g.opp.rush * 0.45 - (G.FORMS[S.form].center ? 0.15 : 0);
    return { R: R, B: B, free: free, tp: tp, keep: keep };
  }
  G.protection = protection;

  G.resolve = function (g, S) {
    var P = G.PLAYS[S.play], def = S.def, o = g.opp, toGoal = 100 - g.ballOn, out = { play: S.play, call: def.call, pkg: def.pkg, lie: def.lie, kind: P.kind, yards: 0 };
    if (P.kind === 'run') resolveRun(g, S, out); else resolvePass(g, S, out);
    if (out.yards >= toGoal && !out.turnover) { out.yards = toGoal; out.td = true; }
    if (g.ballOn + out.yards <= 0) { out.safety = true; out.yards = -g.ballOn; }
    out.film = G.film(g, S, out);
    return out;
  };
  function resolveRun(g, S, out) {
    var P = G.PLAYS[S.play], def = S.def, o = g.opp, type = P.run.type, side = P.run.side * S.flip, id, box = G.boxCount(def), blitz = 0, blitzSame = 0, manCount = 0, underDrop = 0, rushers = 0;
    for (id in def.jobs) { var j = def.jobs[id]; if (j.t === 'blitz') { blitz++; if (j.side === side) blitzSame++; } if (j.t === 'man') manCount++; if (j.t === 'rush' || j.t === 'blitz') rushers++; if (j.t === 'zone' && !G.isDeep(j.z) && G.DTYPE[id] !== 'CB') underDrop++; }
    var yIn = Math.abs(S.spots.Y.lat) < 6.5 && S.spots.Y.d > -1, blockers = 5 + (yIn ? 1 : 0), adv = blockers - box, mean, why;
    var deep = G.deepCount(def);
    if (type === 'sneak') { mean = 1.9 - (box >= 8 ? 0.8 : 0); out.yards = Math.max(0, Math.round(normal(mean, 0.9) - o.run * 0.5)); out.why = box + ' in the box'; out.type = 'run'; return; }
    if (type === 'inside') { mean = 3.7 + 1.5 * adv + 0.5 * (blitz - blitzSame) - 0.7 * blitzSame; why = box + ' in the box against ' + blockers + ' blockers'; }
    else if (type === 'power') { mean = 3.5 + 1.7 * (adv + 0.7) - 0.8 * blitzSame + (g.dist <= 2 ? 0.8 : 0); why = box + ' in the box against ' + blockers + ' blockers and a pulling guard'; }
    else if (type === 'counter') { mean = 3.4 + 1.3 * adv + 1.0 * blitz + (manCount >= 4 ? 0.5 : 0); why = blitz ? 'the blitz ran itself out of the play' : box + ' in the box against ' + blockers + ' blockers'; }
    else if (type === 'draw') { mean = 2.4 + 0.75 * underDrop + 0.8 * (rushers - 4) + (def.pkg === 'Dime' ? 1.2 : def.pkg === 'Base' ? -0.8 : 0.2) + (manCount >= 4 ? 0.8 : 0) - 1.2 * blitz; why = underDrop + ' linebackers dropped into coverage'; }
    else { // outside
      var edge = 0, pb = 1;
      for (id in def.pos) { var p = def.pos[id], x = p[0] * side; if (x >= 4 && x <= 25 && p[1] <= 8) edge += def.jobs[id].t === 'man' ? 0.35 : G.DTYPE[id] === 'DL' ? 0.6 : 1; }
      G.SKILL.forEach(function (r) { if (r === 'RB') return; var sp = S.spots[r]; if (sp.lat * side > 3) pb += G.TYPE[r] === 'TE' ? 0.9 : 0.55; });
      mean = 3.2 + 1.5 * (pb - edge) - 0.7 * blitzSame; why = 'edge defenders ' + edge.toFixed(1) + ' against ' + pb.toFixed(1) + ' blockers on that side';
    }
    mean -= o.run * 1.2;
    var y = normal(mean, 2.6); if (y < -4) y = -4 + rand();
    if (y > 5 && rand() < (deep === 0 ? 0.22 : deep === 1 ? 0.1 : 0.04)) { y += 8 + rand() * 30; out.big = true; }
    out.yards = Math.round(y); out.type = 'run'; out.why = why; out.side = side; out.rtype = type;
    if (rand() < 0.012) { out.type = 'fumble'; out.turnover = true; out.yards = Math.max(0, Math.min(out.yards, 3)); }
  }
  function resolvePass(g, S, out) {
    var P = G.PLAYS[S.play], def = S.def, o = g.opp, cov = G.coverage(g, S), pr = protection(g, S), toGoal = 100 - g.ballOn, role;
    out.cov = cov; out.prot = pr;
    // receivers kept in to block aren't targets
    pr.keep.forEach(function (r) { delete cov[r]; });
    var roles = Object.keys(cov), primary = cov[S.primary] ? S.primary : roles.sort(function (a, b) { return cov[a].t - cov[b].t; })[0];
    if (!roles.length) { out.type = 'sack'; out.yards = -6; out.why = 'nobody ran a route'; return; }
    var order = roles.filter(function (r) { return r !== primary; }).sort(function (a, b) { return cov[a].t - cov[b].t; });
    if (cov[primary].t <= pr.tp - 0.1) order.unshift(primary); else { order.push(primary); out.hotRead = true; }
    var tNow = 0, target = null, tThrow = 0, reads = 0, best = null;
    for (var i = 0; i < order.length; i++) {
      role = order[i]; var c = cov[role], tr = Math.max(c.t, tNow + (i ? 0.45 : 0));
      if (tr > pr.tp - 0.1) break;
      reads++; tNow = tr;
      if (!best || c.sep > cov[best].sep) best = role;
      if (c.sep >= 1.4) { target = role; tThrow = tr; break; }
    }
    out.reads = reads; out.primary = primary; out.tp = pr.tp;
    var isScreen = target && cov[target].route.kind === 'screen';
    if (!target) {
      var r = rand(), hot = pr.free > 0;
      if (best && cov[best].sep >= 0.7 && r < 0.3) { target = best; tThrow = Math.min(pr.tp, Math.max(cov[best].t, tNow)); out.forced = true; }
      else if (r < (hot ? 0.85 : 0.6)) { out.type = 'sack'; out.yards = -Math.round(4 + rand() * 5); out.why = hot ? pr.R + ' rushers against ' + pr.B + ' blockers: a free rusher got home' : 'nobody came open in time (' + pr.R + ' rushed, ' + pr.B + ' blocked)'; out.tEnd = pr.tp; return; }
      else if (r < 0.85 || hot) { out.type = 'inc'; out.throwaway = true; out.why = 'nobody open, thrown away'; out.tThrow = pr.tp - 0.1; return; }
      else { out.type = 'scramble'; out.yards = Math.max(-2, Math.round(normal(4, 3))); out.why = 'nobody open, the quarterback ran'; out.tEnd = pr.tp; return; }
    }
    var c2 = cov[target], rt = c2.route, sep = c2.sep, depth = rt.cp[1];
    out.target = target; out.tThrow = tThrow; out.sep = sep; out.by = c2.by; out.covWhy = c2.why;
    var pressured = pr.tp - tThrow < 0.3;
    var comp = clamp(0.62 + 0.15 * (sep - 1.5) - 0.009 * Math.max(0, depth) - (pressured ? 0.1 : 0) - (out.forced ? 0.1 : 0), 0.05, 0.97);
    if (rt.kind === 'screen') comp = 0.9 - (pr.free ? 0 : 0.03);
    var roll = rand();
    if (roll > comp) {
      out.type = 'inc';
      if (rand() < (sep < 0.9 ? 0.24 : sep < 1.6 ? 0.07 : 0.02) * (out.forced ? 1.6 : 1)) { out.type = 'int'; out.turnover = true; }
      out.why = sep < 1.2 ? 'tight coverage on ' + target : (pressured ? 'thrown under pressure' : 'missed an open ' + target);
      return;
    }
    var yac;
    if (rt.kind === 'screen') {
      var near = 0, id; for (id in def.jobs) { var j = def.jobs[id]; if (j.t === 'zone' && !G.isDeep(j.z)) near++; if (j.t === 'man' && j.on === target) near += 0.7; }
      yac = rt.name === 'bubble' ? normal(6 + 2 * (pr.R - 4) - 0.9 * near + (G.boxCount(def) - 6) * 1.3, 3) : normal(9 + 2.6 * (pr.R - 4) - 0.9 * near, 3.5);
      out.why = pr.R >= 5 ? pr.R + ' defenders rushed past the screen' : near + ' defenders were sitting underneath';
    } else {
      yac = Math.max(0, normal(1.2 + 1.1 * Math.max(0, sep - 1), 2));
      var manCov = c2.why.indexOf('man') === 0 && c2.why === 'man';
      if (sep >= 2.2 && rand() < (manCov ? 0.16 : 0.06) * (G.deepCount(def) === 0 ? 2 : 1)) { yac += 10 + rand() * 30; out.big = true; }
      out.why = target + (sep >= 2.6 ? ' was wide open' : sep >= 1.4 ? ' was open' : ' made a contested catch') + ' (' + ({ man: 'man coverage', 'man+help': 'man coverage with safety help', 'man+rat': 'man coverage with a lurking linebacker', zone: 'zone', 'deep zone': 'deep zone', 'deep defender stretched': 'two deep routes on one deep defender', 'nobody deep': 'nobody deep' })[c2.why] + ')';
    }
    out.type = 'comp'; out.catchAt = Math.min(depth, toGoal); out.yards = Math.round(Math.max(rt.kind === 'screen' ? -4 : depth > 0 ? 1 : -3, depth + yac));
    if (reads > 1 && !out.forced) out.why = 'Came off ' + primary + ' and found ' + out.why;
  }

  // ======================= FILM (for the animation) =======================
  function pathFn(pts) { // pts: [t, lat, yd]
    return function (t) {
      if (t <= pts[0][0]) return [pts[0][1], pts[0][2]];
      for (var i = 1; i < pts.length; i++) if (t <= pts[i][0]) { var a = pts[i - 1], b = pts[i], u = (t - a[0]) / Math.max(1e-6, b[0] - a[0]); return [lerp(a[1], b[1], u), lerp(a[2], b[2], u)]; }
      var l = pts[pts.length - 1]; return [l[1], l[2]];
    };
  }
  function runPts(start, wps, speed, delay) { var pts = [[0, start[0], start[1]], [delay, start[0], start[1]]], t = delay, p = start; wps.forEach(function (w) { t += Math.hypot(w[0] - p[0], w[1] - p[1]) / speed; pts.push([t, w[0], w[1]]); p = w; }); return pts; }
  G.film = function (g, S, out) {
    var los = g.ballOn, def = S.def, P = G.PLAYS[S.play], f = {}, id, role, off = {}, dfn = {};
    function A(p) { return [p[0], los + p[1]]; }
    var qb0 = [S.spots.QB.lat, los + S.spots.QB.d], tEnd, ball, carrier = null, endPt;
    G.OL.forEach(function (o) { off[o[0]] = pathFn(runPts([o[1] * 1, los - 0.6], [[o[1], los + (P.kind === 'run' ? 0.8 : -1.6)]], 3, 0.05)); });
    if (P.kind === 'run') {
      var side = out.side || 1, sneak = P.run.type === 'sneak', car = sneak ? 'QB' : 'RB', st = [S.spots[car].lat, los + S.spots[car].d], lane = P.run.type === 'outside' ? side * 12 : P.run.type === 'counter' ? side * 3 : P.run.type === 'draw' ? 0.5 : side * 1.6;
      var wps = [];
      if (P.run.type === 'counter') wps.push([st[0] - side * 2.5, st[1] + 0.8]);
      if (!sneak) wps.push([lane * 0.8, los - 1]);
      wps.push([clamp(lane * 1.15, -25, 25), los + out.yards]);
      var cPts = runPts(st, wps, 7.2, sneak ? 0.1 : P.run.type === 'draw' ? 0.8 : 0.35);
      off[car] = pathFn(cPts); tEnd = cPts[cPts.length - 1][0] + 0.15; endPt = [cPts[cPts.length - 1][1], cPts[cPts.length - 1][2]]; carrier = car;
      if (!sneak) off.QB = pathFn(runPts(qb0, P.run.type === 'draw' ? [[qb0[0], los - 7], [qb0[0] - side * 2, los - 7.5]] : [[qb0[0] + side * 0.8, qb0[1] - 0.5], [qb0[0] - side * 3, qb0[1] - 2]], 4, 0.05));
      ball = function (t) { var hand = sneak ? 0 : cPts[1][0] + 0.15; return t < hand ? off.QB(t) : off[car](t); };
    } else {
      var drop = [qb0[0], Math.min(qb0[1], los - (P.pa ? 8 : 7))], qPts = runPts(qb0, P.pa ? [[qb0[0] + 0.8, qb0[1] - 1], drop] : [drop], 5.5, 0.05);
      if (S.play === 'paboot') qPts = runPts(qb0, [[qb0[0] - 0.8 * S.flip, qb0[1] - 1], [5 * S.flip, los - 7.5], [9 * S.flip, los - 6.5]], 5.5, 0.05);
      var tT = out.tThrow || out.tEnd || 2.5, tgt = out.target, cp = null, tCatch = 0;
      if (out.type === 'sack' || out.type === 'scramble') {
        var sp2 = out.type === 'sack' ? [drop[0] + 1, los + out.yards] : [drop[0] + 8, los + out.yards];
        qPts = qPts.filter(function (p) { return p[0] < tT; }); qPts.push([tT, drop[0], drop[1]]); qPts.push([tT + (out.type === 'sack' ? 0.3 : Math.abs(out.yards + 7) / 6.5 + 0.4), sp2[0], sp2[1]]);
        tEnd = qPts[qPts.length - 1][0] + 0.15; carrier = 'QB'; endPt = sp2;
      }
      off.QB = pathFn(qPts);
      if (tgt) { var rt = out.cov[tgt].route; cp = A(rt.cp); tCatch = tT + 0.3 + Math.hypot(cp[0] - drop[0], cp[1] - drop[1]) * 0.028; }
      if (out.throwaway) { cp = [sgn(drop[0] || 1) * 28, los + 6]; tCatch = tT + 0.9; tEnd = tCatch + 0.3; endPt = cp; }
      // routes
      G.SKILL.forEach(function (r) {
        var rt2 = G.routeOf(S, r), st2 = [S.spots[r].lat, los + S.spots[r].d];
        if (!rt2) { off[r] = pathFn([[0, st2[0], st2[1]]]); return; }
        var kept = out.prot && out.prot.keep.indexOf(r) >= 0, w2 = kept ? [[st2[0], st2[1] + (r === 'RB' ? 1 : -0.8)]] : rt2.pts.map(A);
        var pts = runPts(st2, w2, 7.3, P.pa && r === 'RB' ? 0.05 : 0.1);
        if (r === tgt) {
          // arrive at the catch point when the ball does, then run after the catch
          var before = pts.filter(function (p) { return p[0] < tCatch - 0.05 && (rt2.kind === 'screen' || Math.abs(p[2] - los) <= Math.abs(cp[1] - los) + 0.5 || p[0] <= 0.2); });
          before.push([tCatch, cp[0], cp[1]]);
          if (out.type === 'comp') { var fin = [clamp(cp[0] + (cp[0] > 0 ? -1 : 1) * Math.min(5, Math.abs(out.yards - rt2.cp[1]) * 0.3), -25, 25), los + out.yards]; before.push([tCatch + Math.max(0.25, Math.hypot(fin[0] - cp[0], fin[1] - cp[1]) / 7.3), fin[0], fin[1]]); endPt = fin; carrier = r; tEnd = before[before.length - 1][0] + 0.15; }
          else { before.push([tCatch + 0.6, cp[0] + 1, cp[1] + 2.5]); endPt = cp; tEnd = tCatch + 0.7; }
          pts = before;
        }
        off[r] = pathFn(pts);
      });
      ball = function (t) {
        if (t < tT || !cp) return off.QB(t);
        if (t < tCatch) { var u = (t - tT) / (tCatch - tT), a = off.QB(tT), miss = out.type === 'inc' && !out.throwaway ? 1.5 : 0; return [lerp(a[0], cp[0] + miss, u), lerp(a[1], cp[1] + miss, u), Math.sin(u * Math.PI)]; }
        if (out.type === 'comp') return off[tgt](t);
        if (out.type === 'int' && out.by && dfn[out.by]) return dfn[out.by](t);
        return [cp[0] + 1.5, cp[1] + 1.5 + Math.min(1.5, (t - tCatch) * 5)];
      };
      f.tThrow = tT; f.tCatch = tCatch;
    }
    G.SKILL.concat(['QB']).forEach(function (r) { if (!off[r]) { var rt3 = G.routeOf(S, r), st3 = [S.spots[r].lat, los + S.spots[r].d]; off[r] = pathFn(rt3 ? runPts(st3, rt3.pts.map(A), 6, 0.1) : [[0, st3[0], st3[1]]]); } });
    // defense
    var pass = P.kind !== 'run', qbSpot = function (t) { return off.QB(t); }, tA = pass ? (f.tCatch || tEnd) : 0.6;
    G.PKG[def.pkg].ids.forEach(function (d) {
      var j = def.jobs[d], p0 = A(def.pos[d]), base;
      if (j.t === 'rush' || j.t === 'blitz') base = function (t) { var q = pass ? qbSpot(Math.min(t, 2.2)) : [endPt[0] * 0.3, los - 0.5], u = clamp(t / (pass ? Math.max(1.2, (out.tp || 2.6)) : 1.2), 0, 1) * (j.t === 'blitz' ? 1 : 0.8) * (out.type === 'sack' ? 1.15 : 0.8); return [lerp(p0[0], q[0], u), lerp(p0[1], q[1], u)]; };
      else if (j.t === 'man' && pass) { var c = out.cov && out.cov[j.on], lag = 0.18 + (c ? clamp(c.sep, 0, 4) * 0.13 : 0.2); base = function (t) { var q = off[j.on](Math.max(0, t - lag)), u = clamp(t / 0.7, 0, 1); return [lerp(p0[0], q[0], u), lerp(p0[1], q[1] + 0.6, u)]; }; }
      else if (j.t === 'zone' && pass) base = function (t) { var z = zoneAt(def, d, t, !!P.pa); return A(z); };
      else base = function (t) { var u = clamp((t - 0.25) / 1.2, 0, 0.45); return [lerp(p0[0], endPt[0], u), lerp(p0[1], endPt[1], u)]; };
      dfn[d] = base;
    });
    // pursuit after the ball is caught / carrier breaks the line
    var chase = G.PKG[def.pkg].ids.slice().sort(function (a, b) { var pa2 = dfn[a](tA), pb = dfn[b](tA); return Math.hypot(pa2[0] - endPt[0], pa2[1] - endPt[1]) - Math.hypot(pb[0] - endPt[0], pb[1] - endPt[1]); });
    chase.forEach(function (d, i) {
      var b0 = dfn[d], at = b0(tA), k = out.type === 'inc' ? 0 : (i < 2 ? (out.td ? 0.8 : 1) : 0.45);
      if (out.type === 'int' && d === out.by) { dfn[d] = function (t) { if (t < f.tCatch) { var u0 = clamp((t - f.tThrow) / (f.tCatch - f.tThrow), 0, 1), b1 = b0(t); return [lerp(b1[0], endPt[0], u0), lerp(b1[1], endPt[1], u0)]; } var u1 = clamp((t - f.tCatch) / 0.7, 0, 1); return [endPt[0], endPt[1] - 5 * u1]; }; return; }
      dfn[d] = function (t) { if (t <= tA) return b0(t); var u = clamp((t - tA) / Math.max(0.2, tEnd - tA), 0, 1) * k; return [lerp(at[0], endPt[0] + (i % 2 ? 0.9 : -0.9), u), lerp(at[1], endPt[1] + 0.5, u)]; };
    });
    if (out.type === 'int') tEnd = f.tCatch + 0.8;
    f.tEnd = tEnd; f.off = off; f.def = dfn; f.ball = ball; f.carrier = carrier;
    return f;
  };

  // ======================= GAME =======================
  var SAVE = 'audible-general-v1';
  G.load = function () { var d = { beaten: G.OPPONENTS.map(function () { return false; }), record: { w: 0, l: 0 }, settings: { clock: 'timer', hints: true, routes: true, inset: true, speed: 1 }, seenHelp: false };
    try { var s = JSON.parse(window.localStorage.getItem(SAVE)); if (s && s.beaten) { for (var k in d.settings) if (s.settings[k] === undefined) s.settings[k] = d.settings[k]; return s; } } catch (e) { /* ignore */ } return d; };
  G.store = function (s) { try { window.localStorage.setItem(SAVE, JSON.stringify(s)); } catch (e) { /* ignore */ } };
  G.newGame = function (oi) {
    return { oi: oi, opp: G.OPPONENTS[oi], score: { you: 0, cpu: 0 }, q: 1, clock: G.QUARTER, ballOn: 25, down: 1, dist: 10, to: 3, hist: [], hurry: false, over: false, ot: 0, log: [],
      stats: { plays: 0, yards: 0, rush: 0, pass: 0, comp: 0, att: 0, sacks: 0, to: 0, first: 0 }, lastRunoff: 0 };
  };
  G.ord = function (n) { return ['', '1st', '2nd', '3rd', '4th'][n] || n + 'th'; };
  G.spot = function (b) { return b === 50 ? 'the 50' : b < 50 ? 'your ' + b : 'their ' + (100 - b); };
  // Take seconds off the game clock. Returns 'half', 'end', 'quarter' or null.
  G.tick = function (g, secs) {
    if (g.ot) return null;
    g.clock -= secs;
    if (g.clock > 0) return null;
    if (g.q === 2) { g.clock = 0; return 'half'; }
    if (g.q === 4) { g.clock = 0; return 'end'; }
    g.q++; g.clock = G.QUARTER + g.clock; return 'quarter';
  };
  // Apply a scrimmage result. Returns { driveOver, reason, first, period }
  G.afterPlay = function (g, out) {
    var s = g.stats, P = G.PLAYS[out.play], res = {};
    s.plays++; g.hist.push(P.kind === 'run' ? 'run' : 'pass');
    if (P.kind === 'run') s.rush += out.yards; else { if (out.type === 'comp' || out.type === 'inc' || out.type === 'int') s.att++; if (out.type === 'comp') { s.comp++; s.pass += out.yards; } if (out.type === 'sack') s.sacks++; if (out.type === 'scramble') s.rush += out.yards; }
    if (!out.turnover) s.yards += out.yards;
    var stops = out.type === 'inc' || out.turnover || out.td || out.safety, runoff = stops ? 0 : (g.hurry ? 12 : 28);
    g.lastRunoff = runoff;
    res.period = G.tick(g, 6 + runoff);
    if (out.turnover) { s.to++; g.cpuStart = clamp(100 - (g.ballOn + (out.type === 'int' ? Math.max(0, out.catchAt || 8) : out.yards)), 5, 95); res.driveOver = true; res.reason = out.type === 'int' ? 'INT' : 'FUMBLE'; return res; }
    if (out.safety) { g.score.cpu += 2; g.cpuStart = 40; res.driveOver = true; res.reason = 'SAFETY'; return res; }
    g.ballOn += out.yards;
    if (out.td) { g.score.you += 7; g.cpuStart = 25; res.driveOver = true; res.reason = 'TD'; return res; }
    if (out.yards >= g.dist) { s.first++; g.down = 1; g.dist = Math.min(10, 100 - g.ballOn); res.first = true; }
    else { g.down++; g.dist -= out.yards; if (g.down > 4) { g.cpuStart = clamp(100 - g.ballOn, 1, 99); res.driveOver = true; res.reason = 'DOWNS'; } }
    return res;
  };
  G.penalty = function (g, yards) { // negative = against you
    var before = g.ballOn; g.ballOn = clamp(g.ballOn + yards, 1, 99); g.dist -= (g.ballOn - before);
    if (g.dist <= 0) { g.down = 1; g.dist = Math.min(10, 100 - g.ballOn); }
  };
  G.fgInfo = function (g) { var d = 100 - g.ballOn + 17; return { dist: d, ok: d <= 57, pct: d <= 30 ? 97 : d <= 40 ? 90 : d <= 47 ? 78 : d <= 52 ? 62 : 40 }; };
  G.kickFG = function (g) { var f = G.fgInfo(g), good = rand() * 100 < f.pct; if (good) g.score.you += 3; g.cpuStart = good ? 25 : clamp(100 - g.ballOn + 7, 20, 80); return { good: good, dist: f.dist, period: G.tick(g, 5) }; };
  G.punt = function (g) { var gross = Math.round(normal(43, 6)), land = g.ballOn + gross; g.cpuStart = land >= 100 ? 20 : clamp(100 - land + Math.round(Math.max(0, normal(6, 5))), 1, 99); return { gross: gross, period: G.tick(g, 8) }; };
  G.timeout = function (g) { if (g.to <= 0 || !g.lastRunoff || g.ot) return false; g.to--; g.clock = Math.min(G.QUARTER, g.clock + g.lastRunoff); g.lastRunoff = 0; return true; };
  G.kneel = function (g) { g.down++; g.dist += 1; g.ballOn = Math.max(1, g.ballOn - 1); var p = G.tick(g, 40); return { period: p, downs: g.down > 4 }; };
  // Simulated opponent possession.
  G.cpuDrive = function (g, start, ot) {
    var o = g.opp, f = (start - 25) / 75, td = 0.16 + o.off * 0.36, fg = 0.1 + o.off * 0.14;
    var pTD = f >= 0 ? td + (0.85 - td) * Math.pow(f, 1.2) * 0.9 : td * Math.max(0.2, 1 + f * 2.5), pFG = clamp(fg * (1 + f * 0.6), 0.02, 0.4);
    if (ot) { pTD = td + 0.2; pFG = 0.3; }
    var time = Math.round(60 + rand() * 110), avail = ot ? time : g.clock, cut = !ot && avail < time;
    if (cut) { var k = avail / time; pTD *= k * k; pFG *= k < 0.25 ? 0.2 : Math.sqrt(k); time = avail; }
    var r = rand(), res, pts = 0, userStart = 25;
    if (r < pTD) { res = 'TD'; pts = 7; }
    else if (r < pTD + pFG) { res = 'FG'; pts = 3; }
    else {
      var r2 = rand(), yards = Math.round(rand() * 30), spot = clamp(start + yards, 1, 95);
      res = cut ? 'CLOCK' : r2 < 0.12 ? 'INT' : r2 < 0.18 ? 'FUMBLE' : r2 < 0.24 ? 'MISSED_FG' : r2 < 0.3 ? 'DOWNS' : 'PUNT';
      userStart = res === 'PUNT' ? clamp(Math.round(normal(22, 7)), 5, 45) : res === 'MISSED_FG' ? clamp(100 - spot + 7, 20, 45) : clamp(100 - spot, 10, 70);
    }
    g.score.cpu += pts;
    var period = G.tick(g, Math.max(time, 5)), nm = o.name.split(' ').slice(-1)[0];
    var text = { TD: nm + ' drive ' + (100 - start) + ' yards for a TOUCHDOWN.', FG: nm + ' kick a field goal.', PUNT: 'Your defense forces a punt.', INT: 'Your defense intercepts it!', FUMBLE: 'Your defense recovers a fumble!', MISSED_FG: nm + ' miss a field goal.', DOWNS: 'Your defense gets a fourth-down stop.', CLOCK: 'Time runs out on their drive.' }[res];
    return { result: res, points: pts, userStart: userStart, text: text, time: time, period: period };
  };
  G.startDrive = function (g, start) { g.ballOn = start; g.down = 1; g.dist = Math.min(10, 100 - start); g.lastRunoff = 0; };
  G.util = { clamp: clamp, lerp: lerp, normal: normal, sgn: sgn };
})(window.FG = window.FG || {});
