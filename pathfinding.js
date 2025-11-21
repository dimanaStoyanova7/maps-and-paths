// pathfinding.js
// weighted shortest path using BFS.
// We keep it generic by passing in cols, rows and an isWalkable() callback.

export function findShortestPath(start, end, cols, rows, isWalkable) {
    const queue = [];
    const visited = Array.from({ length: rows }, () =>
      Array(cols).fill(false)
    );
    const parent = Array.from({ length: rows }, () =>
      Array(cols).fill(null)
    );
  
    const dirs = [
      { dx: 1, dy: 0 },
      { dx: -1, dy: 0 },
      { dx: 0, dy: 1 },
      { dx: 0, dy: -1 },
    ];
  
    queue.push(start);
    visited[start.y][start.x] = true;
  
    while (queue.length > 0) {
      const current = queue.shift();
  
      if (current.x === end.x && current.y === end.y) {
        break;
      }
  
      for (const { dx, dy } of dirs) {
        const nx = current.x + dx;
        const ny = current.y + dy;
  
        if (
          nx < 0 ||
          ny < 0 ||
          nx >= cols ||
          ny >= rows ||
          visited[ny][nx] ||
          !isWalkable(nx, ny)
        ) {
          continue;
        }
  
        visited[ny][nx] = true;
        parent[ny][nx] = current;
        queue.push({ x: nx, y: ny });
      }
    }
  
    if (!visited[end.y][end.x]) {
      // no path
      return [];
    }
  
    // Reconstruct
    const path = [];
    let cur = end;
    while (cur) {
      path.push(cur);
      cur = parent[cur.y][cur.x];
    }
    path.reverse();
    return path;
  }
  