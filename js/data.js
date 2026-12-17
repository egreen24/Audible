/* AUDIBLE — game data: formations, plays, defenses, opponents.
   Coordinates: [lateral, depth] in yards. lateral 0 = ball, negative = top of screen.
   depth 0 = line of scrimmage, positive = downfield. */
(function (G) {
  'use strict';

  // ---------- Formations (6 skill slots + 5 OL drawn automatically) ----------
  G.FORMATIONS = {
    'Gun 11':        { pers: '11', slots: { QB: [0, -5], RB: [1.8, -5], Y: [3.8, 0], X: [-20, 0], H: [12, -1], Z: [20, -1] } },
    'Gun 10':        { pers: '10', slots: { QB: [0, -5], RB: [-1.8, -5], X: [-20, 0], H2: [-13, -1], H: [12, -1], Z: [20, -1] } },
    'Gun Trips':     { pers: '11', slots: { QB: [0, -5], RB: [-1.8, -5], X: [-20, 0], Y: [7, -1], H: [11.5, -1], Z: [17, 0] } },
    'Empty':         { pers: '10', slots: { QB: [0, -5], RB: [-8, -1], X: [-20, 0], H2: [-14, -1], H: [12, -1], Z: [20, -1] } },
    'Singleback 11': { pers: '11', slots: { QB: [0, -1], RB: [0, -6], Y: [3.8, 0], X: [-20, 0], H: [12, -1], Z: [19, -1] } },
    'Singleback 12': { pers: '12', slots: { QB: [0, -1], RB: [0, -6], Y: [3.8, 0], Y2: [-3.8, 0], X: [-19, 0], Z: [18, -1] } },
    'I-Form 21':     { pers: '21', slots: { QB: [0, -1], F: [0, -4], RB: [0, -6.5], Y: [3.8, 0], X: [-19, 0], Z: [18, -1] } },
    'Pistol 11':     { pers: '11', slots: { QB: [0, -3.5], RB: [0, -6.5], Y: [3.8, 0], X: [-20, 0], H: [12, -1], Z: [19, -1] } },
    'Jumbo 22':      { pers: '22', slots: { QB: [0, -1], F: [0, -4], RB: [0, -6.5], Y: [3.8, 0], Y2: [-3.8, 0], X: [5.4, -1] } },
  };
  G.persClass = function (pers) {
    if (pers === '10') return 'light';
    if (pers === '11') return 'neutral';
    return 'heavy';
  };
  G.PERS_LABEL = { '10': '10 personnel (4 WR)', '11': '11 personnel (3 WR)', '12': '12 personnel (2 TE)', '21': '21 personnel (2 RB)', '22': '22 personnel (jumbo)' };

  // ---------- Defensive calls ----------
  // attrs (0-10, 5 = neutral): box (inside run), edge (perimeter), rush (pressure),
  // under (underneath coverage), deep (deep coverage), man (man-coverage share)
  G.DEFENSES = {
    c3base:   { name: 'Cover 3',            pkg: 'Base',     shell: 1, man: false, blitz: false, a: { box: 6.5, edge: 6,   rush: 5,   under: 5,   deep: 7,   man: 1 },  note: 'Three deep, four under. Sound vs the run, soft in the seams and curl zones.' },
    c2base:   { name: 'Cover 2',            pkg: 'Base',     shell: 2, man: false, blitz: false, a: { box: 5,   edge: 7,   rush: 5,   under: 7,   deep: 5.5, man: 1 },  note: 'Corners squat in the flats, two safeties split the deep field. Weak between corner and safety.' },
    tampa2:   { name: 'Tampa 2',            pkg: 'Base',     shell: 2, man: false, blitz: false, a: { box: 5,   edge: 6,   rush: 5,   under: 7.5, deep: 6.5, man: 0 },  note: 'Cover 2 with the middle linebacker carrying the seam. Takes away crossers and digs.' },
    c1man:    { name: 'Cover 1 Man',        pkg: 'Nickel',   shell: 1, man: true,  blitz: false, a: { box: 6,   edge: 5,   rush: 5.5, under: 6,   deep: 6,   man: 9 },  note: 'Man across the board with a free safety. Vulnerable to rubs, crossers and wheel routes.' },
    c4:       { name: 'Quarters',           pkg: 'Nickel',   shell: 2, man: false, blitz: false, a: { box: 6,   edge: 5,   rush: 4.5, under: 5,   deep: 9,   man: 3 },  note: 'Four deep. Kills verticals and posts; safeties fit the run. Soft underneath.' },
    c2man:    { name: 'Dime 2-Man',         pkg: 'Dime',     shell: 2, man: true,  blitz: false, a: { box: 3.5, edge: 4,   rush: 4,   under: 9,   deep: 8,   man: 9 },  note: 'Trail man underneath with two deep. Smothers passing downs, very light vs the run.' },
    firezone: { name: 'Fire Zone Blitz',    pkg: 'Base',     shell: 1, man: false, blitz: true,  a: { box: 6.5, edge: 5,   rush: 8,   under: 4.5, deep: 6,   man: 0 },  note: 'Five-man pressure with three-deep, three-under zone behind it. Hot routes and screens hurt it.' },
    c0:       { name: 'Cover 0 Blitz',      pkg: 'Nickel',   shell: 0, man: true,  blitz: true,  a: { box: 8,   edge: 6,   rush: 10,  under: 5,   deep: 1,   man: 10 }, note: 'Everyone comes, no deep help. Boom or bust: screens, picks and shots can score.' },
    bear:     { name: 'Bear Front Cover 1', pkg: 'Base',     shell: 1, man: true,  blitz: false, a: { box: 9,   edge: 7,   rush: 6,   under: 4,   deep: 5,   man: 8 },  note: 'Eight-man box built to stop the run. Play-action and quick perimeter throws punish it.' },
    goalline: { name: 'Goal Line',          pkg: 'GoalLine', shell: 0, man: true,  blitz: false, a: { box: 10,  edge: 8,   rush: 6,   under: 4,   deep: 2,   man: 7 },  note: 'Big bodies jammed inside. Almost impossible to run into; fades and play-action can steal points.' },
    prevent:  { name: 'Prevent',            pkg: 'Dime',     shell: 2, man: false, blitz: false, a: { box: 2.5, edge: 3,   rush: 3,   under: 6,   deep: 10,  man: 0 },  note: 'Nothing gets over the top. Concedes runs and underneath throws.' },
    sim:      { name: 'Sim Pressure',       pkg: 'Nickel',   shell: 2, man: false, blitz: false, sim: true, a: { box: 6, edge: 5, rush: 7, under: 7, deep: 7, man: 0 }, note: 'Shows blitz, rushes four from unexpected spots and drops into zone. Built to fool hot reads.' },
  };
  // Personnel packages: visible before you call the play.
  G.PACKAGES = {
    Base:     { label: 'Base', front: '4-3',   dl: 4, lb: 3, cb: 2, s: 2, strong: 'Built to stop the run. Big linebackers fill gaps.', attack: 'Spread them out: 10/11 personnel passing puts linebackers on slot receivers.' },
    Nickel:   { label: 'Nickel', front: '4-2-5', dl: 4, lb: 2, cb: 3, s: 2, strong: 'Balanced. A fifth DB (NB) covers the slot.', attack: 'Heavy sets (21/12/22) get a small edge in the run game.' },
    Dime:     { label: 'Dime', front: '4-1-6', dl: 4, lb: 1, cb: 4, s: 2, strong: 'Six DBs blanket the passing game.', attack: 'Run at them, especially from 21/12/22 personnel. Only one linebacker inside.' },
    GoalLine: { label: 'Goal Line', front: '6-3-2', dl: 6, lb: 3, cb: 2, s: 0, strong: 'Wall of big bodies. Almost impossible to run into.', attack: 'Spread out and throw: fades, play-action, quick throws.' },
  };
  G.DEF_ORDER = ['c3base', 'c2base', 'tampa2', 'c1man', 'c4', 'c2man', 'firezone', 'c0', 'bear', 'goalline', 'prevent', 'sim'];

  // Situational base tendencies (weights) per defensive call, in DEF_ORDER.
  G.SIT_WEIGHTS = {
    first:    [25, 15, 8, 14, 12, 2, 8, 3, 10, 0, 0, 5],
    short:    [10, 4, 2, 12, 3, 0, 10, 10, 30, 6, 0, 4],
    medium:   [18, 12, 10, 16, 12, 6, 10, 5, 6, 0, 0, 6],
    long:     [12, 14, 12, 12, 15, 14, 8, 4, 1, 0, 3, 8],
    xlong:    [8, 12, 12, 8, 16, 18, 4, 2, 0, 0, 12, 6],
    goalline: [0, 0, 0, 12, 0, 0, 6, 14, 14, 50, 0, 4],
  };

  // ---------- Plays ----------
  // run: base (mean yds), sd, big (breakaway chance), mods (yds per point of def attr above 5)
  // pass: comp, air (mean yds on catch), sd, prot (0 screen, 1 quick, 2 medium, 3 deep), int, mods (pass advantage per point)
  // beats / loses: defensive calls this concept is schematically built to beat / that wreck it
  const P = {};
  // --- Base plays (always available, not in deck) ---
  P.iz = { name: 'Inside Zone', form: 'Singleback 11', kind: 'run', base: 3.7, sd: 3.2, big: 0.04, mods: { box: -0.7, rush: 0.15, edge: -0.1 }, beats: ['c2man', 'prevent'], loses: ['goalline', 'bear'], tags: ['inside'],
    carrier: 'RB', routes: { RB: [[1, -2], [1.6, 2], [1, 7]], X: [[-20, 3]], Z: [[19, 3]], H: [[11, 3]] },
    desc: 'Downhill zone run. Always available, never fancy.', good: 'Light boxes, Dime, prevent', bad: 'Bear front, goal line' };
  P.stick = { name: 'Stick', form: 'Gun 11', kind: 'pass', comp: 0.70, air: 5.5, sd: 2.5, prot: 1, int: 0.02, mods: { under: -0.45, man: -0.1 }, beats: ['c3base', 'c4', 'prevent'], loses: ['c2man'], tags: ['quick'],
    target: 'Y', routes: { Y: [[4.5, 5.5], [6.5, 5.5]], H: [[12, 16]], RB: [[5, -3], [10, 1]], X: [[-20, 2], [-15, 7]], Z: [[20, 15]] },
    desc: 'Tight end sits at the sticks. Always available.', good: 'Off coverage, Cover 3, Quarters', bad: 'Dime 2-Man' };

  // --- Starter deck ---
  P.power = { name: 'Power O', form: 'I-Form 21', kind: 'run', base: 4.2, sd: 3.3, big: 0.05, short: 0.8, mods: { box: -0.75, edge: -0.1, rush: 0.1 }, beats: ['c2man', 'prevent', 'c4'], loses: ['goalline'], tags: ['inside'],
    carrier: 'RB', routes: { RB: [[-0.5, -4.5], [2.5, -1], [3, 2], [3, 7]], F: [[2.5, -1.5], [3.5, 0.5]] },
    desc: 'Pulling guard and lead fullback. Muscle for short yardage.', good: 'Short yardage, light boxes', bad: 'Goal line, 8-man fronts' };
  P.toss = { name: 'Outside Stretch', form: 'Singleback 12', kind: 'run', base: 3.8, sd: 4.6, big: 0.08, mods: { edge: -0.95, box: -0.15, rush: 0.2 }, beats: ['c4', 'c1man'], loses: ['c2base', 'goalline'], tags: ['outside'],
    carrier: 'RB', routes: { RB: [[5, -5], [9, -1.5], [10, 4], [10, 8]], Y: [[6, 1]], Y2: [[-2, 1]] },
    desc: 'Stretch the defense sideline to sideline and cut upfield.', good: 'Blitzes, slow edges, Quarters', bad: 'Cover 2 corners, goal line' };
  P.draw = { name: 'HB Draw', form: 'Gun 11', kind: 'run', base: 3.2, sd: 4.2, big: 0.07, mods: { rush: 0.6, box: -0.6, under: -0.15 }, beats: ['c2man', 'prevent', 'c4'], loses: ['bear', 'goalline'], tags: ['inside', 'misdirection'],
    carrier: 'RB', routes: { RB: [[0.5, -4.5], [0.5, 1], [0, 7]], X: [[-20, 12]], Z: [[20, 12]], H: [[12, 10]] },
    desc: 'Show pass, hand it late. Rushers run themselves out of the play.', good: 'Pass rush, Dime, long yardage', bad: 'Loaded boxes' };
  P.slant = { name: 'Quick Slants', form: 'Gun 11', kind: 'pass', comp: 0.67, air: 7, sd: 3.5, prot: 1, int: 0.03, mods: { under: -0.55, rush: 0.15 }, beats: ['firezone', 'c0', 'c3base', 'bear'], loses: ['tampa2', 'c2man'], tags: ['quick'],
    target: 'Z', routes: { X: [[-20, 2], [-15, 7]], Z: [[20, 2], [15, 7]], H: [[12, 2], [8, 6]], Y: [[4, 4]], RB: [[-4, -3]] },
    desc: 'Three-step drop, ball out fast. Beats pressure.', good: 'Blitzes, Cover 3, Bear', bad: 'Tampa 2, Dime 2-Man' };
  P.curl = { name: 'Curl-Flat', form: 'Singleback 11', kind: 'pass', comp: 0.66, air: 9, sd: 3.5, prot: 2, int: 0.025, mods: { under: -0.45, deep: 0.2, man: -0.15 }, beats: ['c3base', 'c4', 'prevent'], loses: ['c2base', 'c2man'], tags: ['short'],
    target: 'Z', routes: { Z: [[19, 11], [18, 9]], H: [[13, 2], [19, 4]], X: [[-20, 11], [-19, 9]], Y: [[4, 14]], RB: [[-4, -3], [-8, 1]] },
    desc: 'High-low the flat defender. Safe and steady.', good: 'Cover 3, Quarters, soft zones', bad: 'Cover 2 corners, tight man' };
  P.screen = { name: 'RB Screen', form: 'Gun 11', kind: 'pass', comp: 0.80, air: 4, sd: 6, prot: 0, int: 0.015, yacBig: 0.08, min: -3, mods: { rush: 0.7, edge: -0.35, under: -0.4 }, beats: ['c0', 'firezone', 'sim'], loses: ['c2man', 'tampa2'], tags: ['screen'],
    target: 'RB', routes: { RB: [[4, -6], [7, -3]], X: [[-20, 15]], Z: [[20, 15]], H: [[12, 12]], Y: [[5, 6]] },
    desc: 'Let them rush, then dump it behind them.', good: 'Blitzes, heavy pass rush', bad: 'Disciplined underneath zones' };
  P.paboot = { name: 'PA Boot', form: 'I-Form 21', kind: 'pass', comp: 0.63, air: 12, sd: 5, prot: 2, int: 0.03, mods: { box: 0.6, edge: -0.35, rush: -0.25, under: -0.2 }, beats: ['bear', 'c3base', 'goalline'], loses: ['c4', 'c2man'], tags: ['pa'],
    target: 'X', routes: { X: [[-19, 8], [4, 13], [14, 14]], Y: [[6, 2], [14, 4]], Z: [[18, 16]], RB: [[-3, -4]], F: [[-3, -2]], QB: [[5, -6]] },
    desc: 'Fake the run, roll the QB out, hit the deep crosser.', good: 'Run-stopping fronts, Cover 3', bad: 'Quarters, Dime coverage' };
  P.verts = { name: 'Four Verticals', form: 'Gun 10', kind: 'pass', comp: 0.42, air: 24, sd: 8, prot: 3, int: 0.055, mods: { deep: -0.9, under: 0.25, man: -0.1 }, beats: ['c3base', 'c2base', 'c0'], loses: ['c4', 'prevent', 'c2man'], tags: ['deep'],
    target: 'H', routes: { X: [[-20, 26]], H2: [[-10, 26]], H: [[9, 26]], Z: [[20, 26]], RB: [[-4, 2]] },
    desc: 'Four receivers up the field. Overloads three-deep shells.', good: 'Cover 3, Cover 2, Cover 0', bad: 'Quarters, prevent, 2-Man' };

  // --- Tier 1 unlocks ---
  P.sneak = { name: 'QB Sneak', form: 'Jumbo 22', kind: 'run', base: 1.4, sd: 1.1, big: 0.0, short: 1.0, mods: { box: -0.2 }, beats: [], loses: [], tags: ['inside'],
    carrier: 'QB', routes: { QB: [[0, 1], [0, 3]] },
    desc: 'Lean forward behind the center. Converts short yardage.', good: '3rd/4th & 1, goal line', bad: 'Anything longer than 2' };
  P.counter = { name: 'Counter Trey', form: 'Singleback 12', kind: 'run', base: 3.9, sd: 4.2, big: 0.08, mods: { box: -0.5, rush: 0.45, edge: -0.25 }, beats: ['firezone', 'c0', 'sim'], loses: ['goalline'], tags: ['inside', 'misdirection'],
    carrier: 'RB', routes: { RB: [[-1.5, -5.5], [0, -5], [2.5, -1], [3, 7]], Y2: [[-3.8, -1], [2, 1]] },
    desc: 'Jab one way, two linemen pull the other. Punishes over-pursuit.', good: 'Blitzes, aggressive fronts', bad: 'Goal line' };
  P.smash = { name: 'Smash', form: 'Gun 11', kind: 'pass', comp: 0.58, air: 14, sd: 4.5, prot: 2, int: 0.03, mods: { under: -0.2, deep: -0.35, man: -0.2 }, beats: ['c2base', 'tampa2', 'c0'], loses: ['c4', 'c2man'], tags: ['short'],
    target: 'H', routes: { Z: [[20, 5], [20, 4.5]], H: [[12, 10], [18, 16]], X: [[-20, 5], [-20, 4.5]], Y: [[4, 10], [-3, 16]], RB: [[4, -3]] },
    desc: 'Hitch plus corner route. High-lows the Cover 2 corner.', good: 'Cover 2, Tampa 2', bad: 'Quarters, 2-Man' };
  P.mesh = { name: 'Mesh', form: 'Gun 10', kind: 'pass', comp: 0.70, air: 7, sd: 4, prot: 2, int: 0.02, yacBig: 0.08, mods: { under: -0.35 }, beats: ['c1man', 'c0', 'c2man', 'bear'], loses: ['tampa2', 'c2base'], tags: ['short', 'manbeater'],
    target: 'H', routes: { H2: [[-13, 2], [-6, 5], [10, 5]], H: [[12, 2], [6, 6], [-10, 6]], X: [[-20, 22]], Z: [[20, 12], [24, 18]], RB: [[5, -3], [9, 2]] },
    desc: 'Two shallow crossers rub past each other. Defenders in man get picked.', good: 'Any man coverage', bad: 'Cover 2, Tampa 2' };
  P.dig = { name: 'Drive / Dig', form: 'Gun 11', kind: 'pass', comp: 0.60, air: 15, sd: 4.5, prot: 2, int: 0.035, mods: { under: -0.4, deep: -0.25 }, beats: ['c3base', 'firezone', 'c1man'], loses: ['tampa2', 'c2man'], tags: ['short'],
    target: 'Z', routes: { Z: [[20, 15], [7, 15]], H: [[12, 20]], X: [[-20, 22]], Y: [[4, 2], [-9, 4]], RB: [[-4, -3]] },
    desc: 'Shallow drag pulls the linebacker up, dig opens behind him.', good: 'Cover 3, Fire Zone, Cover 1', bad: 'Tampa 2, 2-Man' };
  P.bubble = { name: 'Bubble Screen', form: 'Gun Trips', kind: 'pass', comp: 0.86, air: 3, sd: 4.5, prot: 0, int: 0.01, yacBig: 0.07, min: -3, mods: { edge: -0.8, box: 0.4, rush: 0.2 }, beats: ['bear', 'c0', 'goalline'], loses: ['c2base'], tags: ['screen'],
    target: 'H', routes: { H: [[12, -2], [16, -1], [17, 2]], Y: [[8, 2]], Z: [[18, 3]], X: [[-20, 10]] },
    desc: 'Throw it wide to the slot with two blockers in front.', good: 'Loaded boxes, Bear, blitz', bad: 'Cover 2 corners' };

  // --- Tier 2 unlocks ---
  P.papost = { name: 'PA Post', form: 'I-Form 21', kind: 'pass', comp: 0.45, air: 26, sd: 8, prot: 3, int: 0.05, mods: { box: 0.7, deep: -0.85, rush: -0.35 }, beats: ['bear', 'c0', 'c1man', 'goalline'], loses: ['c4', 'prevent', 'c2man'], tags: ['pa', 'deep'],
    target: 'Z', routes: { Z: [[18, 10], [8, 26]], X: [[-19, 13], [-5, 14]], RB: [[0, -2]], F: [[1, -2]], Y: [[4, 3]] },
    desc: 'Run fake sucks up the safety, post goes over the top.', good: '8-man boxes, single-high man', bad: 'Quarters, prevent' };
  P.rpo = { name: 'RPO Glance', form: 'Gun 11', kind: 'rpo', run: 'rpoRun', pass: 'rpoPass', tags: ['inside', 'short'],
    desc: 'QB reads the box: hands off vs a light box, throws the glance vs a heavy one.', good: 'Almost everything', bad: 'Disguised pressure' };
  P.flood = { name: 'Flood', form: 'Singleback 12', kind: 'pass', comp: 0.62, air: 13, sd: 4.5, prot: 2, int: 0.03, mods: { under: -0.3, deep: -0.2 }, beats: ['c3base', 'firezone', 'sim'], loses: ['c4', 'c2man'], tags: ['short'],
    target: 'Y', routes: { Z: [[18, 22]], Y: [[3.8, 10], [16, 12]], RB: [[2, -5], [14, 1]], X: [[-19, 14], [-2, 16]] },
    desc: 'Three levels to one side. Overloads the flat and curl defenders.', good: 'Cover 3, Fire Zone, Sim', bad: 'Quarters, 2-Man' };
  P.tunnel = { name: 'Tunnel Screen', form: 'Gun 10', kind: 'pass', comp: 0.84, air: 3, sd: 5.5, prot: 0, int: 0.012, yacBig: 0.08, min: -3, mods: { rush: 0.6, edge: -0.45, under: -0.35 }, beats: ['c0', 'firezone', 'c1man'], loses: ['tampa2', 'c2base'], tags: ['screen'],
    target: 'Z', routes: { Z: [[20, 0], [17, -1], [12, 1], [12, 3]], H: [[16, 1]], X: [[-20, 15]], H2: [[-13, 12]] },
    desc: 'Receiver steps back inside, linemen lead him through the tunnel.', good: 'Blitzes, man coverage', bad: 'Cover 2, Tampa 2' };
  P.qbdraw = { name: 'QB Draw', form: 'Empty', kind: 'run', base: 3.6, sd: 4.6, big: 0.09, mods: { man: 0.35, box: -0.6, rush: 0.4, under: -0.25 }, beats: ['c2man', 'c1man', 'prevent'], loses: ['bear', 'goalline', 'tampa2'], tags: ['inside', 'misdirection'],
    carrier: 'QB', routes: { QB: [[0, -6.5], [0, 0], [1, 7]], X: [[-20, 14]], Z: [[20, 14]], H: [[12, 14]], H2: [[-14, 14]], RB: [[-8, 12]] },
    desc: 'Empty set spreads them out; QB runs where the defense left.', good: 'Man coverage, Dime', bad: 'Spies, loaded boxes' };
  P.wheel = { name: 'Texas Wheel', form: 'Gun 11', kind: 'pass', comp: 0.55, air: 17, sd: 7, prot: 2, int: 0.03, mods: { under: -0.3, man: 0.15 }, beats: ['c1man', 'c0', 'bear'], loses: ['c2base', 'tampa2'], tags: ['short', 'manbeater'],
    target: 'RB', routes: { RB: [[5, -4], [11, 2], [13, 17]], H: [[12, 6], [8, 10]], Z: [[20, 18]], X: [[-20, 8], [-14, 10]], Y: [[4, 5]] },
    desc: 'Running back wheels up the sideline past a linebacker in man.', good: 'Cover 1, Cover 0, Bear', bad: 'Cover 2 flat defenders' };
  P.pinpull = { name: 'Pin-Pull Sweep', form: 'Pistol 11', kind: 'run', base: 4.0, sd: 5, big: 0.1, mods: { edge: -1.0, box: 0.15, rush: 0.15 }, beats: ['bear', 'c1man', 'c4'], loses: ['c2base', 'goalline'], tags: ['outside'],
    carrier: 'RB', routes: { RB: [[-6, -6], [-10, -1.5], [-11, 5], [-11, 8]], Y: [[1, 1]] },
    desc: 'Linemen pull and lead around the edge. Big-play run.', good: 'Inside-heavy fronts, man', bad: 'Cover 2 force corners' };

  // --- Tier 3 unlocks ---
  P.ycross = { name: 'Y-Cross', form: 'Gun 11', kind: 'pass', comp: 0.61, air: 17, sd: 5.5, prot: 3, int: 0.035, mods: { under: -0.3, deep: -0.3, rush: -0.25 }, beats: ['c3base', 'c1man', 'firezone'], loses: ['c2man', 'tampa2'], tags: ['deep'],
    target: 'Y', routes: { Y: [[4, 8], [18, 18]], Z: [[20, 12], [12, 22]], X: [[-20, 14], [-12, 14]], H: [[12, 2], [17, 4]], RB: [[-4, -3]] },
    desc: 'Tight end crosses the field at 18 yards behind clearing routes.', good: 'Cover 3, Cover 1, Fire Zone', bad: '2-Man, Tampa 2' };
  P.dagger = { name: 'Dagger', form: 'Gun 10', kind: 'pass', comp: 0.55, air: 20, sd: 6, prot: 3, int: 0.035, mods: { deep: -0.45, rush: -0.3 }, beats: ['c4', 'c2base', 'tampa2', 'sim'], loses: ['c2man', 'c0'], tags: ['deep'],
    target: 'Z', routes: { H: [[12, 22]], Z: [[20, 16], [7, 17]], X: [[-20, 22]], H2: [[-13, 6], [-9, 7]], RB: [[4, -3]] },
    desc: 'Slot clears the safety, outside receiver digs in behind him.', good: 'Quarters, two-high zones', bad: '2-Man, Cover 0' };
  P.flea = { name: 'Flea Flicker', form: 'I-Form 21', kind: 'pass', comp: 0.42, air: 34, sd: 9, prot: 3, int: 0.065, mods: { box: 0.8, deep: -1.0, rush: -0.55 }, beats: ['bear', 'c0', 'goalline', 'c3base'], loses: ['prevent', 'c4', 'c2man'], tags: ['pa', 'deep', 'trick'],
    target: 'Z', routes: { Z: [[18, 14], [6, 34]], X: [[-19, 20]], RB: [[0, -2], [0, -5]], Y: [[4, 3]] },
    desc: 'Handoff, pitch back to the QB, bomb. Feast or famine.', good: 'Loaded boxes, Cover 0', bad: 'Prevent, Quarters' };
  P.fade = { name: 'Back-Shoulder Fade', form: 'Gun 11', kind: 'pass', comp: 0.46, air: 17, sd: 6, prot: 2, int: 0.035, mods: { man: 0.15, deep: -0.3 }, beats: ['goalline', 'c1man', 'c0', 'bear'], loses: ['c2base', 'c2man'], tags: ['deep', 'redzone'],
    target: 'X', routes: { X: [[-20, 10], [-21, 18]], Z: [[20, 5], [16, 7]], H: [[12, 6], [8, 10]], Y: [[4, 4]], RB: [[4, -3]] },
    desc: 'Throw it where only your receiver can get it. Great in the red zone.', good: 'Press man, goal line', bad: 'Cover 2 safeties' };

  // --- RPO parts ---
  P.rpoRun = { hidden: true, name: 'RPO Glance (handoff)', form: 'Gun 11', kind: 'run', base: 4.4, sd: 3.6, big: 0.06, mods: { box: -0.6, rush: 0.1 }, beats: ['c2man', 'prevent', 'c4', 'tampa2'], loses: ['firezone', 'sim'], tags: ['inside'],
    carrier: 'RB', routes: { RB: [[-1, -3], [-1.5, 2], [-1, 7]], H: [[12, 4], [7, 11]] } };
  P.rpoPass = { hidden: true, name: 'RPO Glance (throw)', form: 'Gun 11', kind: 'pass', comp: 0.70, air: 11, sd: 4, prot: 1, int: 0.03, mods: { box: 0.4, under: -0.3 }, beats: ['bear', 'c0', 'c1man', 'goalline', 'c3base'], loses: ['firezone', 'sim'], tags: ['short'],
    target: 'H', routes: { RB: [[-1, -3], [-1.5, 1]], H: [[12, 4], [7, 11]], Z: [[20, 8], [20, 7]] } };

  // --- Two-part (option) sub-plays ---
  P.meshRail = { hidden: true, name: 'Mesh Rail', form: 'Gun 11', kind: 'pass', comp: 0.68, air: 13, sd: 6, prot: 2, int: 0.025, yacBig: 0.1, mods: { under: -0.2, man: 0.2 }, beats: ['c1man', 'c0', 'c2man', 'bear', 'goalline'], loses: ['c2base', 'tampa2', 'c3base'], tags: ['manbeater'],
    target: 'RB', routes: { RB: [[5, -4], [12, 2], [14, 15]], H: [[0, -1], [-6, 5], [-14, 6]], X: [[-20, 2], [-6, 6], [10, 6]], Y: [[4, 12]], Z: [[20, 18]] } };
  P.jetFlood = { hidden: true, name: 'Jet Flood', form: 'Gun 11', kind: 'pass', comp: 0.66, air: 12, sd: 5, prot: 2, int: 0.025, mods: { under: -0.25 }, beats: ['c3base', 'c2base', 'firezone', 'tampa2', 'c4', 'sim'], loses: ['c1man', 'c2man', 'c0'], tags: ['short'],
    target: 'Y', routes: { Y: [[4, 9], [17, 12]], H: [[-6, -1], [14, -1], [20, 2]], Z: [[20, 22]], X: [[-20, 14], [-6, 16]] } };
  P.hotTunnel = { hidden: true, name: 'Hot Tunnel Screen', form: 'Gun 11', kind: 'pass', comp: 0.86, air: 3, sd: 5.5, prot: 0, int: 0.01, yacBig: 0.12, min: -2, mods: { rush: 0.7, edge: -0.4, under: -0.3 }, beats: ['c0', 'firezone', 'c1man', 'bear', 'goalline'], loses: ['tampa2', 'c2base', 'c4'], tags: ['screen'],
    target: 'Z', routes: { Z: [[20, 0], [17, -1], [12, 1], [12, 4]], H: [[16, 1]], X: [[-20, 15]], Y: [[6, 1]] } };
  P.postWheel = { hidden: true, name: 'Post-Wheel Shot', form: 'Gun 11', kind: 'pass', comp: 0.50, air: 25, sd: 8, prot: 3, int: 0.04, mods: { deep: -0.6, rush: -0.4 }, beats: ['c3base', 'c4', 'c2base', 'tampa2', 'c1man'], loses: ['c0', 'firezone', 'prevent'], tags: ['deep'],
    target: 'Z', routes: { Z: [[20, 12], [9, 26]], H: [[12, 3], [16, 7], [18, 22]], X: [[-20, 14], [-12, 14]], Y: [[4, 4]], RB: [[-4, -3]] } };
  P.splitZone = { hidden: true, name: 'Split Zone', form: 'Pistol 11', kind: 'run', base: 4.6, sd: 3.6, big: 0.08, mods: { box: -0.9, rush: 0.15 }, beats: ['c2base', 'c2man', 'c4', 'tampa2', 'prevent', 'sim'], loses: ['bear', 'goalline', 'c0'], tags: ['inside'],
    carrier: 'RB', routes: { RB: [[-1, -4], [-1.5, 2], [-1, 7]], Y: [[-3, -0.5], [-4, 1]], H: [[2, -1], [-12, -1]] } };
  P.orbitBubble = { hidden: true, name: 'Orbit Bubble', form: 'Pistol 11', kind: 'pass', comp: 0.86, air: 3, sd: 5, prot: 0, int: 0.01, yacBig: 0.1, min: -2, mods: { edge: -0.7, box: 0.5 }, beats: ['bear', 'goalline', 'c0', 'firezone', 'c3base', 'c1man'], loses: ['c2base', 'c2man'], tags: ['screen'],
    target: 'H', routes: { H: [[4, -4], [-6, -5], [12, -3], [16, -1], [17, 3]], Z: [[18, 3]], Y: [[6, 2]], X: [[-20, 10]] } };
  P.fourSeams = { hidden: true, name: 'Four Seams', form: 'Gun 10', kind: 'pass', comp: 0.50, air: 23, sd: 7, prot: 3, int: 0.045, mods: { deep: -0.7, rush: -0.2 }, beats: ['c3base', 'c1man', 'firezone', 'c0', 'bear'], loses: ['c4', 'c2base', 'tampa2', 'prevent', 'c2man'], tags: ['deep'],
    target: 'H2', routes: { X: [[-20, 26]], H2: [[-9, 25]], H: [[9, 25]], Z: [[20, 26]], RB: [[3, 2]] } };
  P.holeShot = { hidden: true, name: 'Hole-Shot Draw', form: 'Gun 10', kind: 'run', base: 4.6, sd: 4.5, big: 0.1, mods: { box: -0.8, rush: 0.4, deep: 0.2 }, beats: ['c2base', 'c4', 'tampa2', 'c2man', 'prevent', 'sim'], loses: ['bear', 'c0', 'goalline', 'firezone'], tags: ['inside'],
    carrier: 'RB', routes: { RB: [[0, -5], [0, 1], [0, 8]], X: [[-20, 14]], Z: [[20, 14]], H: [[12, 12]], H2: [[-13, 12]] } };
  P.bunchPick = { hidden: true, name: 'Bunch Pick', form: 'Gun Trips', kind: 'pass', comp: 0.70, air: 8, sd: 5, prot: 1, int: 0.02, yacBig: 0.1, mods: { man: 0.25 }, beats: ['c1man', 'c0', 'c2man', 'bear', 'goalline'], loses: ['c2base', 'tampa2', 'c3base', 'firezone'], tags: ['manbeater'],
    target: 'Y', routes: { Y: [[8, 1], [17, 5]], H: [[11, 3], [9, 5]], Z: [[17, 5], [11, 10]], X: [[-20, 18]], RB: [[-4, -3]] } };
  P.trioSmash = { hidden: true, name: 'Trips Smash', form: 'Gun Trips', kind: 'pass', comp: 0.62, air: 14, sd: 4.5, prot: 2, int: 0.025, mods: { under: -0.2, deep: -0.3 }, beats: ['c2base', 'tampa2', 'c3base', 'firezone', 'sim', 'c4'], loses: ['c1man', 'c2man', 'c0'], tags: ['short'],
    target: 'H', routes: { Z: [[17, 5], [17, 4.5]], H: [[11.5, 10], [18, 17]], Y: [[7, 6], [4, 6]], X: [[-20, 18]], RB: [[-4, -3]] } };

  // --- Option (two-part) cards ---
  P.opt_jet = { name: 'Jet Motion Read', form: 'Gun 11', kind: 'option', reveal: 'man', motion: 'H', tags: ['option'],
    a: { play: 'meshRail', when: 'MAN', label: 'vs Man' }, b: { play: 'jetFlood', when: 'ZONE', label: 'vs Zone' },
    desc: 'Send the slot in jet motion. A chasing corner means man, a bump means zone.' };
  P.opt_dummy = { name: 'Dummy Cadence', form: 'Gun 11', kind: 'option', reveal: 'blitz', motion: 'cadence', tags: ['option'],
    a: { play: 'hotTunnel', when: 'BLITZ', label: 'vs Blitz' }, b: { play: 'postWheel', when: 'NO BLITZ', label: 'vs Base rush' },
    desc: 'Fake snap count. Jumpy linebackers give away the blitz.' };
  P.opt_orbit = { name: 'Orbit Motion', form: 'Pistol 11', kind: 'option', reveal: 'box', motion: 'H', tags: ['option'],
    a: { play: 'splitZone', when: 'LIGHT', label: 'Light box' }, b: { play: 'orbitBubble', when: 'HEAVY', label: 'Heavy box' },
    desc: 'Orbit motion behind the QB forces the defense to declare its box count.' };
  P.opt_shift = { name: 'Shift to Empty', form: 'Gun 10', kind: 'option', reveal: 'shell', motion: 'RB', tags: ['option'],
    a: { play: 'fourSeams', when: 'SINGLE', label: 'Single-high' }, b: { play: 'holeShot', when: 'TWO', label: 'Two-high' },
    desc: 'Motion the back out wide. Watch the safeties rotate to show the real shell.' };
  P.opt_bunch = { name: 'Bunch Motion', form: 'Gun Trips', kind: 'option', reveal: 'man', motion: 'Z', tags: ['option'],
    a: { play: 'bunchPick', when: 'MAN', label: 'vs Man' }, b: { play: 'trioSmash', when: 'ZONE', label: 'vs Zone' },
    desc: 'Motion into a tight bunch. Defenders either switch off (zone) or fight through traffic (man).' };

  G.PLAYS = P;
  Object.keys(P).forEach(function (id) { P[id].id = id; });

  G.BASE_PLAYS = ['iz', 'stick'];
  G.STARTER_DECK = ['power', 'power', 'toss', 'draw', 'slant', 'slant', 'curl', 'screen', 'paboot', 'verts'];
  G.CARD_TIERS = {
    1: ['power', 'toss', 'draw', 'slant', 'curl', 'screen', 'paboot', 'verts', 'sneak', 'counter', 'smash', 'mesh', 'dig', 'bubble'],
    2: ['papost', 'rpo', 'flood', 'tunnel', 'qbdraw', 'wheel', 'pinpull'],
    3: ['ycross', 'dagger', 'flea', 'fade', 'opt_jet', 'opt_dummy', 'opt_orbit'],
    4: ['opt_shift', 'opt_bunch'],
  };
  G.cardTier = function (id) {
    for (var t = 1; t <= 4; t++) if (G.CARD_TIERS[t].indexOf(id) >= 0) return (t === 1 && G.STARTER_DECK.indexOf(id) >= 0) ? 0 : t;
    return 0;
  };
  G.MAX_COPIES = 2;
  G.DECK_MIN = 8;
  G.DECK_MAX = 16;
  G.HAND_SIZE = 4;
  G.DRIVES = 6;
  G.OPTION_UNLOCK_AFTER = 5; // index of opponent whose first win unlocks two-part plays (6th opponent)

  // ---------- Opponents ----------
  // talent: shaves offense results; td/fg: CPU drive scoring odds from own 25;
  // iq: how hard the defense adapts to your tendencies; disguise: chance pre-snap look lies.
  G.OPPONENTS = [
    { name: 'Riverside Rams',      tier: 1, league: 'High School', color: '#c0392b', talent: 0.00, td: 0.18, fg: 0.10, iq: 0.10, disguise: 0.00, style: 'vanilla',  blurb: 'Plays Cover 3 and hopes for the best.' },
    { name: 'Lakeview Lumberjacks',tier: 1, league: 'High School', color: '#2e7d32', talent: 0.10, td: 0.20, fg: 0.11, iq: 0.15, disguise: 0.00, style: 'runstop',  blurb: 'Stacks the box. Make them pay through the air.' },
    { name: 'Westfield Wolves',    tier: 1, league: 'High School', color: '#6a5acd', talent: 0.20, td: 0.22, fg: 0.12, iq: 0.20, disguise: 0.05, style: 'blitz',    blurb: 'Sends pressure on every passing down.' },
    { name: 'State Tech Engineers',tier: 2, league: 'College',     color: '#d4a017', talent: 0.54, td: 0.26, fg: 0.14, iq: 0.35, disguise: 0.10, style: 'zone',     blurb: 'Disciplined zone defense. Find the holes.' },
    { name: 'Coastal Pelicans',    tier: 2, league: 'College',     color: '#0e7c86', talent: 0.64, td: 0.28, fg: 0.15, iq: 0.40, disguise: 0.12, style: 'man',      blurb: 'Press-man corners who want to win one-on-one.' },
    { name: 'Mountain State Miners',tier: 2, league: 'College',    color: '#8d5524', talent: 0.76, td: 0.30, fg: 0.16, iq: 0.50, disguise: 0.18, style: 'balanced', blurb: 'No glaring weakness, and they notice what you like.' },
    { name: 'Capital Sentinels',   tier: 3, league: 'Pro',         color: '#1f3a93', talent: 1.00, td: 0.32, fg: 0.17, iq: 0.60, disguise: 0.25, style: 'zone',     blurb: 'Quarters and simulated pressure. Patience wins.', sim: true },
    { name: 'Bay City Bombers',    tier: 3, league: 'Pro',         color: '#e67e22', talent: 1.10, td: 0.34, fg: 0.17, iq: 0.60, disguise: 0.30, style: 'blitz',    blurb: 'Exotic blitzes from everywhere.', sim: true },
    { name: 'Northern Frost',      tier: 3, league: 'Pro',         color: '#5dade2', talent: 1.20, td: 0.35, fg: 0.18, iq: 0.70, disguise: 0.33, style: 'balanced', blurb: 'Cold, calculated, and well-coached.', sim: true },
    { name: 'Iron Dynasty',        tier: 4, league: 'Legend',      color: '#7f8c8d', talent: 1.30, td: 0.37, fg: 0.18, iq: 0.80, disguise: 0.40, style: 'man',      blurb: 'A decade of titles. Their corners never lose.', sim: true },
    { name: 'Midnight Syndicate',  tier: 4, league: 'Legend',      color: '#4a235a', talent: 1.40, td: 0.39, fg: 0.19, iq: 0.85, disguise: 0.50, style: 'blitz',    blurb: 'Nothing is what it looks like before the snap.', sim: true },
    { name: 'The Monolith',        tier: 4, league: 'Legend',      color: '#111111', talent: 1.50, td: 0.41, fg: 0.19, iq: 0.90, disguise: 0.55, style: 'balanced', blurb: 'The final boss. Every tendency you have, they know.', sim: true },
  ];

  G.STYLE_MULT = {
    vanilla:  { c3base: 2.0, c2base: 1.4, firezone: 0.4, c0: 0.2, sim: 0, c2man: 0.3, bear: 0.6 },
    runstop:  { bear: 2.4, c3base: 1.2, c0: 1.2, c4: 0.6, prevent: 0.5 },
    blitz:    { firezone: 2.2, c0: 2.2, sim: 1.6, c4: 0.6, c2base: 0.7, prevent: 0.4 },
    zone:     { c3base: 1.5, c2base: 1.5, tampa2: 1.7, c4: 1.7, c1man: 0.5, c2man: 0.6, c0: 0.4, bear: 0.7 },
    man:      { c1man: 2.0, c2man: 1.8, c0: 1.5, bear: 1.4, c3base: 0.7, tampa2: 0.5, c2base: 0.7 },
    balanced: {},
  };

  G.UPGRADES = {
    OL: { name: 'Offensive Line', desc: 'More run push, fewer sacks.' },
    QB: { name: 'Quarterback', desc: 'Better accuracy, fewer interceptions.' },
    WR: { name: 'Receivers', desc: 'More separation and yards after the catch.' },
    RB: { name: 'Running Back', desc: 'More yards and breakaway runs.' },
  };
  G.UPGRADE_MAX = 5;

})(window.GD = window.GD || {});
