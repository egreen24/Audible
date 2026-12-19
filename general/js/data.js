/* AUDIBLE: Field General — formations, routes, plays, coverage calls, opponents.
   Coordinates: lat = yards from the ball across the field (negative = left), d = yards past the line of scrimmage. */
(function (G) {
  'use strict';

  // ---------- Formations: where the six skill players line up ----------
  G.FORMS = {
    doubles: { name: 'Gun Doubles', QB: [0, -5], RB: [2.2, -5], X: [-21, -0.5], H: [-12, -1.5], Y: [4.6, -0.5], Z: [21, -1.5] },
    tripsR:  { name: 'Gun Trips Right', QB: [0, -5], RB: [-2.2, -5], X: [-21, -0.5], Y: [4.6, -0.5], H: [12, -1.5], Z: [21, -1.5] },
    tripsL:  { name: 'Gun Trips Left', QB: [0, -5], RB: [2.2, -5], Z: [21, -0.5], Y: [-4.6, -0.5], H: [-12, -1.5], X: [-21, -1.5] },
    bunchR:  { name: 'Gun Bunch Right', QB: [0, -5], RB: [-2.2, -5], X: [-21, -0.5], Y: [7.5, -0.5], H: [10, -1.6], Z: [12.5, -1.2] },
    empty:   { name: 'Empty', QB: [0, -5], RB: [-13, -1.5], X: [-21, -0.5], Y: [8, -1.5], H: [14, -1.5], Z: [21, -0.5] },
    ace:     { name: 'Ace (under center)', center: true, QB: [0, -1.2], RB: [0, -7], X: [-21, -0.5], H: [-12, -1.5], Y: [4.6, -0.5], Z: [21, -1.5] },
    pistol:  { name: 'Pistol', QB: [0, -4], RB: [0, -7], X: [-21, -0.5], H: [-12, -1.5], Y: [4.6, -0.5], Z: [21, -1.5] },
  };
  G.FORM_ORDER = ['doubles', 'tripsR', 'tripsL', 'bunchR', 'empty', 'ace', 'pistol'];
  G.SKILL = ['X', 'H', 'Y', 'Z', 'RB'];
  G.OL = [['LT', -3], ['LG', -1.5], ['C', 0], ['RG', 1.5], ['RT', 3]];
  G.TYPE = { X: 'WR', Z: 'WR', H: 'WR', Y: 'TE', RB: 'RB' };

  // ---------- Routes. s = +1 toward the right sideline, -1 toward the left. "out" = toward the near sideline. ----------
  // Each returns waypoints [lat, d]; t = seconds until the receiver is ready for the ball; kind: quick | mid | deep | screen
  function cl(x) { return Math.max(-25, Math.min(25, x)); }
  var R = {
    go:      function (l, s) { return { pts: [[l, 24]], cp: [l, 20], t: 3.0, kind: 'deep' }; },
    fade:    function (l, s) { return { pts: [[cl(l + 2 * s), 20]], cp: [cl(l + 2 * s), 17], t: 2.7, kind: 'deep' }; },
    seam:    function (l, s) { return { pts: [[l - 1 * s, 24]], cp: [l - 1 * s, 18], t: 2.8, kind: 'deep' }; },
    post:    function (l, s) { return { pts: [[l, 11], [l - 10 * s, 24]], cp: [l - 8 * s, 21], t: 3.0, kind: 'deep', cross: true }; },
    corner:  function (l, s) { return { pts: [[l, 10], [cl(l + 8 * s), 20]], cp: [cl(l + 7 * s), 18], t: 2.9, kind: 'deep' }; },
    wheel:   function (l, s) { return { pts: [[cl(l + 7 * s), 0.5], [cl(l + 9 * s), 18]], cp: [cl(l + 9 * s), 15], t: 3.0, kind: 'deep' }; },
    cross:   function (l, s) { return { pts: [[l, 7], [-s * 13, 17]], cp: [-s * 9, 15], t: 2.9, kind: 'mid', cross: true }; },
    dig:     function (l, s) { return { pts: [[l, 12], [l - 13 * s, 12.5]], cp: [l - 9 * s, 12.5], t: 2.6, kind: 'mid', cross: true }; },
    deepout: function (l, s) { return { pts: [[l, 13], [cl(l + 4 * s), 12]], cp: [cl(l + 3.5 * s), 12], t: 2.6, kind: 'mid' }; },
    curl:    function (l, s) { return { pts: [[l, 11], [l - 1.5 * s, 9]], cp: [l - 1.5 * s, 9], t: 2.2, kind: 'mid' }; },
    slant:   function (l, s) { return { pts: [[l, 2], [l - 7 * s, 8]], cp: [l - 5.5 * s, 6.5], t: 1.3, kind: 'quick', cross: true }; },
    hitch:   function (l, s) { return { pts: [[l, 6], [l - 0.6 * s, 5]], cp: [l - 0.6 * s, 5], t: 1.5, kind: 'quick' }; },
    out:     function (l, s) { return { pts: [[l, 5], [cl(l + 6 * s), 5.5]], cp: [cl(l + 5 * s), 5.5], t: 1.9, kind: 'quick' }; },
    stick:   function (l, s) { return { pts: [[l, 5.5], [l + 1.5 * s, 5.5]], cp: [l + 1 * s, 5.5], t: 1.7, kind: 'quick' }; },
    flat:    function (l, s) { return { pts: [[cl(l + 8 * s), 2]], cp: [cl(l + 7 * s), 1.8], t: 1.7, kind: 'quick' }; },
    drag:    function (l, s) { return { pts: [[l - 3 * s, 2.5], [-s * 12, 4.5]], cp: [-s * 6, 4], t: 2.2, kind: 'quick', cross: true }; },
    angle:   function (l, s) { return { pts: [[l + 5 * s, 1.5], [l + 0.5 * s, 6.5]], cp: [l + 1 * s, 6], t: 2.3, kind: 'quick', cross: true }; },
    swing:   function (l, s) { return { pts: [[l + 7 * s, -3.5], [cl(l + 13 * s), 0]], cp: [cl(l + 12 * s), -0.5], t: 1.9, kind: 'quick' }; },
    screen:  function (l, s) { return { pts: [[l + 3 * s, -6], [l + 8 * s, -3.5]], cp: [l + 8 * s, -3.5], t: 1.5, kind: 'screen' }; },
    bubble:  function (l, s) { return { pts: [[cl(l + 2 * s), -2.2], [cl(l + 5 * s), -2.2]], cp: [cl(l + 4 * s), -2.2], t: 1.0, kind: 'screen' }; },
    runoff:  function (l, s) { return { pts: [[l, 5], [l - 1 * s, 7]], cp: null, t: 9, kind: 'block' }; },
    lead:    function (l, s) { return { pts: [[l, 1.5]], cp: null, t: 9, kind: 'block' }; },
    block:   function (l, s) { return { pts: [[l, -0.8]], cp: null, t: 9, kind: 'block' }; },
    check:   function (l, s) { return { pts: [[l + 1.5 * s, -4.5], [l + 6 * s, 1]], cp: [l + 5 * s, 0.5], t: 2.5, kind: 'quick', check: true }; },
  };
  G.ROUTES = R;
  G.ROUTE_NAME = { go: 'Go', fade: 'Fade', seam: 'Seam', post: 'Post', corner: 'Corner', wheel: 'Wheel', cross: 'Deep cross', dig: 'Dig', deepout: 'Deep out', curl: 'Curl', slant: 'Slant', hitch: 'Hitch',
    out: 'Out', stick: 'Stick', flat: 'Flat', drag: 'Drag', angle: 'Angle', swing: 'Swing', screen: 'Screen', bubble: 'Bubble', runoff: 'Block', lead: 'Block', block: 'Pass block', check: 'Check-release' };
  G.HOT_ROUTES = ['slant', 'hitch', 'out', 'go', 'drag', 'curl', 'block'];

  // ---------- Plays. Route specs are per role; "flat:R" forces a side. ----------
  G.PLAYS = {
    slants:  { name: 'Slants', kind: 'pass', primary: 'Z', r: { X: 'slant', Z: 'slant', H: 'slant', Y: 'stick', RB: 'check' }, note: 'Three-step, ball out fast. Beats pressure and off coverage.' },
    stick:   { name: 'Stick', kind: 'pass', primary: 'Y', r: { Y: 'stick', Z: 'go', RB: 'flat:R', X: 'slant', H: 'hitch' }, note: 'Tight end sits at 5 with a flat route outside him. Reads the flat defender.' },
    curlflat:{ name: 'Curl-Flat', kind: 'pass', primary: 'Z', r: { X: 'curl', Z: 'curl', H: 'flat', Y: 'flat', RB: 'check' }, note: 'Curl behind a flat route on both sides. Stretches the underneath zones.' },
    mesh:    { name: 'Mesh', kind: 'pass', primary: 'H', r: { H: 'drag', Y: 'drag', X: 'corner', Z: 'go', RB: 'wheel:L' }, note: 'Two shallow crossers rub past each other. A man-coverage beater.' },
    smash:   { name: 'Smash', kind: 'pass', primary: 'H', r: { X: 'hitch', Z: 'hitch', H: 'corner', Y: 'corner', RB: 'check' }, note: 'Hitch under a corner route. High-lows a squatting corner (Cover 2).' },
    verts:   { name: 'Four Verticals', kind: 'pass', primary: 'H', r: { X: 'go', Z: 'go', H: 'seam', Y: 'seam', RB: 'check' }, note: 'Four receivers deep. Overloads three-deep and single-high looks.' },
    ycross:  { name: 'Y-Cross', kind: 'pass', primary: 'Y', r: { Y: 'cross', X: 'dig', Z: 'go', H: 'flat', RB: 'swing:R' }, note: 'Tight end crosses deep behind the linebackers.' },
    flood:   { name: 'Flood', kind: 'pass', primary: 'Y', r: { Z: 'go', Y: 'deepout', RB: 'flat:R', X: 'dig', H: 'drag' }, note: 'Three levels to the right. Overloads one side of a zone.' },
    dagger:  { name: 'Dagger', kind: 'pass', primary: 'X', r: { H: 'seam', X: 'dig', Z: 'go', Y: 'drag', RB: 'check' }, note: 'Slot clears the middle, outside receiver digs in behind him.' },
    drive:   { name: 'Drive', kind: 'pass', primary: 'Y', r: { H: 'drag', Y: 'dig', X: 'go', Z: 'curl', RB: 'flat:L' }, note: 'Shallow drag pulls the linebacker up, dig opens behind him.' },
    postwheel:{ name: 'Post-Wheel', kind: 'pass', primary: 'Z', r: { Z: 'post', RB: 'wheel:R', X: 'dig', H: 'drag', Y: 'block' }, note: 'Post clears the corner, the back wheels up the sideline behind it.' },
    rbscreen:{ name: 'RB Screen', kind: 'pass', primary: 'RB', r: { RB: 'screen:R', X: 'go', Z: 'go', H: 'go', Y: 'lead' }, note: 'Let them rush, dump it behind them. Best against a blitz.' },
    bubble:  { name: 'Bubble Screen', kind: 'pass', primary: 'H', r: { H: 'bubble', X: 'lead', Z: 'go', Y: 'lead', RB: 'check' }, note: 'Quick throw to the slot with blockers in front. Punishes a loaded box.' },
    papost:  { name: 'PA Post', kind: 'pass', pa: true, primary: 'Z', r: { Z: 'post', X: 'dig', Y: 'block', H: 'flat', RB: 'block' }, note: 'Fake the run, throw the post over linebackers and safeties who bite. Needs time.' },
    paboot:  { name: 'PA Boot', kind: 'pass', pa: true, primary: 'Y', r: { Y: 'flat', X: 'cross', Z: 'go', H: 'drag', RB: 'block' }, note: 'Fake the run and roll out. Safe, and good against linebackers who chase.' },
    iz:      { name: 'Inside Zone', kind: 'run', run: { type: 'inside', side: 1 }, r: { X: 'runoff', Z: 'runoff', H: 'runoff', Y: 'lead' }, note: 'Downhill run. Count the box: good against six or fewer.' },
    power:   { name: 'Power', kind: 'run', run: { type: 'power', side: 1 }, r: { X: 'runoff', Z: 'runoff', H: 'runoff', Y: 'lead' }, note: 'Pulling guard to the tight-end side. Muscle for short yardage.' },
    stretch: { name: 'Outside Zone', kind: 'run', run: { type: 'outside', side: 1 }, r: { X: 'runoff', Z: 'runoff', H: 'runoff', Y: 'lead' }, note: 'Stretch to the edge. Good when the corner on that side is in man or off.' },
    toss:    { name: 'Toss Left', kind: 'run', run: { type: 'outside', side: -1 }, r: { X: 'runoff', Z: 'runoff', H: 'runoff', Y: 'lead' }, note: 'Quick pitch to the left edge, away from the tight end.' },
    counter: { name: 'Counter', kind: 'run', run: { type: 'counter', side: -1 }, r: { X: 'runoff', Z: 'runoff', H: 'runoff', Y: 'lead' }, note: 'Jab right, cut back left. Punishes blitzes and fast-flowing linebackers.' },
    draw:    { name: 'Draw', kind: 'run', run: { type: 'draw', side: 1 }, r: { X: 'go', Z: 'go', H: 'go', Y: 'go' }, note: 'Show pass, hand it late. Best when linebackers drop and rushers fly upfield.' },
    sneak:   { name: 'QB Sneak', kind: 'run', run: { type: 'sneak', side: 1 }, r: { X: 'runoff', Z: 'runoff', H: 'runoff', Y: 'lead', RB: 'lead' }, note: 'A yard when you need a yard.' },
  };
  G.PLAY_ORDER = ['slants', 'stick', 'curlflat', 'mesh', 'smash', 'drive', 'flood', 'ycross', 'dagger', 'verts', 'postwheel', 'rbscreen', 'bubble', 'papost', 'paboot', 'iz', 'power', 'stretch', 'toss', 'counter', 'draw', 'sneak'];

  // ---------- Defense ----------
  G.PKG = {
    Base:   { name: 'Base 4-3', ids: ['E1', 'T1', 'T2', 'E2', 'S', 'M', 'W', 'C1', 'C2', 'FS', 'SS'] },
    Nickel: { name: 'Nickel 4-2-5', ids: ['E1', 'T1', 'T2', 'E2', 'M', 'W', 'C1', 'C2', 'N', 'FS', 'SS'] },
    Dime:   { name: 'Dime 4-1-6', ids: ['E1', 'T1', 'T2', 'E2', 'M', 'C1', 'C2', 'N', 'D', 'FS', 'SS'] },
  };
  G.DTYPE = { E1: 'DL', T1: 'DL', T2: 'DL', E2: 'DL', S: 'LB', M: 'LB', W: 'LB', C1: 'CB', C2: 'CB', N: 'NB', D: 'NB', FS: 'S', SS: 'S' };
  G.DLABEL = { E1: 'DE', T1: 'DT', T2: 'DT', E2: 'DE', S: 'LB', M: 'LB', W: 'LB', C1: 'CB', C2: 'CB', N: 'NB', D: 'DB', FS: 'FS', SS: 'SS' };
  G.CALLS = {
    cover1:   { name: 'Cover 1', shell: 1, man: true, rush: 4, desc: 'Man coverage across the board with one deep safety and a linebacker lurking in the middle.', beat: 'Crossers and rubs (Mesh, Drive), a back on a linebacker (Post-Wheel), go routes outside.' },
    cover1b:  { name: 'Cover 1 Blitz', shell: 1, man: true, rush: 5, desc: 'Man coverage, one deep safety, and a linebacker blitzing.', beat: 'Quick throws, slants behind the blitz, screens, or keep the back in to block.' },
    cover0:   { name: 'Cover 0 Blitz', shell: 0, man: true, rush: 6, desc: 'Everyone in man, nobody deep, six rushers.', beat: 'Get the ball out now: slants, screens, a hot route. A completed deep ball can score.' },
    twoman:   { name: '2-Man', shell: 2, man: true, rush: 4, desc: 'Man underneath with two deep safeties over the top.', beat: 'Run the ball (light box, backs turned), draws, crossers that outrun the trail man.' },
    cover2:   { name: 'Cover 2', shell: 2, man: false, rush: 4, desc: 'Corners squat in the flats, two safeties split the deep field, three underneath.', beat: 'Smash (corner route behind the squatting corner), seams between the safeties, inside runs.' },
    tampa2:   { name: 'Tampa 2', shell: 2, man: false, rush: 4, desc: 'Cover 2 with the middle linebacker running deep down the middle.', beat: 'Underneath in front of the middle linebacker (Stick, drags, checkdowns), inside runs.' },
    cover3:   { name: 'Cover 3', shell: 1, man: false, rush: 4, desc: 'Three deep (two corners and a safety), four underneath, a safety rolled down.', beat: 'Four Verticals (two seams on one safety), curl-flat, floods.' },
    cover4:   { name: 'Quarters', shell: 2, man: false, rush: 4, desc: 'Four deep defenders. Takes away everything vertical.', beat: 'Underneath throws all day, flats, screens, patient runs.' },
    firezone: { name: 'Fire Zone', shell: 1, man: false, rush: 5, desc: 'Five rushers with three deep and only three underneath.', beat: 'Quick throws into the vacated area, screens, slide the protection to the blitz.' },
  };
  G.CALL_ORDER = ['cover1', 'cover1b', 'cover0', 'twoman', 'cover2', 'tampa2', 'cover3', 'cover4', 'firezone'];
  // zone landmarks [lat, d]
  G.ZONE = {
    deepL: [-17, 17], deepM: [0, 18], deepR: [17, 17], halfL: [-12.5, 17], halfR: [12.5, 17], qOL: [-19, 15], qIL: [-7, 14], qIR: [7, 14], qOR: [19, 15], hole: [0, 15],
    flatL: [-19, 4.5], flatR: [19, 4.5], cfL: [-14, 7], cfR: [14, 7], curlL: [-9.5, 9], curlR: [9.5, 9], hookL: [-5, 7], hookR: [5, 7], hookM: [0, 7], rat: [0, 6],
  };
  G.isDeep = function (z) { return /^(deep|half|q[OI]|hole)/.test(z); };

  // ---------- Opponents (season ladder) ----------
  // cover: coverage skill 0-1; rush: pass rush 0-1; run: run defense 0-1; disc: discipline vs hard counts 0-1; disguise: chance a look lies;
  // fake: chance a zone defender trails motion like a man defender; off: scoring strength of their simulated offense 0-1
  G.OPPONENTS = [
    { name: 'Riverside Rams', color: '#c0392b', cover: 0.10, rush: 0.10, run: 0.10, disc: 0.2, disguise: 0.00, fake: 0.00, off: 0.15, w: { cover3: 4, cover1: 2, cover2: 2 }, blurb: 'Lines up in what it plays. A good place to learn the looks.' },
    { name: 'Lakeview Lumberjacks', color: '#2e7d32', cover: 0.20, rush: 0.20, run: 0.45, disc: 0.3, disguise: 0.05, fake: 0.00, off: 0.22, w: { cover3: 3, cover1: 3, cover1b: 2, cover2: 1 }, blurb: 'Loads the box and dares you to throw.' },
    { name: 'Westfield Wolves', color: '#6a5acd', cover: 0.25, rush: 0.45, run: 0.25, disc: 0.2, disguise: 0.10, fake: 0.00, off: 0.28, w: { cover1b: 3, cover0: 2, firezone: 3, cover1: 2, cover3: 1 }, blurb: 'Blitzes constantly, and jumps at hard counts.' },
    { name: 'State Tech Engineers', color: '#d4a017', cover: 0.40, rush: 0.30, run: 0.35, disc: 0.6, disguise: 0.20, fake: 0.10, off: 0.36, w: { cover2: 3, tampa2: 2, cover4: 3, cover3: 3 }, blurb: 'Disciplined zone team. Find the holes.' },
    { name: 'Coastal Pelicans', color: '#0e7c86', cover: 0.55, rush: 0.40, run: 0.35, disc: 0.5, disguise: 0.25, fake: 0.05, off: 0.44, w: { cover1: 4, twoman: 3, cover0: 1, cover1b: 2 }, blurb: 'Press-man corners who want to win one on one.' },
    { name: 'Capital Sentinels', color: '#1f3a93', cover: 0.60, rush: 0.50, run: 0.50, disc: 0.7, disguise: 0.40, fake: 0.20, off: 0.52, w: { cover4: 3, cover3: 3, firezone: 3, cover1: 2, tampa2: 2 }, blurb: 'Shows one shell and rotates to another at the snap.' },
    { name: 'Iron Dynasty', color: '#7f8c8d', cover: 0.75, rush: 0.60, run: 0.60, disc: 0.8, disguise: 0.50, fake: 0.30, off: 0.60, w: { cover1: 3, twoman: 2, cover3: 2, cover2: 2, cover1b: 2, firezone: 2, cover4: 2 }, blurb: 'Plays everything, and plays it well.' },
    { name: 'The Monolith', color: '#111111', cover: 0.90, rush: 0.70, run: 0.70, disc: 0.9, disguise: 0.65, fake: 0.40, off: 0.68, w: { cover1: 2, cover1b: 2, cover0: 1, twoman: 2, cover2: 2, tampa2: 2, cover3: 2, cover4: 2, firezone: 3 }, blurb: 'Nothing is what it looks like until you make them move.' },
  ];

  // Costs of actions at the line: seconds in timer mode, points in action mode.
  G.COST = { shift: [6, 1], motion: [4, 1], hard: [3, 1], hot: [3, 1], audible: [6, 1], flip: [4, 1], prot: [2, 0], primary: [0, 0] };
  G.LINE_SECONDS = 20; G.LINE_ACTIONS = 3; G.QUARTER = 300;
})(window.FG = window.FG || {});
