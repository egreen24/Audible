# AUDIBLE

Two football games in one repo. Pure HTML, CSS and JavaScript, with no build step and no dependencies.

- **AUDIBLE** (`index.html`) is a roguelike deckbuilder in the style of Slay the Spire.
- **AUDIBLE Sim** (`sim/index.html`) is the earlier, more realistic play-calling game with the retro QB view. It's linked from the main menu.

## Play it

**Locally:** open `index.html` in any modern browser.

**On GitHub Pages:** push to GitHub, then go to **Settings → Pages**, set **Source** to *Deploy from a branch*, and pick `main` and `/ (root)`. The deckbuilder is at the site root and the sim at `/sim/`.

Progress is saved in your browser's `localStorage`.

## AUDIBLE, the deckbuilder

**A season (run).** Climb four leagues: High School, College, Pro and Legend. Each league is a branching map. You choose your path through games, Rival games, shops, rest areas and events, ending in a championship. Lose a championship, or run out of morale, and the season ends.

**Teams.** Each season starts by picking a team with its own starting deck, strengths and weaknesses:

- **Pro-Style** (balanced): no bonuses and no weaknesses.
- **Ground & Pound** (run heavy): runs +1 yard and Ground holds 7 stacks, but passes are -15% to complete.
- **West Coast** (short passing): short passes and screens are +5% and build Ground when completed, but runs lose 1 yard and deep passes cost 1 more energy.
- **Air Raid** (deep passing): deep passes cost 1 less energy and are +10%, and Air holds 4 stacks, but runs lose 1 yard and sacks cost 1 extra morale.

**A game.** Score the target number of points within a set number of drives. Each down is one turn.

**A down.** You draw up to 5 cards and get 2 energy. Build a call around exactly one Play, then snap. Unused cards are discarded, except one you choose to Hold and cards that say Hold.

- **Plays** gain yards: inside and outside runs, short and deep passes, screens. Passes have a completion chance.
- **Motions** reveal the defense's call and add bonuses. At most two per down.
- **Boosts** modify the play, and each only fits certain plays: a lead block needs a run, a double move needs a deep pass.
- **Powers** last the whole game.

**Reading the defense.** The field shows the defense's personnel and how it lines up: safeties, corners, box count and sometimes a tell. It never names the call. Every call has a strength that shuts plays down and a weak spot that boosts them, so the same play can gain 2 yards or 8. Several calls share a look, and better teams line up in a look that lies.

**Calling your read.** Tap the call you think it is. A correct read gives +1 energy on the next down. A Motion that says "Reveal" shows the call for certain, but you give up the read bonus.

**Energy.** 2 per down. More comes from correct reads, 1 unspent energy carried over, cards such as Hurry Up and Check With Me, and Stars.

**Defenses adapt.** From College on, calling the same kind of play on back-to-back downs costs yards. New calls appear in later leagues: Bracket takes away your most-called play, Zone Blitz punishes quick throws, and Run Fits and Cap the Deep Ball react to your Ground and Air stacks.

**Ground and Air.** Every run builds Ground and every deep pass builds Air. Play-action cards spend Ground for big bonuses. Draw Play and Shot Play feed on Air.

**Opponents.** Each team has a style and often a trait, such as Gap Sound (back-to-back runs are punished) or Relentless (a sack means another blitz). Each championship opponent has a signature rule to build around: Lockdown Corners shut down deep passes until you establish the run, and Halftime Adjustments take away whatever you leaned on during a touchdown drive.

**Morale** is your health. Sacks, interceptions, turnovers on downs and lost games drain it.

**Between games.** Wins pay coins and a choice of card. Shops sell cards and Stars and can cut a card from your deck. Rest areas heal morale or upgrade a card. Rivals and championships award Stars. Some Stars are small bonuses and some reshape your deck, such as Jumbo Package (cheaper runs, costlier deep passes) or Up-Tempo Offense (more energy, fewer cards).

**Between seasons.** Each season earns XP, which unlocks new cards that can appear in later seasons.

**Saving.** The game saves after every action, including in the middle of a game.

### Files

```
index.html     page shell
css/deck.css   styles
js/cards.js    cards, defensive calls, stars, opponents   ← tweak balance here
js/run.js      engine: maps, battles, rewards, save (no DOM)
js/fieldview.js  the field: defensive look and play animation
js/app.js      screens and input
sim/           AUDIBLE Sim (the realistic game)
```

To add a card, add a `C(...)` entry in `js/cards.js`. Give it a `lock` number (1–5) to make it an unlock, or leave that out to have it available from the first season.

After changing a file, bump the `?v=` number on its link in `index.html` so browsers fetch the new version.

Keys: `1`–`9` play a card · `Space` snap · `S` scramble
