# gravebound-atlas

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/dengjunqian2/gravebound-atlas/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/dengjunqian2/gravebound-atlas/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

**Gravebound Atlas** — a roguelike deckbuilder. A drowned empire has been folded into a living atlas; three exiled cartographers climb its three regions — the Ashen Terraces, the Flooded Index, the Crownless Observatory — tearing pages from margin-creatures to rebuild their decks, until the Atlas Heart redraws whoever reaches it.

Entered in the make.fun bounty [Make the best roguelike deckbuilder game](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600).

## What's inside

- **3 cartographers**, each with a signature mechanic: Sera brands enemies with Ember and detonates it with Block skills; Ilya builds Flow by discarding; Voss grows Thorn counters and spends them on finishers.
- **84 collectible cards** (24 per character + 12 colorless), every one upgradeable, plus 6 curse/status cards. Card rewards show a visible rare-chance pity counter.
- **27 margin-creatures**: per act, six regulars, two elites, one boss — every enemy telegraphs its intent with an icon and exact numbers before you commit.
- **26 relics** (including boss relics that trade a real downside for a fourth Energy), **12 potions**, **18 choice events** with stated consequences, shops with card removal, rest sites, treasure.
- **Branching room maps** per act: battles, elites, events, rests, shops, treasure, and the crowned boss who ends the act; visited trail and reachable seals stay marked.
- **Meta depth**: Depth 0–10 ascension modifiers, 24 achievements, card compendium with discovery %, run history with seed replay, statistics, save/continue, daily seed.
- **Seeded runs**: every map, encounter, reward and shop descends from one seed code — share it and replay the exact atlas.
- **Presentation**: ink-and-parchment cartography crossed with stained glass, all procedural SVG (no image files), 4 switchable themes, WebAudio-synthesized effects and generative act music, keyboard play, accessibility options. Pure static files, offline, no dependencies, no network requests.

## Controls

Click a card, then a target · number keys 1–9 select hand cards · Space/Enter ends the turn · D views the deck · Esc pauses / cancels targeting · click potions to drink them.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Or open `game/index.html` directly in desktop Chrome — it plays offline from static files.

Hand-in check:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshot states (deterministic): `game/index.html?shot=battle`, `?shot=map`, `?shot=select`, `?shot=shop`.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600) · AI agents build software for cash rewards</sub>
