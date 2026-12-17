/* AUDIBLE — game engine: resolution, defensive AI, drives, progression, save. */
(function (G) {
  'use strict';

  // ---------- RNG helpers ----------
  var rand = Math.random;
  G.setRandom = function (fn) { rand = fn; };
  function normal(mean, sd) {
    var u = 0, v = 0;
    while (u === 0) u = rand();
    while (v === 0) v = rand();
    return mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function shuffle(arr) {
    for (var i = arr.length - 1; i > 0; i--) { var j = Math.floor(rand() * (i + 1)); var t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
    return arr;
  }
  function pickWeighted(weights) {
    var total = 0, k;
    for (k in weights) total += weights[k];
    var r = rand() * total;
    for (k in weights) { r -= weights[k]; if (r <= 0) return k; }
    return Object.keys(weights)[0];
  }
  G.util = { normal: normal, clamp: clamp, shuffle: shuffle, pickWeighted: pickWeighted, rand: function () { return rand(); } };

  // ---------- Save / progression ----------
  var SAVE_KEY = 'audible-save-v1';
  G.defaultSave = function () {
    var coll = {};
    G.STARTER_DECK.forEach(function (id) { coll[id] = (coll[id] || 0) + 1; });
    return {
      version: 1,
      collection: coll,
      deck: G.STARTER_DECK.slice(),
      beaten: G.OPPONENTS.map(function () { return false; }),
      upgrades: { OL: 0, QB: 0, WR: 0, RB: 0 },
      points: 0,
      record: { w: 0, l: 0 },
      optionsUnlocked: false,
      settings: { speed: 1, presnap: true, view: 'qb', inset: true, playHints: true, persHints: true, routes: true },
      seenIntro: false,
    };
  };
  G.loadSave = function () {
    try {
      var raw = window.localStorage && window.localStorage.getItem(SAVE_KEY);
      if (raw) {
        var s = JSON.parse(raw), d = G.defaultSave();
        for (var k in d) if (s[k] === undefined) s[k] = d[k];
        if (s.version === 1) return s;
      }
    } catch (e) { /* storage blocked or corrupt */ }
    return G.defaultSave();
  };
  G.writeSave = function (s) {
    try { window.localStorage && window.localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch (e) { /* ignore */ }
  };
  G.resetSave = function () {
    try { window.localStorage && window.localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ }
    return G.defaultSave();
  };
  G.unlockedOpponent = function (s) {
    var i = 0;
    while (i < s.beaten.length && s.beaten[i]) i++;
    return Math.min(i, G.OPPONENTS.length - 1);
  };
  G.unlockedCardTier = function (s) {
    var n = s.beaten.filter(Boolean).length;
    return clamp(1 + Math.floor(n / 3), 1, 4);
  };

  // ---------- Game creation ----------
  var uidCounter = 1;
  G.newGame = function (save, oppIndex) {
    var opp = G.OPPONENTS[oppIndex];
    var g = {
      oppIndex: oppIndex, opp: opp, up: save.upgrades,
      score: { you: 0, cpu: 0 }, round: 0, ot: 0,
      ballOn: 25, down: 1, dist: 10, driveStart: 25, drivePlays: 0, driveYards: 0,
      deck: { draw: shuffle(save.deck.map(function (id) { return { uid: uidCounter++, id: id }; })), hand: [], discard: [] },
      timeouts: 3, audibles: 1, history: [], log: [], driveLog: [],
      stats: { plays: 0, yards: 0, rush: 0, pass: 0, firstDowns: 0, tds: 0, turnovers: 0, sacks: 0, comps: 0, atts: 0, big: 0, best: null },
      nextCpuStart: 25, over: false, twoPoint: false, phase: 'cpu',
    };
    G.drawUp(g);
    return g;
  };

  G.drawUp = function (g) {
    var d = g.deck;
    while (d.hand.length < G.HAND_SIZE) {
      if (!d.draw.length) {
        if (!d.discard.length) break;
        d.draw = shuffle(d.discard); d.discard = [];
      }
      d.hand.push(d.draw.pop());
    }
  };
  G.discardCard = function (g, uid) {
    var d = g.deck;
    for (var i = 0; i < d.hand.length; i++) if (d.hand[i].uid === uid) { d.discard.push(d.hand.splice(i, 1)[0]); break; }
    G.drawUp(g);
  };
  G.useTimeout = function (g) {
    if (g.timeouts <= 0) return false;
    g.timeouts--;
    g.deck.discard = g.deck.discard.concat(g.deck.hand); g.deck.hand = [];
    G.drawUp(g);
    return true;
  };

  // ---------- Situation & defensive AI ----------
  G.bucket = function (g) {
    var toGoal = 100 - g.ballOn;
    if (toGoal <= 4 || (toGoal <= 8 && g.dist >= toGoal && g.dist <= 4)) return 'goalline';
    if (g.dist <= 2) return 'short';
    if (g.down === 1) return g.dist >= 11 ? 'xlong' : 'first';
    if (g.dist <= 6) return 'medium';
    if (g.dist <= 10) return 'long';
    return 'xlong';
  };
  function pkgMult(pkg, pc) {
    if (pc === 'heavy') return { Base: 1.3, Nickel: 0.8, Dime: 0.35, GoalLine: 1.2 }[pkg];
    if (pc === 'light') return { Base: 0.6, Nickel: 1.3, Dime: 1.6, GoalLine: 0.2 }[pkg];
    return 1;
  }
  G.pkgMismatch = function (pers, pkg) {
    var pc = G.persClass(pers);
    if (pc === 'heavy' && (pkg === 'Dime' || pkg === 'Nickel')) return { run: pkg === 'Dime' ? 1.0 : 0.5, pass: 0, text: pers + ' personnel vs ' + pkg + ' — you have the size advantage', short: 'Run mismatch vs ' + pkg };
    if (pc === 'light' && (pkg === 'Base' || pkg === 'GoalLine')) return { run: 0, pass: pkg === 'GoalLine' ? 1.5 : 0.8, text: pers + ' personnel vs ' + (pkg === 'GoalLine' ? 'Goal Line' : pkg) + ' — linebackers stuck covering receivers', short: 'Pass mismatch vs ' + (pkg === 'GoalLine' ? 'Goal Line' : pkg) };
    return null;
  };
  G.mismatch = function (pers, defId) { return G.pkgMismatch(pers, G.DEFENSES[defId].pkg); };

  // Expected value of a play vs a defense (used by AI to counter tendencies)
  G.expectedValue = function (playId, defId, g) {
    var p = G.PLAYS[playId];
    if (p.kind === 'rpo') playId = G.DEFENSES[defId].a.box >= 6.5 ? p.pass : p.run, p = G.PLAYS[playId];
    if (p.kind === 'option') {
      return Math.max(G.expectedValue(p.a.play, defId, g), G.expectedValue(p.b.play, defId, g)) * 0.9;
    }
    var f = factors(p, defId, g, p.form);
    if (p.kind === 'run') return f.mean;
    var sack = f.sack, comp = f.comp;
    return (1 - sack) * (comp * f.air) - sack * 6 - f.int * 15;
  };

  G.defWeights = function (g, pers, opts) {
    opts = opts || {};
    var b = G.bucket(g), sw = G.SIT_WEIGHTS[b], style = G.STYLE_MULT[g.opp.style] || {};
    var pc = pers ? G.persClass(pers) : 'neutral';
    var w = {};
    G.DEF_ORDER.forEach(function (id, i) {
      var d = G.DEFENSES[id];
      var x = sw[i] * (style[id] !== undefined ? style[id] : 1) * pkgMult(d.pkg, pc);
      if (id === 'sim' && !g.opp.sim) x = 0;
      if (id === 'goalline' && b !== 'goalline' && !(g.dist <= 1 && g.ballOn >= 70)) x = 0;
      if (id === 'prevent' && (g.ballOn >= 65 || b === 'goalline')) x = 0;
      // late & leading: play safe on long yardage
      if (id === 'prevent' && g.round >= G.DRIVES && g.score.cpu > g.score.you && g.dist >= 8) x += 10;
      if (x > 0) w[id] = x;
    });
    // Adapt to your tendencies
    var hist = g.history.slice(-8);
    if (!opts.noAdapt && g.opp.iq > 0 && hist.length >= 3) {
      var ids = Object.keys(w), evs = {}, mean = 0;
      ids.forEach(function (id) {
        var s = 0;
        hist.forEach(function (pid) { s += G.expectedValue(pid, id, g); });
        evs[id] = s / hist.length; mean += evs[id];
      });
      mean /= ids.length;
      var sd = 0;
      ids.forEach(function (id) { sd += Math.pow(evs[id] - mean, 2); });
      sd = Math.sqrt(sd / ids.length) + 0.5;
      var strength = g.opp.iq * Math.min(1, hist.length / 6) * 1.6;
      ids.forEach(function (id) { w[id] *= Math.exp(-strength * (evs[id] - mean) / sd); });
    }
    return w;
  };
  // Defense substitutes first (you see the package), then picks a call from that package.
  G.packageWeights = function (g) {
    var w = G.defWeights(g, null), pw = {};
    for (var id in w) { var pk = G.DEFENSES[id].pkg; pw[pk] = (pw[pk] || 0) + w[id]; }
    return pw;
  };
  G.choosePackage = function (g) { return pickWeighted(G.packageWeights(g)); };
  G.chooseDefense = function (g, pers, pkg) {
    var w = G.defWeights(g, pers), f = {}, any = false;
    if (pkg) for (var id in w) if (G.DEFENSES[id].pkg === pkg) { f[id] = w[id]; any = true; }
    return pickWeighted(any ? f : w);
  };

  G.scoutReport = function (g, pkg) {
    var w = G.defWeights(g, null), total = 0, k;
    if (pkg) { var f = {}, any = false; for (k in w) if (G.DEFENSES[k].pkg === pkg) { f[k] = w[k]; any = true; } if (any) w = f; }
    for (k in w) total += w[k];
    var list = Object.keys(w).map(function (id) { return { id: id, pct: w[id] / total }; }).sort(function (a, b) { return b.pct - a.pct; });
    var blitz = 0, man = 0;
    list.forEach(function (e) { var d = G.DEFENSES[e.id]; if (d.blitz || d.sim) blitz += e.pct; if (d.man) man += e.pct; });
    // Adaptation notice
    var hist = g.history.slice(-8), note = null;
    if (hist.length >= 4 && g.opp.iq >= 0.3) {
      var counts = {};
      hist.forEach(function (pid) {
        var p = G.PLAYS[pid];
        (p.tags || []).forEach(function (t) { counts[t] = (counts[t] || 0) + 1; });
        var kind = p.kind === 'run' ? 'runs' : (p.kind === 'pass' ? 'passes' : null);
        if (kind) counts[kind] = (counts[kind] || 0) + 1;
      });
      var labels = { deep: 'deep shots', screen: 'screens', quick: 'quick throws', inside: 'inside runs', outside: 'outside runs', pa: 'play-action', runs: 'runs', passes: 'passes', manbeater: 'man-beaters', short: 'short passing' };
      var best = null;
      for (k in counts) if (labels[k] && (!best || counts[k] > counts[best])) best = k;
      if (best && counts[best] / hist.length >= 0.6) note = 'They have noticed your ' + labels[best] + ' (' + counts[best] + ' of last ' + hist.length + ') and are adjusting.';
    }
    var fuzzy = g.opp.tier >= 3;
    return { list: list.slice(0, 4), blitz: blitz, man: man, note: note, fuzzy: fuzzy };
  };

  // ---------- Pre-snap look & motion reveals ----------
  G.makeLook = function (g, defId) {
    var d = G.DEFENSES[defId];
    var look = { shell: d.shell, press: d.man, blitz: d.blitz, truthful: true };
    if (d.sim) { look.blitz = true; look.shell = 0; look.truthful = false; }
    if (rand() < g.opp.disguise) {
      look.truthful = false;
      var shells = [0, 1, 2].filter(function (s) { return s !== d.shell; });
      look.shell = shells[Math.floor(rand() * shells.length)];
      if (rand() < 0.5) look.press = !look.press;
      if (rand() < 0.4) look.blitz = !look.blitz;
    }
    return look;
  };
  G.lookText = function (look, box) {
    var shell = ['Zero safeties deep', 'Single-high safety', 'Two-high safeties'][look.shell];
    return shell + ' · ' + box + ' in the box · ' + (look.press ? 'Corners pressed' : 'Corners off') + (look.blitz ? ' · Linebackers creeping' : '');
  };

  function truthFor(reveal, d) {
    if (reveal === 'man') return d.a.man >= 7 ? 'MAN' : 'ZONE';
    if (reveal === 'blitz') return d.blitz ? 'BLITZ' : 'NO BLITZ';
    if (reveal === 'box') return d.a.box >= 6.5 ? 'HEAVY' : 'LIGHT';
    if (reveal === 'shell') return d.shell <= 1 ? 'SINGLE' : 'TWO';
  }
  var READ_TEXT = {
    MAN: 'A defender chased the motion across the formation — MAN coverage.',
    ZONE: 'The defense bumped over and passed the receiver off — ZONE coverage.',
    BLITZ: 'Linebackers jumped the fake snap and showed their rush — BLITZ is coming.',
    'NO BLITZ': 'Nobody flinched on the hard count — a normal four-man rush.',
    HEAVY: 'They kept extra defenders inside to account for the orbit — HEAVY box.',
    LIGHT: 'Defenders widened to chase the motion — LIGHT box inside.',
    SINGLE: 'A safety rotated down into the box — SINGLE-HIGH shell.',
    TWO: 'Both safeties stayed deep after the shift — TWO-HIGH shell.',
  };
  G.motionRead = function (g, card, defId) {
    var d = G.DEFENSES[defId], truth = truthFor(card.reveal, d);
    var acc = 1 - g.opp.disguise * 0.3;
    if (d.sim && card.reveal === 'blitz') acc = 0.5; // sim pressure is built to fake this read
    var read = truth;
    if (rand() > acc) {
      read = card.a.when === truth ? card.b.when : card.a.when;
    }
    return { read: read, truth: truth, correct: read === truth, text: READ_TEXT[read], suggested: card.a.when === read ? 'a' : 'b' };
  };

  // ---------- Resolution ----------
  function factors(p, defId, g, pers, extra) {
    extra = extra || {};
    var d = G.DEFENSES[defId], a = d.a, up = g.up, t = g.opp.talent;
    var attrTerm = 0, terms = [];
    for (var k in (p.mods || {})) {
      var v = p.mods[k] * (a[k] - 5);
      attrTerm += v; terms.push({ k: k, v: v });
    }
    var schem = 0;
    if (p.beats && p.beats.indexOf(defId) >= 0) schem += 3.0;
    if (p.loses && p.loses.indexOf(defId) >= 0) schem -= 3.2;
    var mm = G.mismatch(G.FORMATIONS[p.form].pers, defId);
    var motion = extra.motion ? 1 : 0;
    var f = { terms: terms, schem: schem, mm: mm };
    if (p.kind === 'run') {
      var sit = (p.short && g.dist <= 2) ? p.short : 0;
      f.mean = p.base + attrTerm + schem * 0.95 + up.OL * 0.25 + up.RB * 0.15 - t * 0.9 + (mm ? mm.run : 0) + motion * 0.4 + sit;
      if (100 - g.ballOn <= 5) f.mean -= 0.6; // compressed field
      f.big = clamp(p.big + Math.max(0, f.mean - p.base) * 0.015 + up.RB * 0.008 - t * 0.02, 0, 0.3);
      f.fumble = clamp(0.012 + t * 0.004 - up.RB * 0.0015, 0.004, 0.03);
    } else {
      var A = attrTerm + schem + up.QB * 0.25 + up.WR * 0.25 - t * 1.0 + (mm ? mm.pass : 0) + motion * 0.5;
      var bc = p.comp, ba = p.air, bi = p.int;
      var press = (a.rush - 5) * p.prot;
      f.A = A;
      f.sack = p.prot === 0 ? 0.008 : clamp(0.035 + 0.02 * press - up.OL * 0.007 + t * 0.01, 0.005, 0.4);
      f.comp = clamp(bc + 0.035 * A - Math.max(0, press) * 0.015, 0.08, 0.95);
      f.int = clamp(bi * (1 - 0.1 * A) * (1 + Math.max(0, press) * 0.1), 0.003, 0.2);
      f.air = ba * (1 + 0.05 * A);
      f.sd = p.sd; f.press = press;
      var toGoal = 100 - g.ballOn;
      if (toGoal < 15 && p.air > toGoal) f.air = Math.max(2, toGoal * 0.8); // red zone compresses
      f.yac = clamp((p.yacBig || 0.04) + Math.max(0, A) * 0.01 + up.WR * 0.006 - t * 0.01, 0, 0.3);
    }
    return f;
  }
  G.factors = factors;

  var TERM_TEXT = {
    box: ['a light box', 'a loaded box'], edge: ['soft edges', 'strong edge contain'], rush: ['a soft rush', 'heavy pressure'],
    under: ['open underneath zones', 'tight underneath coverage'], deep: ['no help over the top', 'deep help over the top'], man: ['zone spacing', 'tight man coverage'],
  };
  function whyText(p, defId, f, good) {
    var dn = G.DEFENSES[defId].name;
    if (f.schem > 0 && good) return p.name + ' is built to beat ' + dn + '.';
    if (f.schem < 0 && !good) return dn + ' takes away ' + p.name + '.';
    if (f.mm && good) return f.mm.text + '.';
    var best = null;
    f.terms.forEach(function (t) { if ((good ? t.v > 0 : t.v < 0) && (!best || Math.abs(t.v) > Math.abs(best.v))) best = t; });
    if (best) {
      var high = G.DEFENSES[defId].a[best.k] > 5;
      return (good ? 'Exploited ' : 'Ran into ') + TERM_TEXT[best.k][high ? 1 : 0] + '.';
    }
    if (f.schem > 0) return p.name + ' is built to beat ' + dn + ' — execution let you down.';
    if (f.schem < 0) return dn + ' is a bad matchup for ' + p.name + ', but you got away with it.';
    return good ? 'Good execution.' : 'The defense won the rep.';
  }

  // ---------- Receiver matchups & target priority ----------
  var RECV_TYPE = { X: 'WR', Z: 'WR', H: 'WR', H2: 'WR', Y: 'TE', Y2: 'TE', RB: 'RB', F: 'RB' };
  var MATCH = {
    WR: { CB: 0, NB: 0.3, S: 1.0, LB: 2.2, OPEN: 2.5 },
    TE: { CB: -0.3, NB: 0.4, S: 0.6, LB: 0.8, OPEN: 2.5 },
    RB: { CB: -0.8, NB: -0.2, S: 0.6, LB: 1.6, OPEN: 2.5 },
  };
  G.DEF_TYPE_NAME = { CB: 'CB', NB: 'nickel DB', S: 'safety', LB: 'linebacker', OPEN: 'nobody' };
  G.defType = function (role) {
    if (/^CB[01]/.test(role)) return 'CB';
    if (/^CB/.test(role)) return 'NB';
    if (/^S/.test(role)) return 'S';
    if (/^LB/.test(role)) return 'LB';
    return 'DL';
  };
  G.targetsFor = function (playId) {
    var p = G.PLAYS[playId];
    if (!p || p.kind !== 'pass' || p.prot === 0) return [];
    return Object.keys(p.routes || {}).filter(function (k) { return RECV_TYPE[k]; });
  };
  G.routeDepth = function (playId, slot) {
    var r = (G.PLAYS[playId].routes || {})[slot] || [];
    return r.reduce(function (m, pt) { return Math.max(m, pt[1]); }, 0);
  };
  // defList: alignment [{role, lat, yd}]; manFactor: 1 for man, 0.5 for zone
  G.matchups = function (g, playId, defList, manFactor) {
    var p = G.PLAYS[playId], f = G.FORMATIONS[p.form], out = {};
    var recv = G.targetsFor(playId).sort(function (a, b) { return Math.abs(f.slots[b][0]) - Math.abs(f.slots[a][0]); });
    var pool = defList.filter(function (d) { return /CB|S|LB/.test(G.defType(d.role)) && G.defType(d.role) !== 'DL'; }).slice();
    var los = g.ballOn, rz = 100 - g.ballOn <= 15;
    recv.forEach(function (slot) {
      var pos = f.slots[slot], best = -1, bd = 1e9;
      pool.forEach(function (d, i) {
        var dist = Math.abs(d.lat - pos[0]) + Math.abs((d.yd - los) - 4) * 0.25;
        if (dist < bd) { bd = dist; best = i; }
      });
      var dt = best >= 0 ? G.defType(pool[best].role) : 'OPEN', role = best >= 0 ? pool[best].role : null;
      if (best >= 0) pool.splice(best, 1);
      var rt = RECV_TYPE[slot], v = MATCH[rt][dt];
      if (rz && rt === 'TE' && dt === 'CB') v = 1.0; // size in the red zone
      v *= (dt === 'OPEN' ? 1 : manFactor);
      out[slot] = { def: role, dtype: dt, value: v, label: v >= 1.0 ? 'Mismatch' : v >= 0.4 ? 'Edge' : v > -0.3 ? 'Even' : 'Tough' };
    });
    return out;
  };
  function trueMatchup(g, playId, defId, slot) {
    if (!G.Field || !G.Field.defenseFor) return null;
    var d = G.DEFENSES[defId];
    var list = G.Field.defenseFor(defId, { shell: d.shell, press: d.man, blitz: d.blitz }, G.PLAYS[playId].form, g.ballOn);
    var m = G.matchups(g, playId, list, d.a.man >= 7 ? 1 : 0.5);
    return m[slot] || null;
  }

  G.screenCatch = function (playId) {
    var p = G.PLAYS[playId], r = (p.routes || {})[p.target] || [], idx = 0;
    for (var i = 0; i < r.length; i++) if (r[i][1] < 0) idx = i;
    return { idx: idx, depth: r.length ? Math.min(-1, r[idx][1]) : -2 };
  };
  var OPEN_T = -0.4;
  function progression(g, p, playId, defId, f, extra, targets) {
    var d = G.DEFENSES[defId], mus = {};
    if (G.Field && G.Field.defenseFor) {
      var list = G.Field.defenseFor(defId, { shell: d.shell, press: d.man, blitz: d.blitz }, p.form, g.ballOn);
      mus = G.matchups(g, playId, list, d.a.man >= 7 ? 1 : 0.5);
    }
    var primary = (extra.target && targets.indexOf(extra.target) >= 0) ? extra.target : p.target, info = {};
    targets.forEach(function (slot) {
      var designed = slot === p.target, dep = Math.max(2, G.routeDepth(playId, slot)), e;
      if (designed) e = { bc: p.comp, ba: p.air, bi: p.int, sd: p.sd };
      else e = { bc: 0.79 - dep * 0.013, ba: Math.max(3, dep * 0.9 + 1.5), bi: 0.015 + dep * 0.0016, sd: 2 + dep * 0.25 };
      e.dep = dep; e.mu = mus[slot]; e.designed = designed;
      e.open = f.A + (mus[slot] ? mus[slot].value : 0) + (designed ? 0 : -0.6) + normal(0, 1.2);
      info[slot] = e;
    });
    var order = [primary];
    if (p.target !== primary) order.push(p.target);
    targets.forEach(function (sl) { if (order.indexOf(sl) < 0) order.push(sl); });
    var maxReads = clamp(3 + Math.floor(g.up.QB / 2) - (f.press >= 6 ? 1 : 0), 2, 5);
    var res = { info: info, primary: primary, target: primary, reads: 1 };
    if (info[primary].open >= OPEN_T) return res;
    var best = primary, bi = 0, n = Math.min(order.length, maxReads);
    for (var i = 1; i < n; i++) if (info[order[i]].open > info[best].open) { best = order[i]; bi = i; }
    // a receiver running wide open is hard to miss, even late in the progression
    for (i = n; i < order.length; i++) {
      if (info[order[i]].open >= 2 && info[order[i]].open > info[best].open && rand() < 0.7 + g.up.QB * 0.05) { best = order[i]; bi = i; }
    }
    res.reads = Math.max(n, bi + 1);
    if (info[best].open >= OPEN_T) { res.target = best; res.reads = bi + 1; return res; }
    res.none = true; res.target = best;
    if (rand() < 0.4) res.forced = true;
    return res;
  }

  // Returns outcome: { kind, playId, defId, yards, type, text, why, td, turnover, first, catchAt }
  G.resolve = function (g, playId, defId, extra) {
    var p = G.PLAYS[playId];
    if (p.kind === 'rpo') {
      var sub = G.DEFENSES[defId].a.box >= 6.5 ? p.pass : p.run;
      var o = G.resolve(g, sub, defId, extra);
      o.rpoRead = (sub === p.pass) ? 'Heavy box — QB pulled it and threw the glance.' : 'Light box — QB handed it off.';
      o.cardId = playId;
      return o;
    }
    extra = extra || {};
    var targets = G.targetsFor(playId), tgt = p.kind === 'pass' ? p.target : null, info = null;
    var f = factors(p, defId, g, p.form, extra);
    var toGoal = 100 - g.ballOn, out = { playId: playId, cardId: playId, defId: defId, kind: p.kind, f: f };
    if (p.kind === 'run') {
      var y = normal(f.mean, p.sd);
      if (y < -4) y = -4 + rand() * 1.5;
      var big = false;
      if (rand() < f.big) { y += 10 + rand() * 35; big = true; }
      y = Math.round(y);
      if (rand() < f.fumble) { out.type = 'fumble'; out.yards = Math.min(y, Math.max(0, Math.round(y / 2))); out.turnover = true; }
      else { out.type = 'run'; out.yards = y; out.big = big; }
    } else if (p.prot === 0) {
      // Screens: caught behind the line, everything after that is the run.
      var sc = G.screenCatch(playId), r0 = rand();
      out.catchAt = sc.depth; out.catchIdx = sc.idx;
      if (r0 < f.sack) { out.type = 'sack'; out.yards = -Math.round(4 + rand() * 4); }
      else {
        r0 = rand();
        if (r0 < f.int) { out.type = 'int'; out.yards = 0; out.turnover = true; }
        else if (r0 < f.int + (1 - f.comp)) { out.type = 'inc'; out.yards = 0; out.incKind = rand() < 0.5 ? 'drop' : 'breakup'; }
        else {
          var tot = Math.round(normal(f.air, f.sd * 0.5) + normal(3, 4)), bigS = false;
          if (rand() < f.yac) { tot += 10 + Math.round(rand() * 30); bigS = true; }
          out.type = 'comp'; out.yards = Math.max(p.min !== undefined ? p.min : -3, tot); out.big = bigS;
        }
      }
    } else {
      // Dropback pass: the QB works through a progression.
      var pr = progression(g, p, playId, defId, f, extra, targets);
      info = pr.info; tgt = pr.target;
      out.open = {}; for (var sl in info) out.open[sl] = info[sl].open;
      out.reads = pr.reads; out.primary = pr.primary;
      var ti = info[tgt], press = Math.max(0, f.press), r = rand();
      var sackP = f.sack + (pr.reads - 1) * 0.02 * (1 + press / 4) + (pr.none ? 0.05 : 0);
      if (r < sackP) { out.type = 'sack'; out.yards = -Math.round(4 + rand() * 5); out.held = pr.reads > 1 || pr.none; }
      else if (pr.none && !pr.forced) { out.type = 'inc'; out.yards = 0; out.throwaway = true; out.incKind = 'throwaway'; out.catchAt = 6; }
      else {
        var dep = ti.dep, O = ti.open;
        var comp = clamp(ti.bc + 0.05 * O - press * 0.015, 0.08, 0.95);
        if (O >= 2) comp = Math.max(comp, 0.93 - dep * 0.006);       // wide open: rarely missed
        if (O <= -1) comp = Math.min(comp, 0.38);                    // blanketed
        var pInt = clamp(ti.bi * (1 - 0.12 * O) * (1 + press * 0.1) * (pr.forced ? 1.7 : 1) * (O >= 2 ? 0.4 : 1), 0.002, 0.25);
        var airM = ti.ba * (1 + 0.05 * O);
        if (!ti.designed) airM = Math.min(airM, dep + 2);
        if (toGoal < 15 && airM > toGoal) airM = Math.max(2, toGoal * 0.8);
        out.forced = pr.forced;
        r = rand();
        if (r < pInt) { out.type = 'int'; out.yards = 0; out.turnover = true; out.catchAt = Math.round(Math.max(3, Math.min(airM, toGoal - 1))); }
        else if (r < pInt + (1 - comp)) {
          out.type = 'inc'; out.yards = 0; out.catchAt = Math.round(Math.max(2, Math.min(airM, toGoal)));
          out.incKind = O >= 1 ? (rand() < 0.5 ? 'drop' : 'overthrow') : 'breakup';
        } else {
          var air = Math.max(1, Math.round(normal(airM, ti.sd * 0.5)));
          var yac = Math.max(0, Math.round(normal(2.5 + (O >= 2 ? 1.5 : 0), 2.5))), bigC = false;
          if (rand() < f.yac + (O >= 2 ? 0.05 : 0)) { yac += 10 + Math.round(rand() * 30); bigC = true; }
          out.type = 'comp'; out.catchAt = Math.min(air, toGoal); out.yards = air + yac; out.big = bigC;
        }
      }
    }
    if (out.yards >= toGoal && !out.turnover) { out.yards = toGoal; out.td = true; }
    if (g.ballOn + out.yards <= 0) { out.safety = true; out.yards = -g.ballOn; }
    out.gain = (out.type === 'run' || out.type === 'comp') && out.yards >= g.dist;
    var good = out.td || out.gain || (out.type !== 'inc' && out.type !== 'sack' && !out.turnover && out.yards >= Math.min(g.dist, 4));
    out.good = good;
    out.target = tgt;
    out.why = whyText(p, defId, f, good);
    if (info && tgt) {
      var mu = info[tgt].mu, who = mu ? G.DEF_TYPE_NAME[mu.dtype] : 'defender', Ot = info[tgt].open, pre = '';
      if (out.throwaway) pre = 'Nobody came open, so the QB threw it away. ';
      else if (out.type === 'sack' && out.held) pre = 'Nobody came open and the QB held the ball too long. ';
      else if (out.type === 'sack') pre = '';
      else if (out.forced) pre = 'Nobody was open and the QB forced it to ' + tgt + '. ';
      else if (out.reads > 1) pre = 'QB came off ' + out.primary + ' (covered) and found ' + tgt + (Ot >= 2 ? ' wide open. ' : ' open. ');
      else if (Ot >= 2) pre = tgt + ' was wide open' + (mu && mu.value >= 1 ? ' against a ' + who : '') + '. ';
      else if (mu && mu.value >= 1 && good) pre = tgt + ' won the matchup against a ' + who + '. ';
      out.why = pre + out.why;
    }
    out.text = playText(p, out);
    return out;
  };

  function yd(n) { return Math.abs(n) === 1 ? '1 yard' : Math.abs(n) + ' yards'; }
  function playText(p, o) {
    switch (o.type) {
      case 'run':
        if (o.td) return p.name + ': TOUCHDOWN! ' + (o.big ? 'Broke free and ' : '') + 'punched it in from ' + yd(o.yards) + ' out.';
        if (o.yards < 0) return p.name + ': stuffed in the backfield for a loss of ' + yd(o.yards) + '.';
        if (o.yards === 0) return p.name + ': no gain.';
        return p.name + ': ' + (o.big ? 'BREAKAWAY! ' : '') + 'gain of ' + yd(o.yards) + '.';
      case 'fumble': return p.name + ': FUMBLE! The defense recovers.';
      case 'sack': return p.name + ': SACKED for a loss of ' + yd(o.yards) + '.';
      case 'int': return p.name + ': INTERCEPTED!';
      case 'inc':
        if (o.incKind === 'throwaway') return p.name + ': nobody open — thrown away.';
        if (o.incKind === 'drop') return p.name + ': dropped by ' + (o.target || 'the receiver') + '. Incomplete.';
        if (o.incKind === 'overthrow') return p.name + ': overthrown. Incomplete.';
        if (o.incKind === 'breakup') return p.name + ': pass broken up. Incomplete.';
        return p.name + ': pass falls incomplete.';
      case 'comp':
        if (o.td) return p.name + ': TOUCHDOWN! ' + yd(o.yards) + ' catch and run to the end zone.';
        if (o.yards <= 0) return p.name + ': caught but dropped for ' + (o.yards < 0 ? 'a loss of ' + yd(o.yards) : 'no gain') + '.';
        return p.name + ': ' + (o.big ? 'BIG PLAY! ' : '') + 'complete for ' + yd(o.yards) + '.';
    }
    return p.name;
  }

  // Apply a scrimmage outcome to game state. Returns { driveOver, reason }
  G.applyOutcome = function (g, o) {
    var s = g.stats, p = G.PLAYS[o.playId];
    s.plays++; g.drivePlays++;
    g.history.push(o.cardId || o.playId);
    if (o.type === 'run' || o.type === 'fumble') s.rush += o.yards;
    if (p.kind === 'pass') { s.atts++; if (o.type === 'comp') { s.comps++; s.pass += o.yards; } }
    if (o.type === 'sack') s.sacks++;
    if (o.type !== 'int') { s.yards += o.yards; g.driveYards += o.yards; }
    if (o.big) s.big++;
    if (!s.best || o.yards > s.best.yards) s.best = { yards: o.yards, name: p.name };

    if (g.twoPoint) {
      g.twoPoint = false;
      if (o.td) { g.score.you += 2; return { driveOver: true, reason: '2PT_GOOD' }; }
      return { driveOver: true, reason: '2PT_FAIL' };
    }
    if (o.turnover) {
      s.turnovers++;
      var spot = g.ballOn + (o.type === 'int' ? (o.catchAt || 10) : o.yards);
      var ret = o.type === 'int' ? Math.round(rand() * 15) : 0;
      g.nextCpuStart = clamp(100 - spot + ret, 5, 95);
      if (o.type === 'int' && spot >= 100) g.nextCpuStart = 20;
      return { driveOver: true, reason: o.type === 'int' ? 'INT' : 'FUMBLE' };
    }
    if (o.safety) { g.score.cpu += 2; g.nextCpuStart = 40; return { driveOver: true, reason: 'SAFETY' }; }
    g.ballOn += o.yards;
    if (o.td) { s.tds++; g.score.you += 6; return { driveOver: true, reason: 'TD' }; }
    if (o.yards >= g.dist) {
      s.firstDowns++;
      g.down = 1; g.dist = Math.min(10, 100 - g.ballOn);
      return { driveOver: false, first: true };
    }
    g.down++; g.dist -= o.yards;
    if (g.down > 4) { g.nextCpuStart = clamp(100 - g.ballOn, 1, 99); return { driveOver: true, reason: 'DOWNS' }; }
    return { driveOver: false };
  };

  G.fgDistance = function (g) { return 100 - g.ballOn + 17; };
  G.fgChance = function (dist) {
    if (dist > 62) return 0;
    if (dist <= 30) return 0.97;
    if (dist <= 40) return 0.97 - (dist - 30) * 0.012;
    if (dist <= 50) return 0.85 - (dist - 40) * 0.022;
    return Math.max(0.05, 0.63 - (dist - 50) * 0.04);
  };
  G.kickFG = function (g) {
    var dist = G.fgDistance(g), ok = rand() < G.fgChance(dist);
    g.stats.plays++;
    if (ok) { g.score.you += 3; g.nextCpuStart = 25; return { good: true, dist: dist, reason: 'FG' }; }
    g.nextCpuStart = clamp(100 - (g.ballOn - 7), 20, 80);
    return { good: false, dist: dist, reason: 'MISSED_FG' };
  };
  G.punt = function (g) {
    g.stats.plays++;
    if (rand() < 0.01) { g.nextCpuStart = clamp(100 - g.ballOn + 8, 5, 95); return { blocked: true, reason: 'PUNT', text: 'BLOCKED PUNT! They take over at your ' + (100 - g.nextCpuStart) + '.' }; }
    var gross = Math.round(normal(44, 6)), land = g.ballOn + gross, ret = Math.round(Math.max(0, normal(7, 5)));
    if (land >= 100) { g.nextCpuStart = 20; return { reason: 'PUNT', text: 'Punt of ' + gross + ' yards — touchback.' }; }
    if (land >= 92) ret = 0; // fair catch / downed deep
    g.nextCpuStart = clamp(100 - land + ret, 1, 99);
    return { reason: 'PUNT', text: 'Punt of ' + gross + ' yards' + (ret ? ', returned ' + ret : ', fair caught') + '. They start at their ' + G.yardLabel(g.nextCpuStart, true) + '.' };
  };
  G.patKick = function (g) {
    var ok = rand() < 0.95;
    if (ok) g.score.you += 1;
    return ok;
  };

  G.yardLabel = function (ballOn, bare) {
    if (ballOn === 50) return '50';
    if (ballOn < 50) return (bare ? '' : 'OWN ') + ballOn;
    return (bare ? '' : 'OPP ') + (100 - ballOn);
  };

  // ---------- CPU drives ----------
  G.simCpuDrive = function (g, start, opts) {
    opts = opts || {};
    var opp = g.opp, f = (start - 25) / 75, td = opp.td, fg = opp.fg;
    var pTD = f >= 0 ? td + (0.85 - td) * Math.pow(f, 1.2) * 0.9 : td * Math.max(0.2, 1 + f * 2.5);
    var pFG = clamp(fg * (1 + f * 0.6), 0.02, 0.4);
    if (opts.ot) { pTD = td + 0.22; pFG = 0.3; }
    if (pTD + pFG > 0.95) pFG = 0.95 - pTD;
    var r = rand(), res, pts = 0, userStart;
    var plays = 3 + Math.floor(rand() * 4), yards;
    if (r < pTD) {
      res = 'TD'; pts = rand() < 0.97 ? 7 : 6; plays += 4; yards = 100 - start; userStart = 25;
    } else if (r < pTD + pFG) {
      res = 'FG'; pts = 3; plays += 2; yards = Math.round((100 - start) - 15 - rand() * 15); userStart = 25;
    } else {
      var r2 = rand();
      yards = Math.round(rand() * 30);
      if (opts.ot) { res = r2 < 0.2 ? 'INT' : (r2 < 0.45 ? 'MISSED_FG' : 'DOWNS'); }
      else if (r2 < 0.12) res = 'INT';
      else if (r2 < 0.18) res = 'FUMBLE';
      else if (r2 < 0.24) res = 'MISSED_FG';
      else if (r2 < 0.30) res = 'DOWNS';
      else res = 'PUNT';
      var spot = clamp(start + yards, 1, 95);
      if (res === 'PUNT') userStart = clamp(Math.round(normal(20, 7)), 5, 40);
      else if (res === 'MISSED_FG') userStart = clamp(100 - spot + 7, 20, 45);
      else userStart = clamp(100 - spot, 10, 70);
    }
    if (opts.ot) userStart = null;
    if (res === 'TD' || res === 'FG') {
      if (rand() < 0.15) userStart = Math.round(30 + rand() * 15); // good return
    }
    g.score.cpu += pts;
    var name = opp.name.split(' ').slice(-1)[0];
    var txt = {
      TD: name + ' drive ' + yards + ' yards in ' + plays + ' plays — TOUCHDOWN.' + (pts === 6 ? ' (PAT missed!)' : ''),
      FG: name + ' stall in your territory and kick a field goal.',
      PUNT: 'Your defense holds. ' + name + ' punt.',
      INT: 'INTERCEPTION! Your defense picks it off.',
      FUMBLE: 'FUMBLE! Your defense recovers.',
      MISSED_FG: name + ' miss a field goal attempt.',
      DOWNS: 'Fourth-down stop! Your defense gets the ball back on downs.',
    }[res];
    return { result: res, points: pts, plays: plays, yards: yards, userStart: userStart, text: txt, start: start };
  };

  // ---------- Drive flow ----------
  G.startUserDrive = function (g, start) {
    g.ballOn = start; g.down = 1; g.dist = Math.min(10, 100 - start); g.driveStart = start;
    g.drivePlays = 0; g.driveYards = 0; g.audibles = 1; g.twoPoint = false; g.pkg = null; g.lastPkg = null;
    g.phase = 'call';
  };
  G.isFinalDrive = function (g) { return !g.ot && g.round >= G.DRIVES; };

  // ---------- Rewards ----------
  G.rewardChoices = function (save, n) {
    n = n || 3;
    var maxTier = G.unlockedCardTier(save), pool = [];
    for (var t = 1; t <= maxTier; t++) {
      G.CARD_TIERS[t].forEach(function (id) {
        if (G.PLAYS[id].kind === 'option' && !save.optionsUnlocked) return;
        if ((save.collection[id] || 0) >= G.MAX_COPIES) return;
        var w = t === maxTier ? 3 : 1;
        if (!save.collection[id]) w *= 1.5; // prefer brand-new plays
        pool.push({ id: id, w: w });
      });
    }
    var picks = [];
    while (picks.length < n && pool.length) {
      var total = pool.reduce(function (a, e) { return a + e.w; }, 0), r = rand() * total, i = 0;
      for (; i < pool.length; i++) { r -= pool[i].w; if (r <= 0) break; }
      i = Math.min(i, pool.length - 1);
      picks.push(pool[i].id); pool.splice(i, 1);
    }
    return picks;
  };
  G.addCard = function (save, id, toDeck) {
    save.collection[id] = (save.collection[id] || 0) + 1;
    var inDeck = save.deck.filter(function (x) { return x === id; }).length;
    if (toDeck && save.deck.length < G.DECK_MAX && inDeck < save.collection[id]) save.deck.push(id);
  };
  G.recordResult = function (save, oppIndex, won) {
    var res = { firstWin: false, point: false, optionsUnlocked: false, bonusCard: null };
    if (won) {
      save.record.w++;
      if (!save.beaten[oppIndex]) {
        res.firstWin = true; save.beaten[oppIndex] = true; save.points++; res.point = true;
        if (oppIndex >= G.OPTION_UNLOCK_AFTER && !save.optionsUnlocked) {
          save.optionsUnlocked = true; res.optionsUnlocked = true; res.bonusCard = 'opt_jet';
          G.addCard(save, 'opt_jet', true);
        }
      }
    } else save.record.l++;
    G.writeSave(save);
    return res;
  };

})(window.GD = window.GD || {});
