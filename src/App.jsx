import { useEffect, useMemo, useRef, useState } from "react";
import { cloneGrid, createGrid, keyOf, makeMaze, randomizeGrid, runPathfinding } from "../lib/pathfinding.js";

const ROWS = 30;
const COLS = 30;

const TOOL_ORDER = ["wall", "weight", "erase", "start", "end"];

const TOOL_LABELS = {
  wall: "Wall",
  weight: "Weight",
  erase: "Erase",
  start: "Start",
  end: "Goal"
};

const ALGORITHMS = [
  { value: "astar", label: "A* (optimal + fast)" },
  { value: "dijkstra", label: "Dijkstra (weighted optimal)" },
  { value: "bfs", label: "BFS (uniform shortest steps)" },
  { value: "greedy", label: "Greedy Best-First (very fast, non-optimal)" }
];

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

function pickFree(grid) {
  for (let i = 0; i < 2000; i += 1) {
    const r = Math.floor(Math.random() * ROWS);
    const c = Math.floor(Math.random() * COLS);
    if (grid[r][c].kind !== "wall") return { r, c };
  }
  return { r: 0, c: 0 };
}

function oddInside(value, max) {
  const clamped = Math.max(1, Math.min(max - 2, value));
  if (clamped % 2 === 1) return clamped;
  if (clamped + 1 < max - 1) return clamped + 1;
  return clamped - 1;
}

export default function App() {
  const [grid, setGrid] = useState(() => createGrid(ROWS, COLS));
  const [tool, setTool] = useState("wall");
  const [algorithm, setAlgorithm] = useState("astar");
  const [diagonal, setDiagonal] = useState(false);
  const [allowCornerCutting, setAllowCornerCutting] = useState(false);
  const [solveFromRobot, setSolveFromRobot] = useState(false);
  const [animateSearch, setAnimateSearch] = useState(true);
  const [searchSpeed, setSearchSpeed] = useState(3);

  const [start, setStart] = useState({ r: 2, c: 2 });
  const [end, setEnd] = useState({ r: 26, c: 26 });
  const [robot, setRobot] = useState({ r: 2, c: 2 });

  const [visitedOrder, setVisitedOrder] = useState([]);
  const [path, setPath] = useState([]);
  const [visitedCursor, setVisitedCursor] = useState(0);
  const [showPath, setShowPath] = useState(true);

  const [autoPilot, setAutoPilot] = useState(false);
  const [autoIndex, setAutoIndex] = useState(1);
  const [liveObstacles, setLiveObstacles] = useState(false);
  const [lockUserWalls, setLockUserWalls] = useState(true);
  const dynamicWallsRef = useRef(new Set());
  const userWallsRef = useRef(new Set());

  const [status, setStatus] = useState("Place walls/weights and press Solve (Space)");
  const [stats, setStats] = useState({ expanded: 0, cost: 0, found: false, runtime: 0, backend: false });
  const [debugInfo, setDebugInfo] = useState({
    reason: "Not solved yet",
    startBlockedNeighbors: 0,
    endBlockedNeighbors: 0,
    pathLength: 0,
    lastSolver: "-",
    startedFrom: "-"
  });

  const mouseDownRef = useRef(false);

  const pathSet = useMemo(() => new Set(path.map((p) => keyOf(p.r, p.c))), [path]);
  const visitedSet = useMemo(() => {
    const active = animateSearch ? visitedOrder.slice(0, visitedCursor) : visitedOrder;
    return new Set(active.map((p) => keyOf(p.r, p.c)));
  }, [animateSearch, visitedCursor, visitedOrder]);

  useEffect(() => {
    setRobot(start);
  }, [start]);

  useEffect(() => {
    if (!animateSearch) {
      setVisitedCursor(visitedOrder.length);
      setShowPath(true);
      return undefined;
    }

    if (!visitedOrder.length) {
      setVisitedCursor(0);
      return undefined;
    }

    setVisitedCursor(0);
    setShowPath(false);
    const delay = clamp(70 - searchSpeed * 12, 10, 100);

    const timer = setInterval(() => {
      setVisitedCursor((prev) => {
        const next = prev + 1;
        if (next >= visitedOrder.length) {
          clearInterval(timer);
          setShowPath(true);
        }
        return Math.min(next, visitedOrder.length);
      });
    }, delay);

    return () => clearInterval(timer);
  }, [animateSearch, searchSpeed, visitedOrder]);

  useEffect(() => {
    if (!autoPilot || !path.length) return undefined;

    const delay = clamp(360 - searchSpeed * 45, 90, 500);
    const timer = setInterval(() => {
      setAutoIndex((idx) => {
        if (idx >= path.length) {
          setAutoPilot(false);
          setStatus("Robot reached goal");
          return idx;
        }
        const next = path[idx];
        if (!grid[next.r] || !grid[next.r][next.c] || grid[next.r][next.c].kind === "wall") {
          setAutoPilot(false);
          setStatus("Autopilot stopped: next cell is blocked. Re-solve path.");
          return idx;
        }
        setRobot(next);
        return idx + 1;
      });
    }, delay);

    return () => clearInterval(timer);
  }, [autoPilot, path, searchSpeed, grid]);

  useEffect(() => {
    if (!liveObstacles) return undefined;

    const timer = setInterval(() => {
      setGrid((prev) => {
        const next = cloneGrid(prev);
        const protectedKeys = new Set([keyOf(start.r, start.c), keyOf(end.r, end.c), keyOf(robot.r, robot.c)]);
        const dynamicWalls = dynamicWallsRef.current;

        // Keep user-made walls permanent: only remove walls we created dynamically.
        const shouldRemoveDynamic = dynamicWalls.size > 0 && Math.random() < 0.45;
        if (shouldRemoveDynamic) {
          const candidates = Array.from(dynamicWalls);
          const pick = candidates[Math.floor(Math.random() * candidates.length)];
          const [rr, cc] = pick.split(",").map(Number);
          if (!protectedKeys.has(pick) && next[rr]?.[cc]?.kind === "wall") {
            next[rr][cc] = { kind: "empty", weight: 1 };
          }
          dynamicWalls.delete(pick);
          return next;
        }

        for (let i = 0; i < 40; i += 1) {
          const r = Math.floor(Math.random() * ROWS);
          const c = Math.floor(Math.random() * COLS);
          const currentKey = keyOf(r, c);

          if (protectedKeys.has(currentKey)) continue;
          if (next[r][c].kind === "wall") continue;

          next[r][c] = { kind: "wall", weight: Infinity };
          dynamicWalls.add(currentKey);
          break;
        }
        return next;
      });
      setStatus("Dynamic obstacle changed map. Press Solve to replan path.");
    }, 2200);

    return () => clearInterval(timer);
  }, [liveObstacles, robot, start, end]);

  useEffect(() => {
    const onUp = () => {
      mouseDownRef.current = false;
    };
    window.addEventListener("mouseup", onUp);
    return () => window.removeEventListener("mouseup", onUp);
  }, []);

  useEffect(() => {
    const onKey = (event) => {
      if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) return;

      const k = event.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", "w", "a", "s", "d", " ", "r", "c", "m", "enter", "tab"].includes(k)) {
        event.preventDefault();
      }

      if (k === " ") {
        void solve();
        return;
      }
      if (k === "enter") {
        if (!path.length) {
          void solve();
        } else {
          setAutoIndex(1);
          setAutoPilot((v) => !v);
        }
        return;
      }
      if (k === "r") {
        randomScene();
        return;
      }
      if (k === "m") {
        mazeScene();
        return;
      }
      if (k === "c") {
        clearAll();
        return;
      }
      if (k === "tab") {
        const idx = TOOL_ORDER.indexOf(tool);
        setTool(TOOL_ORDER[(idx + 1) % TOOL_ORDER.length]);
        return;
      }

      const moves = {
        arrowup: [-1, 0],
        w: [-1, 0],
        arrowdown: [1, 0],
        s: [1, 0],
        arrowleft: [0, -1],
        a: [0, -1],
        arrowright: [0, 1],
        d: [0, 1]
      };
      if (!moves[k]) return;

      const [dr, dc] = moves[k];
      moveRobot(dr, dc);
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [path, tool, robot, grid]);

  function isSpecial(r, c) {
    const k = keyOf(r, c);
    return k === keyOf(start.r, start.c) || k === keyOf(end.r, end.c) || k === keyOf(robot.r, robot.c);
  }

  function blockedNeighborsCount(source, activeGrid) {
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1]
    ];
    let blocked = 0;
    for (const [dr, dc] of dirs) {
      const nr = source.r + dr;
      const nc = source.c + dc;
      if (nr < 0 || nc < 0 || nr >= ROWS || nc >= COLS) {
        blocked += 1;
        continue;
      }
      if (activeGrid[nr][nc].kind === "wall") blocked += 1;
    }
    return blocked;
  }

  function applyTool(r, c) {
    setGrid((prev) => {
      const next = cloneGrid(prev);
      const nodeKey = keyOf(r, c);

      if (tool === "start") {
        if (next[r][c].kind !== "wall") {
          if (r === end.r && c === end.c) return next;
          setStart({ r, c });
          setRobot({ r, c });
        }
        return next;
      }

      if (tool === "end") {
        if (next[r][c].kind !== "wall") {
          if (r === start.r && c === start.c) return next;
          setEnd({ r, c });
        }
        return next;
      }

      if (isSpecial(r, c)) return next;

      if (tool === "wall") {
        next[r][c] = { kind: "wall", weight: Infinity };
        userWallsRef.current.add(nodeKey);
        dynamicWallsRef.current.delete(nodeKey);
      }
      if (tool === "weight") next[r][c] = { kind: "weight", weight: 5 };
      if (tool === "weight") {
        userWallsRef.current.delete(nodeKey);
        dynamicWallsRef.current.delete(nodeKey);
      }
      if (tool === "erase") {
        if (lockUserWalls && userWallsRef.current.has(nodeKey)) {
          setStatus("Wall lock is ON. Disable lock to erase user walls.");
          return next;
        }
        next[r][c] = { kind: "empty", weight: 1 };
        userWallsRef.current.delete(nodeKey);
        dynamicWallsRef.current.delete(nodeKey);
      }

      return next;
    });
  }

  function clearTraces() {
    setVisitedOrder([]);
    setPath([]);
    setVisitedCursor(0);
    setShowPath(false);
    setAutoPilot(false);
    setAutoIndex(1);
  }

  function clearAll() {
    setGrid(createGrid(ROWS, COLS));
    setStart({ r: 2, c: 2 });
    setEnd({ r: 26, c: 26 });
    setRobot({ r: 2, c: 2 });
    dynamicWallsRef.current.clear();
    userWallsRef.current.clear();
    clearTraces();
    setStats({ expanded: 0, cost: 0, found: false, runtime: 0, backend: false });
    setDebugInfo({
      reason: "Not solved yet",
      startBlockedNeighbors: 0,
      endBlockedNeighbors: 0,
      pathLength: 0,
      lastSolver: "-",
      startedFrom: "-"
    });
    setStatus("Reset complete");
  }

  function randomScene() {
    clearTraces();
    dynamicWallsRef.current.clear();
    userWallsRef.current.clear();
    const rnd = randomizeGrid(createGrid(ROWS, COLS), 0.2, 0.13);
    const nextStart = pickFree(rnd);
    let nextEnd = pickFree(rnd);
    while (keyOf(nextStart.r, nextStart.c) === keyOf(nextEnd.r, nextEnd.c)) {
      nextEnd = pickFree(rnd);
    }
    setGrid(rnd);
    setStart(nextStart);
    setEnd(nextEnd);
    setRobot(nextStart);
    setStatus("Random map generated");
  }

  function mazeScene() {
    clearTraces();
    dynamicWallsRef.current.clear();
    userWallsRef.current.clear();
    const base = createGrid(ROWS, COLS);
    const nextStart = { r: 1, c: 1 };
    const nextEnd = { r: oddInside(ROWS - 2, ROWS), c: oddInside(COLS - 2, COLS) };
    const maze = makeMaze(base, nextStart, nextEnd);
    setGrid(maze);
    setStart(nextStart);
    setEnd(nextEnd);
    setRobot(nextStart);
    setStatus("Maze generated");
  }

  function moveRobot(dr, dc) {
    setRobot((prev) => {
      const nr = prev.r + dr;
      const nc = prev.c + dc;
      if (nr < 0 || nc < 0 || nr >= ROWS || nc >= COLS) return prev;
      if (grid[nr][nc].kind === "wall") return prev;
      if (nr === end.r && nc === end.c) setStatus("Robot reached goal manually");
      else setStatus(`Robot moved to (${nr}, ${nc})`);
      return { r: nr, c: nc };
    });
  }

  async function solve() {
    clearTraces();
    setStatus("Solving shortest path...");
    const t0 = performance.now();

    const solveStart = solveFromRobot ? robot : start;
    const payload = {
      grid,
      start: solveStart,
      end,
      algorithm,
      diagonal,
      allowCornerCutting
    };

    let result;
    let backend = false;
    let failureReason = "No path found";

    try {
      const response = await fetch("/api/pathfind", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await response.json();
      if (!response.ok || !data.ok) throw new Error(data.error || "API failed");
      result = data;
      failureReason = data.reason || failureReason;
      backend = true;
    } catch (error) {
      result = runPathfinding(payload);
      failureReason = result.reason || error?.message || failureReason;
      backend = false;
    }

    const runtime = performance.now() - t0;

    setVisitedOrder(result.visitedOrder || []);
    const safePath = (result.path || []).filter((p) => grid[p.r]?.[p.c]?.kind !== "wall");
    const safeFound = Boolean(result.found) && safePath.length > 0;
    setPath(safePath);
    setShowPath(!animateSearch);
    setStats({
      expanded: result.expanded || 0,
      cost: Number(result.cost || 0),
      found: safeFound,
      runtime,
      backend
    });
    setDebugInfo({
      reason: safeFound ? "Path solved successfully" : failureReason,
      startBlockedNeighbors: blockedNeighborsCount(solveStart, grid),
      endBlockedNeighbors: blockedNeighborsCount(end, grid),
      pathLength: safePath.length,
      lastSolver: backend ? "Node API" : "Local fallback",
      startedFrom: `(${solveStart.r}, ${solveStart.c})`
    });

    if (safeFound) {
      setStatus(`Path found with ${Math.max(0, safePath.length - 1)} steps and cost ${Number(result.cost).toFixed(2)}`);
      setAutoIndex(1);
    } else {
      setStatus("Impossible path: walls block all valid routes.");
    }
  }

  function saveMap() {
    localStorage.setItem(
      "robot-pathfinding-state-v2",
      JSON.stringify({ grid, start, end, robot, diagonal, allowCornerCutting, algorithm, solveFromRobot })
    );
    setStatus("Map saved in localStorage");
  }

  function loadMap() {
    const raw = localStorage.getItem("robot-pathfinding-state-v2");
    if (!raw) {
      setStatus("No saved map found");
      return;
    }
    try {
      const parsed = JSON.parse(raw);
      const loadedGrid = parsed.grid || createGrid(ROWS, COLS);
      setGrid(loadedGrid);
      setStart(parsed.start || { r: 2, c: 2 });
      setEnd(parsed.end || { r: 26, c: 26 });
      setRobot(parsed.robot || parsed.start || { r: 2, c: 2 });
      setDiagonal(Boolean(parsed.diagonal));
      setAllowCornerCutting(Boolean(parsed.allowCornerCutting));
      setAlgorithm(parsed.algorithm || "astar");
      setSolveFromRobot(Boolean(parsed.solveFromRobot));
      dynamicWallsRef.current.clear();
      userWallsRef.current.clear();
      for (let r = 0; r < loadedGrid.length; r += 1) {
        for (let c = 0; c < loadedGrid[r].length; c += 1) {
          if (loadedGrid[r][c].kind === "wall") userWallsRef.current.add(keyOf(r, c));
        }
      }
      clearTraces();
      setStatus("Map loaded");
    } catch {
      setStatus("Saved map is corrupted");
    }
  }

  return (
    <div className="page">
      <header className="hero">
        <div>
          <h1>Robot Pathfinding Studio</h1>
          <p>Advanced shortest-path simulator with Node API + React visualization + keyboard control.</p>
        </div>
        <div className="kbd-help">
          <span>Keys:</span>
          <code>WASD/Arrows Move</code>
          <code>Space Solve</code>
          <code>Enter Autopilot</code>
          <code>R Random</code>
          <code>M Maze</code>
          <code>C Clear</code>
          <code>Tab Tool</code>
        </div>
      </header>

      <main className="layout">
        <section className="panel controls">
          <h2>Controls</h2>

          <label>
            Algorithm
            <select value={algorithm} onChange={(e) => setAlgorithm(e.target.value)}>
              {ALGORITHMS.map((a) => (
                <option key={a.value} value={a.value}>
                  {a.label}
                </option>
              ))}
            </select>
          </label>

          <div className="grid2">
            <label>
              <input type="checkbox" checked={diagonal} onChange={(e) => setDiagonal(e.target.checked)} />
              Diagonal movement
            </label>
            <label>
              <input
                type="checkbox"
                checked={allowCornerCutting}
                onChange={(e) => setAllowCornerCutting(e.target.checked)}
              />
              Corner cutting
            </label>
            <label>
              <input type="checkbox" checked={solveFromRobot} onChange={(e) => setSolveFromRobot(e.target.checked)} />
              Solve from robot (instead of Start)
            </label>
            <label>
              <input type="checkbox" checked={animateSearch} onChange={(e) => setAnimateSearch(e.target.checked)} />
              Animated search
            </label>
            <label>
              <input type="checkbox" checked={liveObstacles} onChange={(e) => setLiveObstacles(e.target.checked)} />
              Dynamic obstacles
            </label>
            <label>
              <input type="checkbox" checked={lockUserWalls} onChange={(e) => setLockUserWalls(e.target.checked)} />
              Lock user walls
            </label>
          </div>

          <label>
            Speed: {searchSpeed}
            <input
              type="range"
              min="1"
              max="5"
              step="1"
              value={searchSpeed}
              onChange={(e) => setSearchSpeed(Number(e.target.value))}
            />
          </label>

          <div className="tool-row">
            {TOOL_ORDER.map((t) => (
              <button key={t} className={tool === t ? "active" : ""} onClick={() => setTool(t)}>
                {TOOL_LABELS[t]}
              </button>
            ))}
          </div>

          <div className="actions">
            <button className="primary" onClick={() => void solve()}>
              Solve
            </button>
            <button
              onClick={() => {
                if (!path.length) {
                  void solve();
                } else {
                  setAutoIndex(1);
                  setAutoPilot((v) => !v);
                }
              }}
            >
              {autoPilot ? "Stop" : "Autopilot"}
            </button>
            <button onClick={randomScene}>Random Map</button>
            <button onClick={mazeScene}>Maze</button>
            <button onClick={clearAll}>Clear</button>
            <button onClick={saveMap}>Save</button>
            <button onClick={loadMap}>Load</button>
          </div>

          <div className="stats">
            <h3>Telemetry</h3>
            <p>Status: {status}</p>
            <p>Expanded nodes: {stats.expanded}</p>
            <p>Path cost: {stats.cost.toFixed(2)}</p>
            <p>Runtime: {stats.runtime.toFixed(1)} ms</p>
            <p>Solver: {stats.backend ? "Node API (/api/pathfind)" : "Local fallback"}</p>
            <p>Robot position: ({robot.r}, {robot.c})</p>
            <div className="debug-panel">
              <h4>Solve Debug</h4>
              <p>Reason: {debugInfo.reason}</p>
              <p>Start blocked sides: {debugInfo.startBlockedNeighbors} / 4</p>
              <p>Goal blocked sides: {debugInfo.endBlockedNeighbors} / 4</p>
              <p>Path length: {debugInfo.pathLength}</p>
              <p>Start used: {debugInfo.startedFrom}</p>
              <p>Last solver: {debugInfo.lastSolver}</p>
            </div>
          </div>
        </section>

        <section className="panel board-wrap">
          <h2>Map</h2>
          <div
            className="board"
            onMouseLeave={() => {
              mouseDownRef.current = false;
            }}
          >
            {grid.map((row, r) =>
              row.map((cell, c) => {
                const id = keyOf(r, c);
                const isStart = id === keyOf(start.r, start.c);
                const isEnd = id === keyOf(end.r, end.c);
                const isRobot = id === keyOf(robot.r, robot.c);
                const inPath = cell.kind !== "wall" && showPath && pathSet.has(id);
                const isVisited = cell.kind !== "wall" && visitedSet.has(id);

                const cls = ["cell", cell.kind];
                if (isVisited) cls.push("visited");
                if (inPath) cls.push("path");
                if (isStart) cls.push("start");
                if (isEnd) cls.push("end");
                if (isRobot) cls.push("robot");

                return (
                  <button
                    key={id}
                    className={cls.join(" ")}
                    onMouseDown={() => {
                      mouseDownRef.current = true;
                      applyTool(r, c);
                    }}
                    onMouseEnter={() => {
                      if (mouseDownRef.current) applyTool(r, c);
                    }}
                    aria-label={`cell-${r}-${c}`}
                    title={`(${r},${c}) ${cell.kind}`}
                  >
                    {isRobot ? "R" : isStart ? "S" : isEnd ? "G" : cell.kind === "weight" ? "W" : ""}
                  </button>
                );
              })
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
