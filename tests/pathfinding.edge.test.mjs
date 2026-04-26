import assert from "node:assert/strict";
import { createGrid, runPathfinding } from "../lib/pathfinding.js";

function setWall(grid, r, c) {
  grid[r][c] = { kind: "wall", weight: Infinity };
}

function setWeight(grid, r, c, weight = 5) {
  grid[r][c] = { kind: "weight", weight };
}

function testSimplePath() {
  const grid = createGrid(5, 5);
  const result = runPathfinding({
    grid,
    start: { r: 0, c: 0 },
    end: { r: 0, c: 4 },
    algorithm: "astar",
    diagonal: false,
    allowCornerCutting: false
  });

  assert.equal(result.found, true, "Simple straight path should be found");
  assert.equal(result.path.length, 5, "Path should include start and end");
}

function testBlockedStart() {
  const grid = createGrid(5, 5);
  setWall(grid, 0, 0);
  const result = runPathfinding({
    grid,
    start: { r: 0, c: 0 },
    end: { r: 4, c: 4 },
    algorithm: "astar",
    diagonal: false,
    allowCornerCutting: false
  });

  assert.equal(result.found, false, "Blocked start must fail");
  assert.equal(result.reason, "Start or end is blocked");
}

function testCornerCuttingOffFails() {
  const grid = createGrid(3, 3);
  setWall(grid, 0, 1);
  setWall(grid, 1, 0);

  const result = runPathfinding({
    grid,
    start: { r: 0, c: 0 },
    end: { r: 2, c: 2 },
    algorithm: "astar",
    diagonal: true,
    allowCornerCutting: false
  });

  assert.equal(result.found, false, "Diagonal corner cut should be blocked when disabled");
}

function testCornerCuttingOnSucceeds() {
  const grid = createGrid(3, 3);
  setWall(grid, 0, 1);
  setWall(grid, 1, 0);

  const result = runPathfinding({
    grid,
    start: { r: 0, c: 0 },
    end: { r: 2, c: 2 },
    algorithm: "astar",
    diagonal: true,
    allowCornerCutting: true
  });

  assert.equal(result.found, true, "Diagonal corner cut should pass when enabled");
}

function testWeightedAvoidance() {
  const grid = createGrid(5, 5);
  setWeight(grid, 0, 1, 12);
  setWeight(grid, 0, 2, 12);
  setWeight(grid, 0, 3, 12);

  const result = runPathfinding({
    grid,
    start: { r: 0, c: 0 },
    end: { r: 0, c: 4 },
    algorithm: "dijkstra",
    diagonal: false,
    allowCornerCutting: false
  });

  assert.equal(result.found, true, "Weighted map should still produce path");
  assert.ok(result.cost < 40, "Solver should avoid very expensive straight weighted route");
}

function run() {
  testSimplePath();
  testBlockedStart();
  testCornerCuttingOffFails();
  testCornerCuttingOnSucceeds();
  testWeightedAvoidance();
  console.log("Pathfinding edge tests: all passed");
}

run();
