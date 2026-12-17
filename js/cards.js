/* AUDIBLE (deckbuilder) — card, intent, star and opponent data. */
(function (D) {
  'use strict';
  D.CARDS = {};
  function C(id, name, type, cost, rar, o) { o = o || {}; o.id = id; o.name = name; o.type = type; o.cost = cost; o.rar = rar; D.CARDS[id] = o; }
  // ctx (x) fields available to mod(): run, pass, deep, short, screen, tag, intent, flat, mult, pct, quick, protect,
  // motions, ground, air, useGround, notes, ignore{}, toGoal, min, safe

  // ---------- PLAYS (one per down; staging a play lets you snap) ----------
  C('dive', 'Dive', 'play', 1, 's', { tag: 'run-in', yds: 5, text: 'Inside run. Gain {yds}.', up: { yds: 7 } });
  C('sweep', 'Sweep', 'play', 1, 's', { tag: 'run-out', yds: 6, text: 'Outside run. Gain {yds}.', up: { yds: 8 } });
  C('slant', 'Quick Slant', 'play', 1, 's', { tag: 'short', yds: 8, pct: 85, quick: true, text: 'Quick short pass. {pct}% for {yds}.', up: { yds: 10 } });
  C('go', 'Go Route', 'play', 2, 's', { tag: 'deep', yds: 24, pct: 45, text: 'Deep pass. {pct}% for {yds}.', up: { pct: 55 } });
  C('power', 'Power O', 'play', 2, 'c', { tag: 'run-in', yds: 11, text: 'Inside run. Gain {yds}.', up: { yds: 14 } });
  C('counter', 'Counter', 'play', 1, 'c', { tag: 'run-in', yds: 4, v: 6, text: 'Inside run. Gain {yds}. +{v} if the defense is blitzing or you used a Motion.',
    mod: function (x, c) { if (x.intent.blitz || x.motions > 0) { x.flat += c.v; x.notes.push('Counter +' + c.v); } }, up: { v: 9 } });
  C('toss', 'Toss', 'play', 1, 'c', { tag: 'run-out', yds: 4, v: 3, text: 'Outside run. Gain {yds}, +{v} per Motion this down.',
    mod: function (x, c) { if (x.motions) { x.flat += c.v * x.motions; x.notes.push('Toss +' + c.v * x.motions); } }, up: { v: 5 } });
  C('draw', 'Draw Play', 'play', 1, 'c', { tag: 'run-in', yds: 4, v: 2, text: 'Inside run. Gain {yds}, +{v} more per Air stack.',
    mod: function (x, c) { if (x.air) { x.flat += c.v * x.air; x.notes.push('Draw +' + c.v * x.air); } }, up: { v: 3 } });
  C('stretch', 'Stretch', 'play', 1, 'c', { tag: 'run-out', yds: 5, text: 'Outside run. Gain {yds}. Builds 1 extra Ground.', extraGround: 1, up: { yds: 7 }, lock: 1 });
  C('sneak', 'QB Sneak', 'play', 0, 'c', { tag: 'run-in', yds: 2, min: 2, text: 'Inside run. Always gains at least {yds}.', up: { yds: 3, min: 3 } });
  C('option', 'Read Option', 'play', 2, 'u', { tag: 'run-opt', yds: 9, text: 'Run. Gain {yds}. Counts as inside or outside, whichever is better.', up: { yds: 12 }, lock: 3 });
  C('screen', 'Screen Pass', 'play', 1, 'c', { tag: 'screen', yds: 7, pct: 90, quick: true, text: 'Quick screen. {pct}% for {yds}. Doubled against a blitz.', up: { yds: 9 } });
  C('bubble', 'Bubble Screen', 'play', 1, 'u', { tag: 'screen', yds: 5, pct: 95, quick: true, v: 3, text: 'Quick screen. {pct}% for {yds}, +{v} per Motion this down.',
    mod: function (x, c) { if (x.motions) { x.flat += c.v * x.motions; x.notes.push('Bubble +' + c.v * x.motions); } }, up: { v: 5 }, lock: 1 });
  C('checkdown', 'Checkdown', 'play', 0, 'c', { tag: 'short', yds: 4, pct: 95, quick: true, text: 'Quick short pass. {pct}% for {yds}.', up: { yds: 6 } });
  C('curl', 'Curl', 'play', 1, 'c', { tag: 'short', yds: 9, pct: 80, text: 'Short pass. {pct}% for {yds}.', up: { yds: 12 } });
  C('mesh', 'Mesh', 'play', 1, 'c', { tag: 'short', yds: 7, pct: 85, text: 'Short pass. {pct}% for {yds}. Against man coverage: no penalties and x1.5.',
    mod: function (x) { if (x.intent.man) { x.ignore.cov = true; x.mult *= 1.5; x.notes.push('Mesh beats man x1.5'); } }, up: { yds: 9 } });
  C('seam', 'Seam', 'play', 2, 'u', { tag: 'deep', yds: 16, pct: 65, text: 'Deep pass. {pct}% for {yds}. Ignores Two-Deep Shell.',
    mod: function (x) { if (x.intent.id === 'cover2') { x.ignore.cov = true; x.notes.push('Seam splits the safeties'); } }, up: { yds: 20 } });
  C('post', 'Deep Post', 'play', 2, 'u', { tag: 'deep', yds: 20, pct: 55, text: 'Deep pass. {pct}% for {yds}.', up: { yds: 25 } });
  C('fade', 'Fade', 'play', 1, 'u', { tag: 'deep', yds: 14, pct: 45, v: 30, text: 'Deep pass. {pct}% for {yds}. +{v}% inside the 20.',
    mod: function (x, c) { if (x.toGoal <= 20) { x.pct += c.v; x.notes.push('Red-zone fade +' + c.v + '%'); } }, up: { pct: 55 }, lock: 2 });
  C('paboot', 'PA Bootleg', 'play', 2, 'u', { tag: 'short', yds: 9, pct: 80, v: 3, text: 'Short pass. {pct}% for {yds}. Spends all Ground: +{v} each.',
    mod: function (x, c) { if (x.ground) { x.flat += c.v * x.ground; x.useGround = true; x.notes.push('Play-action +' + c.v * x.ground); } }, up: { v: 4 } });
  C('pashot', 'PA Shot', 'play', 2, 'r', { tag: 'deep', yds: 20, pct: 50, v: 5, text: 'Deep pass. {pct}% for {yds}. Spends all Ground: +{v} each.',
    mod: function (x, c) { if (x.ground) { x.flat += c.v * x.ground; x.useGround = true; x.notes.push('Play-action +' + c.v * x.ground); } }, up: { v: 7 } });
  C('flea', 'Flea Flicker', 'play', 2, 'r', { tag: 'deep', yds: 30, pct: 35, v: 10, exhaust: true, text: 'Deep pass. {pct}% for {yds}. Spends all Ground: +{v}% each. Exhaust.',
    mod: function (x, c) { if (x.ground) { x.pct += c.v * x.ground; x.useGround = true; x.notes.push('Flea flicker +' + c.v * x.ground + '%'); } }, up: { pct: 45 }, lock: 3 });
  C('bomb', 'Hail Mary', 'play', 3, 'r', { tag: 'deep', yds: 45, pct: 30, exhaust: true, text: 'Deep pass. {pct}% for {yds}. Exhaust.', up: { cost: 2 }, lock: 4 });

  // ---------- MOTIONS ----------
  C('jet', 'Jet Motion', 'motion', 0, 's', { v: 2, reveal: true, text: 'Reveal the call. This play gains +{v}.',
    mod: function (x, c) { x.flat += c.v; x.notes.push('Jet +' + c.v); }, up: { v: 4 } });
  C('shift', 'Shift', 'motion', 1, 'c', { v: 2, reveal: true, text: 'Reveal the call. Draw {v} cards.', now: function (b, c) { D.draw(b, c.v); }, up: { v: 3 } });
  C('orbit', 'Orbit Motion', 'motion', 1, 'c', { req: 'outside', v: 5, reveal: true, text: 'Reveal the call. Outside runs and screens gain +{v}.',
    mod: function (x, c) { if (x.tag === 'run-out' || x.tag === 'run-opt' || x.screen) { x.flat += c.v; x.notes.push('Orbit +' + c.v); } }, up: { v: 8 } });
  C('trade', 'TE Trade', 'motion', 0, 'c', { req: 'run-in', v: 3, text: 'Inside runs gain +{v}.',
    mod: function (x, c) { if (x.tag === 'run-in' || x.tag === 'run-opt') { x.flat += c.v; x.notes.push('TE Trade +' + c.v); } }, up: { v: 5 } });
  C('hardcount', 'Hard Count', 'motion', 1, 'u', { reveal: true, text: 'Reveal the call. If they are blitzing, they jump: gain 5 free yards and the blitz is called off. Otherwise draw 1.',
    now: function (b) { if (D.INTENTS[b.intent.id].blitz) { b.intent.id = 'base'; D.freeYards(b, 5, 'Offside! 5 free yards.'); } else D.draw(b, 1); }, up: { cost: 0 } });
  C('bunch', 'Bunch', 'motion', 1, 'u', { req: 'shortish', v: 4, text: 'Short passes gain +{v} and ignore Press Man.',
    mod: function (x, c) { if (x.short) { x.flat += c.v; if (x.intent.id === 'press') x.ignore.cov = true; x.notes.push('Bunch +' + c.v); } }, up: { v: 6 }, lock: 1 });
  C('empty', 'Empty Set', 'motion', 1, 'u', { req: 'pass', v: 10, reveal: true, text: 'Reveal the call. Passes gain +{v}% to complete. Draw 1.',
    now: function (b) { D.draw(b, 1); }, mod: function (x, c) { if (x.pass) { x.pct += c.v; x.notes.push('Empty +' + c.v + '%'); } }, up: { v: 15 }, lock: 2 });

  // ---------- BOOSTS ----------
  C('lead', 'Lead Block', 'boost', 1, 's', { req: 'run', v: 5, text: 'Your run gains +{v}.', mod: function (x, c) { if (x.run) { x.flat += c.v; x.notes.push('Lead Block +' + c.v); } }, up: { v: 8 } });
  C('pa', 'Play Action', 'boost', 1, 's', { req: 'dropback', slow: true, excl: ['hot'], v: 4, w: 3, text: 'Your pass gains +{v}. Spends all Ground: +{w} each.',
    mod: function (x, c) { if (x.pass) { x.flat += c.v + c.w * x.ground; if (x.ground) x.useGround = true; x.notes.push('Play Action +' + (c.v + c.w * x.ground)); } }, up: { v: 6 } });
  C('pull', 'Pulling Guard', 'boost', 1, 'c', { req: 'run', v: 3, text: 'Your run gains +{v}. Outside runs gain +{v} more.',
    mod: function (x, c) { if (x.run) { var n = c.v * (x.tag === 'run-in' ? 1 : 2); x.flat += n; x.notes.push('Pulling Guard +' + n); } }, up: { v: 4 } });
  C('dbl', 'Double Move', 'boost', 1, 'c', { req: 'deep', excl: ['hot'], v: 20, text: 'Your deep pass gains +{v}% to complete, and +8 yards against man coverage.',
    mod: function (x, c) { if (x.deep) { x.pct += c.v; if (x.intent.man) x.flat += 8; x.notes.push('Double Move +' + c.v + '%' + (x.intent.man ? ', +8 vs man' : '')); } }, up: { v: 30 } });
  C('maxp', 'Max Protect', 'boost', 1, 'c', { req: 'dropback', slow: true, excl: ['hot'], text: 'Your pass cannot be sacked by a blitz. Deep passes gain +10% to complete.',
    mod: function (x) { if (x.pass) { x.protect = true; if (x.deep) x.pct += 10; x.notes.push('Max Protect'); } }, up: { cost: 0 } });
  C('hot', 'Hot Route', 'boost', 0, 'c', { req: 'dropback', slow: true, excl: ['pa', 'maxp', 'dbl', 'pump'], v: 0, text: 'Your pass becomes Quick: it beats the blitz.', upText: 'Your pass becomes Quick: it beats the blitz. +{v} yards.',
    mod: function (x, c) { if (x.pass) { x.quick = true; x.flat += c.v; x.notes.push('Hot Route'); } }, up: { v: 3 } });
  C('pump', 'Pump Fake', 'boost', 1, 'u', { req: 'deep', excl: ['hot'], v: 8, text: 'Your deep pass gains +{v} yards.', mod: function (x, c) { if (x.deep) { x.flat += c.v; x.notes.push('Pump Fake +' + c.v); } }, up: { v: 12 } });
  C('stiff', 'Stiff Arm', 'boost', 2, 'u', { req: 'carrier', text: 'Your play gains x1.5 yards.', mod: function (x) { x.mult *= 1.5; x.notes.push('Stiff Arm x1.5'); }, up: { cost: 1 }, lock: 4 });
  C('audible', 'Audible', 'boost', 0, 'c', { v: 0, text: 'Discard your hand. Draw that many cards.', upText: 'Discard your hand. Draw that many cards plus 1.',
    now: function (b, c) { var n = b.hand.length; b.discard = b.discard.concat(b.hand); b.hand = []; D.draw(b, n + c.v); }, up: { v: 1 } });
  C('timeout', 'Timeout', 'boost', 1, 'c', { v: 3, text: 'Draw {v} cards.', now: function (b, c) { D.draw(b, c.v); }, up: { cost: 0 } });
  C('hurry', 'Hurry Up', 'boost', 0, 'u', { v: 1, exhaust: true, text: 'Gain {v} energy. Exhaust.', now: function (b, c) { b.energy += c.v; }, up: { v: 2 } });
  C('checkwm', 'Check With Me', 'boost', 1, 'c', { v: 2, text: 'Gain {v} extra energy next down.', now: function (b, c) { b.bonusEnergy += c.v; }, up: { v: 3 } });
  C('protectball', 'Ball Security', 'boost', 1, 'u', { text: 'This down: no morale loss, and an interception is just an incompletion.',
    mod: function (x) { x.safe = true; x.notes.push('Ball Security'); }, up: { cost: 0 }, lock: 3 });

  // ---------- POWERS (last the whole game) ----------
  C('film', 'Film Study', 'power', 1, 'u', { text: 'This game: the defense\'s look is always honest. Reveal their call now.', now: function (b) { b.powers.film = 1; b.revealed = true; }, up: { cost: 0 } });
  C('establish', 'Establish the Run', 'power', 1, 'u', { text: 'This game: every run builds 1 extra Ground.', now: function (b) { b.powers.establish = (b.powers.establish || 0) + 1; }, up: { cost: 0 } });
  C('tempo', 'No Huddle', 'power', 2, 'r', { text: 'This game: draw 1 extra card each down.', now: function (b) { b.powers.tempo = (b.powers.tempo || 0) + 1; }, up: { cost: 1 } });
  C('stretchfield', 'Stretch the Field', 'power', 1, 'u', { text: 'This game: every deep pass builds 1 extra Air.', now: function (b) { b.powers.stretchfield = (b.powers.stretchfield || 0) + 1; }, up: { cost: 0 }, lock: 4 });
  C('twoback', 'Heavy Package', 'power', 2, 'r', { v: 2, text: 'This game: all runs gain +{v}.', now: function (b, c) { b.powers.twoback = (b.powers.twoback || 0) + c.v; }, up: { v: 3 }, lock: 5 });
  C('airraid', 'Air Raid', 'power', 2, 'r', { v: 8, text: 'This game: all passes gain +{v}% to complete.', now: function (b, c) { b.powers.airraid = (b.powers.airraid || 0) + c.v; }, up: { v: 12 }, lock: 5 });
  C('sideline', 'Sideline Adjustments', 'power', 2, 'r', { text: 'This game: +1 energy every down.', now: function (b) { b.powers.sideline = (b.powers.sideline || 0) + 1; }, up: { cost: 1 } });
  C('momentum', 'Momentum', 'power', 1, 'r', { text: 'This game: after each first down, gain 1 extra energy on the next down.', now: function (b) { b.powers.momentum = 1; }, up: { cost: 0 }, lock: 5 });

  // ---------- STATUS ----------
  C('flag', 'Penalty Flag', 'status', 0, 'x', { unplayable: true, text: 'Unplayable. If this is in your hand at the snap: lose 5 yards, then it is removed.' });
  C('fatigue', 'Fatigue', 'status', 0, 'x', { unplayable: true, text: 'Unplayable. Clogs your hand.' });
  C('scramble', 'Scramble', 'play', 0, 'x', { tag: 'run-out', yds: 2, text: 'Always available. Outside run. Gain {yds}.' });

  D.STARTER = ['dive', 'dive', 'dive', 'sweep', 'slant', 'slant', 'go', 'lead', 'jet', 'pa'];
  D.UNLOCK_XP = [150, 400, 750, 1200, 1800];
  D.TYPE_LABEL = { play: 'Play', motion: 'Motion', boost: 'Boost', power: 'Power', status: 'Status' };
  D.TAG_LABEL = { 'run-in': 'Inside run', 'run-out': 'Outside run', 'run-opt': 'Option run', short: 'Short pass', deep: 'Deep pass', screen: 'Screen' };
  D.PRICE = { s: 40, c: 50, u: 80, r: 130 };

  // ---------- DEFENSIVE INTENTS ----------
  // m: yard multipliers by play tag; p: completion % change by pass tag
  D.INTENTS = {
    base:    { look: { pk: ['Base'], shell: 1, corners: 'off' }, fake: ['box'], name: 'Base Defense', icon: '=', m: {}, p: {}, desc: 'No strengths, no weaknesses.' },
    box:     { look: { pk: ['Base'], shell: 1, corners: 'off', box: 1, tell: ['A safety has walked down into the box', 1] }, fake: ['base'], name: 'Stacked Box', icon: '#', m: { 'run-in': 0.5, 'run-out': 0.7, deep: 1.25, short: 1.1 }, p: {}, desc: 'Inside runs x0.5, outside runs x0.7. Deep passes x1.25.' },
    cover2:  { look: { pk: ['Nickel', 'Dime'], shell: 2, corners: 'off' }, fake: ['press', 'base'], name: 'Two-Deep Shell', icon: 'V', m: { deep: 0.5, 'run-in': 1.3 }, p: { deep: -15 }, desc: 'Deep passes x0.5 and -15%. Inside runs x1.3.' },
    press:   { look: { pk: ['Nickel', 'Base'], shell: 1, corners: 'press' }, fake: ['cover2', 'zone'], name: 'Press Man', icon: 'M', man: true, m: { short: 0.8, screen: 0.8, deep: 1.15, 'run-out': 1.2 }, p: { short: -20, screen: -10 }, desc: 'Man coverage. Short passes x0.8 and -20%. Deep x1.15, outside runs x1.2.' },
    blitz:   { look: { pk: ['Nickel', 'Base'], shell: 1, corners: 'press', tell: ['Linebackers are creeping toward the line', 0.5] }, fake: ['cover2', 'base', 'zone'], name: 'Blitz', icon: '!', blitz: true, man: true, m: { 'run-in': 0.8, 'run-out': 1.2 }, p: {}, desc: 'Passes are SACKED unless Quick or protected. Quick passes x1.5, screens x2, protected passes x1.3.' },
    zone:    { look: { pk: ['Nickel', 'Dime'], shell: 2, corners: 'off', tell: ['Corners are giving a big cushion', 0.5] }, fake: ['press'], name: 'Soft Zone', icon: 'O', m: { short: 1.25, screen: 1.1, deep: 0.7, 'run-in': 1.1, 'run-out': 1.1 }, p: { short: 5 }, desc: 'Short passes x1.25. Deep passes x0.7. Runs x1.1.' },
    contain: { look: { pk: ['Base', 'Nickel'], shell: 1, corners: 'off', tell: ['Defensive ends are lined up wide', 0.5] }, fake: ['cover2'], name: 'Edge Contain', icon: '<>', m: { 'run-out': 0.4, screen: 0.5, 'run-in': 1.25 }, p: {}, desc: 'Outside runs x0.4, screens x0.5. Inside runs x1.25.' },
    robber:  { look: { pk: ['Nickel', 'Dime'], shell: 2, corners: 'off', tell: ['One safety is creeping down late', 0.4] }, fake: ['press', 'base'], name: 'Ball Hawk', icon: 'X', hawk: true, m: {}, p: { short: -10, deep: -10, screen: -5 }, desc: 'Passes -10%. An incompletion has a 50% chance to be INTERCEPTED.' },
    prevent: { look: { pk: ['Dime'], shell: 2, corners: 'off', tell: ['Safeties are very deep', 1] }, name: 'Prevent', icon: '^', m: { deep: 0.3, short: 1.3, screen: 1.3, 'run-in': 1.3, 'run-out': 1.3 }, p: {}, desc: 'Deep passes x0.3. Everything else x1.3.' },
    goal:    { look: { pk: ['Goal'], shell: 0, corners: 'press' }, name: 'Goal Line', icon: '|||', m: { 'run-in': 0.5, 'run-out': 0.7 }, p: { short: -10 }, desc: 'Inside runs x0.5, outside runs x0.7. Short passes -10%.' },
  };

  // Personnel packages are always visible and have their own small effect.
  D.PACKAGES = {
    Base:   { name: 'Base', front: '4-3', dl: 4, lb: 3, cb: 2, s: 2, box: 7, run: -1, pass: 5, desc: 'Big bodies: runs -1 yard, passes +5%.' },
    Nickel: { name: 'Nickel', front: '4-2-5', dl: 4, lb: 2, cb: 3, s: 2, box: 6, run: 0, pass: 0, desc: 'Balanced: no bonus either way.' },
    Dime:   { name: 'Dime', front: '4-1-6', dl: 4, lb: 1, cb: 4, s: 2, box: 5, run: 3, pass: -10, desc: 'Six defensive backs: runs +3 yards, passes -10%.' },
    Goal:   { name: 'Goal Line', front: '6-3-2', dl: 6, lb: 3, cb: 2, s: 0, box: 9, run: -2, pass: 10, desc: 'Wall up front: runs -2 yards, passes +10%.' },
  };
  D.SHELL = ['No deep safety', 'Single-high safety', 'Two-high safeties'];
  // Which plays a modifier card can be combined with
  D.REQ = {
    run: ['run-in', 'run-out', 'run-opt'], pass: ['short', 'deep', 'screen'], 'run-in': ['run-in', 'run-opt'], 'run-out': ['run-out', 'run-opt'],
    deep: ['deep'], short: ['short'], shortish: ['short', 'screen'], outside: ['run-out', 'run-opt', 'screen'], carrier: ['run-in', 'run-out', 'run-opt', 'screen'], dropback: ['short', 'deep'],
  };
  D.REQ_LABEL = { run: 'runs', pass: 'passes', 'run-in': 'inside runs', 'run-out': 'outside runs', deep: 'deep passes', short: 'short passes', shortish: 'short passes and screens',
    outside: 'outside runs and screens', carrier: 'runs and screens', dropback: 'short and deep passes' };

  // ---------- STARS (relics) ----------
  D.STARS = {
    qb:      { name: 'Franchise QB', text: 'All passes +8% to complete.' },
    line:    { name: 'Road Graders', text: 'All runs gain +1.' },
    burner:  { name: 'Burner WR', text: 'Deep passes gain +5.' },
    slot:    { name: 'Slot Machine', text: 'Short passes and screens gain +2.' },
    horse:   { name: 'Workhorse RB', text: 'Your first run each drive gains +4.' },
    center:  { name: 'Veteran Center', text: '+1 extra energy on every 1st down.' },
    cond:    { name: 'Conditioning Coach', text: 'Carry over up to 3 unspent energy instead of 1.' },
    bench:   { name: 'Deep Bench', text: 'Draw 1 extra card on every 1st down.' },
    scout:   { name: 'Advance Scout', text: 'On the first down of every drive, their call is revealed.' },
    kicker:  { name: 'Ice-Cold Kicker', text: 'Field goals +15% and good from 5 yards farther.' },
    iron:    { name: 'Iron Man', text: 'Sacks cost no morale.' },
    chaplain:{ name: 'Team Chaplain', text: 'Heal 4 morale after every win.' },
    booster: { name: 'Booster Club', text: '+15 coins after every win.' },
    binder:  { name: 'Thick Playbook', text: 'Card rewards offer 4 choices.' },
  };

  // ---------- OPPONENTS ----------
  D.LEAGUES = ['High School', 'College', 'Pro', 'Legend'];
  D.NAMES = [
    ['Riverside Rams', 'Lakeview Lumberjacks', 'Westfield Wolves', 'Eastside Eagles', 'Pine Hill Panthers', 'Central Cougars', 'Northgate Knights', 'Harbor Hawks'],
    ['State Tech Engineers', 'Coastal Pelicans', 'Mountain State Miners', 'Prairie A&M Bison', 'Delta Gators', 'Canyon State Coyotes', 'Tidewater Admirals', 'Great Lakes Lakers'],
    ['Capital Sentinels', 'Bay City Bombers', 'Northern Frost', 'Desert Vipers', 'Steel City Forge', 'Gulf Coast Storm', 'Emerald Ravens', 'Motor City Pistons'],
    ['The Monolith'],
  ];
  D.BOSSES = ['Valley Regional Champs', 'National Powerhouse U', 'Iron Dynasty', 'The Monolith'];
  D.STYLES = {
    balanced: { label: 'Balanced', w: {} },
    run:      { label: 'Run stoppers', w: { box: 2.5, contain: 2 } },
    pass:     { label: 'Ball-hawking secondary', w: { cover2: 2, press: 2, robber: 2.5 } },
    blitz:    { label: 'Blitz-happy', w: { blitz: 3.2, press: 1.5 } },
    zone:     { label: 'Bend-don\'t-break zone', w: { zone: 2.5, cover2: 2 } },
  };
  D.TRAITS = {
    crowd:   { name: 'Hostile Crowd', text: 'A Penalty Flag is shuffled into your deck at the start of every drive.' },
    grind:   { name: 'Grinders', text: 'Every sack adds a Fatigue to your discard pile.' },
    bend:    { name: 'Red-Zone Wall', text: 'Inside their 20, all your yards are x0.75.' },
    stout:   { name: 'Stout Front', text: 'All your runs lose 1 extra yard.' },
    disguise:{ name: 'Masters of Disguise', text: 'Their look is a lie twice as often.' },
    mono:    { name: 'Unreadable', text: 'Their look is a lie most of the time. A Fatigue is added at the start of every drive.' },
  };
  // [drives, target, start, stout, disguise]
  D.OPP_TABLE = {
    1: { normal: [2, 10, 30, 0, 0], elite: [3, 17, 30, 1, 0.15], boss: [3, 17, 30, 1, 0.2] },
    2: { normal: [3, 17, 30, 2, 0.2], elite: [3, 21, 30, 2, 0.3], boss: [4, 28, 28, 3, 0.35] },
    3: { normal: [3, 21, 28, 3, 0.35], elite: [3, 21, 25, 4, 0.45], boss: [4, 28, 25, 5, 0.5] },
    4: { boss: [4, 28, 20, 5, 0.6] },
  };
})(window.AD = window.AD || {});
