// pathfinding.js

// Basic Manhattan distance heuristic for grid movement.
// Keeping this separate so it's easy to swap out if we extend movement later.
function heuristic(a, b) {
    return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  }
  
  // Core A* implementation.
  // I’m keeping this general-purpose so both basic and advanced modes can reuse it.
  function findPathAStar(start, end, cols, rows, isWalkable, costFn) {
    // Only using 4-direction movement for now. Diagonals would complicate costs.
    const dirs = [
      { dx: 1, dy: 0 },
      { dx: -1, dy: 0 },
      { dx: 0, dy: 1 },
      { dx: 0, dy: -1 },
    ];
  
    // Tracking A* scores and parent pointers so we can rebuild the path at the end.
    const gScore = Array.from({ length: rows }, () => Array(cols).fill(Infinity));
    const fScore = Array.from({ length: rows }, () => Array(cols).fill(Infinity));
    const parent = Array.from({ length: rows }, () => Array(cols).fill(null));
  
    // Open list stored as an array. Not the fastest structure,
    // but simple for the grid sizes we're dealing with.
    const open = [];
  
    gScore[start.y][start.x] = 0;
    fScore[start.y][start.x] = heuristic(start, end);
    open.push(start);
  
    while (open.length > 0) {
      // Select the open node with the lowest fScore.
      // Could be optimized with a priority queue if performance becomes an issue.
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
  
      // If we hit the target, walk back through parents to reconstruct the route.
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
  
      // Remove current node so we don’t process it again.
      open.splice(currentIndex, 1);
  
      // Check each of the 4 neighbors.
      for (const { dx, dy } of dirs) {
        const nx = current.x + dx;
        const ny = current.y + dy;
  
        // Skip anything outside the grid.
        if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
  
        // Not stepping into non-walkable tiles.
        if (!isWalkable(nx, ny)) continue;
  
        // Cost depends on mode (basic = 1, advanced = varies).
        const stepCost = costFn(nx, ny);
        const tentativeG = gScore[current.y][current.x] + stepCost;
  
        // If we found a cheaper path to this tile, update scores and parents.
        if (tentativeG < gScore[ny][nx]) {
          gScore[ny][nx] = tentativeG;
          fScore[ny][nx] = tentativeG + heuristic({ x: nx, y: ny }, end);
          parent[ny][nx] = current;
  
          // Add to open list if it isn’t already there.
          if (!open.some((n) => n.x === nx && n.y === ny)) {
            open.push({ x: nx, y: ny });
          }
        }
      }
    }
  
    // If we reach here, no path exists under current rules.
    return [];
  }
  
  // ---- PUBLIC API ----
  
  // Basic mode: all walkable tiles cost the same.
  // This is just A* with a flat cost function.
  export function findShortestPathBasic(start, end, cols, rows, isWalkable) {
    const uniformCostFn = () => 1;
    return findPathAStar(start, end, cols, rows, isWalkable, uniformCostFn);
  }
  
  // Advanced mode: caller provides cost function based on terrain + preferences.
  // prefs is passed through for future expansion.
  export function findShortestPathAdvanced(
    start,
    end,
    cols,
    rows,
    isWalkable,
    costFn,
    prefs
  ) {
    return findPathAStar(start, end, cols, rows, isWalkable, costFn);
  }
  