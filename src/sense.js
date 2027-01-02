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

// Would this différentiel trip? It compares what leaves through it on live with what returns through it on neutral.
// find: the net of a terminal; cut: the same with this différentiel open; lamps: [terminal, terminal].
export function leaks(find, cut, { L, N, E }, lamps) {
  if (find(L) === find(E)) return cut(L) !== cut(E); // live touching earth
  const bonded = find(N) === find(E) && cut(N) !== cut(E); // neutral touching earth after it
  return lamps.some(([a, b]) => [[a, b], [b, a]].some(([hot, back]) => {
    if (find(hot) !== find(L) || (find(back) !== find(N) && find(back) !== find(E))) return false;
    const out = cut(hot) !== cut(L), home = find(back) === find(N) && cut(back) !== cut(N);
    return out !== home || (bonded && out);
  }));
}
