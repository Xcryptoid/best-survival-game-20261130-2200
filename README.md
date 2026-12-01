# Lanternwood

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![make.fun · best-survival-game-20261130-2200 rank](https://make.fun/badge/best-survival-game-20261130-2200/Xcryptoid/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![make.fun · best-survival-game-20261130-2200 reward](https://make.fun/badge/best-survival-game-20261130-2200/Xcryptoid/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

Lanternwood is a top-down survival game set in a firefly wood. By day you gather wood, stone and berries; before dark you craft torches, build campfires and raise wooden walls; when night falls, wisps drift in from the dark and only firelight holds them back. Hunger drains through the day and faster at night, so berries are worth carrying, and every dawn you survive is worth 100 points.

## How to play

- **Move** with WASD or the arrow keys. **Gather** the nearest tree, rock or berry bush with E or a mouse click. **1** eats a berry, **2** crafts a torch from 2 wood, **3** builds a campfire from 4 wood and 2 stone, **4** raises a wall from 3 wood toward the mouse. **P** pauses.
- Torches widen your lantern light. A campfire holds a circle of safe ground that wisps will not enter. Walls block wisps until they are chewed through.
- Wisps touch for 10 health; an empty belly drains health too. Survive as many dawns as you can.

## Run

Serve the game folder and open it in a desktop browser:

```sh
node serve.ts
# open http://localhost:8080/
```

The entry hand-in is produced with `node main.ts` (writes `game/`, `screenshots/` and `dossier.json` into `MAKEFUN_OUTPUT_DIR`).
