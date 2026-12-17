/* AUDIBLE (deckbuilder) — engine: runs, maps, battles, rewards, save. No DOM in here. */
(function (D) {
  'use strict';
  var rand = Math.random;
  D.setRandom = function (f) { rand = f; };
  function ri(n) { return Math.floor(rand() * n); }
  function pick(a) { return a[ri(a.length)]; }
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = ri(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function pickW(w) { var t = 0, k; for (k in w) t += w[k]; var r = rand() * t; for (k in w) { r -= w[k]; if (r <= 0) return k; } return Object.keys(w)[0]; }
  D.util = { ri: ri, pick: pick, shuffle: shuffle, clamp: clamp };

  // ---------- cards ----------
  var uid = 1, defCache = {};
  D.inst = function (id, up) { return { uid: uid++, id: id, up: !!up }; };
  D.def = function (inst) {
    var key = inst.id + (inst.up ? '+' : '');
    if (!defCache[key]) {
      var base = D.CARDS[inst.id], o = {}, k;
      for (k in base) o[k] = base[k];
      if (inst.up && base.up) { for (k in base.up) o[k] = base.up[k]; o.name = base.name + '+'; if (base.upText) o.text = base.upText; o.upgraded = true; }
      defCache[key] = o;
    }
    return defCache[key];
  };
  D.cardText = function (inst) { var c = D.def(inst); return c.text.replace(/\{(\w+)\}/g, function (m, k) { return c[k]; }); };
  D.canUpgrade = function (inst) { return !inst.up && !!D.CARDS[inst.id].up; };

  // ---------- save / meta ----------
  var KEY = 'audible-deck-v1';
  D.loadAll = function () {
    var st = { meta: { xp: 0, runs: 0, wins: 0, bestAct: 0 }, run: null };
    try {
      var raw = window.localStorage && window.localStorage.getItem(KEY);
      if (raw) { var s = JSON.parse(raw); if (s && s.meta) st = s; }
    } catch (e) { /* ignore */ }
    if (st.run) st.run.deck.forEach(function (c) { if (c.uid >= uid) uid = c.uid + 1; });
    return st;
  };
  D.saveAll = function (st) { try { window.localStorage && window.localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* ignore */ } };
  D.unlockTier = function (meta) { var t = 0; D.UNLOCK_XP.forEach(function (x) { if (meta.xp >= x) t++; }); return t; };
  D.pool = function (tier) {
    return Object.keys(D.CARDS).filter(function (id) { var c = D.CARDS[id]; return 'cur'.indexOf(c.rar) >= 0 && (c.lock || 0) <= tier; });
  };
  D.lockedCards = function (tier) { return Object.keys(D.CARDS).filter(function (id) { return (D.CARDS[id].lock || 0) > tier; }); };

  // ---------- run ----------
  D.newRun = function (meta) {
    var run = { act: 1, morale: 60, maxMorale: 60, coins: 60, deck: D.STARTER.map(function (id) { return D.inst(id); }), stars: [], node: null, removeCost: 75,
      stats: { nodes: 0, wins: 0, losses: 0, bosses: 0 }, over: null, tier: D.unlockTier(meta) };
    run.map = D.genMap(1);
    return run;
  };
  D.genOpp = function (act, kind, name) {
    var t = D.OPP_TABLE[act][kind], trait = null;
    if (act === 4) trait = 'mono';
    else if (kind === 'boss') trait = pick(['crowd', 'grind', 'bend']);
    else if (kind === 'elite') trait = pick(['crowd', 'grind', 'bend', 'stout', 'disguise']);
    else if (act >= 2 && rand() < 0.4) trait = pick(['stout', 'bend', 'disguise']);
    var rating = act === 4 ? 99 : 50 + act * 10 + (kind === 'normal' ? ri(8) : kind === 'elite' ? 10 + ri(4) : 18);
    return { name: name, kind: kind, act: act, drives: t[0], target: t[1], start: t[2], stout: t[3], disguise: Math.min(1, t[4] * (trait === 'disguise' ? 2 : 1)),
      style: pick(Object.keys(D.STYLES)), trait: trait, rating: rating };
  };
  D.genMap = function (act) {
    var nodes = {}, names = shuffle(D.NAMES[act - 1].slice()), ni = 0;
    function node(step, lane) { var id = step + '_' + lane; if (!nodes[id]) nodes[id] = { id: id, step: step, lane: lane, type: 'game', next: [] }; return nodes[id]; }
    if (act === 4) {
      node(0, 1).type = 'rest'; node(0, 1).next = ['1_1']; node(1, 1).type = 'shop'; node(1, 1).next = ['boss'];
      nodes.boss = { id: 'boss', step: 2, lane: 1, type: 'boss', next: [], opp: D.genOpp(4, 'boss', D.BOSSES[3]) };
      return { nodes: nodes, steps: 2 };
    }
    var STEPS = 6, LANES = 4, starts = shuffle([0, 1, 2, 3]).slice(0, 3).concat([ri(4), ri(4)]);
    starts.forEach(function (l0) {
      var lane = l0;
      for (var s = 0; s < STEPS; s++) {
        var n = node(s, lane);
        if (s < STEPS - 1) {
          var nl = clamp(lane + pick([-1, 0, 0, 1]), 0, LANES - 1), id = (s + 1) + '_' + nl;
          if (n.next.indexOf(id) < 0) n.next.push(id);
          lane = nl;
        } else if (n.next.indexOf('boss') < 0) n.next.push('boss');
      }
    });
    var list = Object.keys(nodes).map(function (k) { return nodes[k]; });
    list.forEach(function (n) {
      if (n.step === 0) n.type = 'game';
      else if (n.step === STEPS - 1) n.type = 'rest';
      else {
        var w = { game: 45, event: 20, shop: 12 };
        if (n.step >= 2) { w.elite = 14; if (n.step !== STEPS - 2) w.rest = 10; }
        n.type = pickW(w);
      }
    });
    function ensure(type, lo, hi) {
      if (list.some(function (n) { return n.type === type; })) return;
      var c = list.filter(function (n) { return n.step >= lo && n.step <= hi && n.type === 'game'; });
      if (c.length) pick(c).type = type;
    }
    ensure('shop', 1, 4); ensure('elite', 2, 4);
    list.forEach(function (n) {
      if (n.type === 'game' || n.type === 'elite') n.opp = D.genOpp(act, n.type === 'elite' ? 'elite' : 'normal', names[ni++ % names.length]);
    });
    nodes.boss = { id: 'boss', step: STEPS, lane: 1.5, type: 'boss', next: [], opp: D.genOpp(act, 'boss', D.BOSSES[act - 1]) };
    return { nodes: nodes, steps: STEPS };
  };
  D.available = function (run) {
    var m = run.map.nodes;
    if (!run.node) return Object.keys(m).filter(function (k) { return m[k].step === 0; });
    return m[run.node].next.slice();
  };
  D.enterNode = function (run, id) { run.node = id; run.stats.nodes++; };
  D.nextAct = function (run) {
    run.act++;
    if (run.act > 4) { run.over = 'won'; return; }
    run.map = D.genMap(run.act); run.node = null;
  };
  D.has = function (run, star) { return run.stars.indexOf(star) >= 0; };

  // ---------- battle ----------
  D.startBattle = function (run, opp) {
    var b = { run: run, opp: opp, score: 0, drivesLeft: opp.drives, drive: 0, hand: [], discard: [], exhaust: [], staged: [], powers: {}, ground: 0, air: 0,
      hist: [], over: null, bonusEnergy: 0, msgs: [] };
    b.draw = shuffle(run.deck.map(function (c) { return { uid: c.uid, id: c.id, up: c.up }; }));
    D.startDrive(b);
    return b;
  };
  D.startDrive = function (b) {
    b.drive++; b.ballOn = b.opp.start; b.down = 1; b.dist = 10; b.driveRuns = 0; b.firstOfDrive = true; b.bank = 0;
    if (b.opp.trait === 'crowd') b.draw.splice(ri(b.draw.length + 1), 0, D.inst('flag'));
    if (b.opp.trait === 'mono') b.draw.splice(ri(b.draw.length + 1), 0, D.inst('fatigue'));
    D.startDown(b);
  };
  D.pickIntent = function (b) {
    var o = b.opp, toGoal = 100 - b.ballOn, w = { base: 3, box: 2, cover2: 2, press: 2, blitz: 1.5, zone: 2, contain: 1.5 }, k;
    if (o.act >= 2 || o.kind !== 'normal') w.robber = 1;
    var sw = D.STYLES[o.style].w;
    for (k in sw) w[k] = (w[k] || 1) * sw[k];
    if (b.dist <= 2) { w.box *= 3; w.cover2 *= 0.3; w.zone *= 0.5; }
    if (b.dist >= 8 && b.down >= 2) { w.cover2 *= 2; w.zone *= 1.5; w.blitz *= 1.8; w.box *= 0.3; if (b.dist >= 15) w.prevent = 3; }
    if (toGoal <= 5) w.goal = 9;
    var h = b.hist;
    if (h.length >= 2 && h[h.length - 1].intent === h[h.length - 2].intent) delete w[h[h.length - 1].intent];
    // defenses lean against what you keep calling
    var recent = h.slice(-4), runs = recent.filter(function (e) { return e.run; }).length;
    if (recent.length >= 3 && o.act >= 2) {
      if (runs >= 3) { w.box *= 1.8; w.contain = (w.contain || 1) * 1.5; }
      if (runs <= 1) { w.cover2 *= 1.5; w.blitz *= 1.4; }
    }
    return pickW(w);
  };
  D.makeLook = function (callId, pkg) {
    var L = D.INTENTS[callId].look, P = D.PACKAGES[pkg];
    return { pkg: pkg, shell: P.s ? L.shell : 0, corners: L.corners, box: P.box + (L.box || 0), tell: L.tell && rand() < L.tell[1] ? L.tell[0] : null };
  };
  D.startDown = function (b) {
    b.staged = []; b.turn = { motions: 0 };
    var id = D.pickIntent(b), it = D.INTENTS[id], pkg = pick(it.look.pk);
    var lie = !!it.fake && !b.powers.film && rand() < b.opp.disguise;
    b.intent = { id: id, pkg: pkg, lie: lie, look: D.makeLook(lie ? pick(it.fake) : id, pkg) };
    b.revealed = b.firstOfDrive && D.has(b.run, 'scout');
    var bank = Math.min(b.bank || 0, D.has(b.run, 'cond') ? 3 : 1);
    b.energy = 2 + (b.down === 1 ? 1 : 0) + (b.down === 1 && D.has(b.run, 'center') ? 1 : 0) + (b.powers.sideline || 0) + b.bonusEnergy + bank;
    b.banked = bank; b.bonusEnergy = 0; b.bank = 0;
    D.draw(b, 5 + (b.powers.tempo || 0) + (b.down === 1 && D.has(b.run, 'bench') ? 1 : 0));
    b.firstOfDrive = false;
  };
  D.draw = function (b, n) {
    for (var i = 0; i < n; i++) {
      if (b.hand.length >= 10) break;
      if (!b.draw.length) { if (!b.discard.length) break; b.draw = shuffle(b.discard); b.discard = []; }
      b.hand.push(b.draw.pop());
    }
  };
  D.freeYards = function (b, n, msg) {
    n = Math.min(n, 99 - b.ballOn);
    b.ballOn += n; b.dist -= n;
    if (b.dist <= 0) { b.down = 1; b.dist = Math.min(10, 100 - b.ballOn); }
    b.msgs.push(msg);
  };
  function stagedPlay(b) { for (var i = 0; i < b.staged.length; i++) if (D.def(b.staged[i]).type === 'play') return b.staged[i]; return null; }
  D.stagedPlay = stagedPlay;
  function accepts(mod, play) { return (!mod.req || D.REQ[mod.req].indexOf(play.tag) >= 0) && !(mod.slow && play.quick); }
  function clash(a, c) { return (a.excl && a.excl.indexOf(c.id) >= 0) || (c.excl && c.excl.indexOf(a.id) >= 0); }
  // Why a card can't be added to the current call (null if it can).
  D.whyNot = function (b, inst) {
    var c = D.def(inst), sp = stagedPlay(b), i, m;
    if (c.unplayable) return 'Unplayable';
    if (b.energy + (c.type === 'play' && sp ? D.def(sp).cost : 0) < c.cost) return 'Not enough energy';
    if (c.type === 'power') return null;
    var mods = b.staged.filter(function (s) { return D.def(s).type !== 'play'; }).map(D.def);
    if (c.type === 'play') {
      for (i = 0; i < mods.length; i++) if (!accepts(mods[i], c)) return 'Does not fit with ' + mods[i].name;
      return null;
    }
    if (c.type === 'motion' && b.turn.motions >= 2) return 'Only two motions per down';
    for (i = 0; i < mods.length; i++) if (clash(mods[i], c)) return 'Cannot combine with ' + mods[i].name;
    if (sp && !accepts(c, D.def(sp))) return c.slow && D.def(sp).quick && (!c.req || D.REQ[c.req].indexOf(D.def(sp).tag) >= 0) ? 'Not with a Quick pass' : 'Only works with ' + D.REQ_LABEL[c.req];
    if (!sp && c.req) {
      for (i = 0; i < mods.length; i++) {
        m = mods[i];
        if (m.req && !D.REQ[m.req].some(function (t) { return D.REQ[c.req].indexOf(t) >= 0; })) return 'Cannot combine with ' + m.name;
      }
    }
    return null;
  };
  D.canPlay = function (b, inst) { return !D.whyNot(b, inst); };
  D.playCard = function (b, cardUid) {
    var i, inst = null;
    for (i = 0; i < b.hand.length; i++) if (b.hand[i].uid === cardUid) inst = b.hand[i];
    if (!inst || !D.canPlay(b, inst)) return false;
    var c = D.def(inst);
    if (c.type === 'play') { var sp = stagedPlay(b); if (sp) D.unstage(b, sp.uid, true); }
    b.energy -= c.cost;
    b.hand.splice(b.hand.indexOf(inst), 1);
    inst.locked = false;
    if (c.type === 'power') { c.now(b, c); return true; } // powers leave the deck for the rest of the game
    b.staged.push(inst);
    if (c.type === 'motion') b.turn.motions++;
    if (c.reveal) { b.revealed = true; inst.locked = true; }
    if (c.now) { c.now(b, c); inst.locked = true; }
    return true;
  };
  D.unstage = function (b, cardUid, force) {
    for (var i = 0; i < b.staged.length; i++) {
      var inst = b.staged[i];
      if (inst.uid !== cardUid) continue;
      if (inst.locked && !force) return false;
      var c = D.def(inst);
      b.staged.splice(i, 1);
      if (inst.id === 'scramble') return true;
      b.energy += c.cost; if (c.type === 'motion') b.turn.motions--;
      b.hand.push(inst);
      return true;
    }
    return false;
  };
  D.stageScramble = function (b) {
    var sp = stagedPlay(b);
    if (sp) D.unstage(b, sp.uid, true);
    b.staged.push({ uid: -1, id: 'scramble', up: false });
  };

  // Projected result of the staged cards. opts.assume: intent id to assume (used while the real one is hidden).
  D.evalPlay = function (b, opts) {
    var pi = stagedPlay(b);
    if (!pi) return null;
    var c = D.def(pi), it = D.INTENTS[(opts && opts.assume) || b.intent.id], run = b.run, toGoal = 100 - b.ballOn;
    var x = { tag: c.tag, run: c.tag.indexOf('run') === 0, deep: c.tag === 'deep', screen: c.tag === 'screen', short: c.tag === 'short' || c.tag === 'screen',
      intent: Object.assign({ id: (opts && opts.assume) || b.intent.id }, it), flat: 0, mult: 1, pct: c.pct || null, quick: !!c.quick, protect: false,
      motions: b.turn.motions, ground: b.ground, air: b.air, useGround: false, notes: [], ignore: {}, toGoal: toGoal, safe: false };
    x.pass = !x.run;
    b.staged.forEach(function (s) { var d = D.def(s); if (d.mod) d.mod(x, d); });
    if (x.run && b.powers.twoback) { x.flat += b.powers.twoback; x.notes.push('Heavy Package +' + b.powers.twoback); }
    if (x.pass && b.powers.airraid) { x.pct += b.powers.airraid; x.notes.push('Air Raid +' + b.powers.airraid + '%'); }
    if (x.pass && D.has(run, 'qb')) x.pct += 8;
    if (x.run && D.has(run, 'line')) x.flat += 1;
    if (x.deep && D.has(run, 'burner')) x.flat += 5;
    if (x.short && D.has(run, 'slot')) x.flat += 2;
    if (x.run && b.driveRuns === 0 && D.has(run, 'horse')) { x.flat += 4; x.notes.push('Workhorse +4'); }
    if ((x.run || x.screen) && b.air) { x.flat += b.air; x.notes.push('Air stacks +' + b.air); }
    var pk = D.PACKAGES[b.intent.pkg];
    if (x.run && pk.run) { x.flat += pk.run; x.notes.push(pk.name + ' ' + (pk.run > 0 ? '+' : '') + pk.run); }
    if (x.pass && pk.pass) { x.pct += pk.pass; x.notes.push(pk.name + ' ' + (pk.pass > 0 ? '+' : '') + pk.pass + '%'); }
    var st = b.opp.stout + (x.run && b.opp.trait === 'stout' ? 1 : 0);
    if (st) { x.flat -= st; x.notes.push('Tough defense -' + st); }
    var m = it.m, im = x.tag === 'run-opt' ? Math.max(m['run-in'] || 1, m['run-out'] || 1) : (m[x.tag] || 1), ip = (it.p[x.tag] || 0);
    if (x.ignore.cov) { im = Math.max(1, im); ip = Math.max(0, ip); }
    x.mult *= im; if (x.pass) x.pct += ip;
    if (im !== 1) x.notes.push(it.name + ' x' + im);
    if (x.pass && ip) x.notes.push(it.name + ' ' + (ip > 0 ? '+' : '') + ip + '%');
    var sack = false;
    if (it.blitz && x.pass) {
      if (x.quick) { var bm = x.screen ? 2 : 1.5; x.mult *= bm; x.notes.push('Beats the blitz x' + bm); }
      else if (x.protect) { x.mult *= 1.3; x.notes.push('Blitz picked up x1.3'); }
      else sack = true;
    }
    if (b.opp.trait === 'bend' && toGoal <= 20) { x.mult *= 0.75; x.notes.push('Red-Zone Wall x0.75'); }
    var yards = Math.round((c.yds + x.flat) * x.mult);
    if (c.min) yards = Math.max(c.min, yards);
    yards = clamp(yards, x.run ? -2 : 0, toGoal);
    return { card: c, yards: yards, pct: x.pass ? clamp(Math.round(x.pct), 5, 97) : null, sack: sack, hawk: !!it.hawk, safe: x.safe, notes: x.notes, useGround: x.useGround,
      run: x.run, deep: x.deep, tag: x.tag };
  };

  function hurt(b, n) { b.run.morale = Math.max(0, b.run.morale - n); return n; }
  function endDrive(b, res, reason) {
    res.driveOver = reason;
    b.drivesLeft--;
    if (b.score >= b.opp.target) b.over = 'win';
    else if (b.drivesLeft <= 0) b.over = 'loss';
  }
  function cleanup(b) {
    b.bank = b.energy;
    b.staged.forEach(function (s) { if (s.id === 'scramble') return; delete s.locked; (D.def(s).exhaust ? b.exhaust : b.discard).push(s); });
    b.staged = [];
    b.discard = b.discard.concat(b.hand); b.hand = [];
  }
  // Snap the ball. Returns a result object; advances the battle to the next down or drive.
  D.snap = function (b) {
    var ev = D.evalPlay(b);
    if (!ev) return null;
    var res = { ev: ev, intent: b.intent.id, wasHidden: !b.revealed, lied: b.intent.lie, type: 'gain', yards: 0, morale: 0, from: b.ballOn }, c = ev.card;
    if (ev.sack) {
      res.type = 'sack'; res.yards = -7;
      if (!ev.safe && !D.has(b.run, 'iron')) res.morale += hurt(b, 3);
      if (b.opp.trait === 'grind') b.discard.push(D.inst('fatigue'));
    } else if (ev.pct !== null && rand() * 100 >= ev.pct) {
      res.type = 'inc';
      if (ev.hawk && !ev.safe && rand() < 0.5) res.type = 'int';
    } else {
      res.yards = ev.yards;
      if (res.yards >= 4) res.yards = clamp(res.yards + ri(3) - 1, 0, 100 - b.ballOn);
    }
    // penalty flags in hand
    var flags = b.hand.filter(function (h) { return h.id === 'flag'; });
    if (flags.length && res.type !== 'int') { res.penalty = 5 * flags.length; b.hand = b.hand.filter(function (h) { return h.id !== 'flag'; }); }
    // stacks
    if (ev.useGround) b.ground = 0;
    if (ev.run) { b.ground = Math.min(6, b.ground + 1 + (b.powers.establish || 0) + (c.extraGround || 0)); b.driveRuns++; }
    if (ev.deep) b.air = Math.min(6, b.air + 1 + (b.powers.stretchfield || 0));
    b.hist.push({ intent: b.intent.id, run: ev.run, tag: ev.tag });
    cleanup(b);
    if (res.type === 'int') {
      res.morale += hurt(b, 5);
      endDrive(b, res, 'int');
    } else {
      var net = res.yards - (res.penalty || 0);
      b.ballOn += net; res.net = net;
      if (b.ballOn >= 100) { b.ballOn = 100; b.score += 7; res.td = true; endDrive(b, res, 'td'); }
      else if (b.ballOn <= 0) { b.ballOn = 1; res.morale += hurt(b, 4); endDrive(b, res, 'safety'); }
      else if (net >= b.dist) { res.first = true; b.down = 1; b.dist = Math.min(10, 100 - b.ballOn); if (b.powers.momentum) b.bonusEnergy += 1; }
      else { b.down++; b.dist -= net; if (b.down > 4) { res.morale += hurt(b, 2); endDrive(b, res, 'downs'); } }
    }
    res.to = b.ballOn;
    if (!b.over && b.run.morale > 0) { if (res.driveOver) D.startDrive(b); else D.startDown(b); }
    return res;
  };
  D.fgInfo = function (b) {
    var dist = 100 - b.ballOn + 17, k = D.has(b.run, 'kicker'), max = 55 + (k ? 5 : 0);
    var pct = dist <= 35 ? 95 : dist <= 42 ? 85 : dist <= 48 ? 70 : dist <= 55 ? 50 : 35;
    return { dist: dist, ok: dist <= max, pct: Math.min(99, pct + (k ? 15 : 0)) };
  };
  D.kickFG = function (b) {
    var f = D.fgInfo(b), res = { type: 'fg', good: rand() * 100 < f.pct, dist: f.dist, from: b.ballOn, to: b.ballOn };
    if (res.good) b.score += 3;
    cleanup(b); endDrive(b, res, 'fg');
    if (!b.over) D.startDrive(b);
    return res;
  };
  D.punt = function (b) {
    var res = { type: 'punt', from: b.ballOn, to: b.ballOn };
    cleanup(b); endDrive(b, res, 'punt');
    if (!b.over) D.startDrive(b);
    return res;
  };

  // ---------- after the game ----------
  D.finishBattle = function (run, b) {
    var o = b.opp, out = { won: b.over === 'win' && run.morale > 0, coins: 0, loss: 0, heal: 0, star: null };
    if (out.won) {
      run.stats.wins++;
      out.coins = (25 + o.act * 10) * (o.kind === 'boss' ? 3 : o.kind === 'elite' ? 2 : 1) + b.drivesLeft * 10 + (D.has(run, 'booster') ? 15 : 0);
      run.coins += out.coins;
      if (D.has(run, 'chaplain')) out.heal += 4;
      if (o.kind === 'boss') { run.stats.bosses++; out.heal += Math.round(run.maxMorale * 0.3); }
      if (o.kind !== 'normal') out.star = D.randomStar(run);
      if (out.star) run.stars.push(out.star);
      run.morale = Math.min(run.maxMorale, run.morale + out.heal);
    } else {
      run.stats.losses++;
      out.loss = clamp(6 + (o.target - b.score), 6, 22);
      run.morale = Math.max(0, run.morale - out.loss);
      if (o.kind === 'boss') run.over = 'boss';
    }
    if (run.morale <= 0 && !run.over) run.over = 'morale';
    return out;
  };
  D.randomStar = function (run) {
    var c = Object.keys(D.STARS).filter(function (s) { return run.stars.indexOf(s) < 0; });
    return c.length ? pick(c) : null;
  };
  D.randomCards = function (run, n, w) {
    var pool = D.pool(run.tier), out = [];
    w = w || { c: 60, u: 32, r: 8 };
    for (var guard = 0; out.length < n && guard < 200; guard++) {
      var rar = pickW(w), c = pool.filter(function (id) { return D.CARDS[id].rar === rar && out.indexOf(id) < 0; });
      if (c.length) out.push(pick(c));
    }
    return out;
  };
  D.rewardCards = function (run, kind) {
    return D.randomCards(run, D.has(run, 'binder') ? 4 : 3, kind === 'normal' ? null : { c: 30, u: 48, r: 22 });
  };
  D.genShop = function (run) {
    var cards = D.randomCards(run, 5, { c: 45, u: 40, r: 15 }).map(function (id) { return { id: id, price: Math.round(D.PRICE[D.CARDS[id].rar] * (0.9 + rand() * 0.2)), sold: false }; });
    var star = D.randomStar(run);
    return { cards: cards, star: star ? { id: star, price: 150, sold: false } : null };
  };
  D.endRun = function (st) {
    var run = st.run, s = run.stats, before = D.unlockTier(st.meta);
    var xp = s.nodes * 5 + s.wins * 10 + s.bosses * 40 + (run.over === 'won' ? 100 : 0);
    st.meta.xp += xp; st.meta.runs++; if (run.over === 'won') st.meta.wins++;
    st.meta.bestAct = Math.max(st.meta.bestAct, run.over === 'won' ? 5 : run.act);
    var after = D.unlockTier(st.meta), unlocked = [];
    Object.keys(D.CARDS).forEach(function (id) { var l = D.CARDS[id].lock || 0; if (l > before && l <= after) unlocked.push(id); });
    st.run = null;
    return { xp: xp, unlocked: unlocked, next: D.UNLOCK_XP[after] };
  };
})(window.AD = window.AD || {});
