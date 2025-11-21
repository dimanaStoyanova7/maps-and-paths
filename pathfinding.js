// pathfinding.js
// Basic and advanced pathfinding using A* on a 4-directional grid.

// Manhattan distance heuristic for 4-directional movement
function heuristic(a, b) {
    return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  }
  
  /**
   * Core A* implementation.
   * - start, end: { x, y }
   * - cols, rows: grid dimensions
   * - isWalkable(x, y): boolean
   * - costFn(fromX, fromY, toX, toY): movement cost (>= 1 typically)
   *
   * Returns: array of { x, y } from start to end (inclusive),
   *          or [] if no path exists.
   */
  function findPathAStar(start, end, cols, rows, isWalkable, costFn) {
    const dirs = [
      { dx: 1, dy: 0 },
      { dx: -1, dy: 0 },
      { dx: 0, dy: 1 },
      { dx: 0, dy: -1 },
    ];
  
    // 2D arrays for scores and parents
    const gScore = Array.from({ length: rows }, () =>
      Array(cols).fill(Infinity)
    );
    const fScore = Array.from({ length: rows }, () =>
      Array(cols).fill(Infinity)
    );
    const parent = Array.from({ length: rows }, () =>
      Array(cols).fill(null)
    );
  
    // open set as array of nodes { x, y }
    const open = [];
  
    gScore[start.y][start.x] = 0;
    fScore[start.y][start.x] = heuristic(start, end);
    open.push(start);
  
    while (open.length > 0) {
      // 1) Take node from open with lowest fScore
      let currentIndex = 0;
      let current = open[0];
      let currentF = fScore[current.y][current.x];
  
      for (let i = 1; i < open.length; i++) {
        const c = open[i];
        const cF = fScore[c.y][c.x];
        if (cF < currentF) {
          currentF = cF;
          currentIndex = i;
          current = c;
        }
      }
  
      // If we reached the goal, reconstruct path
      if (current.x === end.x && current.y === end.y) {
        const path = [];
        let cur = current;
        while (cur) {
          path.push(cur);
          cur = parent[cur.y][cur.x];
        }
        path.reverse();
        return path;
      }
  
      // Remove current from open set
      open.splice(currentIndex, 1);
  
      // 2) Explore neighbors
      for (const { dx, dy } of dirs) {
        const nx = current.x + dx;
        const ny = current.y + dy;
  
        // bounds check
        if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
  
        // walkable check
        if (!isWalkable(nx, ny)) continue;
  
        const stepCost = costFn(current.x, current.y, nx, ny);
        const tentativeG = gScore[current.y][current.x] + stepCost;
  
        if (tentativeG < gScore[ny][nx]) {
          // better path to this neighbor
          gScore[ny][nx] = tentativeG;
          fScore[ny][nx] = tentativeG + heuristic({ x: nx, y: ny }, end);
          parent[ny][nx] = current;
  
          // add to open if not already there
          if (!open.some((n) => n.x === nx && n.y === ny)) {
            open.push({ x: nx, y: ny });
          }
        }
      }
    }
  
    // No path found
    return [];
  }
  
  // ---------- PUBLIC API ----------
  
  // BASIC: A* with uniform cost (all moves cost 1)
  export function findShortestPathBasic(start, end, cols, rows, isWalkable) {
    const uniformCostFn = () => 1;
    return findPathAStar(start, end, cols, rows, isWalkable, uniformCostFn);
  }
  
  // ADVANCED: A* with custom costFn (we'll later use prefs here)
  export function findShortestPathAdvanced(
    start,
    end,
    cols,
    rows,
    isWalkable,
    costFn,
    prefs
  ) {
    // prefs not used yet – will be used when we implement fix #3
    return findPathAStar(start, end, cols, rows, isWalkable, costFn);
  }
  