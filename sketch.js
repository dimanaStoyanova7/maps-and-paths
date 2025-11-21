// sketch.js
import { createNoise2D } from "https://cdn.jsdelivr.net/npm/simplex-noise@4.0.1/+esm";
import { findShortestPath } from "./pathfinding.js";

const TILE_SIZE = 8;
const NOISE_FREQ = 0.03;

// fixed canvas size for now
const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 400;

// terrain thresholds (0..1)
const terrainConfig = {
  waterLevel: 0.35,
  hillLevel: 0.65,
  snowLevel: 0.85,
};

let cols, rows;
let noise2D;
let heightMap = [];

// seed & offsets so we can reproduce maps (internal only)
let seed;
let noiseOffsetX;
let noiseOffsetY;

// pathfinding state
let startCell = null;   // { x, y }
let endCell = null;     // { x, y }
let currentPath = [];   // array of { x, y }

// simple deterministic PRNG (mulberry32)
function mulberry32(a) {
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// set seed either from localStorage or a default
function initSeed() {
  const stored = localStorage.getItem("mapSeed");

  if (stored && !Number.isNaN(Number(stored))) {
    seed = Number(stored);
  } else {
    seed = 123456; // initial default seed
    localStorage.setItem("mapSeed", String(seed));
  }

  applySeed();
}

// update offsets based on current seed
function applySeed() {
  const rand = mulberry32(seed);
  noiseOffsetX = rand() * 1000;
  noiseOffsetY = rand() * 1000;
}

// create the p5 instance
new p5((p) => {
  p.setup = () => {
    const container = document.getElementById("map-container");

    // attach the canvas to the container
    p.createCanvas(CANVAS_WIDTH, CANVAS_HEIGHT).parent(container);

    cols = Math.floor(p.width / TILE_SIZE);
    rows = Math.floor(p.height / TILE_SIZE);

    noise2D = createNoise2D();

    initSeed(); // set seed & offsets
    generateHeightMap();

    p.noStroke();
    p.noLoop();

    // hook up the button
    const btn = document.getElementById("regen-btn");
    btn.addEventListener("click", regenerateMap);
  };

  p.draw = () => {
    p.background(20);
    drawTerrain();
    drawStartEndAndPath();
  };

  // handle mouse clicks on the canvas
  p.mousePressed = () => {
    if (
      p.mouseX < 0 ||
      p.mouseY < 0 ||
      p.mouseX >= p.width ||
      p.mouseY >= p.height
    ) {
      return;
    }

    const x = Math.floor(p.mouseX / TILE_SIZE);
    const y = Math.floor(p.mouseY / TILE_SIZE);

    // first click: set start
    if (!startCell) {
      startCell = { x, y };
      endCell = null;
      currentPath = [];
    }
    // second click: set end and compute path
    else if (!endCell) {
      endCell = { x, y };
      currentPath = findShortestPath(startCell, endCell, cols, rows, isWalkable);
    }
    // third click: reset and set new start
    else {
      startCell = { x, y };
      endCell = null;
      currentPath = [];
    }

    p.redraw();
  };

  function regenerateMap() {
    // pick a new seed, store it, recompute offsets and map
    seed = Math.floor(Math.random() * 1e9);
    localStorage.setItem("mapSeed", String(seed));
    applySeed();
    generateHeightMap();

    // reset path selection
    startCell = null;
    endCell = null;
    currentPath = [];

    p.redraw();
  }

  function generateHeightMap() {
    heightMap = new Array(rows);

    for (let y = 0; y < rows; y++) {
      heightMap[y] = new Array(cols);

      for (let x = 0; x < cols; x++) {
        const nx = (x + noiseOffsetX) * NOISE_FREQ;
        const ny = (y + noiseOffsetY) * NOISE_FREQ;
        const raw = noise2D(nx, ny); // -1..1
        const h = (raw + 1) / 2;     // 0..1
        heightMap[y][x] = h;
      }
    }
  }

  function drawTerrain() {
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const h = heightMap[y][x];
        const t = terrainFromHeight(h);

        if (t === "water") {
          p.fill(30, 80, 170);
        } else if (t === "land") {
          p.fill(40, 140, 70);
        } else if (t === "hill") {
          p.fill(120, 100, 60);
        } else if (t === "snow") {
          p.fill(235, 235, 245);
        }

        const shade = p.map(h, 0, 1, 0.7, 1.2);
        p.drawingContext.filter = `brightness(${shade})`;

        p.rect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
      }
    }

    p.drawingContext.filter = "none";
  }

  function drawStartEndAndPath() {
    // path (red)
    if (currentPath && currentPath.length > 0) {
      p.noStroke();
      p.fill(255, 50, 50, 200);

      for (const node of currentPath) {
        p.rect(
          node.x * TILE_SIZE,
          node.y * TILE_SIZE,
          TILE_SIZE,
          TILE_SIZE
        );
      }
    }

    // start (green)
    if (startCell) {
      p.noStroke();
      p.fill(0, 255, 0);
      p.rect(
        startCell.x * TILE_SIZE,
        startCell.y * TILE_SIZE,
        TILE_SIZE,
        TILE_SIZE
      );
    }

    // end (yellow)
    if (endCell) {
      p.noStroke();
      p.fill(255, 255, 0);
      p.rect(
        endCell.x * TILE_SIZE,
        endCell.y * TILE_SIZE,
        TILE_SIZE,
        TILE_SIZE
      );
    }
  }

  function terrainFromHeight(h) {
    const { waterLevel, hillLevel, snowLevel } = terrainConfig;

    if (h < waterLevel) return "water";
    if (h < hillLevel) return "land";
    if (h < snowLevel) return "hill";
    return "snow";
  }

  // for pathfinding: water = blocked, other tiles = walkable
  function isWalkable(x, y) {
    const h = heightMap[y][x];
    const t = terrainFromHeight(h);
    return t !== "water";
  }
});
