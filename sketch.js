// sketch.js
import { createNoise2D } from "https://cdn.jsdelivr.net/npm/simplex-noise@4.0.1/+esm";
import {
  findShortestPathBasic,
  findShortestPathAdvanced,
} from "./pathfinding.js";

// Tile and map configuration. Keeping these grouped so it's easy to tweak the visuals.
const TILE_SIZE = 8;
const NOISE_FREQ = 0.03;
const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 400;

// Simple thresholds for terrain based on noise values.
// Adjusting these changes how much land/water/hills there are.
const terrainConfig = {
  waterLevel: 0.35,
  hillLevel: 0.65,
  snowLevel: 0.85,
};

let cols, rows;
let noise2D;
let heightMap = [];

// Custom terrain editing mode flags.
// When active, the user paints the terrain manually instead of relying on noise.
let useCustomMap = false;
let editingCustomMap = false;
let terrainMap = null;
let selectedTerrain = "land";

// Random seed values so map generations are stable across refreshes.
// Keeping offsets separate so noise generation changes with seed.
let seed;
let noiseOffsetX;
let noiseOffsetY;

// Pathfinding UI state.
// Start and end are chosen by clicking the map. Path is the computed result.
let startCell = null;
let endCell = null;
let currentPath = [];

// Controls which algorithm runs. Basic = blocked water, Advanced = cost-based.
let algorithmMode = "basic";

// User preferences for advanced mode.
// Organizing here so it's easier to hook UI sliders into this object.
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

// Utility PRNG used so map generation stays reproducible.
function mulberry32(a) {
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Initializes seed from localStorage or falls back to a default.
function initSeed() {
  const stored = localStorage.getItem("mapSeed");

  if (stored && !Number.isNaN(Number(stored))) {
    seed = Number(stored);
  } else {
    seed = 123456;
    localStorage.setItem("mapSeed", String(seed));
  }

  applySeed();
}

// Generates new offsets from the seed. These make the noise patterns shift.
function applySeed() {
  const rand = mulberry32(seed);
  noiseOffsetX = rand() * 1000;
  noiseOffsetY = rand() * 1000;
}

// Main p5 instance begins here.
new p5((p) => {
  p.setup = () => {
    const container = document.getElementById("map-container");
    p.createCanvas(CANVAS_WIDTH, CANVAS_HEIGHT).parent(container);

    cols = Math.floor(p.width / TILE_SIZE);
    rows = Math.floor(p.height / TILE_SIZE);
    noise2D = createNoise2D();

    initSeed();
    generateHeightMap();

    p.noStroke();
    p.noLoop();

    // Regenerate button hooks into fresh map + new seed.
    const btn = document.getElementById("regen-btn");
    btn.addEventListener("click", () => {
      regenerateMap();
      p.redraw();
    });

    // Set up algorithm switching and terrain editing UI hooks.
    setupAlgorithmUI(p);
    setupCustomMapUI(p);
  };

  const statusEl = document.getElementById("status-message");

  // Updates the status text under the map. Keeping simple to avoid UI clutter.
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

  // Handles user clicking on the map.
  // First click = start, second = end, third resets.
  // When in custom-edit mode, clicks paint tiles instead.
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

    if (editingCustomMap && terrainMap) {
      terrainMap[y][x] = selectedTerrain;
      p.redraw();
      return;
    }

    if (!startCell) {
      startCell = { x, y };
      endCell = null;
      currentPath = [];
      setStatus("");
    } else if (!endCell) {
      endCell = { x, y };
      recomputePath();
    } else {
      startCell = { x, y };
      endCell = null;
      currentPath = [];
      setStatus("");
    }

    p.redraw();
  };

  // Resets seed, noise, and terrain. Clears selections.
  function regenerateMap() {
    seed = Math.floor(Math.random() * 1e9);
    localStorage.setItem("mapSeed", String(seed));
    applySeed();
    generateHeightMap();

    startCell = null;
    endCell = null;
    currentPath = [];

    useCustomMap = false;
    editingCustomMap = false;
    terrainMap = null;
  }

  // Creates the heightmap based on the seeded noise generator.
  function generateHeightMap() {
    heightMap = new Array(rows);
    for (let y = 0; y < rows; y++) {
      heightMap[y] = new Array(cols);
      for (let x = 0; x < cols; x++) {
        const nx = (x + noiseOffsetX) * NOISE_FREQ;
        const ny = (y + noiseOffsetY) * NOISE_FREQ;
        const raw = noise2D(nx, ny);
        heightMap[y][x] = (raw + 1) / 2; // convert to 0..1
      }
    }
  }

  // Draws either the noise-based terrain or the custom-painted map.
  function drawTerrain() {
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const t = getTerrainAt(x, y);

        // Color assignment for each terrain type.
        if (t === "water") {
          p.fill(30, 80, 170);
        } else if (t === "land") {
          p.fill(40, 140, 70);
        } else if (t === "hill") {
          p.fill(120, 100, 60);
        } else if (t === "snow") {
          p.fill(235, 235, 245);
        }

        // Noise brightness shading only applies to auto-generated maps.
        if (!useCustomMap) {
          const h = heightMap[y][x];
          const shade = p.map(h, 0, 1, 0.7, 1.2);
          p.drawingContext.filter = `brightness(${shade})`;
        } else {
          p.drawingContext.filter = "none";
        }

        p.rect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
      }
    }
    p.drawingContext.filter = "none";
  }

  // Draws the computed path and markers for start/end.
  function drawStartEndAndPath() {
    if (currentPath && currentPath.length > 0) {
      p.noStroke();
      p.fill(255, 50, 50, 200);
      for (const node of currentPath) {
        p.rect(node.x * TILE_SIZE, node.y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
      }
    }

    if (startCell) {
      p.noStroke();
      p.fill(0, 255, 0);
      p.rect(startCell.x * TILE_SIZE, startCell.y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
    }

    if (endCell) {
      p.noStroke();
      p.fill(255, 255, 0);
      p.rect(endCell.x * TILE_SIZE, endCell.y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
    }
  }

  // Converts a 0..1 height value to a terrain string.
  function terrainFromHeight(h) {
    const { waterLevel, hillLevel, snowLevel } = terrainConfig;
    if (h < waterLevel) return "water";
    if (h < hillLevel) return "land";
    if (h < snowLevel) return "hill";
    return "snow";
  }

  // Returns terrain either from custom map or procedural map.
  function getTerrainAt(x, y) {
    if (useCustomMap && terrainMap) {
      return terrainMap[y][x];
    }
    return terrainFromHeight(heightMap[y][x]);
  }

  // Basic walkable rules: only water is blocked.
  function isWalkableBasic(x, y) {
    return getTerrainAt(x, y) !== "water";
  }

  // Advanced walkable rules: depends on user's willingness toggles.
  function isWalkableAdvanced(x, y) {
    const t = getTerrainAt(x, y);
    if (t === "water") return !!prefs.willingness.swim;
    if (t === "hill") return !!prefs.willingness.hike;
    if (t === "snow") return !!prefs.willingness.snow;
    return true;
  }

  // Computes the path depending on the selected algorithm.
  // Also tries to set an error message when the route is impossible.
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
          reason = " Start or end is in water, so basic mode can't use it.";
        } else {
          reason = " The land might be split up by water.";
        }

        setStatus("No valid route in basic mode." + reason, "error");
      } else {
        setStatus("");
      }
    } else {
      // Advanced mode adds cost-based calculations.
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
        let reason = "";

        if (endTerrain === "water" && !prefs.willingness.swim) {
          reason = " End point is water, but swimming is off.";
        } else if (endTerrain === "hill" && !prefs.willingness.hike) {
          reason = " End point is hills, but hiking is off.";
        } else if (endTerrain === "snow" && !prefs.willingness.snow) {
          reason = " End point is snow, but snow mode is off.";
        } else {
          reason = " No valid combination of preferences allows a path.";
        }

        setStatus("No valid route in advanced mode." + reason, "error");
      } else {
        setStatus("");
      }
    }
  }

  // Sets up buttons and sliders for algorithm selection and preferences.
  function setupAlgorithmUI(p) {
    const basicBtn = document.getElementById("algo-basic");
    const advBtn = document.getElementById("algo-advanced");
    const prefsPanel = document.getElementById("prefs-panel");
    const recalcBtn = document.getElementById("recalc-btn");

    const prefSwim = document.getElementById("pref-swim");
    const prefHike = document.getElementById("pref-hike");
    const prefSnow = document.getElementById("pref-snow");

    const speedSwim = document.getElementById("speed-swim");
    const speedWalk = document.getElementById("speed-walk");
    const speedHike = document.getElementById("speed-hike");
    const speedSnow = document.getElementById("speed-snow");

    // Storing initial defaults so switching back to Basic resets Advanced sliders.
    const advancedDefaults = {
      swimChecked: prefSwim.checked,
      hikeChecked: prefHike.checked,
      snowChecked: prefSnow.checked,
      speedSwim: Number(speedSwim.value),
      speedWalk: Number(speedWalk.value),
      speedHike: Number(speedHike.value),
      speedSnow: Number(speedSnow.value),
    };

    function applyAdvancedDefaults() {
      prefSwim.checked = advancedDefaults.swimChecked;
      prefHike.checked = advancedDefaults.hikeChecked;
      prefSnow.checked = advancedDefaults.snowChecked;

      speedSwim.value = String(advancedDefaults.speedSwim);
      speedWalk.value = String(advancedDefaults.speedWalk);
      speedHike.value = String(advancedDefaults.speedHike);
      speedSnow.value = String(advancedDefaults.speedSnow);

      prefs.willingness.swim = prefSwim.checked;
      prefs.willingness.hike = prefHike.checked;
      prefs.willingness.snow = prefSnow.checked;

      prefs.speeds.swim = advancedDefaults.speedSwim;
      prefs.speeds.walk = advancedDefaults.speedWalk;
      prefs.speeds.hike = advancedDefaults.speedHike;
      prefs.speeds.snow = advancedDefaults.speedSnow;
    }

    // Keep prefs in sync with UI values.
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
      prefSwim,
      prefHike,
      prefSnow,
      speedSwim,
      speedWalk,
      speedHike,
      speedSnow,
    ].forEach((el) => el.addEventListener("input", updatePrefs));

    // Clicking Basic deactivates advanced controls and resets their values.
    basicBtn.addEventListener("click", () => {
      algorithmMode = "basic";
      basicBtn.classList.add("active");
      advBtn.classList.remove("active");
      prefsPanel.classList.add("disabled");

      applyAdvancedDefaults();

      if (startCell && endCell) {
        recomputePath();
        p.redraw();
      } else {
        setStatus("");
      }
    });

    // Switching to Advanced re-enables the sliders and immediately recalculates.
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

    // Manual recalc button for Advanced mode.
    recalcBtn.addEventListener("click", () => {
      if (algorithmMode === "advanced" && startCell && endCell) {
        recomputePath();
        p.redraw();
      }
    });

    applyAdvancedDefaults();
  }

  // Handles the modal and painting workflow for manually creating a terrain map.
  function setupCustomMapUI(p) {
    const customBtn = document.getElementById("custom-map-btn");
    const modal = document.getElementById("custom-map-modal");
    const doneBtn = document.getElementById("custom-map-done");
    const cancelBtn = document.getElementById("custom-map-cancel");
    const paletteButtons = Array.from(
      document.querySelectorAll(".terrain-btn")
    );

    const showModal = () => {
      if (modal) modal.classList.remove("hidden");
    };
    const hideModal = () => {
      if (modal) modal.classList.add("hidden");
    };

    // Start with a clean land map so the user can paint from something neutral.
    function initTerrainMapAsLand() {
      terrainMap = new Array(rows);
      for (let y = 0; y < rows; y++) {
        terrainMap[y] = new Array(cols).fill("land");
      }
    }

    if (customBtn) {
      customBtn.addEventListener("click", () => {
        editingCustomMap = true;
        useCustomMap = true;
        initTerrainMapAsLand();
        selectedTerrain = "land";

        startCell = null;
        endCell = null;
        currentPath = [];

        paletteButtons.forEach((btn) =>
          btn.classList.toggle("active", btn.dataset.terrain === "land")
        );

        showModal();
        p.redraw();
      });
    }

    // Clicking terrain palette buttons changes what the user paints with.
    paletteButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        selectedTerrain = btn.dataset.terrain;
        paletteButtons.forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
      });
    });

    // Finalize the custom map.
    if (doneBtn) {
      doneBtn.addEventListener("click", () => {
        editingCustomMap = false;
        useCustomMap = true;
        hideModal();

        startCell = null;
        endCell = null;
        currentPath = [];
        p.redraw();
      });
    }

    // Cancel custom editing and go back to noise-based map.
    if (cancelBtn) {
      cancelBtn.addEventListener("click", () => {
        editingCustomMap = false;
        useCustomMap = false;
        terrainMap = null;
        hideModal();
        setStatus("");
        p.redraw();
      });
    }
  }
});
