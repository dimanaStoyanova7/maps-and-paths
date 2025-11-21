// sketch.js
import { createNoise2D } from "https://cdn.jsdelivr.net/npm/simplex-noise@4.0.1/+esm";
import {
  findShortestPathBasic,
  findShortestPathAdvanced,
} from "./pathfinding.js";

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

// algorithm mode: "basic" or "advanced"
let algorithmMode = "basic";

// user preferences (for advanced mode)
const prefs = {
  willingness: {
    swim: 0.0,
    hike: 0.5,
    snow: 0.5,
  },
  speeds: {
    swim: 0.7,
    walk: 1.0,
    hike: 0.8,
    snow: 0.6,
  },
};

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
    btn.addEventListener("click", () => {
      regenerateMap();
      p.redraw();
    });

    // hook up algorithm switch & sliders
    setupAlgorithmUI(p);
  };
  const statusEl = document.getElementById("status-message");

  function setStatus(message, type = "") {
    if (!statusEl) return;
    statusEl.textContent = message || "";
    statusEl.classList.remove("error", "info");
    if (type === "error") statusEl.classList.add("error");
    if (type === "info") statusEl.classList.add("info");
  }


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

    if (!startCell) {
        // first click: set start
        startCell = { x, y };
        endCell = null;
        currentPath = [];
      } else if (!endCell) {
        // second click: set end and compute path
        endCell = { x, y };
        recomputePath();
      } else {
        // third click: reset and set new start
        startCell = { x, y };
        endCell = null;
        currentPath = [];
    }

    p.redraw();
  };

  // ----- INTERNAL HELPERS INSIDE THE P5 INSTANCE -----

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
    function getTerrainAt(x, y) {
        const h = heightMap[y][x];
        return terrainFromHeight(h);
    }

    // BASIC: water blocked, everything else walkable
    function isWalkableBasic(x, y) {
        return getTerrainAt(x, y) !== "water";
    }

    // ADVANCED: depends on willingness toggles
    function isWalkableAdvanced(x, y) {
        const t = getTerrainAt(x, y);

        if (t === "water") return !!prefs.willingness.swim;
        if (t === "hill")  return !!prefs.willingness.hike;
        if (t === "snow")  return !!prefs.willingness.snow;

        // "land"
        return true;
    }


    function recomputePath() {
        if (!startCell || !endCell) {
          setStatus("");
          return;
        }
    
        const startTerrain = getTerrainAt(startCell.x, startCell.y);
        const endTerrain = getTerrainAt(endCell.x, endCell.y);
    
        if (algorithmMode === "basic") {
          currentPath = findShortestPathBasic(
            startCell,
            endCell,
            cols,
            rows,
            isWalkableBasic
          );
    
          if (!currentPath || currentPath.length === 0) {
            let reason = "";
    
            if (startTerrain === "water" || endTerrain === "water") {
              reason =
                " Start or destination is in water, which is not traversable in basic mode.";
            } else {
              reason =
                " Terrain may be separated by water or isolated islands.";
            }
    
            setStatus(
              "No valid route in basic mode." + reason,
              "error"
            );
          } else {
            setStatus("");
          }
        } else {
          // ADVANCED: use willingness + speeds
          const speeds = prefs.speeds;
    
          let maxSpeed = speeds.walk;
          if (prefs.willingness.swim) maxSpeed = Math.max(maxSpeed, speeds.swim);
          if (prefs.willingness.hike) maxSpeed = Math.max(maxSpeed, speeds.hike);
          if (prefs.willingness.snow) maxSpeed = Math.max(maxSpeed, speeds.snow);
    
          const costFn = (x, y) => {
            const t = getTerrainAt(x, y);
            let speed;
    
            if (t === "water") {
              if (!prefs.willingness.swim) return Infinity;
              speed = speeds.swim;
            } else if (t === "hill") {
              if (!prefs.willingness.hike) return Infinity;
              speed = speeds.hike;
            } else if (t === "snow") {
              if (!prefs.willingness.snow) return Infinity;
              speed = speeds.snow;
            } else {
              // land
              speed = speeds.walk;
            }
    
            if (speed <= 0) return Infinity;
            return maxSpeed / speed;
          };
    
          currentPath = findShortestPathAdvanced(
            startCell,
            endCell,
            cols,
            rows,
            isWalkableAdvanced,
            costFn,
            prefs
          );
    
          if (!currentPath || currentPath.length === 0) {
            // Try to give a slightly more specific reason
            let reason = "";
    
            if (endTerrain === "water" && !prefs.willingness.swim) {
              reason = " Destination is in water but swimming is disabled.";
            } else if (endTerrain === "hill" && !prefs.willingness.hike) {
              reason = " Destination is in hills but hiking is disabled.";
            } else if (endTerrain === "snow" && !prefs.willingness.snow) {
              reason = " Destination is in snow but snow traversal is disabled.";
            } else {
              reason = " Terrain configuration and preferences leave no valid route.";
            }
    
            setStatus(
              "No valid route with current advanced preferences." + reason,
              "error"
            );
          } else {
            setStatus("");
          }
        }
      }
    
    


  function setupAlgorithmUI(p) {
    const basicBtn = document.getElementById("algo-basic");
    const advBtn = document.getElementById("algo-advanced");
    const prefsPanel = document.getElementById("prefs-panel");
    const recalcBtn = document.getElementById("recalc-btn");
  
    // Preferences inputs
    const prefSwim = document.getElementById("pref-swim");
    const prefHike = document.getElementById("pref-hike");
    const prefSnow = document.getElementById("pref-snow");
  
    const speedSwim = document.getElementById("speed-swim");
    const speedWalk = document.getElementById("speed-walk");
    const speedHike = document.getElementById("speed-hike");
    const speedSnow = document.getElementById("speed-snow");
  
    // Snapshot initial defaults from the DOM
    const advancedDefaults = {
      swimChecked: prefSwim.checked,        // false by default
      hikeChecked: prefHike.checked,        // true
      snowChecked: prefSnow.checked,        // true
      speedSwim: Number(speedSwim.value),   // 1.0
      speedWalk: Number(speedWalk.value),   // 5.0
      speedHike: Number(speedHike.value),   // 4.0
      speedSnow: Number(speedSnow.value),   // 3.0
    };
  
    // Apply defaults to UI + prefs object
    const applyAdvancedDefaults = () => {
      // reset DOM controls
      prefSwim.checked = advancedDefaults.swimChecked;
      prefHike.checked = advancedDefaults.hikeChecked;
      prefSnow.checked = advancedDefaults.snowChecked;
  
      speedSwim.value = String(advancedDefaults.speedSwim);
      speedWalk.value = String(advancedDefaults.speedWalk);
      speedHike.value = String(advancedDefaults.speedHike);
      speedSnow.value = String(advancedDefaults.speedSnow);
  
      // sync prefs object
      prefs.willingness.swim = prefSwim.checked;
      prefs.willingness.hike = prefHike.checked;
      prefs.willingness.snow = prefSnow.checked;
  
      prefs.speeds.swim = advancedDefaults.speedSwim;
      prefs.speeds.walk = advancedDefaults.speedWalk;
      prefs.speeds.hike = advancedDefaults.speedHike;
      prefs.speeds.snow = advancedDefaults.speedSnow;
    };
  
    // keep prefs in sync when user edits controls (but no auto-recalc)
    const updatePrefs = () => {
      prefs.willingness.swim = prefSwim.checked;
      prefs.willingness.hike = prefHike.checked;
      prefs.willingness.snow = prefSnow.checked;
  
      prefs.speeds.swim = Number(speedSwim.value);
      prefs.speeds.walk = Number(speedWalk.value);
      prefs.speeds.hike = Number(speedHike.value);
      prefs.speeds.snow = Number(speedSnow.value);
    };
  
    [
      prefSwim, prefHike, prefSnow,
      speedSwim, speedWalk, speedHike, speedSnow,
    ].forEach((el) => el.addEventListener("input", updatePrefs));
  
    // BASIC ↔ ADVANCED toggle
    basicBtn.addEventListener("click", () => {
        algorithmMode = "basic";
        basicBtn.classList.add("active");
        advBtn.classList.remove("active");
        prefsPanel.classList.add("disabled");
    
        // reset advanced UI + prefs when going back to basic
        applyAdvancedDefaults();
    
        if (startCell && endCell) {
          recomputePath(); // this will set a basic-specific status if needed
          p.redraw();
        } else {
          setStatus(""); // no full route → clear any old message
        }
      });
    
  
    advBtn.addEventListener("click", () => {
      algorithmMode = "advanced";
      advBtn.classList.add("active");
      basicBtn.classList.remove("active");
      prefsPanel.classList.remove("disabled");
  
      if (startCell && endCell) {
        recomputePath();
        p.redraw();
      }
    });
  
    // Recalculate route (advanced only)
    recalcBtn.addEventListener("click", () => {
      if (algorithmMode === "advanced" && startCell && endCell) {
        recomputePath();
        p.redraw();
      }
    });
  
    // Ensure prefs matches the initial UI on load
    applyAdvancedDefaults();
  }
  


});
