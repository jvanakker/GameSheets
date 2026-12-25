import assert from 'node:assert/strict';
import test from 'node:test';
import { sheet } from '../src/sheet.ts';
import { applyAction, calculateScore, canMark, commit, newGame, newHistory, redo, restoreHistory, undo } from '../src/game.ts';

const cellIndex = (id: string) => {
  const index = sheet.cells.findIndex(cell => cell.id === id);
  assert.notEqual(index, -1);
  return index;
};

test('sheet data and starting score match the supplied reference', () => {
  assert.equal(sheet.cells.length, 105);
  assert.equal(new Set(sheet.cells.map(cell => cell.id)).size, 105);
  for (const color of sheet.colors) {
    assert.equal(sheet.cells.filter(cell => cell.color === color).length, 21);
    assert.equal(sheet.cells.filter(cell => cell.color === color && cell.star).length, 3);
  }
  assert.equal(calculateScore(newGame()).total, -22);
});

test('new marks must begin in H or at an orthogonal neighbor', () => {
  let state = newGame();
  assert.equal(canMark(state, cellIndex('A1')), false);
  state = applyAction(state, { type: 'mark', index: cellIndex('H4') });
  assert.equal(canMark(state, cellIndex('G4')), true);
  assert.equal(canMark(state, cellIndex('G3')), false);
  assert.equal(canMark(state, cellIndex('H1')), true);
  state = applyAction(state, { type: 'mark', index: cellIndex('H4') });
  assert.equal(state.marks[cellIndex('H4')], false);
});

test('the partially marked reference earns two points from covering one star', () => {
  let state = newGame();
  for (const id of ['H4', 'G4', 'H5', 'G5', 'G3', 'F3', 'E3', 'D3', 'D4']) {
    const index = cellIndex(id);
    assert.equal(canMark(state, index), true);
    state = applyAction(state, { type: 'mark', index });
  }
  const score = calculateScore(state);
  assert.equal(score.total, -20);
  assert.equal(score.unmarkedStars, 14);
  assert.equal(score.columnPoints, 0);
  assert.equal(score.colorPoints, 0);
});

test('an earlier claim changes the value, but an incomplete column earns nothing', () => {
  let state = newGame();
  state = applyAction(state, { type: 'claim-column', column: 7 });
  assert.equal(calculateScore(state).columnPoints, 0);
  for (let row = 1; row <= 7; row++) {
    state = applyAction(state, { type: 'mark', index: cellIndex(`H${row}`) });
  }
  assert.deepEqual(calculateScore(state).completedColumns, [7]);
  assert.equal(calculateScore(state).columnPoints, 0);
  state = applyAction(state, { type: 'claim-column', column: 7 });
  assert.equal(calculateScore(state).columnPoints, 1);
});

test('color rewards depend on completion and first-place availability', () => {
  let state = { ...newGame(), marks: sheet.cells.map(cell => cell.color === 'green' || cell.color === 'blue') };
  assert.equal(calculateScore(state).colorPoints, 10);
  state = applyAction(state, { type: 'claim-color', color: 'green' });
  assert.equal(calculateScore(state).colorPoints, 8);
  state = applyAction(state, { type: 'claim-color', color: 'green' });
  assert.equal(calculateScore(state).colorPoints, 10);
  assert.equal(calculateScore(state).completedColors.length, 2);
});

test('joker use and restore, history and local restoration include bonus claims', () => {
  let history = newHistory();
  history = commit(history, { type: 'joker', index: 0 });
  history = commit(history, { type: 'joker', index: 1 });
  history = commit(history, { type: 'claim-color', color: 'orange' });
  assert.equal(calculateScore(history.present).remainingJokers, 6);
  history = undo(history);
  assert.deepEqual(history.present.claimedColors, []);
  history = redo(history);
  assert.deepEqual(history.present.claimedColors, ['orange']);
  assert.deepEqual(restoreHistory(JSON.parse(JSON.stringify(history))), history);
  history = commit(history, { type: 'joker', index: 0 });
  assert.equal(calculateScore(history.present).remainingJokers, 7);
  assert.deepEqual(restoreHistory({ present: { marks: [] } }), newHistory());
});

test('finalizing keeps a score available until the player resumes editing', () => {
  const state = applyAction(newGame(), { type: 'finish' });
  assert.equal(state.finished, true);
  assert.equal(applyAction(state, { type: 'mark', index: cellIndex('H1') }), state);
  const resumed = applyAction(state, { type: 'resume' });
  assert.equal(resumed.finished, false);
  assert.equal(calculateScore(resumed).total, -22);
});
