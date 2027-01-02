// What a tester finds on a net: 'L' (live), 'N' (neutral) or null (nothing).
// A lamp is a path: it carries live or neutral through to its other side, however many are in the way.
export function sense(k, live, neutral, lamps) {
  const reaches = (from, stop) => {
    if (from === null) return false;
    const seen = new Set([from]);
    for (const net of seen) for (const [a, b] of lamps) for (const [x, y] of [[a, b], [b, a]]) if (x === net && y !== stop) seen.add(y);
    return seen.has(k);
  };
  if (k === live) return 'L';
  if (k === neutral) return 'N';
  return reaches(live, neutral) ? 'L' : reaches(neutral, live) ? 'N' : null;
}
