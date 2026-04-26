# Robot Pathfinding Studio (React + Node + Vercel)

Advanced robot shortest-path planner with real-time visualization, keyboard movement, weighted terrain, random/maze generation, and a Node.js backend API.

## Features

- React frontend with interactive 30x30 grid editor
- Node.js API endpoint (`/api/pathfind`) for shortest-path solving
- Algorithms: A*, Dijkstra, BFS, Greedy Best-First
- Weighted cells, blocked walls, diagonal mode, corner-cut toggle
- Animated exploration and path playback
- Keyboard robot control: WASD / Arrow keys
- Autopilot path-following mode
- Dynamic obstacle mode for live map changes
- Save/load map from local storage
- Vercel-ready config

## Keyboard Controls

- `W A S D` or `Arrow Keys`: move robot manually
- `Space`: solve shortest path
- `Enter`: toggle autopilot
- `R`: random map
- `M`: maze map
- `C`: clear all
- `Tab`: cycle tools

## Run Locally

```bash
npm install
npm run dev
```

Then open: `http://localhost:5173`

## Build

```bash
npm run build
npm run preview
```

## API

### `POST /api/pathfind`

Request body:

```json
{
  "grid": [[{"kind": "empty", "weight": 1}]],
  "start": {"r": 0, "c": 0},
  "end": {"r": 5, "c": 5},
  "algorithm": "astar",
  "diagonal": false,
  "allowCornerCutting": false
}
```

Response includes:

- `found`
- `path` (array of coordinates)
- `visitedOrder`
- `expanded`
- `cost`

## Deploy to Vercel

1. Push this folder to GitHub.
2. Import the repo in Vercel.
3. Use default settings (the included `vercel.json` handles static + API).
4. Deploy.

## Python Reference

A bug-fixed pygame reference implementation is included in [python_reference/fixed_robot_planner.py](python_reference/fixed_robot_planner.py).
