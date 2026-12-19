/* AUDIBLE (deckbuilder) — UI. */
(function (D) {
  'use strict';
  var fastAnim = false, seen = {}, seenN = 0;
  var ST = D.loadAll(), run = ST.run, B = null, busy = false, busyTimer = null, screen = 'title', ctx = {};
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  function save() { ST.run = run; ST.battle = (B && screen === 'battle') ? D.packBattle(B, ctx.node) : null; D.saveAll(ST); }
  function go(s, data) { screen = s; ctx = data || {}; render(); window.scrollTo(0, 0); }
  function heal(n) { run.morale = Math.min(run.maxMorale, run.morale + n); }
  function hurt(n) { run.morale = Math.max(1, run.morale - n); }
  function cname(id) { return D.CARDS[id].name; }

  // ---------- modal ----------
  var modalResolve = null;
  function modal(html, buttons, wide) {
    return new Promise(function (resolve) {
      $('modal-box').className = 'modal-box' + (wide ? ' wide' : '');
      $('modal-box').innerHTML = html + (buttons && buttons.length ? '<div class="modal-actions">' + buttons.map(function (b, i) {
        return '<button class="btn ' + (b.cls || '') + '" data-mb="' + i + '">' + b.label + '</button>'; }).join('') + '</div>' : '');
      $('modal').classList.remove('hidden');
      modalResolve = function (v) { $('modal').classList.add('hidden'); modalResolve = null; resolve(v); };
      var f = $('modal-box').querySelector('[data-mb]'); if (f) f.focus();
    });
  }
  function pickCard(title, filter, note) {
    var list = run.deck.filter(filter || function () { return true; });
    var html = '<h2>' + title + '</h2>' + (note ? '<p>' + note + '</p>' : '') + '<div class="cards">' +
      (list.length ? list.map(function (c) { return cardHTML(c, { attr: 'data-pick="' + c.uid + '"' }); }).join('') : '<p class="muted">No cards qualify.</p>') + '</div>';
    return modal(html, [{ label: 'Cancel', cls: 'ghost' }], true).then(function (v) {
      if (typeof v === 'string') return run.deck.filter(function (c) { return String(c.uid) === v; })[0] || null;
      return null;
    });
  }

  // ---------- pieces ----------
  var GLYPH = { 'run-in': '▲', 'run-out': '◢◣', 'run-opt': '▲◢', short: '➜', deep: '✦', screen: '↩', motion: '≋', boost: '✚', power: '★', status: '✖' };
  function cardHTML(inst, o) {
    o = o || {};
    var c = D.def(inst), isPlay = c.type === 'play', g = isPlay ? (c.tag.indexOf('run') === 0 ? 'g-run' : 'g-pass') : '';
    var tag = o.attr ? 'button' : 'div';
    return '<' + tag + ' class="card t-' + c.type + ' ' + g + ' r-' + c.rar + (inst.up ? ' up' : '') + (o.cls ? ' ' + o.cls : '') + '" ' + (o.attr || '') + (o.disabled ? ' disabled' : '') + '>' +
      '<span class="cost' + (o.cost !== undefined && o.cost !== c.cost ? (o.cost < c.cost ? ' less' : ' more') : '') + '">' + (c.unplayable ? '×' : (o.cost !== undefined ? o.cost : c.cost)) + '</span><span class="rar">' + ({ s: '', c: '●', u: '●●', r: '●●●', x: '' }[c.rar]) + '</span>' +
      '<div class="nm">' + esc(c.name) + '</div><div class="ty">' + D.TYPE_LABEL[c.type].toUpperCase() + (isPlay ? ' · ' + D.TAG_LABEL[c.tag].toUpperCase() : '') + (c.quick ? ' · QUICK' : '') + '</div>' +
      '<div class="art">' + GLYPH[isPlay ? c.tag : c.type] + '</div><div class="tx">' + esc(D.cardText(inst)) + '</div>' +
      (c.req ? '<div class="fits">Fits ' + D.REQ_LABEL[c.req] + (c.slow ? ' (not Quick)' : '') + '</div>' : '') + (o.why ? '<div class="why">' + esc(o.why) + '</div>' : '') +
      (o.price !== undefined ? '<div class="price">' + o.price + ' coins</div>' : '') + (o.key ? '<span class="key">' + o.key + '</span>' : '') + '</' + tag + '>';
  }
  function topbar() {
    var low = run.morale / run.maxMorale < 0.35;
    return '<div class="top"><span class="lg">' + D.LEAGUES[Math.min(3, run.act - 1)].toUpperCase() + ' · LEAGUE ' + Math.min(4, run.act) + '/4</span>' +
      '<span class="stat" title="Morale. Sacks, turnovers and losses drain it. At 0 your season is over.">♥ ' + run.morale + '/' + run.maxMorale + '<span class="bar hp' + (low ? ' low' : '') + '"><i style="width:' + (100 * run.morale / run.maxMorale) + '%"></i></span></span>' +
      '<span class="stat gold">● ' + run.coins + ' coins</span>' + teamBadge() +
      run.stars.map(function (s) { return '<span class="star" title="' + esc(D.STARS[s].text) + '">★ ' + D.STARS[s].name + '</span>'; }).join('') +
      '<span class="sp"></span><button class="btn ghost" data-a="deck">Deck (' + run.deck.length + ')</button><button class="btn ghost" data-a="help">Help</button><button class="btn ghost" data-a="quit">Menu</button></div>';
  }
  function team() { return D.TEAMS[run && run.team] || D.TEAMS.balanced; }
  function teamBadge() {
    var t = team(), tip = t.plus.concat(t.minus).join('. ');
    return '<span class="star team" title="' + esc(tip || 'No bonuses, no weaknesses.') + '">' + t.name + '</span>';
  }
  function oppInfo(o) {
    return '<div class="kv"><b>Rating</b><span>' + o.rating + '</span><b>Style</b><span>' + D.STYLES[o.style].label + '</span>' +
      '<b>To win</b><span>Score ' + o.target + ' points in ' + o.drives + ' drives. Drives start at your own ' + o.start + '.</span>' +
      (o.stout ? '<b>Defense</b><span>Every play loses ' + o.stout + ' yard' + (o.stout > 1 ? 's' : '') + '.</span>' : '') +
      (o.adapt ? '<b>Adapts</b><span>Calling the same kind of play on back-to-back downs costs ' + (o.adapt * 15) + '% of its yards.</span>' : '') +
      '<b>Disguise</b><span>' + (o.disguise ? 'Their look is a lie about ' + Math.round(o.disguise * 100) + '% of the time.' : 'Their look is always honest.') + '</span>' +
      (o.trait ? '<b>' + D.TRAITS[o.trait].name + '</b><span>' + D.TRAITS[o.trait].text + '</span>' : '') + '</div>';
  }

  // ---------- screens ----------
  var R = {};
  R.title = function () {
    var m = ST.meta, tier = D.unlockTier(m), next = D.UNLOCK_XP[tier], prev = tier ? D.UNLOCK_XP[tier - 1] : 0;
    return '<div class="title"><h1 class="logo">AUDIBLE</h1><div class="tag">A football roguelike deckbuilder. Stack your call, read the defense, climb four leagues.</div><div class="menu">' +
      (ST.run ? '<button class="btn big" data-a="continue">Continue season</button>' : '') +
      '<button class="btn big' + (ST.run ? ' ghost' : '') + '" data-a="new">New season</button>' +
      '<button class="btn ghost" data-a="collection">Card collection</button><button class="btn ghost" data-a="help">How to play</button>' +
      '<a class="btn ghost" href="general/index.html" style="text-decoration:none">Play AUDIBLE: Field General (read the defense at the line)</a>' +
      '<a class="btn ghost" href="sim/index.html" style="text-decoration:none">Play AUDIBLE Sim (the earlier card-based sim)</a></div>' +
      '<div class="meta panel"><h3>CAREER</h3>Seasons: <b>' + m.runs + '</b> · Championships: <b>' + m.wins + '</b> · Best: <b>' + (m.bestAct >= 5 ? 'Champion' : m.bestAct ? D.LEAGUES[m.bestAct - 1] : '—') + '</b>' +
      '<div style="margin-top:10px">' + (next ? 'Next card unlock: ' + m.xp + ' / ' + next + ' XP<div class="bar"><i style="width:' + Math.min(100, 100 * (m.xp - prev) / (next - prev)) + '%"></i></div>' : 'All cards unlocked. ' + m.xp + ' XP') + '</div></div></div>';
  };
  R.team = function () {
    var h = '<div class="top"><span class="lg">CHOOSE YOUR TEAM</span><span class="sp"></span><button class="btn ghost" data-a="title">Back</button></div><div class="teams">';
    D.TEAM_ORDER.forEach(function (k) {
      var t = D.TEAMS[k], counts = {}, order = [];
      t.deck.forEach(function (id) { if (!counts[id]) order.push(id); counts[id] = (counts[id] || 0) + 1; });
      h += '<div class="panel teamcard"><div class="tt">' + t.tag.toUpperCase() + '</div><h2>' + t.name.toUpperCase() + '</h2><p>' + esc(t.blurb) + '</p>' +
        '<ul class="pm">' + (t.plus.length || t.minus.length ? '' : '<li class="muted">No bonuses, no weaknesses</li>') +
        t.plus.map(function (x) { return '<li class="good">+ ' + esc(x) + '</li>'; }).join('') + t.minus.map(function (x) { return '<li class="bad">− ' + esc(x) + '</li>'; }).join('') + '</ul>' +
        '<h3>STARTING DECK</h3><div class="dk">' + order.map(function (id) { var c = D.CARDS[id];
          return '<span class="dchip t-' + c.type + (c.type === 'play' ? (c.tag.indexOf('run') === 0 ? ' g-run' : ' g-pass') : '') + '" title="' + esc(D.cardText({ id: id })) + '">' + esc(c.name) + (counts[id] > 1 ? ' ×' + counts[id] : '') + '</span>'; }).join('') + '</div>' +
        '<button class="btn big" data-a="pickteam" data-v="' + k + '">Play ' + t.name + '</button></div>';
    });
    return h + '</div>';
  };
  R.map = function () {
    var m = run.map, nodes = m.nodes, av = D.available(run), path = run.path || [], cur = run.node ? nodes[run.node] : null;
    var W = 900, H = 380, s = '';
    function X(n) { return m.steps === 2 ? 250 + n.step * 200 : 70 + n.step * 127; }
    function Y(n) { return 60 + n.lane * 86; }
    Object.keys(nodes).forEach(function (k) {
      var n = nodes[k];
      n.next.forEach(function (id) {
        var t = nodes[id], live = (run.node === n.id), walked = path.indexOf(n.id) >= 0 && path.indexOf(id) >= 0;
        s += '<line class="edge' + (live ? ' live' : walked ? ' walked' : '') + '" x1="' + X(n) + '" y1="' + Y(n) + '" x2="' + X(t) + '" y2="' + Y(t) + '"/>';
      });
    });
    var G = { game: 'G', elite: 'R', shop: '$', rest: '+', event: '?' };
    var TIP = { game: 'Game', elite: 'Rival game: tougher, awards a Star', shop: 'Shop: buy cards and Stars, cut a card', rest: 'Rest area: heal or train a card', event: 'Event', boss: 'League championship' };
    Object.keys(nodes).forEach(function (k) {
      var n = nodes[k], isAv = av.indexOf(n.id) >= 0, done = path.indexOf(n.id) >= 0, gone = !done && !isAv && cur && n.step <= cur.step;
      var cls = 'node t-' + n.type + (isAv ? ' avail' : '') + (run.node === n.id ? ' here' : '') + (done && run.node !== n.id || gone ? ' done' : '');
      s += '<g class="' + cls + '"' + (isAv ? ' data-a="node" data-v="' + n.id + '"' : '') + '><title>' + TIP[n.type] + (n.opp ? ' — ' + esc(n.opp.name) + ' (rating ' + n.opp.rating + ')' : '') + '</title>';
      if (n.type === 'boss') s += '<rect x="' + (X(n) - 44) + '" y="' + (Y(n) - 30) + '" width="88" height="60"/><text x="' + X(n) + '" y="' + (Y(n) - 6) + '">BOSS</text><text class="sub" x="' + X(n) + '" y="' + (Y(n) + 14) + '">' + n.opp.rating + '</text>';
      else s += '<circle cx="' + X(n) + '" cy="' + Y(n) + '" r="24"/><text x="' + X(n) + '" y="' + (Y(n) - (n.opp ? 5 : 0)) + '">' + G[n.type] + '</text>' + (n.opp ? '<text class="sub" x="' + X(n) + '" y="' + (Y(n) + 12) + '">' + n.opp.rating + '</text>' : '');
      s += '</g>';
    });
    return topbar() + '<div class="panel"><h2>' + D.LEAGUES[run.act - 1].toUpperCase() + ' SEASON — CHOOSE YOUR PATH</h2><div class="mapwrap"><svg class="map" viewBox="0 0 ' + W + ' ' + H + '">' + s + '</svg></div>' +
      '<div class="legend"><span><b>G</b>Game (number = rating)</span><span><b>R</b>Rival: harder, awards a Star</span><span><b>$</b>Shop</span><span><b>+</b>Rest area</span><span><b>?</b>Event</span><span><b>BOSS</b>Championship: lose and the season ends</span></div></div>';
  };
  function fieldHTML(ballOn, los, fd, extra) {
    function P(y) { return 5 + y * 0.9; }
    var h = '<div class="ez l"></div><div class="ez r"></div>';
    for (var y = 10; y <= 90; y += 10) h += '<div class="yl" style="left:' + P(y) + '%"></div><div class="yn" style="left:' + P(y) + '%">' + (y <= 50 ? y : 100 - y) + '</div>';
    if (los !== null) h += '<div class="los" style="left:' + P(los) + '%"></div>';
    if (fd !== null && fd < 100) h += '<div class="fd" style="left:' + P(fd) + '%"></div>';
    return h + '<div class="ball" id="ball" style="left:' + P(ballOn) + '%"></div>' + (extra || '');
  }
  function guideHTML() {
    var h = '<h2>READING THE DEFENSE</h2><p>You see their personnel and how they line up, not their call. Several calls share a look, so weigh the clues against their style and the down and distance. Extra tells show up only some of the time. Every call has a weak spot: find it and your play is boosted; run into its strength and you get almost nothing.</p><div class="guide">';
    (B ? D.callsFor(B.opp) : Object.keys(D.INTENTS)).forEach(function (k) {
      var it = D.INTENTS[k], L = it.look;
      h += '<div><b>' + it.name + '</b><span class="muted">Usually: ' + L.pk.map(function (p) { return D.PACKAGES[p].name; }).join(' or ') + ' · ' + D.SHELL[L.pk[0] === 'Goal' ? 0 : L.shell].toLowerCase() + ' · corners ' + (L.corners === 'press' ? 'pressed' : 'off') + (L.box ? ' · extra man in the box' : '') +
        (L.tell ? '<br>Tell' + (L.tell[1] < 1 ? ' (sometimes)' : '') + ': ' + L.tell[0].toLowerCase() : '') + '</span>' + it.desc + '</div>';
    });
    h += '</div><p class="muted">Personnel: ' + Object.keys(D.PACKAGES).map(function (k) { return '<b>' + D.PACKAGES[k].name + '</b> ' + D.PACKAGES[k].desc; }).join(' ') + '</p>';
    return h;
  }
  function ydLabel(y) { return y === 50 ? 'the 50' : y < 50 ? 'your ' + y : 'their ' + (100 - y); }
  R.battle = function () {
    var b = B, o = b.opp, it = D.INTENTS[b.intent.id], toGoal = 100 - b.ballOn, sp = D.stagedPlay(b), fg = D.fgInfo(b);
    var ev = D.evalPlay(b, b.revealed ? null : { assume: 'base' });
    var h = topbar();
    h += '<div class="panel" id="battle"><div class="opp"><div><span class="nm">' + esc(o.name) + '</span><span class="rt">' + o.rating + '</span><br><span class="muted">' + D.STYLES[o.style].label + '</span>' +
      (o.trait ? ' <span class="trait" title="' + esc(D.TRAITS[o.trait].text) + '">' + D.TRAITS[o.trait].name + '</span>' : '') + '</div>' +
      '<div class="score"><b>' + b.score + '</b> / ' + o.target + '<span>POINTS NEEDED · DRIVE ' + b.drive + ' OF ' + o.drives + '</span></div>' +
      '<div class="dd">' + ['', '1ST', '2ND', '3RD', '4TH'][b.down] + ' & ' + (b.dist >= toGoal ? 'GOAL' : b.dist) + '<span>Ball on ' + ydLabel(b.ballOn) + '</span></div></div>';
    h += '<div class="fv" id="field"><canvas id="fv" width="480" height="164"></canvas></div><div class="drivebar"><i style="left:' + (5 + o.start * 0.9) + '%;width:' + Math.max(0, (b.ballOn - o.start) * 0.9) + '%"></i><b style="left:' + (5 + b.ballOn * 0.9) + '%"></b></div>';
    var lk = b.intent.look, pk = D.PACKAGES[b.intent.pkg];
    h += '<div class="mid"><div class="panel intent' + (b.revealed ? '' : ' hid') + '"><h3>THE DEFENSE <button class="link" data-a="guide">How to read it</button></h3>' +
      '<div class="pk">' + pk.name.toUpperCase() + ' <span>' + pk.front + '</span></div><div class="muted" style="font-size:12px">' + pk.desc + '</div>';
    if (b.revealed) h += '<div class="nm">CALL: ' + it.name.toUpperCase() + '</div><div>' + it.desc + '</div>';
    else h += '<ul class="look"><li>' + D.SHELL[lk.shell] + '</li><li>Corners ' + (lk.corners === 'press' ? 'pressed up' : 'playing off') + '</li><li>' + lk.box + ' in the box</li>' + (lk.tell ? '<li class="tell">' + lk.tell + '</li>' : '') + '</ul>' +
      '<div class="reads"><div class="rh">YOUR READ <span>right = +' + (D.has(run, 'reader') ? 2 : 1) + ' energy next down' + (o.disguise ? ' · this look lies ' + Math.round(o.disguise * 100) + '% of the time' : '') + '</span></div>' +
      D.callsFor(o).map(function (k) { return '<button class="chip' + (b.guess === k ? ' on' : '') + '" data-a="guess" data-v="' + k + '" title="' + esc(D.INTENTS[k].desc) + '">' + D.INTENTS[k].name + '</button>'; }).join('') + '</div>';
    h += '<div class="stacks"><span class="stack" title="Ground: +1 each time you call a run. Play-action cards spend it for big bonuses.">GROUND<b>' + b.ground + '</b></span>' +
      '<span class="stack" title="Air: +1 each time you throw deep (max ' + D.CAP.air + '). Draw Play and Shot Play feed on it.">AIR<b>' + b.air + '</b></span>' +
      (o.act >= 2 && D.favorite(b) ? '<span class="stack" title="The kind of play you have called most this game. Bracket takes it away.">MOST CALLED<b>' + D.TAG_LABEL[D.favorite(b)] + '</b></span>' : '') +
      Object.keys(b.banned).map(function (k) { return '<span class="stack bad" title="Halftime Adjustments">' + D.TAG_LABEL[k].toUpperCase() + ' x0.5</span>'; }).join('') +
      Object.keys(b.powers).map(function (k) { return '<span class="stack" title="' + esc(D.cardText({ id: k })) + '">' + cname(k).toUpperCase() + '</span>'; }).join('') + '</div></div>';
    // Your call: the hand lives here. Called cards stay in place, raised and outlined.
    var shown = b.hand.concat(b.staged.filter(function (c) { return c.id !== 'scramble'; }));
    shown.forEach(function (c) { if (seen[c.uid] === undefined) seen[c.uid] = seenN++; });
    shown.sort(function (x, y) { return seen[x.uid] - seen[y.uid]; });
    var scr = sp && sp.id === 'scramble';
    h += '<div class="panel stage"><h3>YOUR CALL <span>click a card to call it · click it again to take it back</span></h3><div class="hand">' + shown.map(function (c, i) {
      var called = b.staged.indexOf(c) >= 0, why = called ? null : D.whyNot(b, c), hd = D.def(c).hold, held = b.held.indexOf(c.uid) >= 0;
      return '<div class="hc' + (called ? ' called' : '') + '">' + cardHTML(c, called ?
          { attr: 'data-a="unstage" data-v="' + c.uid + '" title="' + (c.locked ? 'Already took effect' : 'Click to take it back') + '"', cls: c.locked ? 'locked-in' : '', key: i < 9 ? i + 1 : '', cost: c.paid } :
          { attr: 'data-a="play" data-v="' + c.uid + '"', disabled: !!why, why: why && why !== 'Unplayable' ? why : null, key: i < 9 ? i + 1 : '', cost: D.cost(b, c) }) +
        (called ? '<span class="hold called-tag">' + (c.locked ? 'IN EFFECT' : 'CALLED') + '</span>' :
          hd ? '<span class="hold auto">HOLDS</span>' : D.def(c).unplayable ? '<span class="hold auto">&nbsp;</span>' : '<button class="hold' + (held ? ' on' : '') + '" data-a="hold" data-v="' + c.uid + '">' + (held ? 'HELD' : 'HOLD') + '</button>') + '</div>'; }).join('') + '</div><div class="proj">';
    if (ev) {
      if (ev.sack) h += '<div class="big bad">BLITZ WILL SACK YOU: -6 YARDS, -3 MORALE</div><div class="notes">Use a Quick pass, Max Protect, Hot Route, or run the ball.</div>';
      else {
        h += '<div class="big ' + (ev.yards >= b.dist ? 'good' : '') + '">' + (b.revealed ? 'PROJECTED: ' : 'ON PAPER: ') + (ev.pct !== null ? ev.pct + '% FOR ' : '') + ev.yards + ' YDS' + (ev.yards >= toGoal ? ' · TOUCHDOWN' : ev.yards >= b.dist ? ' · 1ST DOWN' : '') + '</div>';
        h += '<div class="notes">' + (b.revealed ? '' : '<b class="gold">Before their call takes effect.</b> ') + (ev.hawk && ev.pct !== null && b.revealed ? '<span class="bad">An incompletion may be intercepted.</span> ' : '') + esc(ev.notes.join(' · ')) + '</div>';
      }
    } else h += '<div class="notes">You need exactly one Play card to snap.</div>';
    h += '</div><div class="ctl"><div class="energy" title="Energy: 2 per down. A correct read gives +1 next down, and 1 unspent energy carries over.">' + b.energy + '</div>' +
      '<button class="btn big" data-a="snap"' + (sp ? '' : ' disabled') + '>Snap<kbd>Space</kbd></button>' +
      '<button class="btn ghost' + (scr ? ' on' : '') + '" data-a="' + (scr ? 'unstage" data-v="-1' : 'scramble') + '" title="A free 1-yard gain that cannot be boosted">' + (scr ? 'Scramble called' : 'Scramble (free)') + '</button>' +
      (fg.ok ? '<button class="btn blue" data-a="fg">Field goal ' + fg.dist + ' yd · ' + fg.pct + '%</button>' : '') +
      (b.down === 4 ? '<button class="btn ghost" data-a="punt" title="Ends the drive with no morale loss">Punt</button>' : '') +
      '<span class="sp"></span><button class="btn ghost sm" data-a="speed">Animation: ' + (fastAnim ? 'off' : 'on') + '</button><div class="piles">Draw ' + b.draw.length + ' · Discard ' + b.discard.length + (b.exhaust.length ? ' · Exhausted ' + b.exhaust.length : '') +
      '<br>Uncalled cards are discarded. Hold ' + D.holdCap(b) + ' to keep it.</div></div></div></div></div>';
    return h;
  };
  R.reward = function () {
    var o = ctx.out;
    return topbar() + '<div class="center panel"><h2 class="good">VICTORY OVER ' + esc(ctx.opp.name).toUpperCase() + '</h2><p>+' + o.coins + ' coins' + (o.heal ? ' · +' + o.heal + ' morale' : '') + '</p>' +
      (o.star ? '<p><span class="star">★ ' + D.STARS[o.star].name + '</span> ' + D.STARS[o.star].text + '</p>' : '') +
      (ctx.picked ? '<p class="gold">' + esc(cname(ctx.picked)) + ' added to your deck.</p>' :
        '<h3 style="margin-top:18px">ADD A CARD TO YOUR DECK</h3><div class="cards">' + ctx.cards.map(function (id) { return cardHTML({ id: id }, { attr: 'data-a="take" data-v="' + id + '"' }); }).join('') + '</div>') +
      '<button class="btn' + (ctx.picked ? '' : ' ghost') + '" data-a="reward-done">' + (ctx.picked ? 'Continue' : 'Skip the card') + '</button></div>';
  };
  R.shop = function () {
    var s = ctx.stock;
    return topbar() + '<div class="center panel"><h2>TEAM SHOP</h2><p class="muted">You have ' + run.coins + ' coins.</p><div class="shoprow">' +
      s.cards.map(function (c, i) { return c.sold ? '' : cardHTML({ id: c.id }, { attr: 'data-a="buy" data-v="' + i + '"', price: c.price, disabled: run.coins < c.price }); }).join('') + '</div>' +
      '<div class="choices">' + (s.star && !s.star.sold ? '<button class="choice" data-a="buystar"' + (run.coins < s.star.price ? ' disabled' : '') + '><b>★ ' + D.STARS[s.star.id].name + ' — ' + s.star.price + ' coins</b><span>' + D.STARS[s.star.id].text + '</span></button>' : '') +
      '<button class="choice" data-a="remove"' + (run.coins < run.removeCost || ctx.removed ? ' disabled' : '') + '><b>Cut a card — ' + run.removeCost + ' coins</b><span>Remove a card from your deck for good. A thinner deck draws its best cards more often.</span></button></div>' +
      '<button class="btn" data-a="leave">Leave shop</button></div>';
  };
  R.rest = function () {
    var amt = Math.round(run.maxMorale * 0.3);
    return topbar() + '<div class="center panel"><h2>REST AREA</h2><p>The bus pulls over. One or the other.</p><div class="choices">' +
      '<button class="choice" data-a="rest-heal"><b>Rest</b><span>Heal ' + amt + ' morale (you have ' + run.morale + '/' + run.maxMorale + ').</span></button>' +
      '<button class="choice" data-a="rest-train"' + (run.deck.some(D.canUpgrade) ? '' : ' disabled') + '><b>Practice</b><span>Upgrade one card permanently.</span></button></div></div>';
  };
  var EVENTS = [
    { t: 'BOOSTER DINNER', d: 'A wealthy alum wants to show the team a good time.', c: [
      { l: 'Take the check', s: '+60 coins', f: function () { run.coins += 60; return 'You pocket 60 coins.'; } },
      { l: 'Team feast', s: 'Heal 12 morale', f: function () { heal(12); return 'Spirits are high. +12 morale.'; } }] },
    { t: 'TRANSFER PORTAL', d: 'Players are coming and going all over the league.', c: [
      { l: 'Cut a player', s: 'Remove a card from your deck', f: function () { return pickCard('CUT A CARD').then(function (c) { if (!c) return 'You kept everyone.'; run.deck.splice(run.deck.indexOf(c), 1); return D.def(c).name + ' is gone.'; }); } },
      { l: 'Add a transfer', s: 'Gain a random uncommon card', f: function () { var id = D.randomCards(run, 1, { u: 1 })[0]; run.deck.push(D.inst(id)); return cname(id) + ' joins your deck.'; } }] },
    { t: 'TWO-A-DAYS', d: 'The coaches want to double up on practice this week.', c: [
      { l: 'Grind', s: 'Upgrade 2 random cards. Lose 6 morale', f: function () { var c = D.util.shuffle(run.deck.filter(D.canUpgrade)).slice(0, 2); c.forEach(function (x) { x.up = true; }); hurt(6); return (c.length ? c.map(function (x) { return D.def(x).name; }).join(' and ') + ' upgraded.' : 'Nothing left to upgrade.') + ' -6 morale.'; } },
      { l: 'Take it easy', s: 'Nothing happens', f: function () { return 'A quiet week.'; } }] },
    { t: 'RIVAL\'S PLAYBOOK', d: 'Someone left a rival\'s playbook in the visitors\' locker room.', c: [
      { l: 'Study it', s: 'Gain a random rare card. Lose 5 morale', f: function () { var id = D.randomCards(run, 1, { r: 1 })[0]; run.deck.push(D.inst(id)); hurt(5); return cname(id) + ' joins your deck. The team feels uneasy: -5 morale.'; } },
      { l: 'Hand it back', s: '+5 maximum morale', f: function () { run.maxMorale += 5; heal(5); return 'Doing it the right way. +5 maximum morale.'; } }] },
    { t: 'ENERGY DRINK SPONSOR', d: 'A sponsor offers cash if the team drinks their product. It is not good for sleep.', c: [
      { l: 'Sign the deal', s: '+100 coins. Add a Fatigue card to your deck', f: function () { run.coins += 100; run.deck.push(D.inst('fatigue')); return '+100 coins. A Fatigue card is now in your deck.'; } },
      { l: 'Decline', s: 'Nothing happens', f: function () { return 'You pass.'; } }] },
    { t: 'FILM SESSION', d: 'A free evening in the film room.', c: [
      { l: 'Self-scout', s: 'Upgrade a card of your choice', f: function () { return pickCard('UPGRADE A CARD', D.canUpgrade).then(function (c) { if (!c) return 'You watched cartoons instead.'; c.up = true; return D.def(c).name + ' upgraded.'; }); } },
      { l: 'Scout the league', s: '+40 coins from selling your notes', f: function () { run.coins += 40; return '+40 coins.'; } }] },
  ];
  R.event = function () {
    var e = EVENTS[ctx.ev];
    return topbar() + '<div class="center panel"><h2>' + e.t + '</h2><p>' + esc(e.d) + '</p>' +
      (ctx.result ? '<p class="gold">' + esc(ctx.result) + '</p><button class="btn" data-a="leave">Continue</button>' :
        '<div class="choices">' + e.c.map(function (c, i) { return '<button class="choice" data-a="event" data-v="' + i + '"><b>' + c.l + '</b><span>' + c.s + '</span></button>'; }).join('') + '</div>') + '</div>';
  };
  R.end = function () {
    var r = ctx.run, i = ctx.info, won = r.over === 'won';
    return '<div class="center panel" style="margin-top:6vh"><h2 class="' + (won ? 'good' : 'bad') + '">' + (won ? 'CHAMPIONS OF EVERY LEAGUE' : r.over === 'boss' ? 'ELIMINATED IN THE CHAMPIONSHIP' : 'THE LOCKER ROOM IS LOST') + '</h2>' +
      '<p class="muted">' + (D.TEAMS[r.team] || D.TEAMS.balanced).name + '</p><p>' + (won ? 'You beat The Monolith. Nothing left to prove.' : 'Your season ended in the ' + D.LEAGUES[Math.min(3, r.act - 1)] + ' league.') + '</p>' +
      '<div class="kv" style="max-width:300px;margin:14px auto;text-align:left"><b>Stops made</b><span>' + r.stats.nodes + '</span><b>Games won</b><span>' + r.stats.wins + '</span><b>Championships</b><span>' + r.stats.bosses + '</span><b>XP earned</b><span>+' + i.xp + '</span></div>' +
      (i.unlocked.length ? '<h3>NEW CARDS UNLOCKED FOR FUTURE SEASONS</h3><div class="cards">' + i.unlocked.map(function (id) { return cardHTML({ id: id }); }).join('') + '</div>' :
        (i.next ? '<p class="muted">Next unlock at ' + i.next + ' XP (you have ' + ST.meta.xp + ').</p>' : '')) +
      '<button class="btn big" data-a="title">Main menu</button></div>';
  };
  R.collection = function () {
    var tier = D.unlockTier(ST.meta), h = '<div class="top"><span class="lg">CARD COLLECTION</span><span class="sp"></span><button class="btn ghost" data-a="title">Back</button></div>';
    ['play', 'motion', 'boost', 'power'].forEach(function (t) {
      h += '<div class="panel" style="margin-bottom:12px"><h3>' + D.TYPE_LABEL[t].toUpperCase() + ' CARDS</h3><div class="cards">';
      Object.keys(D.CARDS).forEach(function (id) {
        var c = D.CARDS[id];
        if (c.type !== t || c.rar === 'x') return;
        var locked = (c.lock || 0) > tier;
        h += '<div>' + cardHTML({ id: id }, { cls: locked ? 'locked' : '' }) + (locked ? '<div class="muted" style="font-size:11px;margin-top:4px">Unlocks at ' + D.UNLOCK_XP[c.lock - 1] + ' XP</div>' : '') + '</div>';
      });
      h += '</div></div>';
    });
    return h;
  };
  function render() {
    $('app').innerHTML = R[screen]();
    if (screen === 'battle' && B) { D.FV.color = oppColor(B.opp); D.FV.show($('fv'), B); save(); }
  }
  function oppColor(o) { var c = ['#8a1f1f', '#1f5f8a', '#6a3d9a', '#2a2a2a', '#b5651d', '#0e7c86']; var n = 0; for (var i = 0; i < o.name.length; i++) n += o.name.charCodeAt(i); return o.act === 4 ? '#2a2a2a' : c[n % c.length]; }

  // ---------- flow ----------
  function helpHTML() {
    return '<div class="help"><h2>HOW TO PLAY</h2><ul>' +
      '<li><b>The season.</b> Pick a path through each league\'s map: games, tougher Rival games, shops, rest areas and events, ending in a championship. Win four leagues to win the run.</li>' +
      '<li><b>Your team.</b> Each season starts by picking a team: balanced Pro-Style, run-heavy Ground &amp; Pound, short-passing West Coast or deep-passing Air Raid. Each has its own starting deck, strengths and weaknesses.</li>' +
      '<li><b>A game.</b> Score the target number of points within the listed number of drives. Each down is one turn.</li>' +
      '<li><b>A down.</b> You draw up to 5 cards and get <b>2 energy</b>. Build a call around exactly one <b>Play</b>, then Snap. Unused cards are discarded, except one you choose to <b>Hold</b> and cards that say Hold.</li>' +
      '<li><b>Card types.</b> <b>Plays</b> gain yards. <b>Motions</b> and <b>Boosts</b> modify the play, and each only fits certain plays. At most two Motions per down. <b>Powers</b> last the whole game.</li>' +
      '<li><b>Read the defense.</b> The field shows their personnel and how they line up, never the call. Every call has a strength that shuts plays down and a weak spot that boosts them, so the same play can gain 2 yards or 8.</li>' +
      '<li><b>Call your read.</b> Tap the call you think it is. If you are right you get +1 energy next down. A Motion that says "Reveal" shows the call for certain, but you give up the read bonus. Better teams line up in a look that lies.</li>' +
      '<li><b>More energy.</b> Correct reads, 1 unspent energy carried over, cards like Hurry Up and Check With Me, and Stars.</li>' +
      '<li><b>They adapt.</b> From College on, calling the same kind of play twice in a row costs yards, and new calls punish your favorite play and your Ground and Air stacks.</li>' +
      '<li><b>Ground and Air.</b> Every run builds Ground and every deep pass builds Air. Play-action spends Ground for big bonuses; Draw Play and Shot Play feed on Air.</li>' +
      '<li><b>Morale</b> is your health. Sacks, turnovers and losing games drain it. Losing a championship ends the season.</li>' +
      '<li><b>Between games.</b> Wins pay coins and a choice of card. Rivals and bosses award Stars, permanent bonuses for the run. Each season earns XP that unlocks new cards for later seasons.</li></ul>' +
      '<p class="muted">Keys: 1–9 play a card · Space snap · S scramble.</p></div>';
  }
  function startGame(id) {
    var n = run.map.nodes[id];
    modal('<h2>' + (n.type === 'boss' ? 'CHAMPIONSHIP: ' : n.type === 'elite' ? 'RIVAL: ' : '') + esc(n.opp.name).toUpperCase() + '</h2>' + oppInfo(n.opp) +
      (n.type === 'boss' ? '<p class="bad">Lose this one and the season is over.</p>' : '<p class="muted">Fall short and you lose morale, but the season goes on.</p>'),
      [{ label: 'Back', cls: 'ghost' }, { label: 'Kick off' }]).then(function (i) {
        if (i !== 1) return;
        B = D.startBattle(run, n.opp); go('battle', { node: id });
      });
  }
  function enter(id) { D.enterNode(run, id); }
  function finishGame() {
    var node = ctx.node, n = run.map.nodes[node], opp = B.opp, score = B.score, out = D.finishBattle(run, B);
    enter(node); B = null; ST.battle = null;
    if (out.won) { save(); return go('reward', { out: out, opp: opp, cards: D.rewardCards(run, opp.kind), boss: n.type === 'boss' }); }
    if (run.over) return endRun();
    save();
    modal('<h2 class="bad">DEFEAT</h2><p>' + esc(opp.name) + ' held you to ' + score + ' of the ' + opp.target + ' points you needed.</p><p>The loss costs <b class="bad">' + out.loss + ' morale</b>. You have ' + run.morale + ' left.</p>', [{ label: 'Back on the bus' }]).then(function () { go('map'); });
  }
  function endRun() {
    var snap = run, info = D.endRun(ST);
    run = null; D.saveAll(ST);
    go('end', { run: snap, info: info });
  }
  function resultText(res) {
    var e = res.ev, title, cls = '', sub = [];
    if (res.type === 'fg') { title = res.good ? res.dist + '-YD FIELD GOAL IS GOOD +3' : res.dist + '-YD FIELD GOAL NO GOOD'; cls = res.good ? 'good' : 'bad'; }
    else if (res.type === 'punt') title = 'PUNT';
    else {
      if (res.type === 'sack') { title = 'SACKED! -6 YARDS'; cls = 'bad'; }
      else if (res.type === 'int') { title = 'INTERCEPTED!'; cls = 'bad'; }
      else if (res.type === 'inc') { title = 'INCOMPLETE'; cls = 'bad'; }
      else if (res.td) { title = 'TOUCHDOWN! +7'; cls = 'good'; }
      else { title = (res.yards > 0 ? '+' + res.yards + ' YARDS' : res.yards === 0 ? 'NO GAIN' : res.yards + ' YARDS') + (res.first ? ' · 1ST DOWN' : ''); cls = res.first || res.yards >= 5 ? 'good' : res.yards <= 1 ? 'bad' : ''; }
      sub.push('They were in ' + D.INTENTS[res.intent].name + (res.lied && res.wasHidden ? ' (the look was a lie)' : ''));
      if (res.guess) sub.push(res.goodRead ? 'Good read: +' + (D.has(run, 'reader') ? 2 : 1) + ' energy' : 'You read ' + D.INTENTS[res.guess].name);
      if (res.penalty) sub.push('Penalty flag -' + res.penalty);
      if (res.banned) sub.push('They adjust: ' + D.TAG_LABEL[res.banned] + ' x0.5 from now on');
      if (res.driveOver === 'downs') sub.push('Turnover on downs');
      if (res.driveOver === 'safety') sub.push('Safety');
    }
    if (res.morale) sub.push('-' + res.morale + ' morale');
    if (B.over) sub.push(B.over === 'win' ? 'Target reached!' : 'Out of drives');
    else if (res.driveOver) sub.push('Next drive starts at your ' + B.opp.start);
    return '<div class="toast ' + cls + '">' + title + '</div><div class="sub">' + esc(sub.join(' · ')) + '</div>';
  }
  function showResult(res, pre) {
    busy = true;
    var f = $('field');
    $('battle').classList.add('busy');
    function done() {
      if (!busy) return;
      f.insertAdjacentHTML('beforeend', resultText(res));
      f.setAttribute('data-a', 'advance'); f.style.cursor = 'pointer';
      busyTimer = setTimeout(advance, res.driveOver ? 2400 : 1700);
    }
    if (res.ev && pre) D.FV.animate($('fv'), pre, res, fastAnim).then(done); else done();
  }
  function advance() {
    if (!busy) return;
    busy = false; clearTimeout(busyTimer);
    if (B.over) return finishGame();
    render();
    if (B.msgs.length) B.msgs = [];
  }
  function act(a, v) {
    if (a === 'help') return modal(helpHTML(), [{ label: 'Got it' }], true);
    if (a === 'guide') return modal(guideHTML(), [{ label: 'Close' }], true);
    if (a === 'speed') { fastAnim = !fastAnim; return render(); }
    if (a === 'title') return go('title');
    if (a === 'collection') return go('collection');
    if (a === 'continue') { run = ST.run; if (ST.battle) { B = D.unpackBattle(ST.battle, run); return go('battle', { node: ST.battle.node }); } return go('map'); }
    if (a === 'new') {
      var begin = function () { go('team'); };
      if (ST.run) return modal('<h2>START OVER?</h2><p>Your season in progress will be abandoned.</p>', [{ label: 'Cancel', cls: 'ghost' }, { label: 'New season', cls: 'red' }]).then(function (i) { if (i === 1) begin(); });
      return begin();
    }
    if (a === 'pickteam') { B = null; ST.battle = null; run = D.newRun(ST.meta, v); save(); go('map'); if (!ST.meta.runs) modal(helpHTML(), [{ label: 'Start the season' }], true); return; }
    if (a === 'deck') return modal('<h2>YOUR DECK (' + run.deck.length + ')</h2><div class="cards">' + run.deck.slice().sort(function (x, y) { return D.def(x).type.localeCompare(D.def(y).type) || D.def(x).name.localeCompare(D.def(y).name); }).map(function (c) { return cardHTML(c); }).join('') + '</div>', [{ label: 'Close' }], true);
    if (a === 'quit') return modal('<h2>BACK TO THE MENU?</h2><p>' + (screen === 'battle' ? 'Your game is saved at this down.' : 'Your season is saved.') + '</p>', [{ label: 'Stay', cls: 'ghost' }, { label: 'Menu' }]).then(function (i) { if (i === 1) { if (busy) { busy = false; clearTimeout(busyTimer); } if (B && B.over) { finishGame(); if (screen !== 'end') go('title'); return; } save(); B = null; screen = 'title'; ctx = {}; render(); } });
    if (a === 'node') {
      var n = run.map.nodes[v];
      if (D.available(run).indexOf(v) < 0) return;
      if (n.opp) return startGame(v);
      if (n.type === 'shop') return go('shop', { node: v, stock: D.genShop(run) });
      if (n.type === 'rest') return go('rest', { node: v });
      return go('event', { node: v, ev: D.util.ri(EVENTS.length) });
    }
    if (a === 'leave') { enter(ctx.node); save(); return go('map'); }
    // battle
    if (screen === 'battle') {
      if (a === 'advance') return advance();
      if (busy) return;
      if (a === 'play') { if (D.playCard(B, +v)) { render(); if (B.msgs.length) { var m = B.msgs.join(' '); B.msgs = []; $('field').insertAdjacentHTML('beforeend', '<div class="toast good">' + esc(m) + '</div>'); } } return; }
      if (a === 'unstage') { if (D.unstage(B, +v)) render(); return; }
      if (a === 'hold') { D.toggleHold(B, +v); return render(); }
      if (a === 'guess') { D.setGuess(B, v); return render(); }
      if (a === 'scramble') { D.stageScramble(B); return render(); }
      if (a === 'snap' || a === 'fg' || a === 'punt') {
        if (a === 'snap' && !D.stagedPlay(B)) return;
        var pre = { ballOn: B.ballOn, dist: B.dist, look: B.intent.look, pkg: B.intent.pkg };
        var res = a === 'snap' ? D.snap(B) : a === 'fg' ? D.kickFG(B) : D.punt(B);
        if (run.morale <= 0) B.over = 'loss';
        save();
        return showResult(res, pre);
      }
    }
    if (a === 'take') { run.deck.push(D.inst(v)); ctx.picked = v; save(); return render(); }
    if (a === 'reward-done') {
      if (!ctx.boss) { save(); return go('map'); }
      D.nextAct(run);
      if (run.over) return endRun();
      save(); go('map');
      return modal('<h2 class="good">PROMOTED</h2><p>You won the ' + D.LEAGUES[run.act - 2] + ' championship. Welcome to the <b>' + D.LEAGUES[run.act - 1] + '</b> league. The defenses here are tougher and hide more.</p>', [{ label: 'Bring it on' }]);
    }
    if (a === 'buy') { var c = ctx.stock.cards[+v]; if (run.coins >= c.price && !c.sold) { run.coins -= c.price; c.sold = true; run.deck.push(D.inst(c.id)); } return render(); }
    if (a === 'buystar') { var s = ctx.stock.star; if (run.coins >= s.price) { run.coins -= s.price; s.sold = true; run.stars.push(s.id); } return render(); }
    if (a === 'remove') return pickCard('CUT A CARD', null, 'It costs ' + run.removeCost + ' coins.').then(function (c2) { if (c2) { run.deck.splice(run.deck.indexOf(c2), 1); run.coins -= run.removeCost; run.removeCost += 25; ctx.removed = true; } render(); });
    if (a === 'rest-heal') { heal(Math.round(run.maxMorale * 0.3)); enter(ctx.node); save(); return go('map'); }
    if (a === 'rest-train') return pickCard('UPGRADE A CARD', D.canUpgrade, 'Upgraded cards show their name in green with a +.').then(function (c3) { if (!c3) return; c3.up = true; enter(ctx.node); save(); go('map'); modal('<h2>UPGRADED</h2><div class="cards">' + cardHTML(c3) + '</div>', [{ label: 'Nice' }]); });
    if (a === 'event') { return Promise.resolve(EVENTS[ctx.ev].c[+v].f()).then(function (t) { ctx.result = t; render(); }); }
  }
  document.addEventListener('click', function (e) {
    var mb = e.target.closest('[data-mb]'); if (mb && modalResolve) return modalResolve(+mb.getAttribute('data-mb'));
    var pk = e.target.closest('[data-pick]'); if (pk && modalResolve) return modalResolve(pk.getAttribute('data-pick'));
    var el = e.target.closest('[data-a]');
    if (el && !el.disabled) act(el.getAttribute('data-a'), el.getAttribute('data-v'));
  });
  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (modalResolve) { if (e.key === 'Enter') { var bs = $('modal-box').querySelectorAll('[data-mb]'); if (bs.length) modalResolve(bs.length - 1); } return; }
    if (screen !== 'battle' || !B) return;
    if (busy) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); advance(); } return; }
    var n = parseInt(e.key, 10);
    var cards = document.querySelectorAll('.stage .hand .card');
    if (n >= 1 && n <= 9 && cards[n - 1]) { if (!cards[n - 1].disabled) cards[n - 1].click(); }
    else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); act('snap'); }
    else if (e.key === 's' || e.key === 'S') act('scramble');
  });
  render();
  D._ui = { get run() { return run; }, get battle() { return B; }, get screen() { return screen; }, get busy() { return busy; }, state: ST, fast: function () { fastAnim = true; } };
})(window.AD = window.AD || {});
