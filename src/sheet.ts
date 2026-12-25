export const columns = 'ABCDEFGHIJKLMNO'.split('');
export const colors = ['green', 'yellow', 'blue', 'pink', 'orange'] as const;
export type Color = typeof colors[number];

const colorCodes: Record<string, Color> = {
  G: 'green', Y: 'yellow', B: 'blue', P: 'pink', O: 'orange',
};

// Color and star metadata transcribed from the supplied sheet reference.
const rows = [
  'GGGYYYYGBBBOYYY',
  'OGYGYYOOPBBOOGG',
  'BGPGGGGPPPYYOGG',
  'BPPGOOBBGGYYOPB',
  'POOOOPBBOOOPPPP',
  'PBBPPPPYYOPBBBO',
  'YYBBBBPYYYGGGOO',
];

const stars = new Set([
  'H1', 'L1', 'C2', 'E2', 'J2', 'A3', 'G3', 'F4', 'N4',
  'B6', 'D6', 'I6', 'K6', 'O6', 'M7',
]);

export const sheet = {
  columns,
  colors,
  startColumn: 7,
  jokerAllowance: 8,
  firstColumnRewards: [5, 3, 3, 3, 2, 2, 2, 1, 2, 2, 2, 3, 3, 3, 5],
  laterColumnRewards: [3, 2, 2, 2, 1, 1, 1, 0, 1, 1, 1, 2, 2, 2, 3],
  cells: rows.flatMap((row, rowIndex) => [...row].map((code, columnIndex) => {
    const id = `${columns[columnIndex]}${rowIndex + 1}`;

    return {
      id,
      row: rowIndex,
      column: columnIndex,
      color: colorCodes[code],
      star: stars.has(id),
    };
  })),
};

export const colorLabels: Record<Color, string> = {
  green: 'G', yellow: 'Y', blue: 'B', pink: 'P', orange: 'O',
};
