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

**A game.** Score the target number of points within a set number of drives. Each down is one turn.

**A down.** You draw 5 cards and get 3 energy. Stack as many cards as you can afford, with exactly one Play, then snap. Unused cards are discarded.

- **Plays** gain yards: inside and outside runs, short and deep passes, screens. Passes have a completion chance.
- **Motions** reveal the defense and add bonuses.
- **Boosts** modify the play: lead blocks, play action, double moves, max protection, hot routes.
- **Powers** last the whole game.

**The defense.** Before you choose, the defense shows its call, like an enemy intent. Each call punishes some plays and rewards others: a Stacked Box stuffs runs but gives up the deep ball, a Two-Deep Shell does the reverse, and a Blitz sacks any pass that isn't Quick or protected. Better teams disguise their call until a Motion reveals it.

**Ground and Air.** Every run builds Ground, which play-action cards spend for big bonuses. Every deep pass builds Air, which adds a yard to all runs and screens. Running sets up the pass, and throwing deep opens the run.

**Morale** is your health. Sacks, interceptions, turnovers on downs and lost games drain it.

**Between games.** Wins pay coins and a choice of card. Shops sell cards and Stars and can cut a card from your deck. Rest areas heal morale or upgrade a card. Rivals and championships award Stars, which are permanent bonuses for the run.

**Between seasons.** Each season earns XP, which unlocks new cards that can appear in later seasons.

### Files

```
index.html     page shell
css/deck.css   styles
js/cards.js    cards, defensive calls, stars, opponents   ← tweak balance here
js/run.js      engine: maps, battles, rewards, save (no DOM)
js/app.js      screens and input
sim/           AUDIBLE Sim (the realistic game)
```

To add a card, add a `C(...)` entry in `js/cards.js`. Give it a `lock` number (1–5) to make it an unlock, or leave that out to have it available from the first season.

After changing a file, bump the `?v=` number on its link in `index.html` so browsers fetch the new version.

Keys: `1`–`9` play a card · `Space` snap · `S` scramble
