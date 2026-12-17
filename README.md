# AUDIBLE — a football play-calling deckbuilder

You're the offensive coordinator. Read the defense, call the play, and build your playbook as you climb a 12-team ladder from high school to legend.

Pure HTML, CSS and JavaScript. No build step and no dependencies.

## Play it

**Locally:** open `index.html` in any modern browser (double-click works).

**On GitHub Pages:**
1. Push this folder to a GitHub repository. `index.html` must be at the repo root.
2. In the repo, go to **Settings → Pages**.
3. Under **Build and deployment**, set **Source** to *Deploy from a branch*. Pick `main` and `/ (root)`, then save.
4. After a minute the game is live at `https://<your-username>.github.io/<repo-name>/`.

Progress (unlocked plays, deck, upgrades, record) is saved in your browser's `localStorage`.

## How it works

- **Games:** you get 6 possessions. The opponent's drives are simulated between yours, and their strength and your field position shape their scoring. Ties go to overtime.
- **Your hand:** 4 cards drawn from your deck, plus two base plays (Inside Zone, Stick) that are always available. Played cards are discarded, and the deck reshuffles when empty. Timeouts (3 per game) redraw your hand.
- **The matchup:** every defensive call has attributes (box, edge, pressure, underneath, deep, man) and every play has modifiers against them. Plays are also schematically built to beat certain coverages, and certain coverages wreck them. Personnel matters too: heavy sets against Dime or spread sets against Base create mismatches.
- **QB view:** by default you watch from behind the quarterback, so you read the safeties, box and corners yourself. An All-22 overhead inset sits in the corner. Toggle views with the buttons on the field or `V`.
- **Defensive personnel:** the defense substitutes before you call. The personnel window on the field shows the package on the field (Base 4-3, Nickel 4-2-5, Dime 4-1-6, Goal Line 6-3-2) and how to attack it. Cards that create a mismatch get a ⚡ badge. For example, run heavy sets at Dime, or spread out Base and throw. The scouting report lists the calls they run from that package.
- **Routes before the snap:** once you call a play, its routes are drawn on the field in both views: blue for the QB's first read, yellow for other receivers, orange for the ball carrier on a run. This can be switched off in Settings & hints.
- **Primary target and progression:** on pass plays, the pre-snap panel lists every receiver with the defender lined up on him and a matchup rating. Pick the QB's first read (`Q` cycles). After the snap each receiver gets open or stays covered based on the play call, the coverage and his matchup. If the first read is covered, the QB works through the other receivers and throws to whoever is open; if nobody is, he throws it away or forces it. A better QB gets through more reads. Defenders in the animation cover each receiver as tightly as the result says.
- **Screens** are caught behind the line of scrimmage; the yards come after the catch.
- **Retro look:** the QB view is drawn at low resolution with pixel-art players, a run cycle, scanlines and pixel type.
- **Hints:** under Settings & hints (on the hub and in the game sidebar) you can switch off play hints (✓/✗ card notes, ⚡ badges, matchup ratings) and personnel hints (package advice) for a pure-read game.
- **Reading the defense:** after you call a play, the defense shows a pre-snap look (safety shell, box count, press or off corners, creeping linebackers). Higher-level teams disguise their looks. You get one audible per drive to switch to a base play.
- **Adaptive AI:** defenses weight their calls by down, distance and field position, by their own style (blitz-happy, zone, man, run-stop), and by your recent tendencies. Smarter teams counter what you've been calling.
- **Two-part plays:** these unlock after you beat the 6th opponent. Motion, a shift or a dummy count makes the defense show its hand (man or zone, blitz or not, box count, safety shell). Then you pick one of two plays. Elite defenses can still fool the read.
- **Progression:** every win lets you pick 1 of 3 new plays. A first win against an opponent also earns an upgrade point (OL, QB, WR, RB). Stronger play tiers unlock as you climb. Edit your deck (8–16 cards, at most 2 copies of each) in the Playbook.

## Files

```
index.html        page shell and screens
css/style.css     styles
js/data.js        formations, plays, defenses, opponents  ← tweak balance here
js/engine.js      resolution, defensive AI, drives, rewards, save
js/field.js       canvas renderer: QB view (3D) + All-22, formations, animations, card diagrams
js/ui.js          screens, game flow, keyboard controls
```

### Adding a play
Add an entry to `P` in `js/data.js`. Give it a formation, a `kind` (`run`, `pass`, `rpo` or `option`), numbers, `mods`, `beats`/`loses`, and `routes`, which are `[lateral, depth]` points per formation slot. Then add its id to a tier in `G.CARD_TIERS`. It will show up in rewards automatically.

## Controls

`1`–`6` call a play · `V` switch camera · `Q` cycle target · `Space` snap · `A`/`S` audible · `1`/`2` choose a two-part option · `F` field goal · `P` punt · `T` timeout · `Enter` continue
