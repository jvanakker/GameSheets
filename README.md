# Game Sheets

A digital game sheet for Keer op Keer, Level 1. Players use the original physical dice and can keep their individual game sheets on separate devices during an in-person multiplayer game.

## Play online

[Open Game Sheets](https://jvanakker.github.io/GameSheets/) or scan the QR code with your phone.

![QR code for Game Sheets](./gamesheets-qr.png)

## Screenshots

The Level 1 game sheet in landscape mode. Marking I7 completes column I and triggers a blue glow.

![Keer op Keer game sheet with 38 squares marked and a blue glow around completed column I](./screenshots/game-sheet.png)

Tap the total score to see how completed columns, color bonuses, unused jokers and unmarked stars affect your score.

![Score breakdown showing 5 points for columns, 7 for unused jokers and a 20-point penalty for unmarked stars](./screenshots/score-breakdown.png)

Open the menu to undo or redo a move, show color labels, switch themes or languages, read the rules or start a new game.

![Side menu with game controls, display settings and help](./screenshots/menu.png)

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
