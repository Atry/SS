# Routes × factions

A route is a family of properties that build on each other across turns. Decks should be large and run several routes; higher-tier cards earn their place by linking routes.

| Route | Properties |
|---|---|
| Fire | burn, oil surface, fire surface, fire element |
| Poison | poison, swamp surface |
| Ice | frozen, ice surface, ice element |
| Storm | water surface, lightning element |
| Hex | curse, fear, weak |
| Hunt | mark, sunder |
| Ward | shield, guard, holy |
| Life | regen |
| Might | inspire, strength, rage |

## Current coverage (v4.15.0)

S = faction cards that apply the route, P = faction cards that pay off from it; numbers are card counts.

| Route | Castle | Necro | Stronghold | Dragon | Dwarf | Sylvan | Neutral |
|---|---|---|---|---|---|---|---|
| Fire | | P2 | S1 P4 | S1 P3 | | | S5 P1 |
| Poison | | S1 P6 | | P2 | | P2 | S6 |
| Ice | P1 | | P1 | P1 | S2 P2 | S2 | S5 |
| Storm | | | S1 | | | | |
| Hex | | S1 P5 | | | | | S7 |
| Hunt | P1 | | S1 P4 | | P2 | S1 P3 | S11 |
| Ward | S1 P6 | | P1 | P1 | S2 P6 | P2 | S7 |
| Life | P1 | | | | | S1 P5 | S2 |
| Might | S1 P4 | | S1 P2 | P3 | P1 | P1 | S5 |

Problems: most routes have one faction source (fire has two, Storm one), Hex payoffs live only in Necro, Storm has no payoff, and Life/Might lean on one faction each.

## Target

Every route gets sources in at least three factions and payoffs in at least three factions. Each faction has two home routes (S and P), and is a source or a payoff for three or four guest routes.

| Route | Sources | Payoffs |
|---|---|---|
| Fire | Stronghold, Dragon, Dwarf (forge) | Stronghold, Dragon, Necro |
| Poison | Necro, Sylvan, Dragon | Necro, Sylvan, Dragon, Stronghold |
| Ice | Dwarf, Dragon, Castle | Castle, Dwarf, Dragon, Stronghold |
| Storm | Stronghold, Sylvan, Dwarf | Sylvan, Dwarf, Castle |
| Hex | Necro, Stronghold, Dragon | Necro, Castle, Stronghold |
| Hunt | Sylvan, Stronghold, Castle | Sylvan, Stronghold, Castle, Dwarf |
| Ward | Castle, Dwarf, Sylvan | Castle, Dwarf, Dragon |
| Life | Sylvan, Castle, Necro | Sylvan, Castle, Dwarf |
| Might | Castle, Dragon, Stronghold | Castle, Dragon, Stronghold |

Home routes: Castle Ward + Might, Necro Hex + Poison, Stronghold Hunt + Fire, Dragon Fire + Might, Dwarf Ward + Ice, Sylvan Life + Hunt.

## Card roles

- **Common cards** are sources: modest numbers, and each feeds at least two routes (for example a unit that applies poison and leaves a swamp, which also feeds Storm once water arrives).
- **Rare cards** pay off one route and feed another.
- **Epic and legendary cards** link routes: they pay off from two routes at once, or turn one route's property into another's (frozen targets that shatter leave water; burning targets lose armor; regen overflow becomes shield).
- No card is strong on a single route through high base numbers or a large multiplier alone.

## Allies

The first battle's ally is a complete single route (the hook). Every later ally touches two routes and lacks one kind of property in each (a trigger, a status source, a surface, an element or a payoff). Many player cards can fill each gap, so different draws complete different routes.
