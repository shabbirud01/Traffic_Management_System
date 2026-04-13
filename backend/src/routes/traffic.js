const express = require("express");
const supabase = require("../config/supabase");
const { authenticateToken } = require("../middleware/auth");
const { validateTrafficData } = require("../middleware/validate");

const router = express.Router();

// POST /api/traffic - Submit traffic data (from ML service)
router.post("/", validateTrafficData, async (req, res) => {
  try {
    const { junction_id, cars, bikes, buses, trucks, total, density, green_time } = req.body;
    const payload = { junction_id, cars, bikes, buses, trucks, total, density, green_time, timestamp: new Date().toISOString() };

    // Broadcast to dashboard IMMEDIATELY (don't wait for DB)
    const io = req.app.get("io");
    if (io) {
      io.emit("traffic_update", { id: Date.now().toString(), ...payload, junctions: { name: "Junction B", location: "Highway 5 & Oak Road" } });
    }

    // Respond fast to ML service
    res.status(201).json(payload);

    // Save to Supabase in background (non-blocking)
    supabase
      .from("traffic_logs")
      .insert([{ junction_id, cars, bikes, buses, trucks, total, density, green_time }])
      .then(({ error }) => {
        if (error) console.log("[DB] Traffic save error:", error.message);
      })
      .catch(() => {});
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/traffic/:junctionId
router.get("/:junctionId", authenticateToken, async (req, res) => {
  try {
    const { junctionId } = req.params;
    const limit = parseInt(req.query.limit) || 50;

    const { data, error } = await supabase
      .from("traffic_logs")
      .select("*")
      .eq("junction_id", junctionId)
      .order("timestamp", { ascending: false })
      .limit(limit);

    if (error) throw error;
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/traffic
router.get("/", authenticateToken, async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 50;

    const { data, error } = await supabase
      .from("traffic_logs")
      .select("*, junctions(name, location)")
      .order("timestamp", { ascending: false })
      .limit(limit);

    if (error) throw error;
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
