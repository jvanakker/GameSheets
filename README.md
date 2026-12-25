# Game Sheets

A digital game sheet for Keer op Keer, Level 1. Players use the original physical dice and can keep their individual game sheets on separate devices during an in-person multiplayer game.

## Run locally

```sh
npm install
npm run dev
```

Open the address printed by Vite. For mobile testing, use the displayed network address on a phone connected to the same network, and rotate the phone into landscape orientation.

## Controls

- Tap a square to mark or unmark it.
- After a roll, tap a column letter or color bonus to record an earlier claim by another player.
- Tap a joker to use or restore it.
- Tap the total score to see its breakdown, or use undo/redo to correct a mistake.
- End the game after the final roll and compare scores with the other players.

Game progress is saved in the current browser. The production version also caches the application for offline use when served from a secure origin, such as HTTPS or localhost.

## Check and build

```sh
npm test
npm run build
npm run preview
```

The production files will be in `dist/`.
