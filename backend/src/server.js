const express = require("express");
const cors = require("cors");
const http = require("http");
const { Server } = require("socket.io");
require("dotenv").config();

const authRoutes = require("./routes/auth");
const trafficRoutes = require("./routes/traffic");
const violationRoutes = require("./routes/violations");
const analyticsRoutes = require("./routes/analytics");
const junctionRoutes = require("./routes/junctions");
const challanRoutes = require("./routes/challans");

const app = express();
const server = http.createServer(app);
const PORT = process.env.PORT || 5000;

// Socket.IO for real-time events to dashboard
const io = new Server(server, {
  cors: { origin: "*", methods: ["GET", "POST"] },
});

// Make io accessible in routes
app.set("io", io);

// Middleware
app.use(cors());
app.use(express.json({ limit: "10mb" }));

// Request logging
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} ${req.method} ${req.url}`);
  next();
});

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/traffic", trafficRoutes);
app.use("/api/violations", violationRoutes);
app.use("/api/analytics", analyticsRoutes);
app.use("/api/junctions", junctionRoutes);
app.use("/api/challans", challanRoutes);

// Health check
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// Proxy evidence images from ML stream server (avoids CORS issues for the frontend)
const ML_STREAM_BASE = process.env.ML_STREAM_URL || "http://localhost:5002";
app.get("/api/evidence/:filename", (req, res) => {
  const { filename } = req.params;
  // Sanitize: only allow safe characters in filenames
  if (/[^a-zA-Z0-9._-]/.test(filename)) {
    return res.status(400).json({ error: "Invalid filename" });
  }
  const proxyUrl = `${ML_STREAM_BASE}/evidence/${filename}`;
  http.get(proxyUrl, (proxyRes) => {
    if (proxyRes.statusCode !== 200) {
      return res.status(proxyRes.statusCode || 404).json({ error: "Image not found" });
    }
    res.set("Content-Type", "image/jpeg");
    res.set("Cache-Control", "public, max-age=3600");
    proxyRes.pipe(res);
  }).on("error", () => {
    res.status(502).json({ error: "ML stream server unavailable" });
  });
});

// Error handling
app.use((err, req, res, next) => {
  console.error("Unhandled error:", err);
  res.status(500).json({ error: "Internal server error" });
});

// Socket.IO connection handling
io.on("connection", (socket) => {
  console.log(`[WS] Client connected: ${socket.id}`);

  socket.on("disconnect", () => {
    console.log(`[WS] Client disconnected: ${socket.id}`);
  });
});

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`WebSocket ready on port ${PORT}`);
});
