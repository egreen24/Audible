/* AUDIBLE: Field General — screens, the huddle, the toolbox at the line, game flow. */
(function (G) {
  'use strict';
  var SV = G.load(), g = null, S = null, phase = 'menu', tool = null, toolRole = null, lastForm = 'doubles', meter = 0, timer = null, busy = false, pendingNext = null;
  var V = G.V, $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  function timerMode() { return SV.settings.clock === 'timer'; }
  function cost(k) { return G.COST[k][timerMode() ? 0 : 1]; }
  function costTxt(k) { var c = cost(k); return c ? (timerMode() ? '-' + c + 's' : c + ' action') : 'free'; }
  function fmtClock(s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  function nick() { return g.opp.name.split(' ').slice(-1)[0]; }

  // ---------- modal ----------
  var mres = null;
  function modal(html, buttons, wide) {
    return new Promise(function (resolve) {
      $('modal-box').className = 'modal-box' + (wide ? ' wide' : '');
      $('modal-box').innerHTML = html + '<div class="modal-actions">' + (buttons || [{ label: 'OK' }]).map(function (b, i) { return '<button class="btn ' + (b.cls || '') + '" data-mb="' + i + '">' + b.label + '</button>'; }).join('') + '</div>';
      $('modal').classList.remove('hidden');
      mres = function (v) { $('modal').classList.add('hidden'); mres = null; resolve(v); };
      var f = $('modal-box').querySelector('[data-mb]'); if (f) f.focus();
    });
  }

  // ---------- menu ----------
  function renderMenu() {
    phase = 'menu'; stopTimer();
    $('game').classList.add('hidden'); $('menu').classList.remove('hidden');
    var next = 0; while (next < SV.beaten.length && SV.beaten[next]) next++;
    $('menu').innerHTML = '<h1 class="logo">AUDIBLE<small>FIELD GENERAL</small></h1><p class="tagline">Call the play, walk to the line, and make the defense show you what it is doing.</p>' +
      '<div class="menurow"><button class="btn ghost" data-a="help">How to play</button><button class="btn ghost" data-a="guide">Coverage guide</button><button class="btn ghost" data-a="settings">Settings</button>' +
      '<a class="btn ghost" href="../index.html" style="text-decoration:none">Back to AUDIBLE</a></div>' +
      '<div class="box"><h2>SEASON LADDER <span class="muted" style="font:12px Inter">Record ' + SV.record.w + '–' + SV.record.l + '</span></h2><div class="ladder">' +
      G.OPPONENTS.map(function (o, i) { var locked = i > next; return '<button class="opp' + (SV.beaten[i] ? ' done' : '') + '" style="--c:' + (o.color === '#111111' ? '#777' : o.color) + '" data-a="start" data-v="' + i + '"' + (locked ? ' disabled' : '') + '><b>' + esc(o.name) + '</b><span>' + esc(o.blurb) + '</span><i>' + (SV.beaten[i] ? 'BEATEN · REPLAY' : locked ? 'LOCKED' : 'PLAY') + '</i></button>'; }).join('') + '</div></div>';
  }
  function helpHTML() {
    return '<div class="help"><h2>HOW TO PLAY</h2><ul>' +
      '<li><b>The game.</b> Four quarters with a running clock. You are always on offense; the opponent\'s drives are simulated. Outscore them.</li>' +
      '<li><b>In the huddle.</b> Pick a formation, then a play. There is no deck: the whole playbook is always available.</li>' +
      '<li><b>At the line.</b> You see the defense from behind your quarterback. You do not see their call. Every defender has a real job (a man to cover, a zone to drop to, a gap to blitz), and he lines up and reacts according to it.</li>' +
      '<li><b>Make them move.</b> Send a man in <b>motion</b>: a defender who runs with him is in man coverage; if the defense just slides, it is zone. <b>Shift</b> the formation and watch who walks out. Use a <b>hard count</b> to make blitzers and rotating safeties flinch.</li>' +
      '<li><b>Then fix the play.</b> Give a receiver a <b>hot route</b>, change the <b>protection</b>, <b>flip</b> the play, pick the quarterback\'s <b>first read</b>, or <b>audible</b> to something else.</li>' +
      '<li><b>The play clock.</b> Everything at the line costs time. In Settings you can switch between a real ticking play clock and a fixed number of actions per down.</li>' +
      '<li><b>The result</b> comes from the same jobs you were reading: who covered each route, how many rushed against how many blocked, how many were in the box.</li>' +
      '<li><b>Good teams lie.</b> They show one shell and rotate to another at the snap, hide their blitzers, and sometimes send a zone defender running with motion.</li></ul>' +
      '<p class="muted">Space snaps the ball. Turn hints off in Settings once you can read the reactions yourself.</p></div>';
  }
  function guideHTML() {
    return '<h2>COVERAGE GUIDE</h2><p>What each call is, and what beats it. Before the snap, count the deep safeties and watch who moves.</p><div class="guide">' + G.CALL_ORDER.map(function (k) { var c = G.CALLS[k];
      return '<div><b>' + c.name + '</b><span class="muted">' + ['No deep safety', 'One deep safety', 'Two deep safeties'][c.shell] + ' · ' + (c.man ? 'man' : 'zone') + ' · ' + c.rush + ' rushers</span><br>' + c.desc + '<i>Beat it with: ' + c.beat + '</i></div>'; }).join('') + '</div>';
  }
  function settingsHTML() {
    function seg(key, opts) { return '<span class="seg">' + opts.map(function (o) { return '<button data-set="' + key + '" data-val="' + o[0] + '" class="' + (String(SV.settings[key]) === String(o[0]) ? 'on' : '') + '">' + o[1] + '</button>'; }).join('') + '</span>'; }
    return '<h2>SETTINGS</h2>' +
      '<div class="setting"><span>Play clock<span>Timer: ' + G.LINE_SECONDS + ' real seconds at the line, and each action costs some. Actions: no time pressure, ' + G.LINE_ACTIONS + ' actions per down.</span></span>' + seg('clock', [['timer', 'Timer'], ['actions', 'Actions']]) + '</div>' +
      '<div class="setting"><span>Hints<span>Describe in words what the defense did after each thing you try.</span></span>' + seg('hints', [[true, 'On'], [false, 'Off']]) + '</div>' +
      '<div class="setting"><span>Show routes<span>Draw your play on the field before the snap.</span></span>' + seg('routes', [[true, 'On'], [false, 'Off']]) + '</div>' +
      '<div class="setting"><span>Animation speed</span>' + seg('speed', [[1, 'Normal'], [2, 'Fast'], [0, 'Instant']]) + '</div>' +
      '<div class="setting"><span>Reset season progress</span><button class="btn red sm" data-a="reset">Reset</button></div>';
  }
  function openSettings() { modal(settingsHTML(), [{ label: 'Done' }]).then(function () { V.setSpeed(+SV.settings.speed); if (phase === 'line') { resetMeter(true); showLine(); } }); }

  // ---------- scoreboard / scene ----------
  function board() {
    $('sYou').textContent = g.score.you; $('sOpp').textContent = g.score.cpu;
    $('dd').textContent = G.ord(g.down) + ' & ' + (g.dist >= 100 - g.ballOn ? 'GOAL' : g.dist);
    $('info').innerHTML = (g.ot ? '<b>OVERTIME</b>' : '<b>Q' + g.q + ' ' + fmtClock(g.clock) + '</b>') + ' · Ball on <b>' + G.spot(g.ballOn) + '</b> · Timeouts <b>' + g.to + '</b>';
  }
  function tags(def) { var t = { X: 'X', Z: 'Z', H: 'H', Y: 'Y', RB: 'RB' }, k; if (def) for (k in def.pos) if (G.DTYPE[k] !== 'DL') t[k] = G.DLABEL[k]; return t; }
  function offSpots() { var o = {}, k; G.OL.forEach(function (l) { o[l[0]] = [l[1], g.ballOn - 0.6]; }); for (k in S.spots) o[k] = [S.spots[k].lat, g.ballOn + S.spots[k].d]; return o; }
  function defSpots() { var d = {}, k; for (k in S.def.pos) d[k] = [S.def.pos[k][0], Math.min(109, g.ballOn + S.def.pos[k][1])]; return d; }
  function routeLines() {
    if (!SV.settings.routes) return null;
    var out = [], P = G.PLAYS[S.play], L = g.ballOn;
    G.SKILL.forEach(function (r) {
      var rt = G.routeOf(S, r), st = [S.spots[r].lat, L + S.spots[r].d]; if (!rt) return;
      out.push({ role: r, kind: rt.kind === 'block' ? 'block' : 'route', pts: [st].concat(rt.pts.map(function (p) { return [p[0], Math.min(109, L + p[1])]; })) });
    });
    if (P.kind === 'run') { var side = P.run.side * S.flip, c = P.run.type === 'sneak' ? 'QB' : 'RB', st2 = [S.spots[c].lat, L + S.spots[c].d], lane = P.run.type === 'outside' ? side * 12 : P.run.type === 'counter' ? side * 3 : side * 1.6;
      out.push({ role: c, kind: 'run', pts: [st2].concat(P.run.type === 'counter' ? [[st2[0] - side * 2.5, st2[1] + 0.8]] : [], [[lane * 0.8, L - 1], [lane * 1.15, L + 5]]) }); }
    return out;
  }
  function scene(full) {
    var o = { los: g.ballOn, fd: g.ballOn + g.dist, color: g.opp.color, name: g.opp.name, tags: tags(S && S.def), ball: [0, g.ballOn - 0.2], carrier: null, label: null, playing: false };
    if (S) { o.off = offSpots(); o.def = defSpots(); o.routes = routeLines(); o.focus = G.PLAYS[S.play].kind === 'run' ? null : S.primary; }
    else { o.off = {}; o.def = {}; o.routes = null; o.focus = null; }
    if (full) V.set(o); else V.patch(o);
  }
  function banner(title, sub, cls) { var b = $('banner'); if (!title) { b.className = 'banner hidden'; return; } b.className = 'banner ' + (cls || ''); b.innerHTML = '<div class="bt">' + title + '</div>' + (sub ? '<div class="bs">' + sub + '</div>' : ''); }
  function pers() { var p = $('pers'); if (!S || !S.def) { p.classList.add('hidden'); return; } p.classList.remove('hidden'); p.style.setProperty('--c', g.opp.color === '#111111' ? '#888' : g.opp.color); p.innerHTML = '<div class="ph">DEFENSIVE PERSONNEL</div><div class="pn">' + G.PKG[S.def.pkg].name.toUpperCase() + '</div>'; }
  function applyView() { var m = SV.settings.view || 'qb'; V.patch({ mode: m, inset: SV.settings.inset !== false && m === 'qb' }); document.querySelectorAll('.views button').forEach(function (b) { var k = b.getAttribute('data-v'); b.classList.toggle('on', k === 'inset' ? SV.settings.inset !== false : k === m); }); }

  // ---------- huddle ----------
  function playBtn(id, act) {
    var P = G.PLAYS[id], why = S ? G.playWhyNot(S, id) : (function () { var T = G.newSet(lastForm, id); return G.playWhyNot(T, id); })();
    var cls = P.kind === 'run' ? 'run' : P.pa ? 'pa' : (id === 'rbscreen' || id === 'bubble') ? 'scr' : '';
    return '<button class="play ' + cls + '" data-a="' + act + '" data-v="' + id + '"' + (why ? ' disabled title="' + esc(why) + '"' : ' title="' + esc(P.note) + '"') + '><b>' + esc(P.name) + '</b><span>' + esc(why || P.note) + '</span></button>';
  }
  function showHuddle() {
    phase = 'huddle'; S = null; tool = null; stopTimer(); board(); pers(); scene(true);
    var fg = G.fgInfo(g), h = '<div class="row"><span class="callname">Huddle <span>' + G.ord(g.down) + ' & ' + g.dist + ' at ' + G.spot(g.ballOn) + '</span></span><span class="sp"></span>';
    if (fg.ok && (g.down === 4 || g.ballOn >= 60)) h += '<button class="btn blue sm" data-a="fg">Field goal ' + fg.dist + ' yd · ' + fg.pct + '%</button>';
    if (g.down === 4 && !g.ot) h += '<button class="btn ghost sm" data-a="punt">Punt</button>';
    if (!g.ot && g.q === 4 && g.score.you > g.score.cpu) h += '<button class="btn ghost sm" data-a="kneel">Kneel (burn 40s)</button>';
    if (!g.ot) h += '<button class="btn ghost sm' + (g.hurry ? ' on' : '') + '" data-a="hurry" title="Less time runs off between plays">Hurry-up: ' + (g.hurry ? 'on' : 'off') + '</button><button class="btn ghost sm" data-a="timeout"' + (g.to && g.lastRunoff ? '' : ' disabled') + ' title="Put back the time that ran off after the last play">Timeout (' + g.to + ')</button>';
    h += '<button class="btn ghost sm" data-a="settings">Settings</button><button class="btn ghost sm" data-a="quit">Quit</button></div>';
    h += '<div class="lbl">FORMATION</div><div class="row">' + G.FORM_ORDER.map(function (f) { return '<button class="btn ghost sm' + (f === lastForm ? ' on' : '') + '" data-a="form" data-v="' + f + '">' + G.FORMS[f].name + '</button>'; }).join('') + '</div>';
    h += '<div class="lbl">PLAY <span>blue = pass · purple = play-action · green = screen · orange = run</span></div><div class="plays">' + G.PLAY_ORDER.map(function (id) { return playBtn(id, 'call'); }).join('') + '</div>';
    $('panel').innerHTML = h;
  }

  // ---------- at the line ----------
  function resetMeter(keep) { meter = timerMode() ? (keep && meter ? Math.min(meter, G.LINE_SECONDS) : G.LINE_SECONDS) : (keep && meter ? Math.min(meter, G.LINE_ACTIONS) : G.LINE_ACTIONS); }
  function stopTimer() { if (timer) { clearInterval(timer); timer = null; } }
  function startTimer() {
    stopTimer(); if (!timerMode()) return;
    timer = setInterval(function () { if (phase !== 'line' || busy || mres) return; meter--; var m = $('meter'); if (m) { m.firstChild.nodeValue = meter + 's'; m.classList.toggle('low', meter <= 5); } if (meter <= 0) delayOfGame(); }, 1000);
  }
  function delayOfGame() { stopTimer(); phase = 'anim'; G.penalty(g, -5); board(); banner('DELAY OF GAME · -5 YARDS', 'The play clock ran out.', 'bad'); setNext('Back to the huddle', showHuddle); }
  function can(k) { return meter >= cost(k) && !(timerMode() && meter - cost(k) < 1 && cost(k) > 0); }
  function toolBtn(k, label, t) { return '<button class="btn ghost' + (tool === t ? ' on' : '') + '" data-a="tool" data-v="' + t + '"' + (can(k) ? '' : ' disabled') + '>' + label + '<small>' + costTxt(k) + '</small></button>'; }
  function showLine() {
    phase = 'line'; board(); pers();
    var P = G.PLAYS[S.play], h = '<div class="row"><div class="meter' + (timerMode() && meter <= 5 ? ' low' : '') + '" id="meter">' + (timerMode() ? meter + 's' : meter) + '<small>' + (timerMode() ? 'play clock' : 'actions left') + '</small></div>' +
      '<div><div class="callname">' + esc(P.name) + ' <span>' + G.FORMS[S.form].name + (S.flip < 0 ? ' (flipped)' : '') + ' · protection: ' + ({ base: 'base', max: 'max protect', slideL: 'slide left', slideR: 'slide right' })[S.prot] + '</span></div><div class="muted" style="font-size:12.5px">' + esc(P.note) + '</div></div>' +
      '<span class="sp"></span><button class="btn big" data-a="snap">Snap<kbd>Space</kbd></button></div>';
    h += '<div class="row">' + toolBtn('motion', 'Motion', 'motion') + toolBtn('shift', 'Shift', 'shift') +
      '<button class="btn ghost" data-a="hard"' + (can('hard') ? '' : ' disabled') + '>Hard count<small>' + costTxt('hard') + '</small></button>' +
      toolBtn('hot', 'Hot route', 'hot') + toolBtn('prot', 'Protection', 'prot') +
      '<button class="btn ghost" data-a="flip"' + (can('flip') ? '' : ' disabled') + '>Flip play<small>' + costTxt('flip') + '</small></button>' + toolBtn('audible', 'Audible', 'audible') + '</div>';
    if (tool === 'motion' || tool === 'hot') {
      h += '<div class="sub"><div class="lbl" style="margin-top:0">' + (tool === 'motion' ? 'SEND WHO IN MOTION?' : 'CHANGE WHOSE ROUTE?') + '</div><div class="row">' + G.SKILL.map(function (r) { return '<button class="btn ghost sm' + (toolRole === r ? ' on' : '') + '" data-a="role" data-v="' + r + '">' + r + '</button>'; }).join('') + '</div>';
      if (toolRole && tool === 'motion') h += '<div class="row">' + G.motionOptions(S, toolRole).map(function (k) { var why = G.motionWhyNot(S, toolRole, k); return '<button class="btn sm" data-a="motion" data-v="' + k + '"' + (why ? ' disabled title="' + esc(why) + '"' : '') + '>' + G.MOTIONS[k].name + '</button>'; }).join('') + '</div>';
      if (toolRole && tool === 'hot') h += '<div class="row">' + G.HOT_ROUTES.map(function (k) { return '<button class="btn sm" data-a="hot" data-v="' + k + '">' + G.ROUTE_NAME[k] + '</button>'; }).join('') + '</div>';
      h += '</div>';
    } else if (tool === 'shift') h += '<div class="sub"><div class="row">' + G.FORM_ORDER.filter(function (f) { return f !== S.form; }).map(function (f) { var T = { form: f, flip: S.flip, spots: {}, routes: S.routes, play: S.play }; G.applyForm(T); var why = G.playWhyNot(T, S.play); return '<button class="btn sm" data-a="shift" data-v="' + f + '"' + (why ? ' disabled title="' + esc(why) + '"' : '') + '>' + G.FORMS[f].name + '</button>'; }).join('') + '</div></div>';
    else if (tool === 'prot') h += '<div class="sub"><div class="row">' + [['base', 'Base (5 block, back checks then releases)'], ['max', 'Max protect (back and tight end stay in)'], ['slideL', 'Slide left'], ['slideR', 'Slide right']].map(function (o) { return '<button class="btn sm' + (S.prot === o[0] ? '' : ' ghost') + '" data-a="prot" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div></div>';
    else if (tool === 'audible') h += '<div class="sub"><div class="plays">' + G.PLAY_ORDER.filter(function (id) { return id !== S.play; }).map(function (id) { return playBtn(id, 'audible'); }).join('') + '</div></div>';
    if (P.kind !== 'run') {
      h += '<div class="lbl">FIRST READ <span>who the quarterback looks to first · free</span></div><div class="row">' + G.SKILL.map(function (r) { var rt = G.routeOf(S, r), ok = rt && rt.cp;
        return '<button class="tgt' + (S.primary === r ? ' on' : '') + '" data-a="primary" data-v="' + r + '"' + (ok ? '' : ' disabled') + '><b>' + r + '</b><span>' + (rt ? G.ROUTE_NAME[rt.name] : '—') + (S.hot[r] ? ' (hot)' : '') + '</span></button>'; }).join('') + '</div>';
    }
    $('panel').innerHTML = h;
  }
  function spend(k) { meter -= cost(k); }
  var DN = function (id) { return ({ CB: 'A cornerback', NB: 'The nickel back', S: 'A safety', LB: 'A linebacker' })[G.DTYPE[id]] || 'A defender'; };
  function hintFor(ev) {
    return ev.map(function (e) {
      if (e.k === 'follow') return DN(e.id) + ' ran with ' + e.role + '.';
      if (e.k === 'nofollow') return 'Nobody ran with ' + e.role + '. The defense slid over and passed him off.';
      if (e.k === 'shift') return 'The defense adjusted to the new formation.';
      if (e.k === 'rotate') return 'A safety started rotating early: the shell they showed was not real.';
      if (e.k === 'creep') return 'A defender jumped toward the line: someone is blitzing.';
      if (e.k === 'nothing') return 'Nobody flinched.';
      return '';
    }).filter(Boolean).join(' ');
  }
  // Run an at-the-line action, animate the reaction, then refresh the panel.
  function act(k, fn) {
    if (phase !== 'line' || busy || !can(k)) return;
    spend(k); busy = true; banner(null);
    var ev = fn() || [];
    var pen = ev.filter(function (e) { return e.k === 'offside' || e.k === 'falsestart'; })[0];
    V.patch({ routes: null, tags: tags(S.def) });
    V.tweenTo(offSpots(), defSpots(), 850).then(function () {
      busy = false; tool = null; toolRole = null;
      if (pen) { stopTimer(); phase = 'anim'; var off = pen.k === 'offside'; G.penalty(g, off ? 5 : -5); board(); banner(off ? 'OFFSIDE ON THE DEFENSE · +5 YARDS' : 'FALSE START · -5 YARDS', off ? 'A blitzer jumped at the hard count.' : 'Your own lineman flinched.', off ? 'good' : 'bad'); return setNext('Back to the huddle', showHuddle); }
      scene(false);
      if (SV.settings.hints) { var t = hintFor(ev); if (t) banner('WHAT YOU SAW', esc(t), 'hint'); }
      showLine();
    });
  }
  function setNext(label, fn) { pendingNext = fn; $('panel').innerHTML = '<div class="row"><span class="sp"></span><button class="btn big" data-a="next">' + label + '<kbd>Enter</kbd></button></div>'; }

  // ---------- the play ----------
  function resultText(o, res) {
    var P = G.PLAYS[o.play], t, cls = '';
    if (o.type === 'run' || o.type === 'scramble') t = o.td ? 'TOUCHDOWN!' : (o.yards > 0 ? (o.big ? 'BREAKAWAY! ' : '') + '+' + o.yards + ' YARDS' : o.yards === 0 ? 'NO GAIN' : 'LOSS OF ' + (-o.yards));
    else if (o.type === 'comp') t = o.td ? 'TOUCHDOWN!' : 'COMPLETE TO ' + o.target + ' · ' + (o.yards >= 0 ? '+' : '') + o.yards + ' YARDS';
    else if (o.type === 'inc') t = o.throwaway ? 'THROWN AWAY' : 'INCOMPLETE';
    else if (o.type === 'sack') t = 'SACKED · LOSS OF ' + (-o.yards);
    else if (o.type === 'int') t = 'INTERCEPTED!';
    else if (o.type === 'fumble') t = 'FUMBLE! THEY RECOVER';
    if (res.first && !o.td) t += ' · 1ST DOWN';
    cls = o.td || res.first || o.yards >= 5 ? 'good' : (o.turnover || o.type === 'sack' || o.type === 'inc' || o.yards <= 1) ? 'bad' : '';
    var c = G.CALLS[o.call], sub = 'They were in <b>' + c.name + '</b> (' + G.PKG[o.pkg].name + ')' + (o.lie ? ' behind a disguised look' : '') + '. ' + esc(o.why || '') + (o.why ? '.' : '');
    if (o.prot && o.type !== 'sack' && P.kind !== 'run') sub += ' ' + o.prot.R + ' rushed, ' + o.prot.B + ' blocked.';
    return { t: t, sub: sub, cls: cls };
  }
  function snap() {
    if (phase !== 'line' || busy) return;
    stopTimer(); phase = 'anim'; tool = null; banner(null); $('panel').innerHTML = '';
    var o = G.resolve(g, S);
    V.patch({ tags: tags(S.def) });
    V.play(o.film).then(function () {
      var res = G.afterPlay(g, o), r = resultText(o, res);
      V.patch({ label: o.td ? { text: 'TOUCHDOWN', big: true } : null });
      board(); banner(r.t, r.sub, r.cls);
      setNext(res.driveOver ? 'Continue' : 'Next play', function () { afterPlay(res); });
    });
  }
  function afterPlay(res) {
    banner(null);
    if (res.driveOver) return endDrive(({ TD: 'Touchdown! 7 points.', INT: 'Intercepted. ' + nick() + ' ball.', FUMBLE: 'Fumble lost.', DOWNS: 'Turnover on downs.', SAFETY: 'Safety. Two points for ' + nick() + '.' })[res.reason], res.period);
    if (res.period === 'half' || res.period === 'end') return endDrive('Time expired.', res.period);
    if (res.period === 'quarter') return modal('<h2>END OF QUARTER ' + (g.q - 1) + '</h2><p class="big">YOU ' + g.score.you + ' — ' + g.score.cpu + ' ' + esc(nick().toUpperCase()) + '</p>', [{ label: 'Continue' }]).then(showHuddle);
    showHuddle();
  }
  function scoreLine() { return '<p class="big">YOU ' + g.score.you + ' — ' + g.score.cpu + ' ' + esc(nick().toUpperCase()) + '</p>'; }
  // Your possession is over: handle the period, then the opponent's possession.
  function endDrive(msg, period) {
    S = null; pers(); V.patch({ off: {}, def: {}, routes: null, label: null });
    if (g.ot) return otAnswer(msg);
    if (period === 'end') return finish(msg);
    if (period === 'half') return halftime(msg);
    cpuBall(msg, g.cpuStart || 25);
  }
  function halftime(msg) {
    g.q = 3; g.clock = G.QUARTER; g.to = 3;
    modal('<h2>HALFTIME</h2><p>' + esc(msg || '') + '</p>' + scoreLine() + '<p>' + esc(g.opp.name) + ' receive the second-half kickoff.</p>', [{ label: 'Second half' }]).then(function () { cpuBall(null, 25); });
  }
  function cpuBall(msg, start) {
    var cd = G.cpuDrive(g, start); board();
    var html = (msg ? '<h2>YOUR DRIVE</h2><p>' + esc(msg) + '</p>' : '') + '<h2>' + esc(g.opp.name).toUpperCase() + ' POSSESSION</h2><p>' + esc(cd.text) + ' <span class="muted">(' + fmtClock(cd.time) + ' off the clock)</span></p>' + scoreLine();
    if (cd.period === 'end') return modal(html, [{ label: 'Final' }]).then(function () { finish(null); });
    if (cd.period === 'half') { g.q = 3; g.clock = G.QUARTER; g.to = 3; return modal(html + '<h2>HALFTIME</h2><p>' + esc(g.opp.name) + ' receive the second-half kickoff.</p>', [{ label: 'Second half' }]).then(function () { cpuBall(null, 25); }); }
    modal(html + '<p>You take over at ' + G.spot(cd.userStart) + '. <b>Q' + g.q + ' ' + fmtClock(g.clock) + '</b></p>', [{ label: 'Take the field' }]).then(function () { G.startDrive(g, cd.userStart); showHuddle(); });
  }
  function finish(msg) {
    if (g.score.you === g.score.cpu) { g.ot++; return modal('<h2>OVERTIME</h2><p>' + esc(msg || '') + '</p>' + scoreLine() + '<p>Each team gets the ball at the other\'s 25. You go first.</p>', [{ label: 'Go' }]).then(function () { G.startDrive(g, 75); showHuddle(); }); }
    gameOver();
  }
  function otAnswer(msg) {
    var cd = G.cpuDrive(g, 75, true); board();
    modal('<h2>YOUR OVERTIME POSSESSION</h2><p>' + esc(msg || '') + '</p><h2>THEIR ANSWER</h2><p>' + esc(cd.text) + '</p>' + scoreLine(), [{ label: 'Continue' }]).then(function () {
      if (g.score.you === g.score.cpu) { g.ot++; G.startDrive(g, 75); showHuddle(); } else gameOver();
    });
  }
  function gameOver() {
    var won = g.score.you > g.score.cpu, s = g.stats, first = won && !SV.beaten[g.oi];
    if (won) { SV.record.w++; SV.beaten[g.oi] = true; } else SV.record.l++;
    G.store(SV);
    modal('<h2 class="' + (won ? 'good' : 'bad') + '">' + (won ? 'VICTORY' : 'DEFEAT') + '</h2>' + scoreLine() +
      '<div class="stats">' + [['Total yards', s.yards], ['Rushing', s.rush], ['Passing', s.pass], ['Comp / Att', s.comp + '/' + s.att], ['First downs', s.first], ['Sacks taken', s.sacks], ['Turnovers', s.to], ['Plays', s.plays]].map(function (x) { return '<div><b>' + x[1] + '</b><span>' + x[0] + '</span></div>'; }).join('') + '</div>' +
      (first && g.oi + 1 < G.OPPONENTS.length ? '<p class="gold">Next opponent unlocked: ' + esc(G.OPPONENTS[g.oi + 1].name) + '.</p>' : ''), [{ label: 'Season ladder' }], true).then(renderMenu);
  }
  function startGame(oi) {
    g = G.newGame(oi); S = null; lastForm = 'doubles';
    $('menu').classList.add('hidden'); $('game').classList.remove('hidden'); $('oppNm').textContent = nick().toUpperCase();
    V.setSpeed(+SV.settings.speed); applyView(); banner(null); board(); scene(true);
    var o = g.opp;
    modal('<h2>VS ' + esc(o.name).toUpperCase() + '</h2><p>' + esc(o.blurb) + '</p><p class="muted">Disguises ' + Math.round(o.disguise * 100) + '% of looks · Discipline against hard counts ' + Math.round(o.disc * 100) + '</p><p>Four ' + (G.QUARTER / 60) + '-minute quarters. You receive the opening kickoff.</p>', [{ label: 'Kick off' }]).then(function () { G.startDrive(g, 25); showHuddle(); });
  }

  // ---------- input ----------
  function special(kind) {
    if (phase !== 'huddle') return;
    phase = 'anim'; $('panel').innerHTML = '';
    if (kind === 'fg') { var from = g.ballOn, r = G.kickFG(g); V.kick(from, r.good).then(function () { board(); banner(r.dist + '-YARD FIELD GOAL ' + (r.good ? 'IS GOOD · +3' : 'NO GOOD'), null, r.good ? 'good' : 'bad'); setNext('Continue', function () { banner(null); endDrive(r.good ? 'Field goal is good.' : 'The field goal missed.', r.period); }); }); }
    else if (kind === 'punt') { var f2 = g.ballOn, p = G.punt(g); V.kick(f2, null).then(function () { board(); banner('PUNT · ' + p.gross + ' YARDS'); setNext('Continue', function () { banner(null); endDrive('You punted.', p.period); }); }); }
    else if (kind === 'kneel') { var k = G.kneel(g); board(); if (k.period === 'end') return finish('You ran out the clock.'); if (k.downs) { g.cpuStart = 100 - g.ballOn; return endDrive('Turnover on downs.', k.period); } showHuddle(); }
  }
  document.addEventListener('click', function (e) {
    var mb = e.target.closest('[data-mb]'); if (mb && mres) return mres(+mb.getAttribute('data-mb'));
    var st = e.target.closest('[data-set]');
    if (st) { var key = st.getAttribute('data-set'), val = st.getAttribute('data-val'); SV.settings[key] = val === 'true' ? true : val === 'false' ? false : (isNaN(+val) ? val : +val); G.store(SV); st.parentNode.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b === st); }); return; }
    var el = e.target.closest('[data-a]'); if (!el || el.disabled) return;
    var a = el.getAttribute('data-a'), v = el.getAttribute('data-v');
    if (a === 'help') return modal(helpHTML(), [{ label: 'Got it' }], true);
    if (a === 'guide') return modal(guideHTML(), [{ label: 'Close' }], true);
    if (a === 'settings') return openSettings();
    if (a === 'reset') { if (window.confirm('Erase season progress?')) { try { window.localStorage.removeItem('audible-general-v1'); } catch (x) { /* ignore */ } SV = G.load(); if (mres) mres(0); renderMenu(); } return; }
    if (a === 'start') return startGame(+v);
    if (a === 'view') { if (v === 'inset') SV.settings.inset = SV.settings.inset === false; else SV.settings.view = v; G.store(SV); return applyView(); }
    if (a === 'quit') return modal('<h2>QUIT THIS GAME?</h2><p>It counts as a loss.</p>', [{ label: 'Keep playing', cls: 'ghost' }, { label: 'Quit', cls: 'red' }]).then(function (i) { if (i === 1) { SV.record.l++; G.store(SV); renderMenu(); } });
    if (a === 'next') { var fn = pendingNext; pendingNext = null; if (fn) fn(); return; }
    if (phase === 'huddle') {
      if (a === 'form') { lastForm = v; return showHuddle(); }
      if (a === 'hurry') { g.hurry = !g.hurry; return showHuddle(); }
      if (a === 'timeout') { if (G.timeout(g)) showHuddle(); return; }
      if (a === 'fg' || a === 'punt' || a === 'kneel') return special(a);
      if (a === 'call') { S = G.newSet(lastForm, v); S.def = G.callDefense(g, S); meter = 0; resetMeter(false); tool = null; banner(null); scene(true); showLine(); startTimer(); return; }
    }
    if (phase === 'line' && !busy) {
      if (a === 'snap') return snap();
      if (a === 'tool') { tool = tool === v ? null : v; toolRole = null; return showLine(); }
      if (a === 'role') { toolRole = v; return showLine(); }
      if (a === 'motion') return act('motion', function () { return G.doMotion(g, S, toolRole, v); });
      if (a === 'shift') return act('shift', function () { lastForm = v; return G.doShift(g, S, v); });
      if (a === 'flip') return act('flip', function () { return G.doFlip(g, S); });
      if (a === 'hard') return act('hard', function () { return G.doHardCount(g, S); });
      if (a === 'hot') { if (!can('hot')) return; spend('hot'); G.doHot(g, S, toolRole, v); if (v === 'block' && S.primary === toolRole) S.primary = null; tool = null; toolRole = null; scene(false); return showLine(); }
      if (a === 'prot') { S.prot = v; spend('prot'); tool = null; return showLine(); }
      if (a === 'audible') { if (!can('audible')) return; spend('audible'); G.doAudible(g, S, v); tool = null; scene(false); return showLine(); }
      if (a === 'primary') { S.primary = v; V.patch({ focus: v }); return showLine(); }
    }
  });
  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (mres) { if (e.key === 'Enter') { var bs = $('modal-box').querySelectorAll('[data-mb]'); mres(bs.length - 1); } return; }
    if (phase === 'line' && e.key === ' ') { e.preventDefault(); snap(); }
    else if (pendingNext && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); var fn = pendingNext; pendingNext = null; fn(); }
  });
  V.init($('field'));
  renderMenu();
  if (!SV.seenHelp) { SV.seenHelp = true; G.store(SV); modal(helpHTML(), [{ label: 'Let\'s go' }], true); }
  G._ui = { get g() { return g; }, get S() { return S; }, get phase() { return phase; }, get busy() { return busy; }, get meter() { return meter; }, sv: SV, hasNext: function () { return !!pendingNext; } };
})(window.FG = window.FG || {});
