# Maps and Routes

Small browser-based terrain map and route finder using p5.js and A* pathfinding.  
You can switch between a basic and an advanced routing algorithm and even paint your own custom terrain map.

You can set start and end points of a route with simple clicks, switch between a basic “avoid water” routing mode or a more detailed advanced mode that accounts for terrain preferences and movement speeds, and instantly visualize the computed path. The interface updates in real time, giving quick feedback on whether a route is possible and why.

---

## Prerequisites

Make sure you have:

- **Python 3** (for a quick local HTTP server)
- **Node.js + npm** (for running the tests)
- A modern web browser (Chrome / Firefox / etc.)

No frontend build step is required – dependencies are loaded via CDN.

---

## Running the app locally

From the project root (e.g. `maps-and-routes/`), start a simple HTTP server:

```bash
python3 -m http.server 8000
# or, depending on your setup:
# python -m http.server 8000
```
Then open your browser and go to:
```bash
http://localhost:8000/
```

The app will load index.html, which pulls in:

- sketch.js – p5.js sketch, UI wiring, terrain generation and interaction
- pathfinding.js – basic and advanced A* pathfinding logic
---

## Tests

The pathfinding logic is covered by automated tests in pathfinding.test.js.

Once you have Node.js and npm installed, run the tests from the project root (e.g. maps-and-routes/):
```bash
node pathfinding.test.js
```


If all tests pass, the script will complete without errors and confirm that the pathfinding functions behave as expected.
---

## Files

- index.html – main page, layout, and controls
- sketch.js – p5.js sketch, terrain rendering, user interaction, UI hooks
- pathfinding.js – shared A* implementation, basic and advanced pathfinding APIs
- pathfinding.test.js – Node-based tests for the pathfinding logic
- package.json – Node project metadata (for tests and tooling)