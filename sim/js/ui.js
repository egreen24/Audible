/* AUDIBLE — UI controller: screens, game flow, input. */
(function (G) {
  'use strict';

  var S = G.loadSave();
  var g = null;          // current game
  var phase = 'none';    // call | presnap | reveal | anim | pat | wait
  var cur = null;        // current play context
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

  // ---------- Helpers ----------
  function show(id) {
    ['screen-hub', 'screen-playbook', 'screen-game', 'screen-post'].forEach(function (s) { $(s).classList.toggle('hidden', s !== id); });
    window.scrollTo(0, 0);
  }
  function ord(n) { return ['', '1st', '2nd', '3rd', '4th'][n] || n + 'th'; }
  function ddText() {
    if (g.twoPoint) return '2-PT TRY';
    var toGoal = 100 - g.ballOn;
    return ord(g.down) + ' & ' + (g.dist >= toGoal ? 'Goal' : g.dist);
  }
  function kindOf(p) {
    if (p.kind === 'option') return { cls: 'option', label: '2-Part' };
    if (p.kind === 'rpo') return { cls: 'rpo', label: 'RPO' };
    if (p.kind === 'run') return { cls: 'run', label: 'Run' };
    if ((p.tags || []).indexOf('screen') >= 0) return { cls: 'screen', label: 'Screen' };
    if ((p.tags || []).indexOf('pa') >= 0) return { cls: 'pa', label: 'Play-action' };
    return { cls: 'pass', label: 'Pass' };
  }
  function tierLabel(id) {
    if (G.BASE_PLAYS.indexOf(id) >= 0) return 'Base';
    var t = G.cardTier(id);
    return t === 0 ? 'Starter' : '★★★★'.slice(0, t);
  }
  function cardHTML(id, o) {
    o = o || {};
    var p = G.PLAYS[id], k = kindOf(p), f = G.FORMATIONS[p.form];
    var h = '<button class="card k-' + k.cls + (o.base ? ' base' : '') + (o.static ? ' static' : '') + (o.compact ? ' compact' : '') + '"' +
      (o.data ? ' ' + o.data : '') + (o.disabled ? ' disabled' : '') + '>';
    h += '<div class="ctop"><span>' + k.label + '</span><span class="tier">' + tierLabel(id) + (o.key ? '<kbd>' + o.key + '</kbd>' : '') + '</span></div>';
    h += '<div class="cname">' + esc(p.name) + '</div>';
    h += '<div class="cform">' + esc(p.form) + ' · ' + f.pers + ' pers.</div>';
    var hints = S.settings.playHints !== false || o.static;
    if (o.badge && hints) h += '<div class="mm">⚡ ' + esc(o.badge) + '</div>';
    h += G.diagramSVG(id);
    if (p.kind === 'option') {
      h += '<div class="opts"><div><b>' + esc(p.a.label) + ':</b> ' + esc(G.PLAYS[p.a.play].name) + '</div><div><b>' + esc(p.b.label) + ':</b> ' + esc(G.PLAYS[p.b.play].name) + '</div></div>';
      if (!o.compact) h += '<div class="cdesc">' + esc(p.desc) + '</div>';
    } else {
      if (!o.compact) h += '<div class="cdesc">' + esc(p.desc) + '</div>';
      if (hints) h += '<div class="gb"><div class="g">✓ ' + esc(p.good) + '</div><div class="b">✗ ' + esc(p.bad) + '</div></div>';
    }
    return h + '</button>';
  }

  // ---------- Modal ----------
  var modalButtons = null;
  function modal(html, buttons, wide) {
    return new Promise(function (resolve) {
      $('modal-body').innerHTML = html + '<div class="modal-actions">' + buttons.map(function (b, i) {
        return '<button class="btn ' + (b.cls || '') + '" data-mb="' + i + '">' + b.label + '</button>';
      }).join('') + '</div>';
      document.querySelector('.modal-box').classList.toggle('wide', !!wide);
      $('modal').classList.remove('hidden');
      modalButtons = function (i) {
        $('modal').classList.add('hidden'); modalButtons = null;
        resolve(i);
      };
      $('modal-body').querySelectorAll('[data-mb]').forEach(function (el) {
        el.addEventListener('click', function () { modalButtons(+el.getAttribute('data-mb')); });
      });
      var first = $('modal-body').querySelector('[data-mb]');
      if (first) first.focus();
    });
  }

  // ---------- HUB ----------
  function renderHub() {
    var unlocked = G.unlockedOpponent(S), html = '';
    ['High School', 'College', 'Pro', 'Legend'].forEach(function (lg, li) {
      html += '<div class="league"><div class="league-name">' + lg + '</div><div class="league-row">';
      G.OPPONENTS.forEach(function (o, i) {
        if (o.league !== lg) return;
        var beaten = S.beaten[i], locked = i > unlocked, next = i === unlocked && !beaten;
        html += '<button class="opp' + (beaten ? ' beaten' : '') + (next ? ' next' : '') + '" style="--c:' + o.color + '" data-opp="' + i + '"' + (locked ? ' disabled' : '') + '>' +
          '<span class="stars">' + '★★★★'.slice(0, o.tier) + '</span><span class="on">' + esc(o.name) + '</span><span class="ob">' + esc(o.blurb) + '</span>' +
          '<span class="os">' + (beaten ? '✓ Beaten — replay' : (locked ? 'Locked' : 'Play next')) + '</span></button>';
      });
      html += '</div></div>';
    });
    $('ladder').innerHTML = html;
    $('record').innerHTML = '<div class="points" style="color:var(--text);background:var(--panel2);border-color:var(--line)">Record: <b>' + S.record.w + '–' + S.record.l + '</b> · Opponents beaten: <b>' + S.beaten.filter(Boolean).length + '/12</b>' +
      (S.optionsUnlocked ? '<br><span style="color:var(--gold)">Two-part plays unlocked</span>' : '<br><span style="color:var(--muted);font-weight:400">Beat ' + G.OPPONENTS[G.OPTION_UNLOCK_AFTER].name + ' to unlock two-part plays</span>') + '</div>';
    $('upgrades').innerHTML = upgradesHTML();
    var counts = {};
    S.deck.forEach(function (id) { counts[id] = (counts[id] || 0) + 1; });
    $('deck-summary').innerHTML = '<div class="mini-list">' + Object.keys(counts).map(function (id) {
      var k = kindOf(G.PLAYS[id]).cls;
      return '<span class="chip ' + (k === 'screen' || k === 'pa' ? 'pass' : k) + '">' + esc(G.PLAYS[id].name) + (counts[id] > 1 ? ' ×' + counts[id] : '') + '</span>';
    }).join('') + '</div><p class="deckinfo">' + S.deck.length + ' cards + 2 base plays</p>';
    bindUpgrades($('upgrades'), renderHub);
  }
  function upgradesHTML() {
    var h = '';
    if (S.points > 0) h += '<div class="points">' + S.points + ' upgrade point' + (S.points > 1 ? 's' : '') + ' to spend</div>';
    Object.keys(G.UPGRADES).forEach(function (k) {
      var u = G.UPGRADES[k], lvl = S.upgrades[k], pips = '';
      for (var i = 0; i < G.UPGRADE_MAX; i++) pips += '<i class="pip' + (i < lvl ? ' on' : '') + '"></i>';
      h += '<div class="upg"><div><div class="un">' + u.name + '</div><div class="ud">' + u.desc + '</div></div><div class="pips">' + pips + '</div>' +
        '<button class="btn small" data-up="' + k + '"' + (S.points > 0 && lvl < G.UPGRADE_MAX ? '' : ' disabled') + '>+</button></div>';
    });
    return h;
  }
  function bindUpgrades(root, rerender) {
    root.querySelectorAll('[data-up]').forEach(function (b) {
      b.addEventListener('click', function () {
        var k = b.getAttribute('data-up');
        if (S.points > 0 && S.upgrades[k] < G.UPGRADE_MAX) { S.points--; S.upgrades[k]++; G.writeSave(S); rerender(); }
      });
    });
  }

  // ---------- PLAYBOOK ----------
  function renderPlaybook() {
    var n = S.deck.length, ok = n >= G.DECK_MIN && n <= G.DECK_MAX;
    $('deck-count').textContent = 'Deck: ' + n + ' / ' + G.DECK_MIN + '–' + G.DECK_MAX;
    $('deck-count').classList.toggle('bad', !ok);
    var ids = Object.keys(S.collection).sort(function (a, b) { return G.cardTier(a) - G.cardTier(b) || G.PLAYS[a].name.localeCompare(G.PLAYS[b].name); });
    var html = '';
    G.BASE_PLAYS.forEach(function (id) {
      html += '<div class="pb-item">' + cardHTML(id, { static: true, base: true }) + '<div class="pb-ctl">Base play — always in your hand</div></div>';
    });
    ids.forEach(function (id) {
      var inDeck = S.deck.filter(function (x) { return x === id; }).length, owned = S.collection[id];
      html += '<div class="pb-item">' + cardHTML(id, { static: true }) +
        '<div class="pb-ctl"><span>In deck <b style="color:var(--text)">' + inDeck + '</b> / owned ' + owned + '</span><span>' +
        '<button class="btn ghost small" data-rm="' + id + '"' + (inDeck ? '' : ' disabled') + '>−</button> ' +
        '<button class="btn small" data-add="' + id + '"' + (inDeck < owned && n < G.DECK_MAX ? '' : ' disabled') + '>+</button></span></div></div>';
    });
    $('playbook-grid').innerHTML = html;
    $('playbook-grid').querySelectorAll('[data-add]').forEach(function (b) {
      b.addEventListener('click', function () { S.deck.push(b.getAttribute('data-add')); G.writeSave(S); renderPlaybook(); });
    });
    $('playbook-grid').querySelectorAll('[data-rm]').forEach(function (b) {
      b.addEventListener('click', function () { var i = S.deck.indexOf(b.getAttribute('data-rm')); if (i >= 0) S.deck.splice(i, 1); G.writeSave(S); renderPlaybook(); });
    });
  }

  // ---------- GAME ----------
  function startGame(oi) {
    if (S.deck.length < G.DECK_MIN || S.deck.length > G.DECK_MAX) {
      modal('<h2>Fix your deck first</h2><p>Your deck needs ' + G.DECK_MIN + '–' + G.DECK_MAX + ' cards. It has ' + S.deck.length + '.</p>', [{ label: 'Open playbook' }]).then(function () { show('screen-playbook'); renderPlaybook(); });
      return;
    }
    G.Field.setSpeed(S.settings.speed);
    g = G.newGame(S, oi);
    $('sb-opp-name').textContent = g.opp.name.split(' ').slice(-1)[0].toUpperCase();
    $('pbp').innerHTML = '';
    $('pers').classList.add('hidden');
    show('screen-game');
    G.Field.setTeams(g.opp.name, g.opp.color);
    G.Field.clearPlayers();
    setBanner(null);
    updateBoard();
    $('controls').innerHTML = '';
    var o = g.opp;
    modal('<h2>vs ' + esc(o.name) + '</h2><p>' + esc(o.blurb) + '</p><p>You get <b>' + G.DRIVES + ' possessions</b>. ' + esc(o.name.split(' ').slice(-1)[0]) +
      ' get the ball first, and their drives are simulated. Outscore them.</p>' +
      '<p class="deckinfo">League: ' + o.league + ' · Defensive IQ ' + Math.round(o.iq * 100) + ' · Disguise ' + Math.round(o.disguise * 100) + '%</p>', [{ label: 'Kick off' }])
      .then(nextRound);
  }

  function updateBoard() {
    $('sb-you').textContent = g.score.you;
    $('sb-opp').textContent = g.score.cpu;
    $('sb-dd').textContent = g.ballOn ? ddText() : '';
    var drive = g.ot ? 'OT ' + g.ot : 'Drive ' + Math.max(1, g.round) + '/' + G.DRIVES;
    $('sb-info').innerHTML = '<b>' + drive + '</b> · Ball on <b>' + G.yardLabel(g.ballOn) + '</b> · Timeouts <b>' + g.timeouts + '</b> · Audible <b>' + g.audibles + '</b>';
    G.Field.setSituation(g.ballOn, g.twoPoint ? 0 : g.dist);
  }

  function setBanner(title, sub, detail, cls) {
    var b = $('banner');
    if (!title) { b.classList.add('hidden'); return; }
    b.className = 'banner' + (cls ? ' ' + cls : '');
    b.innerHTML = '<div class="bt">' + title + '</div>' + (sub ? '<div class="bs">' + sub + '</div>' : '') + (detail ? '<div class="bd">' + detail + '</div>' : '');
  }
  function pbp(text, cls, dd) {
    var li = document.createElement('li');
    if (cls) li.className = cls;
    li.innerHTML = (dd ? '<div class="dd">' + dd + '</div>' : '') + text;
    var ol = $('pbp');
    ol.insertBefore(li, ol.firstChild);
  }

  function renderScout() {
    var r = G.scoutReport(g, g.pkg), h = '';
    h += '<div class="deckinfo" style="margin-bottom:6px">' + (g.pkg ? 'Calls from <b style="color:var(--text)">' + G.PACKAGES[g.pkg].label + '</b>' : 'Tendencies') + ' on ' + ddText() + (g.ballOn >= 80 ? ' in the red zone' : '') + '</div>';
    r.list.forEach(function (e) {
      var d = G.DEFENSES[e.id], pct = r.fuzzy ? '~' + Math.round(e.pct * 10) * 10 + '%' : Math.round(e.pct * 100) + '%';
      h += '<div class="scout-row" title="' + esc(d.note) + '"><span>' + esc(d.name) + '</span><span class="bar"><i style="width:' + Math.round(e.pct * 100) + '%"></i></span><span class="pct">' + pct + '</span></div>';
    });
    h += '<div class="scout-sub">Pressure ' + Math.round(r.blitz * 100) + '% · Man ' + Math.round(r.man * 100) + '% · Disguise ' + Math.round(g.opp.disguise * 100) + '%</div>';
    if (r.fuzzy) h += '<div class="scout-sub">Pro scouting is fuzzy: they hide tendencies well.</div>';
    if (r.note) h += '<div class="scout-note">' + esc(r.note) + '</div>';
    $('scout').innerHTML = h;
  }

  function nextRound() {
    g.round++;
    if (g.round > G.DRIVES) return endRegulation();
    var cd = G.simCpuDrive(g, g.nextCpuStart);
    updateBoard();
    pbp(cd.text, cd.points ? 'score' : 'drive', g.opp.name + ' possession');
    var msg = '<h2>' + esc(g.opp.name) + ' possession</h2><p>' + esc(cd.text) + '</p><p class="big-result ' + (cd.points ? 'bad' : 'good') + '">YOU ' + g.score.you + ' — ' + g.score.cpu + ' ' + esc(g.opp.name.split(' ').slice(-1)[0].toUpperCase()) + '</p>';
    var start = cd.userStart;
    msg += '<p>You take over at your ' + (start <= 50 ? 'own ' + start : 'opponent\'s ' + (100 - start)) + '.</p>';
    if (g.round === G.DRIVES) {
      var diff = g.score.cpu - g.score.you;
      msg += '<p style="color:var(--gold)"><b>Final possession.</b> ' + (diff > 8 ? 'You trail by ' + diff + ' — you can\'t catch up on this drive.' : diff > 3 ? 'You need a touchdown' + (diff > 6 ? ' and a two-point conversion' : '') + '.' : diff > 0 ? 'A field goal ' + (diff === 3 ? 'ties it' : 'won\'t be enough') + ', a touchdown wins it.' : diff === 0 ? 'Any score wins it.' : 'You lead — run out the clock or score again.') + '</p>';
    }
    modal(msg, [{ label: 'Take the field' }]).then(function () { beginDrive(start); });
  }
  function beginDrive(start) {
    G.startUserDrive(g, start);
    G.Field.clearPlayers();
    pbp('Your drive starts at ' + G.yardLabel(start), 'drive');
    setBanner(null);
    updateBoard();
    renderCall();
  }

  function endRegulation() {
    if (g.score.you === g.score.cpu) return startOT();
    gameOver();
  }
  function startOT() {
    g.ot++;
    modal('<h2>Overtime' + (g.ot > 1 ? ' ' + g.ot : '') + '</h2><p>Tied ' + g.score.you + '–' + g.score.cpu + '. You get the ball at their 25 first; then they get a possession from the same spot. If it\'s still tied, you go again.</p>', [{ label: 'Let\'s go' }])
      .then(function () { beginDrive(75); });
  }

  // ---------- Call phase ----------
  var huddleTimer = null;
  function renderCall(afterPlay) {
    phase = 'call'; cur = null;
    var newPkg = !g.pkg, prevPkg = g.lastPkg;
    if (!g.pkg) g.pkg = G.choosePackage(g);
    renderPersonnel(newPkg && prevPkg && prevPkg !== g.pkg);
    g.lastPkg = g.pkg;
    clearTimeout(huddleTimer);
    if (afterPlay && S.settings.speed) huddleTimer = setTimeout(function () { if (phase === 'call') G.Field.showHuddle(g.pkg); }, 1500 / S.settings.speed);
    else G.Field.showHuddle(g.pkg);
    renderScout();
    updateBoard();
    var hand = g.deck.hand, h = '';
    h += '<div class="phase-title"><h3>Call a play — ' + ddText() + ' at ' + G.yardLabel(g.ballOn) + '</h3><span class="deckinfo">Draw pile ' + g.deck.draw.length + ' · Discard ' + g.deck.discard.length + '</span></div>';
    h += '<div class="hand">';
    for (var i = 0; i < G.HAND_SIZE; i++) {
      var c = hand[i];
      h += c ? cardHTML(c.id, { key: i + 1, data: 'data-hand="' + c.uid + '"', badge: mmBadge(c.id) }) : '<div></div>';
    }
    h += '<div class="sep"></div>';
    G.BASE_PLAYS.forEach(function (id, j) { h += cardHTML(id, { key: G.HAND_SIZE + j + 1, base: true, compact: true, data: 'data-base="' + id + '"', badge: mmBadge(id) }); });
    h += '</div><div class="special-row">';
    if (!g.twoPoint) {
      var fgd = G.fgDistance(g), pct = G.fgChance(fgd);
      if (pct > 0 && (g.down === 4 || g.ballOn >= 55)) h += '<button class="btn blue" data-sp="fg">Field goal · ' + fgd + ' yds · ' + Math.round(pct * 100) + '%<kbd>F</kbd></button>';
      if (g.down === 4 && !g.ot) h += '<button class="btn ghost" data-sp="punt">Punt<kbd>P</kbd></button>';
      if (G.isFinalDrive(g) && g.score.you > g.score.cpu) h += '<button class="btn" data-sp="kneel">Victory formation (end game)<kbd>K</kbd></button>';
    }
    h += '<span class="spacer"></span><button class="btn ghost" data-sp="timeout"' + (g.timeouts ? '' : ' disabled') + '>Timeout: redraw hand (' + g.timeouts + ')<kbd>T</kbd></button></div>';
    $('controls').innerHTML = h;
    $('controls').querySelectorAll('[data-hand]').forEach(function (el) {
      el.addEventListener('click', function () { var uid = +el.getAttribute('data-hand'); var c = hand.filter(function (x) { return x.uid === uid; })[0]; choose({ id: c.id, uid: uid }); });
    });
    $('controls').querySelectorAll('[data-base]').forEach(function (el) {
      el.addEventListener('click', function () { choose({ id: el.getAttribute('data-base') }); });
    });
    $('controls').querySelectorAll('[data-sp]').forEach(function (el) {
      el.addEventListener('click', function () { special(el.getAttribute('data-sp')); });
    });
  }

  function mmBadge(id) {
    if (!g.pkg || S.settings.playHints === false) return null;
    var p = G.PLAYS[id], mm = G.pkgMismatch(G.FORMATIONS[p.form].pers, g.pkg);
    if (!mm) return null;
    var runish = p.kind === 'run' || p.kind === 'rpo' || p.kind === 'option', passish = p.kind !== 'run';
    if ((mm.run > 0 && runish) || (mm.pass > 0 && passish)) return mm.short;
    return null;
  }
  function renderPersonnel(changed) {
    var el = $('pers');
    if (!g || !g.pkg) { el.classList.add('hidden'); return; }
    var P = G.PACKAGES[g.pkg], groups = [['DL', P.dl], ['LB', P.lb], ['CB', Math.min(2, P.cb)], ['NB/DB', Math.max(0, P.cb - 2)], ['S', P.s]];
    el.style.setProperty('--c', g.opp.color === '#111111' ? '#8a8a8a' : g.opp.color);
    el.innerHTML = '<div class="ph">Defensive personnel</div><div class="pn">' + P.label.toUpperCase() + '<span>' + P.front + '</span></div>' +
      '<div class="groups">' + groups.filter(function (x) { return x[1] > 0; }).map(function (x) {
        return '<span class="grp">' + x[0] + ' ' + new Array(x[1] + 1).join('<i></i>') + '</span>';
      }).join('') + '</div>' +
      (S.settings.persHints !== false ? '<div class="pl">' + esc(P.strong) + '</div><div class="pl atk">⚡ ' + esc(P.attack) + '</div>' : '') +
      (changed ? '<div class="pchg">↻ Substitution: they changed personnel</div>' : '');
    el.classList.remove('hidden');
  }
  function special(kind) {
    if (phase !== 'call') return;
    if (kind === 'timeout') { if (G.useTimeout(g)) { pbp('Timeout — new hand drawn', 'drive'); renderCall(); } return; }
    if (kind === 'kneel') { pbp('Victory formation.', 'drive'); return gameOver(); }
    phase = 'anim'; $('controls').innerHTML = ''; $('pers').classList.add('hidden'); clearTimeout(huddleTimer);
    if (kind === 'fg') {
      var res = G.kickFG(g);
      G.Field.kickAnim(g.ballOn, 110, res.good).then(function () {
        updateBoard();
        setBanner(res.good ? res.dist + '-yard field goal is GOOD' : res.dist + '-yard field goal is NO GOOD', null, null, res.good ? 'good' : 'bad');
        pbp(res.dist + '-yard FG ' + (res.good ? 'GOOD' : 'no good'), res.good ? 'score' : 'to', ddText());
        afterUserDrive(res.good ? 'Field goal is good.' : 'The kick missed.');
      });
    } else if (kind === 'punt') {
      var from = g.ballOn, pr = G.punt(g);
      G.Field.kickAnim(from, Math.min(108, 100 - g.nextCpuStart + 0.01), null).then(function () {
        setBanner('Punt', pr.text);
        pbp(pr.text, 'drive', ddText());
        afterUserDrive(pr.text);
      });
    }
  }

  function choose(choice) {
    if (phase !== 'call') return;
    var p = G.PLAYS[choice.id], pers = G.FORMATIONS[p.form].pers;
    var defId = G.chooseDefense(g, pers, g.pkg), look = G.makeLook(g, defId);
    clearTimeout(huddleTimer);
    cur = { choice: choice, card: p, defId: defId, look: look, form: p.form };
    presnap();
  }
  function presnap() {
    phase = 'presnap';
    setBanner(null);
    var box = G.Field.showPresnap(cur.form, cur.defId, cur.look);
    if (S.settings.routes !== false && cur.card.kind !== 'option') G.Field.setRoutes(cur.choice.id);
    cur.box = box;
    if (!S.settings.presnap && !(cur.card.kind === 'option')) { G.Field.wait(350).then(snap); $('controls').innerHTML = ''; return; }
    var p = cur.card, h = '<div class="presnap"><div><div class="calln">Your call: <b style="color:var(--text)">' + esc(p.name) + '</b> · ' + esc(p.form) + ' · ' + G.PERS_LABEL[G.FORMATIONS[p.form].pers] + '</div>' +
      '<div class="look">Defense shows: ' + G.lookText(cur.look, box) + '</div>' +
      '<div class="deckinfo">' + (g.opp.disguise > 0 ? 'This opponent disguises about ' + Math.round(g.opp.disguise * 100) + '% of their looks.' : 'This opponent doesn\'t disguise coverages.') + '</div></div><div class="btns">';
    h += '<button class="btn" data-ps="snap">' + (p.kind === 'option' ? (p.motion === 'cadence' ? 'Dummy count' : 'Send motion') : 'Snap') + '<kbd>Space</kbd></button>';
    if (!cur.audibled && g.audibles > 0 && !cur.choice.base && G.BASE_PLAYS.indexOf(cur.choice.id) < 0) {
      G.BASE_PLAYS.forEach(function (id, i) { h += '<button class="btn ghost" data-aud="' + id + '">Audible: ' + G.PLAYS[id].name + '<kbd>' + 'AS'[i] + '</kbd></button>'; });
    }
    h += '</div>';
    var tg = G.targetsFor(cur.choice.id);
    if (tg.length) {
      if (!cur.target) cur.target = p.target;
      var shown = G.Field.defenseFor(cur.defId, cur.look, cur.form, g.ballOn);
      cur.mu = G.matchups(g, cur.choice.id, shown, cur.look.press ? 1 : 0.5);
      h += '<div class="targets"><div class="th">Primary target <span>— the first read. If that receiver is covered, the QB works through the others.</span></div><div class="tgt-row">';
      tg.forEach(function (slot, i) {
        var m = cur.mu[slot], design = slot === p.target, depth = G.routeDepth(cur.choice.id, slot);
        h += '<button class="tgt' + (slot === cur.target ? ' on' : '') + '" data-tgt="' + slot + '"><div class="tn">' + slot.replace('2', '') + (design ? '<small>DESIGN</small>' : '') + '</div>' +
          '<div class="tv">vs ' + G.DEF_TYPE_NAME[m.dtype] + ' · ' + Math.round(depth) + ' yd route</div>' +
          (S.settings.playHints !== false ? '<div class="tr ' + m.label + '">' + m.label + '</div>' : '') + '</button>';
      });
      h += '</div></div>';
      G.Field.setFocus(cur.target);
    }
    h += '</div>';
    $('controls').innerHTML = h;
    $('controls').querySelectorAll('[data-tgt]').forEach(function (b) { b.addEventListener('click', function () { setTarget(b.getAttribute('data-tgt')); }); });
    $('controls').querySelector('[data-ps]').addEventListener('click', snap);
    $('controls').querySelectorAll('[data-aud]').forEach(function (b) { b.addEventListener('click', function () { audible(b.getAttribute('data-aud')); }); });
  }
  function setTarget(slot) {
    if (phase !== 'presnap') return;
    cur.target = slot;
    G.Field.setFocus(slot);
    $('controls').querySelectorAll('[data-tgt]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-tgt') === slot); });
  }
  function audible(id) {
    if (phase !== 'presnap' || g.audibles <= 0) return;
    g.audibles--;
    pbp('Audible to ' + G.PLAYS[id].name + ' (card returned to hand)', 'drive');
    cur.audibled = true;
    cur.choice = { id: id, audible: true };
    cur.card = G.PLAYS[id]; cur.form = cur.card.form; cur.target = null;
    updateBoard();
    presnap();
  }
  function snap() {
    if (phase !== 'presnap') return;
    phase = 'anim';
    $('controls').innerHTML = '';
    var p = cur.card;
    if (p.kind === 'option') {
      var r = G.motionRead(g, p, cur.defId);
      cur.read = r;
      G.Field.animateMotion(p, r.read).then(function () { reveal(); });
    } else runPlay(cur.choice.id, { target: cur.target });
  }
  function reveal() {
    phase = 'reveal';
    var p = cur.card, r = cur.read;
    var h = '<div class="read-box"><h3>Post-motion read</h3><div class="read">' + esc(r.text) + '</div><div class="read-opts">';
    ['a', 'b'].forEach(function (k, i) {
      var o = p[k], sp = G.PLAYS[o.play];
      h += '<button class="read-opt" data-ro="' + k + '"><div class="rw">' + esc(o.label) + '<kbd>' + (i + 1) + '</kbd></div><div class="rn">' + esc(sp.name) + '</div><div class="rd">✓ ' + esc(o.when) + ' read</div></button>';
    });
    h += '</div></div>';
    $('controls').innerHTML = h;
    var showRoutes = S.settings.routes !== false;
    function preview(k) {
      if (!showRoutes || phase !== 'reveal') return;
      G.Field.setRoutes(p[k].play);
      $('controls').querySelectorAll('[data-ro]').forEach(function (b) { b.classList.toggle('showing', b.getAttribute('data-ro') === k); });
    }
    $('controls').querySelectorAll('[data-ro]').forEach(function (b) {
      var k = b.getAttribute('data-ro');
      b.addEventListener('click', function () { pickOption(k); });
      b.addEventListener('mouseenter', function () { preview(k); });
      b.addEventListener('focus', function () { preview(k); });
    });
    if (showRoutes) {
      $('controls').querySelector('.read-box').insertAdjacentHTML('beforeend', '<div class="deckinfo" style="margin-top:8px">Routes on the field show the highlighted option. Hover the other option to compare.</div>');
      preview(r.suggested);
    }
  }
  function pickOption(k) {
    if (phase !== 'reveal') return;
    phase = 'anim'; $('controls').innerHTML = '';
    cur.optPick = k;
    runPlay(cur.card[k].play, { motion: true });
  }

  function runPlay(playId, extra) {
    var ddBefore = ddText() + ' at ' + G.yardLabel(g.ballOn);
    var o = G.resolve(g, playId, cur.defId, extra);
    o.cardId = cur.choice.id;
    if (cur.choice.uid && !cur.audibled) G.discardCard(g, cur.choice.uid);
    var animId = o.playId;
    G.Field.animatePlay(o, cur.defId, G.PLAYS[animId].form).then(function () {
      var res = G.applyOutcome(g, o);
      g.pkg = null;
      var d = G.DEFENSES[cur.defId];
      var detail = 'Defense: <b>' + d.name + '</b> (' + d.pkg + ')' + (!cur.look.truthful ? ' — the pre-snap look was a disguise!' : '') + ' · ' + esc(o.why);
      if (o.rpoRead) detail = esc(o.rpoRead) + ' ' + detail;
      if (cur.read && !cur.read.correct) detail += ' <span style="color:var(--red)">They fooled your motion read.</span>';
      var title = o.text, sub = null;
      if (res.first && !o.td) sub = 'FIRST DOWN';
      setBanner(esc(title), sub, detail, o.good ? 'good' : 'bad');
      var cls = o.td ? 'score' : (o.turnover ? 'to' : '');
      pbp(esc(o.text) + ' <span class="dd">vs ' + d.name + '</span>', cls, ddBefore);
      updateBoard();
      if (res.driveOver) return driveOver(res.reason, o);
      renderCall(true);
    });
  }

  function driveOver(reason, o) {
    phase = 'wait';
    if (reason === 'TD') return renderPAT();
    var msgs = {
      INT: 'Intercepted. ' + g.opp.name.split(' ').slice(-1)[0] + ' take over.',
      FUMBLE: 'Fumble lost. ' + g.opp.name.split(' ').slice(-1)[0] + ' take over.',
      DOWNS: 'Turnover on downs.',
      SAFETY: 'Safety! ' + g.opp.name.split(' ').slice(-1)[0] + ' get 2 points and the ball.',
      '2PT_GOOD': 'Two-point conversion is GOOD!',
      '2PT_FAIL': 'Two-point try fails.',
    };
    if (reason === '2PT_GOOD') pbp('Two-point conversion GOOD', 'score');
    if (reason === '2PT_FAIL') pbp('Two-point conversion failed', 'to');
    updateBoard();
    afterUserDrive(msgs[reason] || 'Drive over.');
  }
  function renderPAT() {
    phase = 'pat';
    var h = '<div class="presnap"><div><div class="look">Touchdown! Kick the extra point or go for two?</div><div class="deckinfo">Extra point: 95%. Two-point try: one play from the 2-yard line with any card in your hand.</div></div><div class="btns">' +
      '<button class="btn" data-pat="kick">Kick PAT<kbd>1</kbd></button><button class="btn ghost" data-pat="two">Go for 2<kbd>2</kbd></button></div></div>';
    $('controls').innerHTML = h;
    $('controls').querySelectorAll('[data-pat]').forEach(function (b) { b.addEventListener('click', function () { pat(b.getAttribute('data-pat')); }); });
  }
  function pat(kind) {
    if (phase !== 'pat') return;
    phase = 'anim'; $('controls').innerHTML = '';
    if (kind === 'kick') {
      var ok = G.patKick(g);
      g.ballOn = 98; updateBoard();
      G.Field.kickAnim(98, 110, ok).then(function () {
        pbp('Extra point ' + (ok ? 'good' : 'NO GOOD'), ok ? 'score' : 'to');
        g.nextCpuStart = 25; updateBoard();
        afterUserDrive(ok ? 'Touchdown and extra point.' : 'Touchdown, but the extra point missed.');
      });
    } else {
      g.twoPoint = true; g.ballOn = 98; g.down = 1; g.dist = 2; g.nextCpuStart = 25; g.pkg = null;
      G.Field.clearPlayers();
      renderCall();
    }
  }

  function afterUserDrive(msg) {
    phase = 'wait';
    g.pkg = null; $('pers').classList.add('hidden');
    g.twoPoint = false;
    updateBoard();
    var score = 'YOU ' + g.score.you + ' — ' + g.score.cpu + ' ' + g.opp.name.split(' ').slice(-1)[0].toUpperCase();
    if (g.ot) {
      var cd = G.simCpuDrive(g, 75, { ot: true });
      pbp(cd.text, cd.points ? 'score' : 'drive', g.opp.name + ' OT possession');
      updateBoard();
      return modal('<h2>Your OT possession</h2><p>' + esc(msg) + '</p><h2 style="margin-top:14px">' + esc(g.opp.name) + ' answer</h2><p>' + esc(cd.text) + '</p><p class="big-result">YOU ' + g.score.you + ' — ' + g.score.cpu + '</p>', [{ label: 'Continue' }])
        .then(function () { if (g.score.you === g.score.cpu) startOT(); else gameOver(); });
    }
    if (g.round >= G.DRIVES) {
      return G.Field.wait(600).then(function () { endRegulation(); });
    }
    modal('<h2>Drive over</h2><p>' + esc(msg) + '</p><p class="big-result">' + esc(score) + '</p><p class="deckinfo">' + (G.DRIVES - g.round) + ' possession' + (G.DRIVES - g.round === 1 ? '' : 's') + ' left.</p>', [{ label: 'Continue' }])
      .then(nextRound);
  }

  function gameOver() {
    phase = 'none';
    var won = g.score.you > g.score.cpu;
    var res = G.recordResult(S, g.oppIndex, won);
    renderPost(won, res);
  }

  // ---------- POSTGAME ----------
  function renderPost(won, res) {
    var s = g.stats, h = '';
    h += '<div class="big-result ' + (won ? 'good' : 'bad') + '">' + (won ? 'VICTORY' : 'DEFEAT') + '</div>';
    h += '<div class="final">YOU ' + g.score.you + ' — ' + g.score.cpu + ' ' + esc(g.opp.name.toUpperCase()) + '</div>';
    h += '<div class="stats">' + [
      ['Total yards', s.yards], ['Rushing', s.rush], ['Passing', s.pass], ['Comp/Att', s.comps + '/' + s.atts],
      ['First downs', s.firstDowns], ['Turnovers', s.turnovers], ['Sacks taken', s.sacks], ['Longest', s.best ? s.best.yards + (s.best ? '' : '') : 0],
    ].map(function (x) { return '<div class="stat"><b>' + x[1] + '</b><span>' + x[0] + '</span></div>'; }).join('') + '</div>';
    if (won) {
      if (res.optionsUnlocked) h += '<div class="unlock"><b style="color:var(--gold)">TWO-PART PLAYS UNLOCKED!</b><br>"Jet Motion Read" has been added to your deck. Two-part plays send motion or a fake snap first, reveal the defense, then let you pick one of two plays. More appear in your rewards from now on.</div>';
      var nextTierMsg = res.firstWin && [2, 5, 8].indexOf(g.oppIndex) >= 0 ? '<div class="unlock">New play tier unlocked in rewards: ' + '★★★★'.slice(0, G.unlockedCardTier(S)) + '</div>' : '';
      h += nextTierMsg;
      var picks = G.rewardChoices(S, 3);
      if (picks.length) {
        h += '<h2 style="margin-top:18px">Choose a play for your playbook</h2><p class="deckinfo">It goes into your collection and, if there\'s room, straight into your deck.</p><div class="reward-grid">' +
          picks.map(function (id) { return cardHTML(id, { data: 'data-reward="' + id + '"' }); }).join('') + '</div><div id="reward-msg" class="deckinfo"></div>';
      }
      if (res.point || S.points > 0) h += '<h2 style="margin-top:18px">Upgrade your team</h2><div class="upg-wrap panel" id="post-upg">' + upgradesHTML() + '</div>';
    } else {
      h += '<div class="unlock" style="text-align:left"><b>Coaching tips</b><ul style="margin:6px 0 0;padding-left:18px;color:#c4cde0">' +
        '<li>Check the scouting report before you call: it shows what this defense likes on this down and distance.</li>' +
        '<li>Watch the pre-snap look. Two-high safeties mean runs and underneath throws; single-high means seams, crossers and play-action.</li>' +
        '<li>Smart opponents adapt. If you lean on one kind of play, they\'ll start calling its counter.</li>' +
        '<li>Use timeouts to redraw a bad hand, and save your audible for a bad look.</li></ul></div>';
    }
    h += '<div class="modal-actions" style="justify-content:center;margin-top:22px">' +
      '<button class="btn ghost" data-pa="hub">Season ladder</button><button class="btn ghost" data-pa="playbook">Playbook</button>' +
      (won && g.oppIndex + 1 < G.OPPONENTS.length ? '<button class="btn" data-pa="next">Next opponent →</button>' : '<button class="btn" data-pa="again">' + (won ? 'Play again' : 'Rematch') + '</button>') + '</div>';
    $('post').innerHTML = h;
    show('screen-post');
    $('post').querySelectorAll('[data-reward]').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-reward'), before = S.deck.length;
        G.addCard(S, id, true); G.writeSave(S);
        $('post').querySelectorAll('[data-reward]').forEach(function (x) { x.disabled = true; });
        b.disabled = false; b.classList.add('static'); b.style.outline = '3px solid var(--gold)';
        $('reward-msg').innerHTML = '<b style="color:var(--gold)">' + esc(G.PLAYS[id].name) + '</b> added to your collection' + (S.deck.length > before ? ' and deck.' : '. Your deck is full; swap it in from the Playbook.');
      }, { once: true });
    });
    var pu = $('post-upg');
    if (pu) bindUpgrades(pu, function rerenderUpg() { pu.innerHTML = upgradesHTML(); bindUpgrades(pu, rerenderUpg); });
    $('post').querySelectorAll('[data-pa]').forEach(function (b) {
      b.addEventListener('click', function () {
        var a = b.getAttribute('data-pa');
        if (a === 'hub') { show('screen-hub'); renderHub(); }
        if (a === 'playbook') { show('screen-playbook'); renderPlaybook(); }
        if (a === 'next') startGame(g.oppIndex + 1);
        if (a === 'again') startGame(g.oppIndex);
      });
    });
  }

  // ---------- Help / glossary / settings ----------
  function helpHTML() {
    return '<div class="help"><h2>How to play AUDIBLE</h2>' +
      '<p>You are the offensive coordinator. Each game you get <b>' + G.DRIVES + ' possessions</b>; the opponent\'s drives are simulated between yours. Outscore them to win.</p>' +
      '<ol><li><b>Call a play.</b> Your hand holds 4 cards drawn from your deck, plus 2 base plays (Inside Zone, Stick) that are always available. Used cards go to the discard pile and the deck reshuffles when empty.</li>' +
      '<li><b>Read the look.</b> After you call, the defense lines up. Safeties deep, box count and pressed corners hint at the coverage, but good teams disguise. If the look is bad, use your <b>one audible per drive</b> to switch to a base play (your card goes back to your hand).</li>' +
      '<li><b>Routes.</b> Once you call a play, its routes are drawn on the field before the snap: blue for the QB\'s first read, yellow for the other receivers, orange for the ball carrier on a run. Compare them with where the defenders are standing.</li>' +
      '<li><b>Snap.</b> The result depends on your play vs their call: every play is built to beat certain coverages and struggles against others. Each card lists ✓ what it beats and ✗ what beats it.</li>' +
      '<li><b>Defensive personnel.</b> Before you call, the window on the field shows which package is out there (Base, Nickel, Dime, Goal Line). Cards that create a personnel mismatch get a ⚡ badge: run heavy sets at Dime, spread Base out and throw.</li>' +
      '<li><b>QB view.</b> By default you watch from behind the quarterback, like you\'re reading it yourself, with the All-22 overhead in the corner. Toggle views with the buttons on the field or the V key.</li>' +
      '<li><b>Primary target.</b> On pass plays, pick who the QB looks to first. Each receiver shows who is lined up on him, and a slot receiver on a linebacker is a mismatch worth chasing. Throwing to a receiver other than the designed target costs a little timing. Press Q to cycle.</li>' +
      '<li><b>Hints.</b> Turn play hints and personnel hints on or off under Settings & hints (also in the game sidebar) for a tougher, pure-read experience.</li>' +
      '<li><b>Scouting report.</b> Shows what this defense likes on this down and distance. Smarter opponents adapt to your recent calls, so mix it up.</li>' +
      '<li><b>Timeouts</b> (3 per game) let you redraw your whole hand.</li>' +
      '<li><b>4th down:</b> punt, kick a field goal, or go for it. After a touchdown, kick the PAT or go for two.</li>' +
      '<li><b>Win to build your playbook.</b> Each win lets you pick a new play; first wins against an opponent also give an upgrade point for your OL, QB, WR or RB. Tougher opponents unlock stronger plays.</li>' +
      '<li><b>Two-part plays</b> unlock in the College tier. Send motion or a dummy count first, see how the defense reacts, then choose between two plays. Elite defenses can still fool you.</li></ol>' +
      '<p class="deckinfo">Keyboard: 1–6 call a play · V switch camera · Q cycle target · Space to snap · A/S audible · 1/2 for option reads · F field goal · P punt · T timeout · Enter to continue.</p></div>';
  }
  function glossaryHTML() {
    var h = '<h2>Defense guide</h2><p>What each call looks like before the snap, and what beats it.</p><div class="gloss">';
    G.DEF_ORDER.forEach(function (id) {
      var d = G.DEFENSES[id];
      h += '<div><b>' + d.name + '</b><div class="meta">' + d.pkg + ' · ' + ['Zero', 'Single-high', 'Two-high'][d.shell] + ' shell · ' + (d.man ? 'Man' : 'Zone') + (d.blitz ? ' · Blitz' : '') + (d.sim ? ' · Disguised pressure' : '') + '</div>' + esc(d.note) + '</div>';
    });
    return h + '</div>';
  }
  function settingsHTML() {
    var sp = S.settings.speed;
    return '<h2>Settings</h2>' +
      '<div class="setting"><span>Animation speed</span><span class="seg" id="seg-speed">' +
      [[1, 'Normal'], [2, 'Fast'], [0, 'Instant']].map(function (x) { return '<button data-speed="' + x[0] + '"' + (sp === x[0] ? ' class="on"' : '') + '>' + x[1] + '</button>'; }).join('') + '</span></div>' +
      '<div class="setting"><span>Pre-snap read step<br><span class="deckinfo">Show the defensive look and audible options before each snap</span></span><span class="seg" id="seg-presnap">' +
      '<button data-ps="1"' + (S.settings.presnap ? ' class="on"' : '') + '>On</button><button data-ps="0"' + (!S.settings.presnap ? ' class="on"' : '') + '>Off</button></span></div>' +
      toggleRow('playHints', 'Play hints', 'Card ✓/✗ matchup notes, ⚡ mismatch badges, and target matchup ratings') +
      toggleRow('routes', 'Show routes before the snap', 'Draw the called play\'s routes on the field during the pre-snap read') +
      toggleRow('persHints', 'Personnel hints', 'Strengths and how-to-attack advice in the defensive personnel window') +
      '<div class="setting"><span>Reset all progress</span><button class="btn red small" id="reset-btn">Reset</button></div>';
  }
  function toggleRow(key, label, desc) {
    var on = S.settings[key] !== false;
    return '<div class="setting"><span>' + label + '<br><span class="deckinfo">' + desc + '</span></span><span class="seg" data-tog="' + key + '">' +
      '<button data-v="1"' + (on ? ' class="on"' : '') + '>On</button><button data-v="0"' + (!on ? ' class="on"' : '') + '>Off</button></span></div>';
  }
  function refreshAfterSettings() {
    if (!g || $('screen-game').classList.contains('hidden')) return;
    if (g.pkg) renderPersonnel(false);
    if (phase === 'call') renderCall();
    else if (phase === 'presnap') presnap();
  }
  function openSettings() {
    modal(settingsHTML(), [{ label: 'Done' }]).then(refreshAfterSettings);
    document.querySelectorAll('[data-tog]').forEach(function (seg) {
      seg.querySelectorAll('button').forEach(function (b) {
        b.addEventListener('click', function () {
          S.settings[seg.getAttribute('data-tog')] = b.getAttribute('data-v') === '1'; G.writeSave(S);
          seg.querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', x === b); });
        });
      });
    });
    document.querySelectorAll('#seg-speed [data-speed]').forEach(function (b) {
      b.addEventListener('click', function () { S.settings.speed = +b.getAttribute('data-speed'); G.writeSave(S); G.Field.setSpeed(S.settings.speed); document.querySelectorAll('#seg-speed button').forEach(function (x) { x.classList.toggle('on', x === b); }); });
    });
    document.querySelectorAll('#seg-presnap [data-ps]').forEach(function (b) {
      b.addEventListener('click', function () { S.settings.presnap = b.getAttribute('data-ps') === '1'; G.writeSave(S); document.querySelectorAll('#seg-presnap button').forEach(function (x) { x.classList.toggle('on', x === b); }); });
    });
    $('reset-btn').addEventListener('click', function () {
      if (window.confirm('Erase all progress, unlocked plays and upgrades?')) { S = G.resetSave(); modalButtons && modalButtons(0); renderHub(); }
    });
  }

  // ---------- Input ----------
  function applyView() {
    var v = S.settings.view || 'qb', inset = S.settings.inset !== false;
    G.Field.setMode(v); G.Field.setInset(inset);
    document.querySelectorAll('.view-toggle [data-view]').forEach(function (b) {
      var k = b.getAttribute('data-view');
      b.classList.toggle('on', k === 'inset' ? inset : k === v);
      if (k === 'inset') b.disabled = v !== 'qb';
    });
  }
  function setView(v) {
    if (v === 'inset') S.settings.inset = S.settings.inset === false;
    else S.settings.view = v;
    G.writeSave(S); applyView();
  }
  document.addEventListener('click', function (e) {
    var vb = e.target.closest('[data-view]');
    if (vb) { setView(vb.getAttribute('data-view')); return; }
    var a = e.target.closest('[data-action]');
    if (a) {
      var act = a.getAttribute('data-action');
      if (act === 'playbook') { show('screen-playbook'); renderPlaybook(); }
      if (act === 'hub') { show('screen-hub'); renderHub(); }
      if (act === 'help') modal(helpHTML(), [{ label: 'Got it' }], true);
      if (act === 'glossary') modal(glossaryHTML(), [{ label: 'Close' }], true);
      if (act === 'settings') openSettings();
      if (act === 'quit') modal('<h2>Forfeit this game?</h2><p>It counts as a loss.</p>', [{ label: 'Keep playing' }, { label: 'Forfeit', cls: 'red' }]).then(function (i) {
        if (i === 1) { G.recordResult(S, g.oppIndex, false); phase = 'none'; show('screen-hub'); renderHub(); }
      });
      return;
    }
    var o = e.target.closest('[data-opp]');
    if (o && !o.disabled) startGame(+o.getAttribute('data-opp'));
  });

  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var k = e.key;
    if (modalButtons) {
      if (k === 'Enter' || k === ' ') { e.preventDefault(); modalButtons(0); }
      return;
    }
    if ($('screen-game').classList.contains('hidden')) return;
    if (k === 'v' || k === 'V') { setView((S.settings.view || 'qb') === 'qb' ? 'top' : 'qb'); return; }
    if (phase === 'call') {
      var n = parseInt(k, 10);
      if (n >= 1 && n <= G.HAND_SIZE && g.deck.hand[n - 1]) { var c = g.deck.hand[n - 1]; choose({ id: c.id, uid: c.uid }); }
      else if (n > G.HAND_SIZE && n <= G.HAND_SIZE + G.BASE_PLAYS.length) choose({ id: G.BASE_PLAYS[n - G.HAND_SIZE - 1] });
      else if (k === 'f' || k === 'F') { if ($('controls').querySelector('[data-sp="fg"]')) special('fg'); }
      else if (k === 'p' || k === 'P') { if ($('controls').querySelector('[data-sp="punt"]')) special('punt'); }
      else if (k === 'k' || k === 'K') { if ($('controls').querySelector('[data-sp="kneel"]')) special('kneel'); }
      else if (k === 't' || k === 'T') special('timeout');
    } else if (phase === 'presnap') {
      if (k === ' ' || k === 'Enter') { e.preventDefault(); snap(); }
      else if ((k === 'a' || k === 'A') && $('controls').querySelector('[data-aud]')) audible(G.BASE_PLAYS[0]);
      else if ((k === 's' || k === 'S') && $('controls').querySelector('[data-aud]')) audible(G.BASE_PLAYS[1]);
      else if (k === 'q' || k === 'Q') {
        var tl = G.targetsFor(cur.choice.id);
        if (tl.length) setTarget(tl[(tl.indexOf(cur.target) + 1) % tl.length]);
      }
    } else if (phase === 'reveal') {
      if (k === '1' || k === 'a' || k === 'A') pickOption('a');
      if (k === '2' || k === 'b' || k === 'B') pickOption('b');
    } else if (phase === 'pat') {
      if (k === '1') pat('kick');
      if (k === '2') pat('two');
    }
  });

  // ---------- Boot ----------
  G.Field.init($('field'));
  G.Field.setSpeed(S.settings.speed);
  applyView();
  renderHub();
  show('screen-hub');
  if (!S.seenIntro) { S.seenIntro = true; G.writeSave(S); modal(helpHTML(), [{ label: 'Let\'s play' }], true); }

  // test hook
  G._ui = { get game() { return g; }, get phase() { return phase; }, get save() { return S; } };

})(window.GD = window.GD || {});
