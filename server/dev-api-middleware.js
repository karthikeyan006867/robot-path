import { solvePayload } from "./pathfind-service.js";

export function devApiMiddleware(req, res, next) {
  const url = req.url || "";

  if (url === "/api/health" && req.method === "GET") {
    res.setHeader("Content-Type", "application/json");
    res.end(
      JSON.stringify({
        ok: true,
        service: "robot-pathfinding-api-dev",
        timestamp: new Date().toISOString()
      })
    );
    return;
  }

  if (url === "/api/pathfind" && req.method === "POST") {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 2_000_000) {
        res.statusCode = 413;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ ok: false, error: "Payload too large" }));
      }
    });

    req.on("end", () => {
      try {
        const parsed = body ? JSON.parse(body) : {};
        const result = solvePayload(parsed);
        res.statusCode = 200;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ ok: true, ...result }));
      } catch (error) {
        res.statusCode = 400;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ ok: false, error: error.message || "Bad request" }));
      }
    });

    req.on("error", () => {
      res.statusCode = 500;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ ok: false, error: "Request stream error" }));
    });
    return;
  }

  next();
}
