const express = require("express");
const supabase = require("../config/supabase");
const { authenticateToken } = require("../middleware/auth");

const router = express.Router();

// Fine amounts by violation type
const FINE_MAP = {
  red_light: 5000,
  wrong_lane: 1000,
  illegal_turn: 1500,
  overspeeding: 2000,
  unknown: 500,
};

// POST /api/challans - Auto-generate challan from a violation (called by ML service)
router.post("/", async (req, res) => {
  try {
    const { junction_id, violation_id, vehicle_type, violation_type, number_plate, vehicle_image_url, snapshot_url } = req.body;

    if (!junction_id || !vehicle_type || !violation_type) {
      return res.status(400).json({ error: "junction_id, vehicle_type, and violation_type are required" });
    }

    const fine_amount = FINE_MAP[violation_type] || 500;
    const payload = {
      id: require("crypto").randomUUID(),
      violation_id: violation_id || null,
      junction_id,
      vehicle_type,
      violation_type,
      number_plate: number_plate || null,
      fine_amount,
      status: "pending",
      vehicle_image_url: vehicle_image_url || null,
      snapshot_url: snapshot_url || null,
      issued_at: new Date().toISOString(),
    };

    // Broadcast to dashboard IMMEDIATELY
    const io = req.app.get("io");
    if (io) {
      io.emit("new_challan", payload);
    }

    // Respond fast
    res.status(201).json(payload);

    // Save to Supabase in background
    supabase
      .from("challans")
      .insert([{
        violation_id: violation_id || null,
        junction_id,
        vehicle_type,
        violation_type,
        number_plate: number_plate || null,
        fine_amount,
        status: "pending",
        vehicle_image_url: vehicle_image_url || null,
        snapshot_url: snapshot_url || null,
      }])
      .then(({ error }) => {
        if (error) console.log("[DB] Challan save error:", error.message);
      })
      .catch(() => {});
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/challans - Get all challans
router.get("/", authenticateToken, async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 50;
    const status = req.query.status;

    let query = supabase
      .from("challans")
      .select("*, junctions(name, location)")
      .order("issued_at", { ascending: false })
      .limit(limit);

    if (status) {
      query = query.eq("status", status);
    }

    const { data, error } = await query;
    if (error) throw error;

    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/challans/:id/status - Update challan status (pay/dispute/cancel)
router.patch("/:id/status", authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!["pending", "paid", "disputed", "cancelled"].includes(status)) {
      return res.status(400).json({ error: "Invalid status" });
    }

    const { data, error } = await supabase
      .from("challans")
      .update({ status })
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;

    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/challans/stats - Challan statistics
router.get("/stats", authenticateToken, async (req, res) => {
  try {
    const { data: challans, error } = await supabase
      .from("challans")
      .select("status, fine_amount, violation_type");

    if (error) throw error;

    const stats = {
      total: challans.length,
      pending: 0,
      paid: 0,
      disputed: 0,
      totalFines: 0,
      collectedFines: 0,
      byType: {},
    };

    challans.forEach((c) => {
      if (c.status === "pending") stats.pending++;
      if (c.status === "paid") {
        stats.paid++;
        stats.collectedFines += parseFloat(c.fine_amount);
      }
      if (c.status === "disputed") stats.disputed++;
      stats.totalFines += parseFloat(c.fine_amount);

      if (!stats.byType[c.violation_type]) stats.byType[c.violation_type] = 0;
      stats.byType[c.violation_type]++;
    });

    res.json(stats);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
