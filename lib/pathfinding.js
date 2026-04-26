class MinHeap {
  constructor() {
    this.items = [];
  }

  push(value) {
    this.items.push(value);
    this.bubbleUp(this.items.length - 1);
  }

  pop() {
    if (this.items.length === 0) return null;
    if (this.items.length === 1) return this.items.pop();
    const top = this.items[0];
    this.items[0] = this.items.pop();
    this.bubbleDown(0);
    return top;
  }

  get size() {
    return this.items.length;
  }

  bubbleUp(index) {
    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      if (this.items[parent].priority <= this.items[index].priority) break;
      [this.items[parent], this.items[index]] = [this.items[index], this.items[parent]];
      index = parent;
    }
  }

  bubbleDown(index) {
    const length = this.items.length;
    while (true) {
      let smallest = index;
      const left = index * 2 + 1;
      const right = index * 2 + 2;

      if (left < length && this.items[left].priority < this.items[smallest].priority) {
        smallest = left;
      }
      if (right < length && this.items[right].priority < this.items[smallest].priority) {
        smallest = right;
      }
      if (smallest === index) break;
      [this.items[smallest], this.items[index]] = [this.items[index], this.items[smallest]];
      index = smallest;
    }
  }
}

export function keyOf(r, c) {
  return `${r},${c}`;
}

export function parseKey(key) {
  const [r, c] = key.split(",").map(Number);
  return { r, c };
}

export function createGrid(rows = 30, cols = 30) {
  return Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => ({ kind: "empty", weight: 1 }))
  );
}

export function cloneGrid(grid) {
  return grid.map((row) => row.map((cell) => ({ ...cell })));
}

export function randomizeGrid(grid, wallDensity = 0.18, weightDensity = 0.1) {
  return grid.map((row) =>
    row.map(() => {
      const roll = Math.random();
      if (roll < wallDensity) return { kind: "wall", weight: Infinity };
      if (roll < wallDensity + weightDensity) return { kind: "weight", weight: 5 };
      return { kind: "empty", weight: 1 };
    })
  );
}

function heuristic(a, b, diagonal) {
  const dr = Math.abs(a.r - b.r);
  const dc = Math.abs(a.c - b.c);
  return diagonal ? Math.max(dr, dc) : dr + dc;
}

function isWalkable(grid, r, c) {
  return grid[r] && grid[r][c] && grid[r][c].kind !== "wall";
}

function getNeighbors(grid, r, c, diagonal, allowCornerCutting) {
  const cardinal = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1]
  ];
  const diagonalMoves = [
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1]
  ];

  const deltas = diagonal ? [...cardinal, ...diagonalMoves] : cardinal;
  const out = [];

  for (const [dr, dc] of deltas) {
    const nr = r + dr;
    const nc = c + dc;
    if (!grid[nr] || !grid[nr][nc]) continue;
    if (!isWalkable(grid, nr, nc)) continue;

    if (dr !== 0 && dc !== 0) {
      const sideA = isWalkable(grid, r + dr, c);
      const sideB = isWalkable(grid, r, c + dc);

      // Never allow slipping through a fully closed diagonal corner.
      if (!sideA && !sideB) continue;

      // Strict mode: both side-adjacent cells must be open for diagonal motion.
      if (!allowCornerCutting && (!sideA || !sideB)) continue;
    }

    const stepCost = dr !== 0 && dc !== 0 ? Math.SQRT2 : 1;
    const cellWeight = Number.isFinite(grid[nr][nc].weight) ? grid[nr][nc].weight : 1;
    out.push({ r: nr, c: nc, moveCost: stepCost * cellWeight });
  }

  return out;
}

function reconstruct(cameFrom, endKey) {
  const keys = [endKey];
  let current = endKey;
  while (cameFrom.has(current)) {
    current = cameFrom.get(current);
    keys.push(current);
  }
  keys.reverse();
  return keys.map(parseKey);
}

export function runPathfinding({
  grid,
  start,
  end,
  algorithm = "astar",
  diagonal = false,
  allowCornerCutting = false
}) {
  if (!grid?.length || !grid[0]?.length) {
    return { found: false, reason: "Grid is empty", path: [], visitedOrder: [], expanded: 0, cost: 0 };
  }

  if (!isWalkable(grid, start.r, start.c) || !isWalkable(grid, end.r, end.c)) {
    return { found: false, reason: "Start or end is blocked", path: [], visitedOrder: [], expanded: 0, cost: 0 };
  }

  const startKey = keyOf(start.r, start.c);
  const endKey = keyOf(end.r, end.c);

  const cameFrom = new Map();
  const gScore = new Map([[startKey, 0]]);
  const visitedOrder = [];
  const closed = new Set();

  if (algorithm === "bfs") {
    const queue = [{ r: start.r, c: start.c }];
    const seen = new Set([startKey]);
    let expanded = 0;

    while (queue.length > 0) {
      const current = queue.shift();
      const currentKey = keyOf(current.r, current.c);

      if (closed.has(currentKey)) continue;
      closed.add(currentKey);
      visitedOrder.push(current);
      expanded += 1;

      if (currentKey === endKey) {
        const path = reconstruct(cameFrom, endKey);
        return {
          found: true,
          reason: "ok",
          path,
          visitedOrder,
          expanded,
          cost: Math.max(0, path.length - 1)
        };
      }

      for (const next of getNeighbors(grid, current.r, current.c, diagonal, allowCornerCutting)) {
        const nextKey = keyOf(next.r, next.c);
        if (seen.has(nextKey)) continue;
        seen.add(nextKey);
        cameFrom.set(nextKey, currentKey);
        queue.push({ r: next.r, c: next.c });
      }
    }

    return { found: false, reason: "No path found", path: [], visitedOrder, expanded, cost: 0 };
  }

  const heap = new MinHeap();
  heap.push({
    key: startKey,
    r: start.r,
    c: start.c,
    priority: algorithm === "greedy" ? heuristic(start, end, diagonal) : 0
  });

  let expanded = 0;

  while (heap.size > 0) {
    const current = heap.pop();
    if (!current) break;

    if (closed.has(current.key)) continue;
    closed.add(current.key);

    visitedOrder.push({ r: current.r, c: current.c });
    expanded += 1;

    if (current.key === endKey) {
      const path = reconstruct(cameFrom, endKey);
      return {
        found: true,
        reason: "ok",
        path,
        visitedOrder,
        expanded,
        cost: gScore.get(endKey) ?? 0
      };
    }

    for (const next of getNeighbors(grid, current.r, current.c, diagonal, allowCornerCutting)) {
      const nextKey = keyOf(next.r, next.c);
      if (closed.has(nextKey)) continue;

      const currentG = gScore.get(current.key) ?? Infinity;
      const tentativeG = currentG + next.moveCost;
      const prev = gScore.get(nextKey) ?? Infinity;
      if (tentativeG >= prev) continue;

      cameFrom.set(nextKey, current.key);
      gScore.set(nextKey, tentativeG);

      const h = heuristic({ r: next.r, c: next.c }, end, diagonal);
      let priority = tentativeG;

      if (algorithm === "astar") priority = tentativeG + h;
      if (algorithm === "greedy") priority = h;

      heap.push({ key: nextKey, r: next.r, c: next.c, priority });
    }
  }

  return { found: false, reason: "No path found", path: [], visitedOrder, expanded, cost: 0 };
}

export function makeMaze(grid, start, end) {
  const rows = grid.length;
  const cols = grid[0].length;
  const out = createGrid(rows, cols);

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      out[r][c] = { kind: "wall", weight: Infinity };
    }
  }

  const inBounds = (r, c) => r > 0 && c > 0 && r < rows - 1 && c < cols - 1;
  const stack = [{ r: 1, c: 1 }];
  out[1][1] = { kind: "empty", weight: 1 };

  const jumps = [
    [2, 0],
    [-2, 0],
    [0, 2],
    [0, -2]
  ];

  while (stack.length) {
    const current = stack[stack.length - 1];
    const shuffled = [...jumps].sort(() => Math.random() - 0.5);

    let carved = false;
    for (const [dr, dc] of shuffled) {
      const nr = current.r + dr;
      const nc = current.c + dc;
      if (!inBounds(nr, nc)) continue;
      if (out[nr][nc].kind !== "wall") continue;

      out[nr][nc] = { kind: "empty", weight: 1 };
      out[current.r + dr / 2][current.c + dc / 2] = { kind: "empty", weight: 1 };
      stack.push({ r: nr, c: nc });
      carved = true;
      break;
    }

    if (!carved) stack.pop();
  }

  const clampInside = (v, max) => Math.max(1, Math.min(max - 2, v));
  const makeOdd = (v, max) => {
    const c = clampInside(v, max);
    if (c % 2 === 1) return c;
    if (c + 1 < max - 1) return c + 1;
    return c - 1;
  };

  const s = { r: makeOdd(start.r, rows), c: makeOdd(start.c, cols) };
  const e = { r: makeOdd(end.r, rows), c: makeOdd(end.c, cols) };

  out[s.r][s.c] = { kind: "empty", weight: 1 };
  out[e.r][e.c] = { kind: "empty", weight: 1 };
  return out;
}
