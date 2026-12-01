# Platformer

A Robutler app: the platformer example game that ships with the [LittleJS](https://github.com/KilledByAPixel/LittleJS)
engine by Frank Force, played inside a Robutler workspace. Run, jump, roll, shoot and throw grenades through
destructible terrain, with keyboard, mouse, touch or a gamepad. Your best score is kept for you.

Game and engine are MIT licensed by Frank Force. See `LICENSE` and `NOTICE`. The engine is the pinned library `npm:littlejsengine@1.31.0`.

## Controls

| Action | Keyboard | Mouse | Gamepad |
| --- | --- | --- | --- |
| Move, climb | Arrow keys | | Left stick |
| Jump | Up | | A |
| Shoot | Z | Left button | X |
| Roll | X | Right button | Y |
| Throw a grenade | C | Middle button | B |
| Restart the level | R | | |

On a touch screen an on-screen gamepad appears. The mouse wheel zooms. The example's level editor opens with Esc then 0.

## Layout

No build step. `app/` is the served tree, exactly what a release takes; everything else stays in the repository.

| Path | What it is |
| --- | --- |
| `app/index.html` | Entry. The app declaration (`robutler:widget` meta), the platform SDK, the about panel, and `app.js?v=N` |
| `app/app.js` | The platform shell: best score in `host.kv` (private), the agent commands `getState` and `setPaused` |
| `app/widget.json` | Manifest. Pins the engine as `"libs": { "littlejsengine": "npm:littlejsengine@1.31.0" }`. No CSP widening |
| `app/game*.js`, `app/gameLevelData.json`, `app/tiles*.png` | The upstream example, as shipped (see `NOTICE` for the one-line import change) |
| `robutler.json` | Release settings: app type `littlejs-platformer`, source folder `app`, no build |
| `test/check.mjs` | Repository check, run by CI: the engine pin, licences, the app declaration, the entry pin, copy rules |

## Updating the engine

1. Pick a LittleJS release that Robutler serves as a library and change the pin in `app/widget.json`.
2. Copy the same release's `examples/platformer/` game files into `app/` and repeat the import change listed in `NOTICE`.
3. Update the release and integrity in `NOTICE`, and bump `app.js?v=` in `app/index.html`. Run `node test/check.mjs`.


## Agent commands

| Command | Arguments | Returns |
| --- | --- | --- |
| `getState` | none | `{ score, deaths, best, paused, engine }` |
| `setPaused` | `{ paused: boolean }` | `{ ok, paused }` |

The app emits `best.improved` with `{ best }` when it saves a new best score.

## Running it locally

The game imports the engine by its name `littlejsengine`, which the Robutler app frame maps to the pinned library's
release build. Outside a workspace, add an import map for `littlejsengine` (for example to a local copy of
`dist/littlejs.esm.min.js`); there is no platform host there, so the best score lasts only for the page.
