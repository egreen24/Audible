/* AUDIBLE (deckbuilder) — card, defensive call, star and opponent data. */
(function (D) {
  'use strict';
  D.CARDS = {};
  function C(id, name, type, cost, rar, o) { o = o || {}; o.id = id; o.name = name; o.type = type; o.cost = cost; o.rar = rar; D.CARDS[id] = o; }
  // ctx (x) fields available to mod(): run, pass, deep, short, screen, tag, intent, flat, mult, pct, quick, protect,
  // motions, ground, air, useGround, notes, ignore{}, toGoal, safe
  // req: which plays a modifier fits (see D.REQ). slow: not with Quick passes. excl: cards it can't share a call with.
  // hold: stays in your hand until you play it.

  // ---------- PLAYS (exactly one per down) ----------
  C('dive', 'Dive', 'play', 1, 's', { tag: 'run-in', yds: 3, text: 'Inside run. Gain {yds}.', up: { yds: 5 } });
  C('sweep', 'Sweep', 'play', 1, 's', { tag: 'run-out', yds: 4, text: 'Outside run. Gain {yds}.', up: { yds: 6 } });
  C('slant', 'Quick Slant', 'play', 1, 's', { tag: 'short', yds: 5, pct: 80, quick: true, text: 'Quick short pass. {pct}% for {yds}.', up: { yds: 7 } });
  C('go', 'Go Route', 'play', 2, 's', { tag: 'deep', yds: 14, pct: 35, text: 'Deep pass. {pct}% for {yds}.', up: { pct: 45 } });
  C('power', 'Power O', 'play', 2, 'c', { tag: 'run-in', yds: 6, text: 'Inside run. Gain {yds}.', up: { yds: 8 } });
  C('counter', 'Counter', 'play', 1, 'c', { tag: 'run-in', yds: 2, v: 4, text: 'Inside run. Gain {yds}. +{v} if the defense is blitzing or you used a Motion.',
    mod: function (x, c) { if (x.intent.blitz || x.motions > 0) { x.flat += c.v; x.notes.push('Counter +' + c.v); } }, up: { v: 6 } });
  C('toss', 'Toss', 'play', 1, 'c', { tag: 'run-out', yds: 2, v: 3, text: 'Outside run. Gain {yds}, +{v} per Motion this down.',
    mod: function (x, c) { if (x.motions) { x.flat += c.v * x.motions; x.notes.push('Toss +' + c.v * x.motions); } }, up: { v: 4 } });
  C('draw', 'Draw Play', 'play', 1, 'c', { tag: 'run-in', yds: 2, v: 2, text: 'Inside run. Gain {yds}, +{v} more per Air stack.',
    mod: function (x, c) { if (x.air) { x.flat += c.v * x.air; x.notes.push('Draw +' + c.v * x.air); } }, up: { v: 3 } });
  C('wear', 'Wear Them Down', 'play', 1, 'c', { tag: 'run-in', yds: 2, v: 1, text: 'Inside run. Gain {yds}, +{v} per Ground stack (not spent).',
    mod: function (x, c) { if (x.ground) { x.flat += c.v * x.ground; x.notes.push('Worn down +' + c.v * x.ground); } }, up: { yds: 3 } });
  C('stretch', 'Stretch', 'play', 1, 'c', { tag: 'run-out', yds: 3, text: 'Outside run. Gain {yds}. Builds 1 extra Ground.', extraGround: 1, up: { yds: 4 }, lock: 1 });
  C('sneak', 'QB Sneak', 'play', 0, 'c', { tag: 'run-in', yds: 1, min: 1, hold: true, text: 'Inside run. Always gains at least {yds}. Hold.', up: { yds: 2, min: 2 } });
  C('rpo', 'RPO', 'play', 1, 'u', { tag: 'run-in', yds: 3, text: 'Inside run. Gain {yds}. Ignores the run penalty of their call.',
    mod: function (x) { x.ignore.cov = true; }, up: { yds: 5 } });
  C('option', 'Read Option', 'play', 2, 'u', { tag: 'run-opt', yds: 5, text: 'Run. Gain {yds}. Counts as inside or outside, whichever is better.', up: { yds: 7 }, lock: 3 });
  C('reverse', 'Reverse', 'play', 2, 'u', { tag: 'run-out', yds: 4, text: 'Outside run. Gain {yds}. x2 if you used two Motions this down.',
    mod: function (x) { if (x.motions >= 2) { x.mult *= 2; x.notes.push('Reverse x2'); } }, up: { yds: 6 }, lock: 2 });
  C('screen', 'Screen Pass', 'play', 1, 'c', { tag: 'screen', yds: 4, pct: 90, quick: true, text: 'Quick screen. {pct}% for {yds}. Big against a blitz.', up: { yds: 6 } });
  C('bubble', 'Bubble Screen', 'play', 1, 'u', { tag: 'screen', yds: 3, pct: 95, quick: true, v: 2, text: 'Quick screen. {pct}% for {yds}, +{v} per Motion this down.',
    mod: function (x, c) { if (x.motions) { x.flat += c.v * x.motions; x.notes.push('Bubble +' + c.v * x.motions); } }, up: { v: 3 }, lock: 1 });
  C('checkdown', 'Checkdown', 'play', 0, 'c', { tag: 'short', yds: 2, pct: 95, quick: true, text: 'Quick short pass. {pct}% for {yds}.', up: { yds: 3 } });
  C('curl', 'Curl', 'play', 1, 'c', { tag: 'short', yds: 6, pct: 75, text: 'Short pass. {pct}% for {yds}.', up: { yds: 8 } });
  C('mesh', 'Mesh', 'play', 1, 'c', { tag: 'short', yds: 4, pct: 85, text: 'Short pass. {pct}% for {yds}. Against man coverage: no penalties and x1.5.',
    mod: function (x) { if (x.intent.man) { x.ignore.cov = true; x.mult *= 1.5; x.notes.push('Mesh beats man x1.5'); } }, up: { yds: 6 } });
  C('seam', 'Seam', 'play', 2, 'u', { tag: 'deep', yds: 11, pct: 55, text: 'Deep pass. {pct}% for {yds}. Ignores two-high coverage penalties.',
    mod: function (x) { if (x.intent.id === 'cover2' || x.intent.id === 'cap') { x.ignore.cov = true; x.notes.push('Seam splits the safeties'); } }, up: { yds: 14 } });
  C('post', 'Deep Post', 'play', 2, 'u', { tag: 'deep', yds: 14, pct: 50, text: 'Deep pass. {pct}% for {yds}.', up: { yds: 17 } });
  C('shot', 'Shot Play', 'play', 2, 'u', { tag: 'deep', yds: 13, pct: 40, v: 10, text: 'Deep pass. {pct}% for {yds}. +{v}% per Air stack.',
    mod: function (x, c) { if (x.air) { x.pct += c.v * x.air; x.notes.push('Shot Play +' + c.v * x.air + '%'); } }, up: { v: 15 } });
  C('fade', 'Fade', 'play', 1, 'u', { tag: 'deep', yds: 9, pct: 40, v: 30, hold: true, text: 'Deep pass. {pct}% for {yds}. +{v}% inside the 20. Hold.',
    mod: function (x, c) { if (x.toGoal <= 20) { x.pct += c.v; x.notes.push('Red-zone fade +' + c.v + '%'); } }, up: { pct: 50 }, lock: 2 });
  C('paboot', 'PA Bootleg', 'play', 2, 'u', { tag: 'short', yds: 5, pct: 80, v: 2, text: 'Short pass. {pct}% for {yds}. Spends all Ground: +{v} each.',
    mod: function (x, c) { if (x.ground) { x.flat += c.v * x.ground; x.useGround = true; x.notes.push('Play-action +' + c.v * x.ground); } }, up: { v: 3 } });
  C('pashot', 'PA Shot', 'play', 2, 'r', { tag: 'deep', yds: 13, pct: 45, v: 4, text: 'Deep pass. {pct}% for {yds}. Spends all Ground: +{v} each.',
    mod: function (x, c) { if (x.ground) { x.flat += c.v * x.ground; x.useGround = true; x.notes.push('Play-action +' + c.v * x.ground); } }, up: { v: 5 } });
  C('flea', 'Flea Flicker', 'play', 2, 'r', { tag: 'deep', yds: 20, pct: 30, v: 10, exhaust: true, text: 'Deep pass. {pct}% for {yds}. Spends all Ground: +{v}% each. Exhaust.',
    mod: function (x, c) { if (x.ground) { x.pct += c.v * x.ground; x.useGround = true; x.notes.push('Flea flicker +' + c.v * x.ground + '%'); } }, up: { pct: 40 }, lock: 3 });
  C('bomb', 'Hail Mary', 'play', 3, 'r', { tag: 'deep', yds: 32, pct: 25, exhaust: true, hold: true, text: 'Deep pass. {pct}% for {yds}. Hold. Exhaust.', up: { cost: 2 }, lock: 4 });

  // ---------- MOTIONS (at most two per down) ----------
  C('jet', 'Jet Motion', 'motion', 0, 's', { v: 1, reveal: true, text: 'Reveal their call. This play gains +{v}.',
    mod: function (x, c) { x.flat += c.v; x.notes.push('Jet +' + c.v); }, up: { v: 2 } });
  C('shift', 'Shift', 'motion', 1, 'c', { v: 2, reveal: true, text: 'Reveal their call. Draw {v} cards.', now: function (b, c) { D.draw(b, c.v); }, up: { v: 3 } });
  C('orbit', 'Orbit Motion', 'motion', 1, 'c', { req: 'outside', v: 3, reveal: true, text: 'Reveal their call. Outside runs and screens gain +{v}.',
    mod: function (x, c) { if (x.tag === 'run-out' || x.tag === 'run-opt' || x.screen) { x.flat += c.v; x.notes.push('Orbit +' + c.v); } }, up: { v: 5 } });
  C('trade', 'TE Trade', 'motion', 0, 'c', { req: 'run-in', v: 2, text: 'Inside runs gain +{v}.',
    mod: function (x, c) { if (x.tag === 'run-in' || x.tag === 'run-opt') { x.flat += c.v; x.notes.push('TE Trade +' + c.v); } }, up: { v: 3 } });
  C('hardcount', 'Hard Count', 'motion', 1, 'u', { reveal: true, hold: true, text: 'Reveal their call. If they are blitzing, they jump: gain 5 free yards and the blitz is off. Otherwise draw 1. Hold.',
    now: function (b) { if (D.INTENTS[b.intent.id].blitz) { b.intent.id = 'base'; D.freeYards(b, 5, 'Offside! 5 free yards.'); } else D.draw(b, 1); }, up: { cost: 0 } });
  C('bunch', 'Bunch', 'motion', 1, 'u', { req: 'shortish', v: 3, text: 'Short passes and screens gain +{v} and ignore Press Man.',
    mod: function (x, c) { if (x.short) { x.flat += c.v; if (x.intent.id === 'press') x.ignore.cov = true; x.notes.push('Bunch +' + c.v); } }, up: { v: 4 }, lock: 1 });
  C('empty', 'Empty Set', 'motion', 1, 'u', { req: 'pass', v: 10, reveal: true, text: 'Reveal their call. Passes gain +{v}% to complete. Draw 1.',
    now: function (b) { D.draw(b, 1); }, mod: function (x, c) { if (x.pass) { x.pct += c.v; x.notes.push('Empty +' + c.v + '%'); } }, up: { v: 15 }, lock: 2 });

  // ---------- BOOSTS ----------
  C('lead', 'Lead Block', 'boost', 1, 's', { req: 'run', v: 2, text: 'Your run gains +{v}.', mod: function (x, c) { if (x.run) { x.flat += c.v; x.notes.push('Lead Block +' + c.v); } }, up: { v: 4 } });
  C('pa', 'Play Action', 'boost', 1, 's', { req: 'dropback', slow: true, excl: ['hot'], v: 2, w: 2, text: 'Your pass gains +{v}. Spends all Ground: +{w} each.',
    mod: function (x, c) { if (x.pass) { x.flat += c.v + c.w * x.ground; if (x.ground) x.useGround = true; x.notes.push('Play Action +' + (c.v + c.w * x.ground)); } }, up: { v: 4 } });
  C('pull', 'Pulling Guard', 'boost', 1, 'c', { req: 'run', v: 2, text: 'Your run gains +{v}. Outside runs gain +{v} more.',
    mod: function (x, c) { if (x.run) { var n = c.v * (x.tag === 'run-in' ? 1 : 2); x.flat += n; x.notes.push('Pulling Guard +' + n); } }, up: { v: 3 } });
  C('downhill', 'Downhill', 'boost', 1, 'u', { req: 'run', text: 'Your run gains +1 per Ground stack (not spent).',
    mod: function (x) { if (x.run && x.ground) { x.flat += x.ground; x.notes.push('Downhill +' + x.ground); } }, up: { cost: 0 } });
  C('eyecandy', 'Eye Candy', 'boost', 0, 'c', { v: 2, text: 'This play gains +{v} per Motion this down.',
    mod: function (x, c) { if (x.motions) { x.flat += c.v * x.motions; x.notes.push('Eye Candy +' + c.v * x.motions); } }, up: { v: 3 } });
  C('dbl', 'Double Move', 'boost', 1, 'c', { req: 'deep', excl: ['hot'], v: 20, text: 'Your deep pass gains +{v}% to complete, and +5 yards against man coverage.',
    mod: function (x, c) { if (x.deep) { x.pct += c.v; if (x.intent.man) x.flat += 5; x.notes.push('Double Move +' + c.v + '%' + (x.intent.man ? ', +5 vs man' : '')); } }, up: { v: 30 } });
  C('maxp', 'Max Protect', 'boost', 1, 'c', { req: 'dropback', slow: true, excl: ['hot'], hold: true, text: 'Your pass cannot be sacked by a blitz. Deep passes gain +10% to complete. Hold.',
    mod: function (x) { if (x.pass) { x.protect = true; if (x.deep) x.pct += 10; x.notes.push('Max Protect'); } }, up: { cost: 0 } });
  C('hot', 'Hot Route', 'boost', 0, 'c', { req: 'dropback', slow: true, excl: ['pa', 'maxp', 'dbl', 'pump'], v: 0, text: 'Your pass becomes Quick: it beats the blitz.', upText: 'Your pass becomes Quick: it beats the blitz. +{v} yards.',
    mod: function (x, c) { if (x.pass) { x.quick = true; x.flat += c.v; x.notes.push('Hot Route'); } }, up: { v: 2 } });
  C('pump', 'Pump Fake', 'boost', 1, 'u', { req: 'deep', excl: ['hot'], v: 5, text: 'Your deep pass gains +{v} yards.', mod: function (x, c) { if (x.deep) { x.flat += c.v; x.notes.push('Pump Fake +' + c.v); } }, up: { v: 8 } });
  C('stiff', 'Stiff Arm', 'boost', 2, 'u', { req: 'carrier', text: 'Your play gains x1.5 yards.', mod: function (x) { x.mult *= 1.5; x.notes.push('Stiff Arm x1.5'); }, up: { cost: 1 }, lock: 4 });
  C('audible', 'Audible', 'boost', 0, 'c', { v: 0, text: 'Discard your hand. Draw that many cards.', upText: 'Discard your hand. Draw that many cards plus 1.',
    now: function (b, c) { var n = b.hand.length; b.discard = b.discard.concat(b.hand); b.hand = []; b.held = []; D.draw(b, n + c.v); }, up: { v: 1 } });
  C('timeout', 'Timeout', 'boost', 1, 'c', { v: 3, text: 'Draw {v} cards.', now: function (b, c) { D.draw(b, c.v); }, up: { cost: 0 } });
  C('hurry', 'Hurry Up', 'boost', 0, 'u', { v: 1, exhaust: true, hold: true, text: 'Gain {v} energy. Hold. Exhaust.', now: function (b, c) { b.energy += c.v; }, up: { v: 2 } });
  C('checkwm', 'Check With Me', 'boost', 1, 'c', { v: 2, text: 'Gain {v} extra energy next down.', now: function (b, c) { b.bonusEnergy += c.v; }, up: { v: 3 } });
  C('protectball', 'Ball Security', 'boost', 1, 'u', { text: 'This down: no morale loss, and an interception is just an incompletion.',
    mod: function (x) { x.safe = true; x.notes.push('Ball Security'); }, up: { cost: 0 }, lock: 3 });

  // ---------- POWERS (last the whole game) ----------
  C('film', 'Film Study', 'power', 1, 'u', { text: 'This game: their look is always honest. Reveal their call now.', now: function (b) { b.powers.film = 1; D.reveal(b); }, up: { cost: 0 } });
  C('establish', 'Establish the Run', 'power', 1, 'u', { text: 'This game: every run builds 1 extra Ground.', now: function (b) { b.powers.establish = (b.powers.establish || 0) + 1; }, up: { cost: 0 } });
  C('ballcontrol', 'Ball Control', 'power', 1, 'u', { text: 'This game: every first down gained on a run heals 1 morale.', now: function (b) { b.powers.ballcontrol = 1; }, up: { cost: 0 } });
  C('window', 'Window Dressing', 'power', 1, 'u', { text: 'This game: the first Motion you play each down gives 1 energy.', now: function (b) { b.powers.window = 1; }, up: { cost: 0 } });
  C('tempo', 'No Huddle', 'power', 2, 'r', { text: 'This game: draw 1 extra card each down.', now: function (b) { b.powers.tempo = (b.powers.tempo || 0) + 1; }, up: { cost: 1 } });
  C('vertical', 'Vertical Offense', 'power', 1, 'r', { text: 'This game: after an incomplete deep pass, gain 1 extra energy next down.', now: function (b) { b.powers.vertical = 1; }, up: { cost: 0 } });
  C('stretchfield', 'Stretch the Field', 'power', 1, 'u', { text: 'This game: every deep pass builds 1 extra Air.', now: function (b) { b.powers.stretchfield = (b.powers.stretchfield || 0) + 1; }, up: { cost: 0 }, lock: 4 });
  C('sideline', 'Sideline Adjustments', 'power', 2, 'r', { text: 'This game: +1 energy every down.', now: function (b) { b.powers.sideline = (b.powers.sideline || 0) + 1; }, up: { cost: 1 } });
  C('twoback', 'Heavy Package', 'power', 2, 'r', { v: 1, text: 'This game: all runs gain +{v}.', now: function (b, c) { b.powers.twoback = (b.powers.twoback || 0) + c.v; }, up: { v: 2 }, lock: 5 });
  C('airraid', 'Air Raid', 'power', 2, 'r', { v: 8, text: 'This game: all passes gain +{v}% to complete.', now: function (b, c) { b.powers.airraid = (b.powers.airraid || 0) + c.v; }, up: { v: 12 }, lock: 5 });
  C('momentum', 'Momentum', 'power', 1, 'r', { text: 'This game: after each first down, gain 1 extra energy on the next down.', now: function (b) { b.powers.momentum = 1; }, up: { cost: 0 }, lock: 5 });

  // ---------- STATUS ----------
  C('flag', 'Penalty Flag', 'status', 0, 'x', { unplayable: true, text: 'Unplayable. If this is in your hand at the snap: lose 5 yards, then it is removed.' });
  C('fatigue', 'Fatigue', 'status', 0, 'x', { unplayable: true, text: 'Unplayable. Clogs your hand.' });
  C('scramble', 'Scramble', 'play', 0, 'x', { tag: 'run-out', yds: 1, text: 'Always available. Gain {yds}. Cannot be boosted.' });

  D.STARTER = ['dive', 'dive', 'dive', 'sweep', 'slant', 'slant', 'go', 'lead', 'jet', 'pa'];
  // ---------- TEAMS (pick one to start a season) ----------
  D.TEAMS = {
    balanced: { name: 'Pro-Style', tag: 'Balanced', blurb: 'A bit of everything. No bonuses and no weaknesses: the deck you build decides what this team becomes.',
      plus: [], minus: [], deck: ['dive', 'dive', 'dive', 'sweep', 'slant', 'slant', 'go', 'lead', 'jet', 'pa'] },
    ground: { name: 'Ground & Pound', tag: 'Run heavy', blurb: 'Line up and run it at them until they load the box, then hit play-action over the top.',
      plus: ['All runs gain +1 yard', 'Ground holds up to 7 stacks'], minus: ['All passes are -15% to complete'],
      deck: ['dive', 'dive', 'dive', 'sweep', 'wear', 'lead', 'trade', 'pa', 'slant', 'go'] },
    west: { name: 'West Coast', tag: 'Short passing', blurb: 'Short, quick throws used as an extension of the run game. Move the chains and avoid mistakes.',
      plus: ['Short passes and screens are +5% to complete', 'A completed short pass or screen builds 1 Ground'], minus: ['All runs lose 1 yard', 'Deep passes cost 1 more energy'],
      deck: ['slant', 'slant', 'curl', 'checkdown', 'screen', 'mesh', 'dive', 'sweep', 'jet', 'shift'] },
    air: { name: 'Air Raid', tag: 'Deep passing', blurb: 'Spread them out and throw it deep, again and again. Big plays, big risks.',
      plus: ['Deep passes cost 1 less energy and are +10% to complete', 'Air holds up to 4 stacks'], minus: ['All runs lose 1 yard', 'Sacks cost 1 extra morale'],
      deck: ['go', 'go', 'post', 'slant', 'checkdown', 'dive', 'dive', 'dbl', 'maxp', 'jet'] },
  };
  D.TEAM_ORDER = ['balanced', 'ground', 'west', 'air'];
  D.UNLOCK_XP = [150, 400, 750, 1200, 1800];
  D.TYPE_LABEL = { play: 'Play', motion: 'Motion', boost: 'Boost', power: 'Power', status: 'Status' };
  D.TAG_LABEL = { 'run-in': 'Inside run', 'run-out': 'Outside run', 'run-opt': 'Option run', short: 'Short pass', deep: 'Deep pass', screen: 'Screen' };
  D.PRICE = { s: 40, c: 50, u: 80, r: 130 };
  D.CAP = { ground: 5, air: 2 };

  // ---------- DEFENSIVE CALLS ----------
  // m: yard multipliers by play tag; p: completion % change; look: how it lines up; fake: looks it can borrow when lying; act: first league it appears in
  D.INTENTS = {
    base:    { name: 'Base Defense', icon: '=', m: {}, p: {}, look: { pk: ['Base'], shell: 1, corners: 'off' }, fake: ['box'], desc: 'No strengths, no weaknesses.' },
    box:     { name: 'Stacked Box', icon: '#', m: { 'run-in': 0.3, 'run-out': 0.5, deep: 1.3 }, p: { deep: 10 }, look: { pk: ['Base'], shell: 1, corners: 'off', box: 1, tell: ['A safety has walked down into the box', 1] }, fake: ['base'],
      desc: 'Inside runs x0.3, outside runs x0.5. Weak spot: deep passes x1.3 and +10%.' },
    cover2:  { name: 'Two-Deep Shell', icon: 'V', m: { deep: 0.3, 'run-in': 1.3 }, p: { deep: -20 }, look: { pk: ['Nickel', 'Dime'], shell: 2, corners: 'off' }, fake: ['press', 'base'],
      desc: 'Deep passes x0.3 and -20%. Weak spot: inside runs x1.3.' },
    press:   { name: 'Press Man', icon: 'M', man: true, m: { short: 0.5, screen: 0.6, deep: 1.3, 'run-out': 1.3 }, p: { short: -25, screen: -10 }, look: { pk: ['Nickel', 'Base'], shell: 1, corners: 'press' }, fake: ['cover2', 'zone'],
      desc: 'Man coverage. Short passes x0.5 and -25%, screens x0.6. Weak spots: deep passes x1.3, outside runs x1.3.' },
    blitz:   { name: 'Blitz', icon: '!', blitz: true, man: true, m: { 'run-in': 0.6, 'run-out': 1.3 }, p: {}, look: { pk: ['Nickel', 'Base'], shell: 1, corners: 'press', tell: ['Linebackers are creeping toward the line', 0.5] }, fake: ['cover2', 'base', 'zone'],
      desc: 'Passes are SACKED unless Quick or protected. Inside runs x0.6. Weak spots: Quick passes x1.4, screens x2, protected passes x1.3, outside runs x1.3.' },
    zone:    { name: 'Soft Zone', icon: 'O', m: { short: 1.3, screen: 1.2, deep: 0.4 }, p: { short: 10 }, look: { pk: ['Nickel', 'Dime'], shell: 2, corners: 'off', tell: ['Corners are giving a big cushion', 0.5] }, fake: ['press'],
      desc: 'Deep passes x0.4. Weak spot: short passes x1.3 and +10%, screens x1.2.' },
    contain: { name: 'Edge Contain', icon: '<>', m: { 'run-out': 0.25, screen: 0.4, 'run-in': 1.3 }, p: {}, look: { pk: ['Base', 'Nickel'], shell: 1, corners: 'off', tell: ['Defensive ends are lined up wide', 0.5] }, fake: ['cover2'],
      desc: 'Outside runs x0.25, screens x0.4. Weak spot: inside runs x1.3.' },
    robber:  { name: 'Ball Hawk', icon: 'X', hawk: true, m: { short: 0.7, 'run-in': 1.3, 'run-out': 1.3 }, p: { short: -15, deep: -15, screen: -5 }, look: { pk: ['Nickel', 'Dime'], shell: 2, corners: 'off', tell: ['One safety is creeping down late', 0.4] }, fake: ['press', 'base'],
      desc: 'Passes -15%, short passes x0.7, and an incompletion has a 50% chance to be INTERCEPTED. Weak spot: runs x1.3.' },
    bracket: { name: 'Bracket', icon: '[]', act: 2, m: {}, p: {}, look: { pk: ['Nickel'], shell: 2, corners: 'press' }, fake: ['press'],
      desc: 'They take away your favorite: the kind of play you have called most this game is x0.4. Everything else x1.1.' },
    firezone:{ name: 'Zone Blitz', icon: '!O', act: 2, blitz: true, zoneb: true, m: { 'run-in': 1.3, 'run-out': 1.3 }, p: {}, look: { pk: ['Nickel', 'Base'], shell: 1, corners: 'press', tell: ['Linebackers are creeping toward the line', 0.5] }, fake: ['zone', 'cover2'],
      desc: 'Passes are SACKED unless Quick or protected. Quick passes are -20% and may be INTERCEPTED. Weak spots: runs x1.3, protected passes x1.3.' },
    fits:    { name: 'Run Fits', icon: '#G', act: 3, m: { deep: 1.3, short: 1.2 }, p: {}, look: { pk: ['Base'], shell: 1, corners: 'off', box: 1, tell: ['A safety has walked down into the box', 1] }, fake: ['base'],
      desc: 'They have adjusted to your ground game: runs lose 2 yards per Ground stack. Passes x1.2.' },
    cap:     { name: 'Cap the Deep Ball', icon: 'VA', act: 3, m: { deep: 0.6, short: 1.3, 'run-in': 1.2 }, p: {}, look: { pk: ['Nickel', 'Dime'], shell: 2, corners: 'off' }, fake: ['press'],
      desc: 'They have adjusted to your deep shots: deep passes x0.6 and -15% per Air stack. Short passes x1.3.' },
    prevent: { name: 'Prevent', icon: '^', m: { deep: 0.3, short: 1.3, screen: 1.3, 'run-in': 1.3, 'run-out': 1.3 }, p: {}, look: { pk: ['Dime'], shell: 2, corners: 'off', tell: ['Safeties are very deep', 1] }, desc: 'Deep passes x0.3. Everything else x1.3.' },
    goal:    { name: 'Goal Line', icon: '|||', m: { 'run-in': 0.5, 'run-out': 0.7 }, p: { short: -10 }, look: { pk: ['Goal'], shell: 0, corners: 'press' }, desc: 'Inside runs x0.5, outside runs x0.7. Short passes -10%.' },
  };
  D.PACKAGES = {
    Base:   { name: 'Base', front: '4-3', dl: 4, lb: 3, cb: 2, s: 2, box: 7, run: -1, pass: 5, desc: 'Big bodies: runs -1 yard, passes +5%.' },
    Nickel: { name: 'Nickel', front: '4-2-5', dl: 4, lb: 2, cb: 3, s: 2, box: 6, run: 0, pass: 0, desc: 'Balanced: no bonus either way.' },
    Dime:   { name: 'Dime', front: '4-1-6', dl: 4, lb: 1, cb: 4, s: 2, box: 5, run: 1, pass: -10, desc: 'Six defensive backs: runs +1 yard, passes -10%.' },
    Goal:   { name: 'Goal Line', front: '6-3-2', dl: 6, lb: 3, cb: 2, s: 0, box: 9, run: -1, pass: 10, desc: 'Wall up front: runs -1 yard, passes +10%.' },
  };
  D.SHELL = ['No deep safety', 'Single-high safety', 'Two-high safeties'];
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
    burner:  { name: 'Burner WR', text: 'Deep passes gain +3.' },
    slot:    { name: 'Slot Machine', text: 'Short passes and screens gain +1.' },
    horse:   { name: 'Workhorse RB', text: 'Your first run each drive gains +3.' },
    center:  { name: 'Veteran Center', text: '+1 extra energy on every 1st down.' },
    cond:    { name: 'Conditioning Coach', text: 'Carry over up to 3 unspent energy instead of 1.' },
    bench:   { name: 'Deep Bench', text: 'Draw 1 extra card on every 1st down.' },
    scout:   { name: 'Advance Scout', text: 'On the first down of every drive, their call is revealed.' },
    kicker:  { name: 'Ice-Cold Kicker', text: 'Field goals +15% and good from 5 yards farther.' },
    iron:    { name: 'Iron Man', text: 'Sacks cost no morale.' },
    chaplain:{ name: 'Team Chaplain', text: 'Heal 4 morale after every win.' },
    booster: { name: 'Booster Club', text: '+15 coins after every win.' },
    binder:  { name: 'Thick Playbook', text: 'Card rewards offer 4 choices.' },
    // build-defining
    uptempo: { name: 'Up-Tempo Offense', text: '+1 energy every down, but draw 1 fewer card.' },
    jumbo:   { name: 'Jumbo Package', text: 'Run plays cost 1 less. Deep passes cost 1 more.' },
    gunsl:   { name: 'Gunslinger', text: 'Deep passes gain +6. Every incompletion costs 1 morale.' },
    motion:  { name: 'Motion Offense', text: 'Your first Motion each down costs 0 and draws a card.' },
    clip:    { name: 'Clipboard', text: 'Hold 2 cards between downs instead of 1.' },
    script:  { name: 'Scripted Opener', text: '+2 energy on the first down of every drive.' },
    reader:  { name: 'Pre-Snap Savant', text: 'A correct read gives +2 energy instead of +1.' },
  };

  // ---------- OPPONENTS ----------
  D.LEAGUES = ['High School', 'College', 'Pro', 'Legend'];
  D.NAMES = [
    ['Riverside Rams', 'Lakeview Lumberjacks', 'Westfield Wolves', 'Eastside Eagles', 'Pine Hill Panthers', 'Central Cougars', 'Northgate Knights', 'Harbor Hawks'],
    ['State Tech Engineers', 'Coastal Pelicans', 'Mountain State Miners', 'Prairie A&M Bison', 'Delta Gators', 'Canyon State Coyotes', 'Tidewater Admirals', 'Great Lakes Lakers'],
    ['Capital Sentinels', 'Bay City Bombers', 'Northern Frost', 'Desert Vipers', 'Steel City Forge', 'Gulf Coast Storm', 'Emerald Ravens', 'Motor City Pistons'],
    ['The Monolith'],
  ];
  D.BOSSES = [{ name: 'Valley Regional Champs', trait: 'crowd', style: 'balanced' }, { name: 'National Powerhouse U', trait: 'lockdown', style: 'pass' },
    { name: 'Iron Dynasty', trait: 'dynasty', style: 'balanced' }, { name: 'The Monolith', trait: 'mono', style: 'balanced' }];
  D.STYLES = {
    balanced: { label: 'Balanced', w: {}, traits: ['crowd', 'film', 'disguise'] },
    run:      { label: 'Run stoppers', w: { box: 2.5, contain: 2, fits: 2 }, traits: ['gap', 'stout'] },
    pass:     { label: 'Ball-hawking secondary', w: { cover2: 2, press: 2, robber: 2.5, cap: 2, bracket: 1.5 }, traits: ['tip', 'disguise'] },
    blitz:    { label: 'Blitz-happy', w: { blitz: 3.2, firezone: 2.5, press: 1.5 }, traits: ['relentless', 'grind'] },
    zone:     { label: 'Bend-don\'t-break zone', w: { zone: 2.5, cover2: 2, cap: 1.5 }, traits: ['bend', 'backedup'] },
  };
  D.TRAITS = {
    crowd:    { name: 'Hostile Crowd', text: 'A Penalty Flag is shuffled into your deck at the start of every drive.' },
    film:     { name: 'Film Junkies', text: 'They punish repetition one step harder than the rest of their league.' },
    disguise: { name: 'Masters of Disguise', text: 'Their look is a lie twice as often.' },
    gap:      { name: 'Gap Sound', text: 'A run called right after another run is x0.6.' },
    stout:    { name: 'Stout Front', text: 'All your runs lose 1 yard.' },
    tip:      { name: 'Tip Drill', text: 'Every incompletion costs you 1 morale.' },
    relentless:{ name: 'Relentless', text: 'After a sack, they blitz again on the next down.' },
    grind:    { name: 'Grinders', text: 'Every sack adds a Fatigue to your discard pile.' },
    bend:     { name: 'Red-Zone Wall', text: 'Inside their 20, all your yards are x0.7.' },
    backedup: { name: 'Field Position', text: 'Your drives start 10 yards farther back.' },
    lockdown: { name: 'Lockdown Corners', text: 'Deep passes are -25% until you have 2 Ground. Make them respect the run first.' },
    dynasty:  { name: 'Halftime Adjustments', text: 'After each touchdown, the kind of play you called most on that drive is x0.5 for the rest of the game.' },
    mono:     { name: 'Unreadable', text: 'Their look is a lie most of the time. A Fatigue is added at the start of every drive. Repeating a play is punished at the maximum.' },
  };
  // adapt: repeating the same kind of play as the previous down costs 15% of its yards per point
  D.ADAPT = [0, 0, 1, 2, 3];
  // [drives, target, start, stout, disguise]
  D.OPP_TABLE = {
    1: { normal: [3, 10, 35, 0, 0], elite: [3, 14, 35, 0, 0.15], boss: [4, 17, 35, 0, 0.2] },
    2: { normal: [3, 14, 35, 0, 0.2], elite: [4, 17, 35, 0, 0.3], boss: [4, 21, 35, 0, 0.35] },
    3: { normal: [4, 17, 32, 1, 0.35], elite: [4, 21, 32, 1, 0.45], boss: [5, 24, 32, 1, 0.5] },
    4: { boss: [5, 28, 30, 1, 0.6] },
  };
})(window.AD = window.AD || {});
