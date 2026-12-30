// Solves a resistive network (nodal analysis).
// resistors: [{ a, b, ohms }], fixed: Map(node -> volts).
// Returns Map(node -> volts).

// Tiny leak to ground so that unconnected nodes read 0 V instead of breaking the maths.
const LEAK = 1e-12;

export function solve(resistors, fixed) {
  const index = new Map();
  for (const { a, b } of resistors) {
    for (const node of [a, b]) {
      if (!fixed.has(node) && !index.has(node)) index.set(node, index.size);
    }
  }

  const n = index.size;
  const m = Array.from({ length: n }, () => new Array(n + 1).fill(0));
  for (let i = 0; i < n; i++) m[i][i] = LEAK;

  for (const { a, b, ohms } of resistors) {
    const g = 1 / ohms;
    for (const [from, to] of [[a, b], [b, a]]) {
      const i = index.get(from);
      if (i === undefined) continue;
      m[i][i] += g;
      const j = index.get(to);
      if (j === undefined) m[i][n] += g * fixed.get(to);
      else m[i][j] -= g;
    }
  }

  // Gaussian elimination. The matrix is diagonally dominant, so no pivoting is needed.
  for (let col = 0; col < n; col++) {
    for (let row = col + 1; row < n; row++) {
      const factor = m[row][col] / m[col][col];
      if (factor === 0) continue;
      for (let k = col; k <= n; k++) m[row][k] -= factor * m[col][k];
    }
  }
  const x = new Array(n).fill(0);
  for (let row = n - 1; row >= 0; row--) {
    let sum = m[row][n];
    for (let k = row + 1; k < n; k++) sum -= m[row][k] * x[k];
    x[row] = sum / m[row][row];
  }

  const volts = new Map(fixed);
  for (const [node, i] of index) volts.set(node, x[i]);
  return volts;
}
