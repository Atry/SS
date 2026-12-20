# Throne & Cards: design notes

Single-file HTML strategy card game (map exploration, town building, card battles). These notes record the design rules the project follows and why.

## Core principles (from the product owner)

- **Battles are puzzles.** Against normal enemies, brute force should still win but cost HP; finding the trick should allow a no-damage win. Bosses usually cost HP even when solved correctly; only an unusually strong, lucky combo deck should beat a boss without damage.
- **Keep many plans open inside one run.** A deck should support several combo lines; which one to use is decided per battle by the enemy's puzzle and the draw order. Irreversible choices outside battle live in the deck itself (which cards you take or skip), not in branching card upgrades or mutually exclusive buildings (both explicitly rejected).
- **Irreversible choices inside battle narrow the plan**: the opening tactic, sacrifices (军魂 / 法印), and random draws. Each opening tactic must favour several combos, never a single path.
- **Bigger decks are stronger at the same ratio** (extra draws at 20/30/40 cards), but growing the deck is deliberately slow, and the UI guides players toward combos (synergy hints, ratio panel) rather than blind growth.
- **HP is the run's clock.** No free healing; healing costs gold in town. No revives by default; revives only come from the 不死鸟之羽 relic. Losing a battle without a revive fails the chapter.
- **Every save-breaking change ships as a new artifact**; the old one is never overwritten. The version number is shown on the title screen.
- **Player-facing text explains rules, not design intent.** No designer commentary in the UI.
- **Touch first.** No hover-only information; tap to inspect.
- **Readable contrast.** Light text on dark backgrounds or dark text on light backgrounds, checked with `tools/contrast.js`.

## Cards

- **Core cards** (faction, recruited in town) list what they *benefit from* (受益于): they get stronger when a status is present.
- **Neutral cards** (rewards, chests, level-ups, 3-pick drafts) list what they *apply* (施加). Each neutral card should feed several cores across factions.
- Status reactions (steam burst, fright, poison-fire) only trigger while a specific core card is on the board, so combos always need a core.

## Battlefield

- 5 lanes, front and back row per side. Attacks hit the opposing front, then back, then the commander/hero.
- Melee attacks only from the front row; back-row melee steps forward when the front slot empties. Ranged attacks from either row. Flyers skip the front row.
- Large units occupy two adjacent front slots and attack both lanes.
- Guard rule: while enemy units remain, player melee facing an empty lane is redirected to the nearest enemy unit.

## Enemy tactics

Each encounter has a hand-designed tactic (not random) with a stated weakness; chapter 1 introduces them one at a time. `tools/matrix.js` simulates every enemy tactic against several plans per faction to check that each tactic has a targeted answer and no single plan dominates.

## Tools

- `python3 tools/build.py`: assemble `dist/index.html` from `src/`.
- `node tools/sim2.js N`: bot playthroughs (env `CURVE=1`, `DUMP=1`, `LIVES=n`).
- `node tools/matrix.js FACTION N`: enemy tactic × plan matrix.
- `node tools/contrast.js`: text contrast audit in headless Chromium.
- `node play/server.js PORT SEED [save.json]` + `play/play.sh PORT cmd`: text interface used for blind playtests by agents.
