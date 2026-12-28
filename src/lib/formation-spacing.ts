export function formationRowTop(index: number, rows: number) {
  // Three outfield lines leave room to bring the defense closer to goal.
  return rows === 4 ? [10, 36, 62, 82][index] : 4 + index * 78 / (rows - 1);
}
