export default function handler(req, res) {
  res.status(200).json({
    ok: true,
    service: "robot-pathfinding-api",
    timestamp: new Date().toISOString()
  });
}
