# 三国与沙盘 (Sanguo & Shapan): design notes

Single-file HTML strategy card game (map exploration, town building, card battles). These notes record the design rules the project follows and why.

## Product owner's principles

Collected from the product owner's messages while building the game. The owner sets these principles; implementation details are decided by the developer without review.

### Battles

- **Every battle is a hand-designed puzzle.** Nothing on the enemy side is random: each encounter has a fixed enemy card order (units and spells, one play per turn), a hand-picked tactic with a stated weakness, and the next enemy play is always shown. With one enemy play per turn the answer is usually findable in hand; many plays per turn would turn the fight into raw numbers. The game does not need filler fights; it needs each fight to be good.
- **Puzzle difficulty.** Normal enemies can be brute-forced at a cost in HP; finding the trick allows a no-damage win. Bosses usually cost HP even when solved; only an unusually strong, lucky combo deck beats a boss without damage.
- **Several answers per battle.** Each encounter has at least three solutions on different routes. A given deck usually supports only some of them, so a broad deck finds an answer more often. A deck should have a targeted answer to every enemy tactic, but no single plan should be the best answer to all of them.
- **Damage comes from statuses, not base stats.** Commanders have enough HP and armor that plain attacks barely scratch them, and the commander must not fall before the player assembles a combo. Every battle should allow at least one turn that deals several times base damage. Bosses have hundreds of HP; a few enemy units with very high HP create trade-offs (cut through, or go around).
- **Energy grows within a battle, for both sides by the same rules.** Income is 3 plus the ⚡ of your units on the battlefield, at most 10; unspent energy is lost by default. Carrying energy over is an ability (储能) of a few units: while one is on the battlefield, half the unspent energy (at most 3) carries to the next turn. The enemy commander saves up in full so it can reach the expensive card it has shown. The hero's energy does not grow between battles; growth happens inside each battle. Energy output is a basic unit attribute (⚡, beside attack and health) on about half of all units. The enemy has its own energy, its cards have costs, it plays its fixed order and stops to save up when it cannot afford the next card. Numbers in the UI are shown as direct sums, not offsets.
- **Units stay on the board.** Both sides' units should survive at least two or three turns; the board fills up only later in a battle when income has grown, so units have time to combine.
- **Tame a strong payoff with a cost, not a low cap.** A big finisher should still feel great; instead of capping it low, make it spend part of what it feeds on (天罚 can deal up to +30, then halves the allies' shield, guard and strength and clears inspire).
- **One-shot spells must keep pace with unit health.** A unit keeps working every turn; a spell acts once. When unit health went up, single-target spell numbers had to go up with it (roughly double the damage, +1 status stack), or every spell loses to a cheap unit that does the same thing.
- **The enemy is steady; the player combines.** Each enemy unit is hard to answer on its own (more health, and armor on the bigger ones), while the player wins through combos across turns.
- **The player always has a way to clear a swarm**, reached through different routes (direct area damage, oil plus fire, water plus lightning, poison clouds, marks). Early on, when the player owns no good area card, the ally supplies one.
- **Ground can be laid over several cells at once.** Ground combos should not hinge on one exact cell (the lane opposite may already hold your own unit). Cheap spells cover a cell and its neighbours (油罐, 沼泽术, 洪流, 焚原) or a whole row (冰封大地, 暴雨) with no condition, ready for other cards to combo with.
- **Unconditional area damage is rare; conditional area cards are common, on every route.** Each route has cards that hit many enemies once the battlefield is set up for it: oil plus fire, water plus lightning (掌心雷), frozen (碎冰), mark (齐射), poison (瘴气), curse (厄运), shield (盾击), regen (荆棘绽放), strength or inspire (横扫).
- **An ally is a puzzle with many solutions.** Each ally deck offers several different ways to cooperate, on different routes, each missing a property the player's deck can supply; no single answer is required.
- **Ally decks are big, varied and are the puzzle.** Each ally brings about 15 cards spread over four or five routes: two copies of its signature cards, two area-damage halves, and pairs of cards from other routes where the ally brings only one side (only sources or only payoffs). The player completes whichever routes their own deck supports; few cards repeat. Every battle, even an easy one, must cost hero HP if the player plays without the ally's cards in mind. `tools/allies3.py` generates these decks.
- **One swarm turn per battle.** Most enemy turns are steady, but each battle has a moment when the enemy floods the board with kobolds (the 狗头人突袭 spell: weak units that do not count toward the enemy unit cap), so area attacks get their turn to shine. Left unanswered, the fodder hits the hero through empty lanes.
- **Plain charge on strong combo cards.** The problem to solve is that combos are hard to land; giving many rare, epic and legendary combo units plain charge lets their status combo fire the turn they arrive. Conditional charge (only when a status is already present) was tried and rejected: too hard to trigger.
- **Opening grace.** Opening enemy units costing 4+ arrive free at the end of enemy turn 1 instead of at the start; their places are filled by the nearest weak units in the enemy deck, so the field is never empty and the player can lay down energy units first. From enemy turn 2 on, the enemy gets +2 income.
- **Energy economy (v5.9).** Base income 5 (cap 12) for both sides, and every card costs 1 more than its listed design cost, so nothing is free and one ⚡ is a smaller share of income. A handful of 1-cost units exist only as line fillers and must be very weak: they arrive with 2 turns of weakness on themselves.
- **No healing in town.** Hero HP only refills at a new chapter or on a phoenix revive; if a chapter goes badly, retry the chapter. Each chapter has one 凤凰翎 (stackable revive) so mistakes can be absorbed without paying gold that would otherwise go to upgrades.
- **No nerfs by exception.** Don't weaken a unit by carving an exception out of a general rule (for example a large unit that attacks only one lane). If it should hit one lane, it should not be large; tune its numbers instead.
- **Boss break-siege.** Merged into the boss's every-turn skill since v5.19 (hits the hero and every unit); there is no separate break spell in the card order.
- **Second wave at Hulao Pass (superseded below).** When Lü Bu drops to half health, two of Liu Bei, Guan Yu and Zhang Fei arrive (never the hero being played; Guan Yu and Zhang Fei if the hero is none of them). Their ally cards (inspire and sweep) are shuffled into the draw pile and combo with the first-wave ally cards (shields and Judgment). Lü Bu switches to a new card order that opens with Shatter Formation, so the player has to cash shields into damage before he clears them.
- **Hero attrition (v5.19).** Every enemy commander wears the hero down: ordinary commanders fire a volley at the hero every second enemy turn (fear or freezing stops one), and each chapter boss has one skill that hits the hero and every player unit every turn, growing every four turns (it doubles as the boss's way to break a siege). No battle is won without losing HP, so stalling is punished.
- **Reshuffle gives the hero sunder, not fatigue damage.** Each reshuffle gives the hero 2 sunder; every enemy hit on the hero deals +1 per stack. Stalling through several reshuffles gets the hero killed.
- **Half heal after each won battle.** When the player claims the loot, the hero recovers half of its missing HP (100 max, 84 left → 91). A light loss heals almost fully, a heavy one does not. One-shot wells still exist on the map. HP loss exists to create urgency inside a battle, not to punish across battles.
- **Hulao Pass allies.** Both waves of allies come from Liu Bei, Guan Yu and Zhang Fei (never the hero being played; Guan Yu and Zhang Fei if the hero is none of them). The first fights from the start, the second arrives at half boss HP. Their card sets combo with each other: Liu Bei inspire and shields, Guan Yu strength and sunder, Zhang Fei fear and rage.
- **No rarity; the tag line tells how a card is obtained.** This is not a collectible card game, so cards show no rarity. A faction card shows its faction (recruited in the castle, or an elite drop). 中立 means the card can appear in the random pick-one-of-three. 任务 means a quest reward that never appears there. A card an ally lends that cannot appear in the random picks is not 中立. Card background colour shows the type (units parchment, spells violet).
- **One ability schema, two renderings.** Every card's abilities are written once in `ABIL` (game.js) as clauses of trigger, condition, target and effects; generic riders (`RX`) and fixed traits (store, steam, self-weakness) become clauses too. The compact card's symbol rows and the full Chinese text are both generated from it, so they never disagree. The full text carries the same glyphs inline, keywords show their icons, and aura (while on the field) clauses get a gold frame in both forms. Compact cards in the hand show no words: cost, name with its icon in the title bar, symbol rows (one ability per row, scaled down rather than wrapped) and stats. The codex explains every glyph. Emoji always sit on a light background.
- **Stacks scale spells; no conditional discounts.** A spell never costs less because some status is present, since that makes the stack count meaningless. Instead each spell may carry a stack bonus (rider `rb`): for every stack of a status (on the target, on enemies, or on your units), it does one more portion of an effect, up to 4 times.
- **Cards are played by dragging.** Units go onto a free slot, targeted spells onto their target, other spells anywhere on the battlefield. While dragging, and while a mouse hovers a hand card, a floating tooltip shows the full card with its text; there is no separate text panel for the selected card. Tapping a card and then a target still works, so nothing depends on hover.
- **The field has compact and full views too.** Units, the enemy commander and ground show only icons on the field (status glyphs, keyword icons, terrain glyphs). Their full view floats beside them when a mouse hovers them, and while a card is dragged over one both the card's and the target's full views show. Tapping still opens the full view below the field.
- **A tap opens a dialog that stays until closed.** Tapping or clicking a hand card opens the full card in a dialog with Close, Play and Sacrifice; tapping a field cell opens the full unit / commander / ground view with Close. This suits touch, where a finger would hide a drag tooltip. Every timing (在场时, 上场时, 攻击时, 攻击后, 回合开始时, 反击时, 护盾吸收伤害时, 觉醒) is marked by a frame of its own colour instead of an icon, the same in symbol rows and in the full text; the full text still names the timing in words.
- **No extra rules.** Reach a design goal with existing mechanisms (card order, energy, ordinary statuses) instead of adding special-case rules. Exhaustion windows and "weak units only" modes were removed for this reason.
- **Final boss guard.** In chapter 3, 董卓 cannot be attacked until 吕布 at 虎牢关 is defeated.
- **Sacrifice comes from relics.** No sacrifice at the start of a run. Each chapter's main quest gives one 祭鼎 (stackable); each adds one sacrifice per battle. This keeps the opening simple and introduces sacrifice once the basics are learned. Sacrifice gives no energy; each one raises 军魂 (unit cards) or 法印 (spell cards), a one-way decision, with diminishing returns (+2, then +1).
- **Faction identity must match its numbers.** 真龙 is "few and expensive": its dragons cost more and hit harder, and it holds the early game with cheap faction spells (神龙摆尾 pushes a front enemy back a row, 龙吟 weakens all enemies) instead of cheap whelps.
- **A full board must not turtle forever.** Shields on one unit stop at 8, and enemy units that cost 3+ hit a little harder. Simple play must not win: most chapter-1 commanders have enough armor that low-attack units barely scratch them (status damage ignores armor), and enemy spells punish a static board (破阵 clears all shields and guard, 箭雨 hits the whole front row).
- **Enemy units wait before attacking, like the player's.** A unit that arrives (or is on the field when the battle starts) sits out the next enemy attack, so the player always gets a turn to answer it. Charge is the exception on a few units (wolves, hellhounds), never the default.
- **Most strong enemy melee units enter in the back row.** Back-row melee (either side) waits its first turn, steps up on the second and attacks on the third, so the player gets one more turn to set up an answer. A few are exceptions by design (the sand worm bursts out in the front row).
- **Every enemy card is a puzzle, and a wrong answer costs hero HP.** Ignoring or brute-forcing an enemy play must let damage through to the hero.
- **Every tactic links several routes.** A tactic boosts or converts properties of two or three routes (for example 猎杀 ties marks to sunder, strength and curse), so choosing one is a trade-off between plans, not a flat bonus to one.
- **Tactic costs never use hero HP.** With few ways to heal, players always avoid losing hero HP, so an HP cost is not an interesting choice. Costs are paid in units, cards, energy or options.
- **Few cards per turn, state carries across turns.** Cards are expensive enough that a turn is two or three plays, often one spell and one unit. Combos are built over several turns through statuses and surfaces, not inside a single turn.
- **Irreversible choices inside battle narrow the plan without fixing it**: the opening tactic, sacrifices (军魂 / 法印) and random draws. Each opening tactic favours several combos, never a single path. Small in-battle decisions (redraw, keep a card, swap rows) are expressed as cards, not as free buttons.
- **HP is the battle's clock.** No healing in town; the only automatic healing is the half heal after a won battle (see Hero attrition). Revives exist only through relics (default 0). Losing a battle without a revive fails the chapter and restarts it from the beginning; there is no pre-boss checkpoint, because an unsuitable deck would just lose again.
- **Defence must be interesting**: terrain and surfaces that punish attackers, defence that turns into offence, and enemy threats that must be answered.
- **Emergent state space.** Statuses should not be isolated one-dimensional counters wired together by hard-coded rules. Properties, surfaces and elements interact so that complex situations emerge, and each property has several ways to trigger and several payoffs.

### Allies and story

- **Every battle opens with dialogue** (at least a few lines) giving the reason to fight and introducing an ally. The ally's cards are existing cards; they join that battle's draw pile only and act as an in-game tutorial for how cards combine.
- **The first battle is the hook**: a super-strong ally against a super-strong enemy, showing how good a finished late-game deck feels. Terrain makes it the only fight available at the start (the starting valley's single exit is held by that enemy); the game never drops the player into a battle passively. The ally's complete, upgraded combo carries the player's small starting deck.
- **After the first battle, an ally never completes a route on its own.** Each route it touches lacks a kind of property (a trigger, a status source, a surface, an element or a payoff), not one specific card. Many player cards can fill each gap, a broad deck often fills more than one, and different draws on different turns may complete different routes.
- Chapters have a main quest chain and side quests; map events are RPG elements tied to quests (backlog issue).

### Cards and decks

- **Design by route, not by card.** A route is a family of properties that build on each other (see `docs/ROUTES.md`). Higher-tier cards earn their place by linking several routes so they reinforce each other; a single route with high base numbers or a high multiplier is not the goal.
- **Large decks, many routes.** Decks stay big and keep several routes open, and the player picks the route per battle from the enemy's puzzle and the draw order. A single-route deck exists only as the first ally's hook.
- **Bigger decks are stronger at the same ratio**, but growing the deck is slow and the game guides players toward combos rather than blind growth. Draws scale with the cards left in the draw pile (most right after a shuffle), and reshuffling causes escalating fatigue.
- **Neutral cards come from 3-pick drafts, faction cards from town.** Faction cards are needed for combos; neutral cards each feed several combos.
- **Cross-faction synergy comes from shared properties**, for example two statuses that combine, each supplied by a different faction's cards. No rule text names "allies of another faction".
- **Combos are designed**: first the properties and their behaviour, then the conditions under which they pay off. Design the finished decks first, then how they form over a chapter, then which random sources can produce surprising, above-normal combinations.
- **Card cost reflects power.** High-tier units cost more; low-tier and high-tier plans should both be viable. Upgrade bonuses stay small.
- Every card has exactly one upgrade (no branching upgrades). Town buildings are not mutually exclusive. Irreversible choices outside battle live in the deck itself.
- Mid- and high-tier units have distinct abilities; basic units can stay simple.

### Map and economy

- **Smooth interest curve in town.** The top building must not require saving for most of a chapter; the next building should always be within reach after a fight or two.
- No days or movement points while enemies do not grow; time only matters if the enemy also develops. Income is one-time (fights, chests, quests, mines), budgeted per chapter, and gold does not carry over between chapters.
- Maps have topology: regions, gates and quest guidance. Portals are two-way and open only after the guard on the far side is beaten.
- Wild monsters control the 3×3 area around them; those tiles are impassable until the monster is beaten. A fight starts only by tapping the monster. The route to a monster may cross its own zone but no other monster's zone. Objects inside a zone show the zone, and a portal inside a zone cannot be used.
- Changing faction between chapters keeps neutral cards, relics and a few chosen faction cards.

### Interface and text

- **Touch first.** No hover-only information; tap to inspect.
- **Readable contrast** in both light and dark mode, including coloured emoji icons.
- **Player-facing text explains rules, not design intent.** No designer commentary, counter hints, simulation details or internal terms (such as 核心, 施加 / 受益于); the difficulty estimate shows only a label and one line.
- Logs explain what happened and why, in battle and on the map. The encyclopedia covers everything seen, grouped by faction, including map objects.
- Upgrades and removals preview first and need a confirmation. Zero counts (such as revives) are hidden.
- Flex layout with no page scrollbar; the main battlefield never scrolls (it scales to fit). Attacks and statuses have visual effects.

### Process

- Every save-breaking change ships as a new artifact and a new major version (semver); minor and patch versions never break saves. Each major version is deployed at its own GitHub Pages path. The version number is shown on the title screen.
- The developer self-tests in a real headless browser, computes growth curves and their variance, and runs blind playtests with agents that know nothing about the design. Playtests cover all three chapters, after the issues chapter 1 can reveal are fixed.
- Costs must fill the base energy: with 3 energy at the start of a turn, the weakest units cost 1, so a first turn never leaves 1 energy stranded. 1-cost units are fragile (mostly 2 HP): they fill energy and trigger combos, but cannot hold the board.
- No 1-cost line fillers: cheap units cost at least 2. A 1-cost unit, if ever needed, must carry a debuff on itself and produce no energy.
- Balance against one power model, not by feel: `tools/simpower.js` measures each card by simulation. It adds the same total energy (12) of the card to a starting deck and lets the auto-battle bot play the chapter's fights; the score is how much hero HP loss drops. A card is balanced when its score is near the median of all cards. This replaced an older points formula (`tools/power.js`, removed) that added up a card's numbers and so overrated expensive cards: several cheap cards give more bodies that each absorb an attack and hold a lane, trigger more combos, and can be played in the early turns.
- Fix an outlier in its own numbers or cost (measured final values live in `STATFIX` in game.js), never with a special-case exception.
- Spells that affect every enemy or every ally cost at least 2.
- Heroes never attack, but both your hero and the enemy commander counter melee attackers (4/5/6 by chapter), so an empty lane is not free. Ranged attacks are never countered, so ranged units pay for it with low HP and cannot hold the board.
- Sacrifice is planned, not reactive: it is offered when the hand is discarded at end of turn, and its gain (军魂/法印) takes effect from the next turn.
- Chapter 1 target: a simple bot (no deliberate combos) clears it in most runs, and no run clears it without losing HP. Fix difficulty spikes in single fights rather than the whole chapter.

## Setting (v5)
- Three Kingdoms in Chinese myth: each faction is a mythic host led by a historical lord (天兵 曹操, 冥府 袁绍, 真龙 刘备, 百工 孙坚, 精怪 公孙瓒, 凶兽 马腾). Units, spells, relics and monsters draw on Chinese myth and Daoist magic (山海经, 西游, 封神, 方术), never Western fantasy creatures; dragons are Chinese dragons.
- Main story: chapter 1 Yellow Turbans (boss 张角), chapter 2 Ten Attendants (boss 张让), chapter 3 Dong Zhuo (boss 董卓). PvP maps between the races after Dong Zhuo dies are TODO.
- Every battle is named after a Three Kingdoms place, and every enemy commander is a Three Kingdoms figure. Ordinary wild units are Chinese-myth monsters (姑获鸟, 黑熊精, 夜叉, 毕方, 罗刹); important battles (elites, key quest fights, bosses) add Three Kingdoms signature units (黄巾道士, 黄巾力士, 周仓, 西园禁军, 洛阳铜人, 飞熊军, 西凉铁骑, 陷阵营).

## Heroes (v5.1)
- Each race has three heroes (the lord and two generals); one is chosen per chapter. 真龙 刘备/关羽/张飞, 天兵 曹操/夏侯惇/典韦, 冥府 袁绍/颜良/文丑, 百工 孙坚/程普/黄盖, 精怪 公孙瓒/赵云/严纲, 凶兽 马腾/马超/庞德. 赵云 goes to 公孙瓒 so 刘备 does not get every famous general.
- A hero narrows the routes but keeps several open: most skills pay off on two or three statuses (never one, never all). A few heroes are general instead, such as 曹操 (draw 2) and 袁绍 (+2 energy).
- A hero skill does not come from the hand. It is an occasional fallback, not something to lean on every turn: it always has a small effect, and a big payoff when the board is already set up for it ("feels great at the right time, still helps at the wrong time").
- Limits are set per hero, not uniformly: some can be used every turn but only N times per battle, others have a cooldown.
- No "units played later this turn get X" effects: they force a play order that is otherwise meaningless. An effect either starts next turn or covers the whole current turn regardless of play order.
- Player-facing text names the chosen hero (马超 attacks, 马超 takes 3 damage), never "你的英雄"; story lines spoken by "你" show the hero's name.

## Cards

- **Synergy web (v5.2).** The owner's direction: synergy is designed as one web, not card by card. Every card should have large fan-in and fan-out: it both applies statuses (give) and gains from them (pay), and the statuses it touches react with others. More web, more strategy. `tools/graph.js` builds the web from the `give`/`pay` tags plus `REACT` and reports fan-in/fan-out per card; keep the medians high and the outliers few when adding or changing cards.
- **Status reactions** (`REACT` in `src/game.js`) are universal rules: every buff and every debuff reacts with at least two other statuses, including buff×buff (激昂 insp+str) and buff×debuff on attack (破城 str vs sunder, 怒火 rage vs burn). A few older reactions (steam burst, fright) still need a specific core card on the board.
- **Riders** (`RX`, `TAGFIX`): small generic effects that close gaps in the web (attack applies X, bonus vs X, arrives with X, spell also gives X, costs 1 less when X is present (shown on the card, qualifying targets glow; never a refund, so it cannot strand the player)). Tags must match what the card really does.
- **Ally decks** must cover several routes at once, both buff and debuff, so whatever the player draws has something to combine with. When the ally's hints go unused, the fix is more routes in the ally deck, not fewer cards.
- The goal for a battle: the player prepares several buff and debuff routes at once and every draw can pay off, rather than committing to one route.

## Battlefield

- 5 lanes, front and back row per side. Attacks hit the opposing front, then back, then the commander/hero.
- Melee attacks only from the front row; back-row melee steps forward when the front slot empties. Ranged attacks from either row. Flyers skip the front row.
- Large units occupy two adjacent front slots and attack both lanes.
- No guard rule (removed in v5.3.2 at the owner's request): any unit facing an empty lane attacks the enemy commander (enemy units attack the hero). Melee attacks on the commander take its counter; ranged do not.

## Enemy tactics

Each encounter has a hand-designed tactic (not random) with a stated weakness and a fixed enemy card order (`ENC` in `src/game.js`); chapter 1 introduces tactics one at a time. `tools/matrix.js` simulates every enemy tactic against several plans per faction to check that each tactic has a targeted answer and no single plan dominates.

## Tools

- `python3 tools/build.py`: assemble `dist/index.html` from `src/`.
- `node tools/sim2.js N`: bot playthroughs (env `CURVE=1`, `DUMP=1`, `LIVES=n`).
- `node tools/matrix.js FACTION N`: enemy tactic × plan matrix.
- `node tools/contrast.js`: text contrast audit in headless Chromium.
- `node tools/graph.js dist/index.html [all]`: synergy web stats (fan-in/fan-out per card).
- `node play/server.js PORT SEED [save.json]` + `play/play.sh PORT cmd`: text interface used for blind playtests by agents.

## Status stacking rule
- A status that stacks must say what each layer does ("每层使……"). A status whose description does not say "每层" does not stack: it is either present or absent (or, for timed statuses, has a duration).
- Splash (溅射), holy (圣佑) and awake (觉醒) do not stack. Splash always hits the targets on both sides for half of the attack (rounded up); with rage (横扫千军) it deals full damage.

## Auto battle and scorecards
- Auto battle plays with the simple simulation bot: it never uses the hero skill and never sacrifices, so it is weaker than a thoughtful player.
- After every win and at the end of each chapter a scorecard is shown. The grade depends only on the number of turns used to win, compared with par, like golf strokes. Par is the median number of turns the auto battle needs to win the same fight from the same starting state.
- Everything else on the scorecard (highest damage in one turn, biggest hit, damage dealt, hero HP lost, enemies defeated, units lost, cards played, combos triggered) is statistics only.
- The grade is voiced by another hero of your faction (a general speaks to the lord as 主公, the lord calls a general 将军), so the result reads as role-play rather than a bare label.

## Card upgrades (v5.32)
- Each faction card has its own upgrade (UPG table in game.js), worth about 1 energy but never a cost cut: more stats, an extra status rider, or a relaxed condition.
- Overloaded base cards (cyclops, behemoth, hunterk, ancientred) lose one effect at -1 cost; the upgrade gives it back.
- Cities upgrade only cards of their own faction; neutral cards cannot be upgraded.
- Goal: upgraded faction cards beat un-upgraded neutrals (sim: pure neutral deck loses ~71 HP over chapter-1 fights, upgraded faction decks 50-66), and decks should be strongest when faction and neutral cards are mixed in a sensible ratio (not yet met: 75% faction ties 100%, lower shares lose).

## Expensive cards
- A card the sim bot rarely gets to play is too expensive: lower its cost (no player unit costs 9 any more).
- If a card can only come out once the board is full, it must be strong enough to kill an ordinary fight's commander within one or two turns, because at that point the commander only lasts one or two turns anyway.

## Early pressure
- Horde (乱民) waves come at the end of each encounter sequence; the opening turns bring one stronger single unit instead, so the player can set up.
- Ally post-battle lines: one line per step under par; every result over par shares one gentle line.

## Morale (v5.33)
- Energy is called 粮草 (grain, icon 🌾; renamed from 士气 in v5.41, his words: 士气是不是应该改名为粮草); the keep-half-unused keyword is 屯粮 (icon 📦, was 蓄势). The rename is RP only: never mix balance changes into an RP change (his words: 不要把平衡性改动和RP改动混在一起).
- The equal-energy sim undervalued morale when the test deck had nothing expensive to spend it on. With 7-cost sinks in the deck, units without morale fell well behind morale units.
- Units without morale get +1 attack and +2x cost health on top of their listed stats. Losses come from not holding the board, so the fix is sturdier units, not weaker commanders.
- Goal (his words): the game should be easy to clear but hard to clear in the fewest turns, so the pass rate should be high.
- Before each fight the battle's ally states the par as an agreement made before battle; the post-fight rating refers back to it. Par comes from one fixed all-neutral test deck per chapter, the same for every faction (his words: 标准杆应该不区分阵营), hero with ample health, never the player's own deck (his words: 没有道理因为玩家自己卡组强而惩罚玩家).
- Fire and oil that touch (same or neighbouring cell) always burn together, whichever came first (火上浇油): one turn ends the same either way.
- Difficulty lever (his words): raise the hero's health rather than weaken enemies. It keeps the fun for strong players and lets weaker ones through. The auto battle should win most fights except each chapter's final boss, even if it loses a lot of health. Hero starts at 80; springs heal 40.
- Map events the hero can stand on (springs, shrines, altars, chests, mines, portals) can be walked over on the way elsewhere; they trigger only at the destination.
- System messages on the map (gold, chests, springs, building, upgrades, retreat, level-up, defeat) are spoken by the ally.
- Cost spread (his words): starting morale 5 = 2+3 and 6 = 3+3 or 2+4, so 3-cost cards are in high demand; unit cards should not lean even; 6-cost was too thin. Some weak 1-cost units are fine, but a bare 1-cost body is too strong (the sim agrees), so 1-cost units carry a debuff such as poisoning themselves when played.
- Tactics (his words): a tactic must not hand out passives that make combos easier; it only pays off when you trigger combos, by amplifying them or by giving the next turn a head start to keep the chain going. Each tactic names a family of reactions (TACTICS[].fam) and has no cost.
- 1-cost units are cheap bodies, so their debuff must cost them health (the sim shows weakness, fear, sunder or marks change nothing), and it must make sense in the fiction: 道童 drinks an unfinished elixir, 破甲死士 takes poison to fight to the death.
- Post-battle ratings have a grade and line for every step under par down to 30 turns, plus a line for a one-turn win.
- Chapter 1 opening (his words): fight 1 has no ally, only the starting deck; fight 2's ally brings cards that work with every faction's plain starters; fight 3 is 祝融夫人.
- Starting deck has no neutral cards. Starter faction units are plain bodies; their old abilities live on the upgraded card, and the plain version may be below the usual value since players are expected to upgrade.
- Allies never add morale. Balance assumes 5 base morale; an ally whose cards should come down sooner makes them cheaper in that battle instead (STORY cheap).

## Castle path (v5.39)
- The castle is a teaching path, not a branching build choice. Order: tier-1 buildings, base upgrade I (扩建郡城, needs every tier-1 building), tier-2 buildings, base upgrade II (扩建州府, needs every tier-2 building), tier-3 buildings.
- Base morale starts each chapter at 3; each base upgrade adds 1, up to 5. Balance and the agreed turn count assume 5.
- Every recruit building has an advanced version (精锐…) one tier later; a faction unit can only be upgraded once its building's advanced version is built.
- Faction spells have their own buildings, one per tier that has faction spells (符箓馆, 法坛, 秘殿); a spell is bought and upgraded there, not at a barracks.
- Pacing: tier-2 building prices are scaled so that tiers 1 and 2 plus both base upgrades cost about 32% of the chapter's spending (TIER12_SHARE); battle gold grows to match. 5 morale then lands around the middle of the chapter. Fights before that are tuned for morale 4.
- Each chapter's gold (goldK) covers every building, buying every faction card and upgrading all of them, plus about 15% for relics.
- The pick-one-of-three screens give no hints about which of your cards a choice works with; players work out combos themselves.

## Combos as hero abilities (v5.39)
- Player-facing text never says 连携. Each combo is a stratagem named 「XX之计」 (借势之计, 毒火之计, 待劳之计, 横扫之计, 天诛之计 …); names stay in an Eastern register (圣罚 was renamed 天诛, 圣盾 renamed 反噬); the battle stat is 用计.
- The battle's ally co-commands, so that battle also has up to two of the ally's own stratagems on for that battle only (allyRx: pairs whose two statuses both come from the ally's cards, most-fed first; STORY rx overrides). Before the fight the ally says so in character (将军，这一仗我有两计：…). A fight never depends on the player having learned the right pair beforehand.
- Status combos (连携) are not on by default and are not buildings. Each hero level-up teaches one, picked from three unlearned stratagems drawn at random. Learning order is the player's choice and does not need to match the fights ahead, because each battle's ally brings the stratagems that battle needs.
- Removing a card is free and possible any time outside battle (from the deck view or the castle); the deck keeps at least 6 cards. A small deck is no free win, since allies bring cards weaker than faction cards.
- Experience follows the teaching curve, not fast-then-slow. XP restarts each chapter; the k-th level-up of a chapter needs 10+20k XP. Fights pay 10, 17 and 20 XP in chapters 1 to 3 (elite +5).
- Going to the next chapter keeps only the first 60% of the combos learned (RX_KEEP); the hero relearns the rest. Chapter 1 starts at level 1; fighting everything teaches all 19 combos before the final battle of chapter 3.
- Balance is judged with all combos learned; half-learned states need not be balanced. The agreed turn count assumes all combos.

## Playtest interface
- tools/play_server.js drives the real page in headless Chromium and shows each screen as Playwright's ARIA snapshot (the accessibility tree), with refs to click. The core battle simulator needs no UI. The map grid has no accessible labels yet, so `go X Y` walks there directly.

## Pre-battle briefing (v5.40)
- Every battle opens with an in-character briefing (battleBrief): who is on each side (the enemy commander and their troop types; the ally and how many cards they bring), why we fight here (the STORY lines), and how to fight (the ally's stratagems for this battle and the ally cards that feed them, then the agreed turn count). With no ally, the local contact gives it. Allies often address the hero by surname plus 将军 (关将军; compound surnames kept whole), not in every sentence. The stratagem rules are listed under the briefing.

## UI and tactics (v5.40)
- Top bar in battle: name, turn and agreed turns, the tactic as a chip, and one 菜单 button (rules, encyclopedia, music, sound, auto battle, retreat, main menu). Auto battle shows a stop button while it runs. The map top bar shows relic and stratagem chips plus 菜单.
- Relics and stratagems are emoji chips on the hero bar; hover shows the detail and a tap opens it in a dialog (touch).
- The hand fans out: cards overlap to fit without a scrollbar, the hovered or selected card comes to the front.
- Tactics have no "at most N" caps (his words: don't cap, balance another way). Each trigger reaches one more unit (next-turn payoffs go to distinct units in order) instead of stacking on one.
- The encyclopedia has a 计策 page; a status entry only names its stratagems.
- 祝融夫人 at 大兴山 is the morale lesson: she brings three 火童 (0-cost ranged unit, 0 attack, 1 HP, ✊2, so it never walks into counterattacks; ally-only, never in the pick-of-3). Morale comes from units that hold the board, the same mechanic as everywhere else; no one-off morale spell (his words: teaching must use the existing mechanic).

## Loops and pacing (his words, Dec 22)
- No hard caps ("at most N times") on effects; spell stack bonuses have none either. Balance by other means.
- If you assemble a loop that makes numbers explode, you deserve to win that fight. Design so simple loops don't exist: a good loop needs stricter conditions and a longer chain of status interactions, and can never complete within a single turn. So feedback effects that could loop are written as "next turn ...".
- A plain stratagem is an interaction between two statuses and must not by itself give exponential growth. Longer chains may, but spreading them across turns delays the growth and lowers its exponent.
- Fewer cards played per turn and a slower enemy pressure rhythm, so the player plans chemistry over several turns.
- Implemented (v5.40): spell stack bonuses that grant a status land at the start of your next turn; every "double the stacks" effect (毒蛟, 荆棘缠绕, 相柳, 九天玄女, 文丑's skill) doubles at the start of your next turn, uncapped.
- Pacing (v5.40): base draw 3 (was 4); enemy base income 4 (was 5) and +1 from its turn 3 (was +2).
- No effect caps (v5.40): unit abilities, general skills, stratagems and spell stack bonuses have no "at most +N". Structural rules stay: shield at most 8 per unit, commander sunder at most 6, morale income at most 12, base morale at most 5, at most 4 enemy units on the board.
- Curse (v5.40, his yes): each stack makes its bearer take 1 damage (ignores guard) per unit of its own side that died, settled at the start of your next turn. Same for commanders; no skill-damage reduction, no spreading on death.

## Synergy (his words, Dec 22)
- Every card should work with many other cards. Cards with a field-wide effect (在场时) always relate to many cards, even when the rest of the card is blank.
- 疫鬼 (neutral, aura): when an enemy unit dies, half of each of its debuffs (rounded up) passes to its row neighbours. 英灵 (neutral, aura): the same for your units and buffs. They make every debuff or buff card stronger without a cap, and decay by half per hop so they cannot explode.
- Every field-wide effect is carried by at least two cards, never one unique card (his words, Dec 22). Field effects are keyed by their ability text (auraOn), so any card with the same ability turns it on: 惊魂 (冤魂, 梦魇), 毒焰 (蛊师, 炼丹方士), burn does not decay (祸斗, 火盆手), +1 debuff stack (仙师, 巫医), 疫气 (疫鬼, 瘟神), 遗泽 (英灵, 虎卫军), rotating burn/poison/sunder (混沌, 奇门术士). Quest-only cards (黄风大王) are the exception by design.

## Castle screen (v5.41, his words, Dec 22)
- The castle lists its buildings; each building does its own job when opened (his words: 应该列出城市中的建筑，点击建筑做不同的事。建造界面是点击基地).
- The base (县城 → 郡城 → 州府 as it is upgraded) opens the build screen. A recruit building recruits its units and drills (upgrades) deck copies of them. A spell building sells and drills its spells.
- Once a building's elite version stands, its upgraded cards can be recruited directly, for the base price plus the upgrade price (his words: 二级兵营应该可以直接购买升级后的牌).

## Map order and chapter difficulty (v5.41)
- Chapter 1's first fights are forced into a line by terrain (his words: 第一章的前几场战斗需要用地形卡住，使之变成线性的顺序): 涿县外营 → 青州城下 → 大兴山 → 颍川古冢 → 长社关 (the pass east).
- After the base morale dropped to 3, chapters 2 and 3 were re-tuned: no extra enemy unit per chapter, commander HP factor 1.1 (was 1.5), and the first main-quest fight of each chapter (孟津渡, 汜水关) has an ENC sequence that opens with light units and brings its heavy unit later.
- Testing later chapters: tools/play_server.js takes START=ch,faction to jump to a chapter's start. Parallel testers must use per-port file names.
