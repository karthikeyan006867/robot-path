import { z } from "zod";
import { runPathfinding } from "../lib/pathfinding.js";

const cellSchema = z.object({
  kind: z.enum(["empty", "wall", "weight"]),
  weight: z.number().positive().optional()
});

const payloadSchema = z.object({
  grid: z.array(z.array(cellSchema)).min(2),
  start: z.object({ r: z.number().int().nonnegative(), c: z.number().int().nonnegative() }),
  end: z.object({ r: z.number().int().nonnegative(), c: z.number().int().nonnegative() }),
  algorithm: z.enum(["astar", "dijkstra", "bfs", "greedy"]).default("astar"),
  diagonal: z.boolean().default(false),
  allowCornerCutting: z.boolean().default(false)
});

export function solvePayload(rawBody) {
  const input = payloadSchema.parse(rawBody || {});

  const normalizedGrid = input.grid.map((row) =>
    row.map((cell) => {
      if (cell.kind === "wall") return { kind: "wall", weight: Infinity };
      if (cell.kind === "weight") return { kind: "weight", weight: Math.max(1, cell.weight ?? 5) };
      return { kind: "empty", weight: 1 };
    })
  );

  return runPathfinding({
    grid: normalizedGrid,
    start: input.start,
    end: input.end,
    algorithm: input.algorithm,
    diagonal: input.diagonal,
    allowCornerCutting: input.allowCornerCutting
  });
}
