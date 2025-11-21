// pathfinding.test.js
import {
    findShortestPathBasic,
    findShortestPathAdvanced,
  } from "./pathfinding.js";
  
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
  
  // ------------------- basic algo tests  ---------------------
  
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
      [2,0],[2,1],[2,2],[2,3],[2,4]  // full vertical wall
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
  
  // ------------------- advanced algo tests ---------------------
  
  // 1) Advanced with uniform cost behaves like basic (same path length)
  (function testAdvancedUniformCostMatchesBasicLength() {
    const cols = 5, rows = 5;
    const blocked = [[2, 2]];
    const isWalkable = makeGrid(cols, rows, blocked);
  
    const start = { x: 0, y: 2 };
    const end   = { x: 4, y: 2 };
  
    const basicPath = findShortestPathBasic(start, end, cols, rows, isWalkable);
    const uniformCostFn = () => 1;
  
    const advPath = findShortestPathAdvanced(
      start,
      end,
      cols,
      rows,
      isWalkable,
      uniformCostFn,
      {}
    );
  
    assert(
      advPath.length === basicPath.length,
      `Advanced (uniform cost) should have same length as basic, got adv=${advPath.length}, basic=${basicPath.length}`
    );
  })();
  
  // 2) Advanced prefers cheaper terrain even if it means more steps
  (function testAdvancedPrefersCheaperCells() {
    const cols = 3, rows = 3;
    const isWalkable = makeGrid(cols, rows); // all walkable
  
    const start = { x: 0, y: 1 }; // middle-left
    const end   = { x: 2, y: 1 }; // middle-right
  
    // Make center cell (1,1) very expensive; others cost 1
    const costFn = (x, y) => {
      if (x === 1 && y === 1) return 100;
      return 1;
    };
  
    const path = findShortestPathAdvanced(
      start,
      end,
      cols,
      rows,
      isWalkable,
      costFn,
      {}
    );
  
    const usesExpensiveCenter = path.some(p => p.x === 1 && p.y === 1);
  
    // The optimal path should go around: length 5, avoiding (1,1)
    assert(
      !usesExpensiveCenter,
      `Advanced path should avoid very expensive center cell`
    );
  
    assert(
      path.length === 5,
      `Advanced path around expensive cell should have length 5, got ${path.length}`
    );
  })();
  
  // 3) Advanced respects isWalkable (blocked cells cannot be used)
  (function testAdvancedRespectsIsWalkable() {
    const cols = 5, rows = 5;
  
    // Block a vertical "wall" in the middle
    const blocked = [
      [2,1],[2,2],[2,3]
    ];
    const isWalkable = makeGrid(cols, rows, blocked);
  
    const start = { x: 0, y: 2 };
    const end   = { x: 4, y: 2 };
  
    // cheaper cost on the top row to encourage going around the wall
    const costFn = (x, y) => {
      if (y === 0) return 1;   // top row cheap
      return 2;                // other cells more expensive
    };
  
    const path = findShortestPathAdvanced(
      start,
      end,
      cols,
      rows,
      isWalkable,
      costFn,
      {}
    );
  
    const touchesBlocked = path.some(p =>
      blocked.some(([bx, by]) => bx === p.x && by === p.y)
    );
  
    assert(
      !touchesBlocked,
      `Advanced path must not go through blocked cells`
    );
  
    assert(
      path.length > 0,
      `Advanced path should still find a route around the wall`
    );
  })();
  