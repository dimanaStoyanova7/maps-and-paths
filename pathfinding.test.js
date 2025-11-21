// pathfinding.test.js
import { findShortestPathBasic } from "./pathfinding.js";

function assert(condition, message) {
  if (!condition) {
    console.error("✘", message);
    process.exitCode = 1;
  } else {
    console.log("✔", message);
  }
}

// small helper to generate walkable/blocked tiles
function makeGrid(cols, rows, blockedCells = []) {
  const blocked = new Set(blockedCells.map(([x, y]) => `${x},${y}`));
  return (x, y) => !blocked.has(`${x},${y}`);
}

// ------------------- TESTS ---------------------

(function testStraightLine() {
  const cols = 5, rows = 5;
  const isWalkable = makeGrid(cols, rows);

  const start = { x: 0, y: 2 };
  const end   = { x: 4, y: 2 };

  const path = findShortestPathBasic(start, end, cols, rows, isWalkable);

  assert(
    path.length === 5,
    `Straight line should be length 5, got ${path.length}`
  );
})();

(function testDetour() {
  const cols = 5, rows = 5;
  const isWalkable = makeGrid(cols, rows, [[2, 2]]);

  const start = { x: 0, y: 2 };
  const end   = { x: 4, y: 2 };

  const path = findShortestPathBasic(start, end, cols, rows, isWalkable);

  assert(
    path.length === 7,
    `Detour should be length 7, got ${path.length}`
  );
})();

(function testUnreachable() {
  const cols = 5, rows = 5;
  const blocked = [
    [2,1],[2,2],[2,3],[2,4]
  ];
  const isWalkable = makeGrid(cols, rows, blocked);

  const start = { x: 0, y: 2 };
  const end   = { x: 4, y: 2 };

  const path = findShortestPathBasic(start, end, cols, rows, isWalkable);

  assert(
    path.length === 0,
    `Unreachable end should return empty array; got length ${path.length}`
  );
})();

(function testNoDiagonal() {
  const cols = 5, rows = 5;
  const isWalkable = makeGrid(cols, rows);

  const start = { x: 0, y: 0 };
  const end   = { x: 4, y: 4 };

  const path = findShortestPathBasic(start, end, cols, rows, isWalkable);

  const hasDiagonal = path.some((p, i) => {
    if (i === 0) return false;
    const prev = path[i - 1];
    return Math.abs(prev.x - p.x) === 1 &&
           Math.abs(prev.y - p.y) === 1;
  });

  assert(
    !hasDiagonal,
    `Path should NOT contain diagonal steps`
  );
})();
