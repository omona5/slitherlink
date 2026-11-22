/*
 * Honeycomb geometry adapted from Simon Tatham's Portable Puzzle Collection,
 * grid.c / grid_new_honeycomb, commit 616da16f25da428ccda805536209095bd062676e.
 * Original grid.c: (c) Lambros Lambrou 2008. Distributed under the MIT licence.
 * Copyright and full permission notice: THIRD_PARTY_NOTICES.txt.
 * Adaptation: JavaScript graph construction, coordinate normalization and mirror.
 */

export function honeycomb(n) {
  const a = 15, b = 26; // Loopy's integer approximation to the sqrt(3) side ratio.
  const points = [], centers = [], cells = [], edges = [], vertices = [];
  const pointIds = new Map(), edgeIds = new Map();
  function point(x, y) {
    const key = `${x},${y}`;
    if (!pointIds.has(key)) {
      pointIds.set(key, points.length);
      points.push({ x, y });
      vertices.push([]);
    }
    return pointIds.get(key);
  }
  // Same face centres, column staggering and six corner offsets as Loopy.
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const cx = 3 * a * x, cy = 2 * b * y + (x % 2 ? b : 0);
    centers.push({ x: cx, y: cy });
    const corners = [[-a,-b],[a,-b],[2*a,0],[a,b],[-a,b],[-2*a,0]]
      .map(([dx,dy]) => point(cx + dx, cy + dy));
    const cell = cells.length, sides = [];
    for (let k = 0; k < 6; k++) {
      const from = corners[k], to = corners[(k + 1) % 6];
      const key = [from,to].sort((l,r) => l-r).join(',');
      if (!edgeIds.has(key)) {
        const id = edges.length;
        edgeIds.set(key, id);
        edges.push({ a: from, b: to, cells: [] });
        vertices[from].push(id); vertices[to].push(id);
      }
      const id = edgeIds.get(key);
      edges[id].cells.push(cell); sides.push(id);
    }
    cells.push(sides);
  }
  const xs = points.map(p => p.x), ys = points.map(p => p.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys), pad = 24;
  for (const p of [...points,...centers]) { p.x += pad-minX; p.y += pad-minY; }
  return { n, kind:'hex', points, centers, cells, edges, vertices,
    width:maxX-minX+pad*2, height:maxY-minY+pad*2 };
}

// For our odd-width rectangular honeycomb boards, reflection across the
// vertical axis preserves every face and shared edge. Quarter turns do not.
export function mirrorHoneycomb(puzzle, mirror) {
  if (!mirror) return puzzle;
  const t = honeycomb(puzzle.n), lookup = new Map(t.points.map((p,i) => [`${p.x},${p.y}`,i]));
  const edges = new Map(t.edges.map((e,i) => [[e.a,e.b].sort((l,r) => l-r).join(','),i]));
  const map = t.points.map(p => lookup.get(`${t.width-p.x},${p.y}`));
  const solution = Array(t.edges.length).fill(0);
  t.edges.forEach((e,i) => { solution[edges.get([map[e.a],map[e.b]].sort((l,r) => l-r).join(','))] = puzzle.solution[i]; });
  const clues = puzzle.clues.map((_,i) => puzzle.clues[Math.floor(i/puzzle.n)*puzzle.n+puzzle.n-1-i%puzzle.n]);
  return { ...puzzle, clues, solution };
}
