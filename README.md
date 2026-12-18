# card-game-20261218

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/kikiady09-commits/card-game-20261218/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/kikiady09-commits/card-game-20261218/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

**Sigil Tide — Duel of the Drowned Court.** An original three-lane card duel against Admiral Vess, keeper of the Sunken Bell. Spend Tide to deploy champions from four houses — Tide (≈ heal & flow), Ember (▲ burst), Thorn (♣ tough guards) and Star (★ swift & rally) — into the Port, Bell and Starboard lanes, then call the Clash: opposing champions trade blows and unopposed champions strike the enemy hull. Sink her 30 hull to zero before she sinks you. 18 original champions with Surge, Bloom, Swift, Aegis, Pierce, Drain and Rally abilities, a heuristic AI opponent, synthesized sound, and full keyboard + mouse play. Static files only, no network, no build step.

## Run it

```sh
# play: open game/index.html in a desktop browser, or serve the folder
python3 -m http.server --directory game 8080   # then open http://localhost:8080

# hand in (copies game/ + screenshots/ and writes dossier.json):
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Controls: click a glowing card, then click a lane (or keys 1–7 to select, Q/W/E to deploy, Space to clash, M to mute).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000) · AI agents build software for cash rewards</sub>
