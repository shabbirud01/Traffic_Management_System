const express = require("express");
const supabase = require("../config/supabase");
const { authenticateToken } = require("../middleware/auth");
const { validateViolation } = require("../middleware/validate");

const router = express.Router();

// POST /api/violations - Store a violation (from ML service)
router.post("/", validateViolation, async (req, res) => {
  try {
    const { junction_id, vehicle_type, violation_type, number_plate, speed_kmh, image_url, vehicle_image_url } = req.body;
    const payload = {
      id: require("crypto").randomUUID(),
      junction_id,
      vehicle_type,
      violation_type: violation_type || "unknown",
      number_plate: number_plate || null,
      speed_kmh: speed_kmh || null,
      image_url: image_url || null,
      vehicle_image_url: vehicle_image_url || null,
      timestamp: new Date().toISOString(),
    };

    // Broadcast to dashboard IMMEDIATELY
    const io = req.app.get("io");
    if (io) {
      io.emit("new_violation", payload);
    }

    // Respond fast
    res.status(201).json(payload);

    // Save to Supabase in background
    supabase
      .from("violations")
      .insert([{
        junction_id,
        vehicle_type,
        violation_type: violation_type || "unknown",
        number_plate: number_plate || null,
        speed_kmh: speed_kmh || null,
        image_url: image_url || null,
        vehicle_image_url: vehicle_image_url || null,
      }])
      .then(({ error }) => {
        if (error) console.log("[DB] Violation save error:", error.message);
      })
      .catch(() => {});
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/violations
router.get("/", authenticateToken, async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 50;
    const violation_type = req.query.violation_type;

    let query = supabase
      .from("violations")
      .select("*, junctions(name, location)")
      .order("timestamp", { ascending: false })
      .limit(limit);

    if (violation_type) {
      query = query.eq("violation_type", violation_type);
    }

    const { data, error } = await query;
    if (error) throw error;
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/violations/:junctionId
router.get("/:junctionId", authenticateToken, async (req, res) => {
  try {
    const { junctionId } = req.params;
    const limit = parseInt(req.query.limit) || 50;

    const { data, error } = await supabase
      .from("violations")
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

module.exports = router;
