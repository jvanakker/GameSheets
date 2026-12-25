import { sheet, type Color } from './sheet.ts';

export interface GameState {
  marks: boolean[];
  jokersUsed: number;
  claimedColumns: number[];
  claimedColors: Color[];
  finished: boolean;
}

export interface GameHistory {
  past: GameState[];
  present: GameState;
  future: GameState[];
}

export type GameAction =
  | { type: 'mark'; index: number }
  | { type: 'joker'; index: number }
  | { type: 'claim-column'; column: number }
  | { type: 'claim-color'; color: Color }
  | { type: 'finish' }
  | { type: 'resume' };

export function newGame(): GameState {
  return {
    marks: sheet.cells.map(() => false),
    jokersUsed: 0,
    claimedColumns: [],
    claimedColors: [],
    finished: false,
  };
}

export function newHistory(): GameHistory {
  return { past: [], present: newGame(), future: [] };
}

export function columnComplete(state: GameState, column: number): boolean {
  return sheet.cells.every((cell, index) => cell.column !== column || state.marks[index]);
}

export function colorComplete(state: GameState, color: Color): boolean {
  return sheet.cells.every((cell, index) => cell.color !== color || state.marks[index]);
}

export function canMark(state: GameState, index: number): boolean {
  const cell = sheet.cells[index];
  if (!cell || state.finished) return false;
  if (state.marks[index] || cell.column === sheet.startColumn) return true;

  return sheet.cells.some((neighbor, neighborIndex) =>
    state.marks[neighborIndex] &&
    Math.abs(neighbor.row - cell.row) + Math.abs(neighbor.column - cell.column) === 1,
  );
}

function toggle<T>(values: T[], value: T): T[] {
  return values.includes(value) ? values.filter(item => item !== value) : [...values, value];
}

export function applyAction(state: GameState, action: GameAction): GameState {
  if (state.finished) {
    return action.type === 'resume' ? { ...state, finished: false } : state;
  }

  switch (action.type) {
    case 'mark': {
      if (!canMark(state, action.index)) return state;
      const marks = [...state.marks];
      marks[action.index] = !marks[action.index];
      return { ...state, marks };
    }
    case 'joker': {
      if (!Number.isInteger(action.index) || action.index < 0 || action.index >= sheet.jokerAllowance) return state;
      const change = action.index < state.jokersUsed ? -1 : 1;
      return { ...state, jokersUsed: state.jokersUsed + change };
    }
    case 'claim-column':
      if (!Number.isInteger(action.column) || action.column < 0 || action.column >= sheet.columns.length) return state;
      return { ...state, claimedColumns: toggle(state.claimedColumns, action.column) };
    case 'claim-color':
      if (!sheet.colors.includes(action.color)) return state;
      return { ...state, claimedColors: toggle(state.claimedColors, action.color) };
    case 'finish':
      return { ...state, finished: true };
    case 'resume':
      return state;
  }
}

export function commit(history: GameHistory, action: GameAction): GameHistory {
  const present = applyAction(history.present, action);
  if (present === history.present) return history;

  return { past: [...history.past, history.present], present, future: [] };
}

export function undo(history: GameHistory): GameHistory {
  if (!history.past.length) return history;
  return {
    past: history.past.slice(0, -1),
    present: history.past[history.past.length - 1],
    future: [history.present, ...history.future],
  };
}

export function redo(history: GameHistory): GameHistory {
  if (!history.future.length) return history;
  return {
    past: [...history.past, history.present],
    present: history.future[0],
    future: history.future.slice(1),
  };
}

export function columnReward(state: GameState, column: number): number {
  return state.claimedColumns.includes(column)
    ? sheet.laterColumnRewards[column]
    : sheet.firstColumnRewards[column];
}

export function colorReward(state: GameState, color: Color): number {
  return state.claimedColors.includes(color) ? 3 : 5;
}

export function calculateScore(state: GameState) {
  const completedColumns = sheet.columns.map((_, column) => column).filter(column => columnComplete(state, column));
  const completedColors = sheet.colors.filter(color => colorComplete(state, color));
  const columnPoints = completedColumns.reduce((sum, column) => sum + columnReward(state, column), 0);
  const colorPoints = completedColors.reduce((sum, color) => sum + colorReward(state, color), 0);
  const remainingJokers = sheet.jokerAllowance - state.jokersUsed;
  const unmarkedStars = sheet.cells.filter((cell, index) => cell.star && !state.marks[index]).length;
  const starPenalty = unmarkedStars * 2;

  return {
    completedColumns,
    completedColors,
    columnPoints,
    colorPoints,
    remainingJokers,
    unmarkedStars,
    starPenalty,
    total: columnPoints + colorPoints + remainingJokers - starPenalty,
  };
}

function validState(data: unknown): data is GameState {
  if (!data || typeof data !== 'object') return false;
  const state = data as Partial<GameState>;
  return Array.isArray(state.marks) && state.marks.length === sheet.cells.length && state.marks.every(mark => typeof mark === 'boolean') &&
    typeof state.jokersUsed === 'number' && Number.isInteger(state.jokersUsed) && state.jokersUsed >= 0 && state.jokersUsed <= sheet.jokerAllowance &&
    Array.isArray(state.claimedColumns) && state.claimedColumns.every(column => Number.isInteger(column) && column >= 0 && column < sheet.columns.length) &&
    Array.isArray(state.claimedColors) && state.claimedColors.every(color => sheet.colors.includes(color)) &&
    typeof state.finished === 'boolean';
}

export function restoreHistory(data: unknown): GameHistory {
  if (!data || typeof data !== 'object') return newHistory();
  const history = data as Partial<GameHistory>;
  if (validState(history.present) && Array.isArray(history.past) && history.past.every(validState) &&
    Array.isArray(history.future) && history.future.every(validState)) {
    return { past: history.past, present: history.present, future: history.future };
  }
  return newHistory();
}
