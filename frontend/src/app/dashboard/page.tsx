"use client";

import { useEffect, useState } from "react";
import ProtectedLayout from "@/components/ProtectedLayout";
import LiveFeed from "@/components/LiveFeed";
import { getTrafficLogs, getViolations, getChallans, DENSITY_STREAM_URL, VIOLATION_STREAM_URL } from "@/lib/api";
import { getSocket } from "@/lib/socket";

interface TrafficLog {
  id: string;
  cars: number;
  bikes: number;
  buses: number;
  trucks: number;
  total: number;
  density: string;
  green_time: number;
  timestamp: string;
  junctions?: { name: string; location: string };
}

interface Violation {
  id: string;
  vehicle_type: string;
  violation_type: string;
  number_plate: string | null;
  speed_kmh: number | null;
  timestamp: string;
  image_url: string | null;
  vehicle_image_url: string | null;
}

interface Challan {
  id: string;
  vehicle_type: string;
  violation_type: string;
  number_plate: string | null;
  fine_amount: number;
  status: string;
  issued_at: string;
}

const densityBadge = (d: string) => {
  if (d === "Low") return "badge-low";
  if (d === "Medium") return "badge-medium";
  return "badge-high";
};

const violationLabel: Record<string, string> = {
  red_light: "Red Light",
  wrong_lane: "Wrong Lane",
  illegal_turn: "Illegal Turn",
  overspeeding: "Overspeeding",
  unknown: "Unknown",
};

const violationDot: Record<string, string> = {
  red_light: "bg-red-500",
  wrong_lane: "bg-orange-500",
  illegal_turn: "bg-amber-500",
  overspeeding: "bg-purple-500",
  unknown: "bg-steel-500",
};

export default function DashboardPage() {
  const [logs, setLogs] = useState<TrafficLog[]>([]);
  const [violations, setViolations] = useState<Violation[]>([]);
  const [challans, setChallans] = useState<Challan[]>([]);
  const [liveTraffic, setLiveTraffic] = useState<TrafficLog | null>(null);
  const [loading, setLoading] = useState(true);

  // Load initial data from API
  useEffect(() => {
    async function fetchData() {
      try {
        const [logsRes, violRes, chalRes] = await Promise.all([
          getTrafficLogs(20).catch(() => ({ data: [] })),
          getViolations(20).catch(() => ({ data: [] })),
          getChallans(20).catch(() => ({ data: [] })),
        ]);
        setLogs(logsRes.data || []);
        setViolations(violRes.data || []);
        setChallans(chalRes.data || []);
      } catch (err) {
        console.error("Fetch error:", err);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  // Real-time Socket.IO updates
  useEffect(() => {
    const socket = getSocket();

    socket.on("traffic_update", (data: TrafficLog) => {
      if (!data.junctions) {
        data.junctions = { name: "Junction B", location: "Highway 5 & Oak Road" };
      }
      setLiveTraffic(data);
      setLogs((prev) => [data, ...prev].slice(0, 20));
    });

    socket.on("new_violation", (data: Violation) => {
      setViolations((prev) => [data, ...prev].slice(0, 20));
    });

    socket.on("new_challan", (data: Challan) => {
      setChallans((prev) => [data, ...prev].slice(0, 20));
    });

    return () => {
      socket.off("traffic_update");
      socket.off("new_violation");
      socket.off("new_challan");
    };
  }, []);

  // Compute stats from loaded data
  const totalFines = challans.reduce((s, c) => s + parseFloat(String(c.fine_amount || 0)), 0);
  const pendingChallans = challans.filter((c) => c.status === "pending").length;

  return (
    <ProtectedLayout>
      <div className="space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold text-white">Dashboard</h1>
          <p className="text-steel-500 mt-1">
            Dual-feed traffic monitoring — density analysis & violation detection
          </p>
        </div>

        {loading ? (
          <div className="flex justify-center py-20">
            <div className="spinner" />
          </div>
        ) : (
          <>
            {/* ── DUAL VIDEO FEEDS ───────────────────── */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <LiveFeed streamUrl={DENSITY_STREAM_URL} title="Density Monitor — 4-Way Intersection" />
              <LiveFeed streamUrl={VIOLATION_STREAM_URL} title="Violation Detector — Challan System" />
            </div>

            {/* ── LIVE TRAFFIC STATUS BAR ────────────── */}
            {liveTraffic && (
              <div className="glass-card-static p-4">
                <div className="flex flex-wrap items-center gap-4 sm:gap-6 text-sm">
                  <div className="flex items-center gap-2">
                    <span className="text-steel-500">Junction:</span>
                    <span className="font-semibold text-white">{liveTraffic.junctions?.name || "—"}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-steel-500">Density:</span>
                    <span className={`badge ${densityBadge(liveTraffic.density)}`}>
                      {liveTraffic.density}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-steel-400">
                    <span>Cars: <b className="text-white">{liveTraffic.cars}</b></span>
                    <span>Bikes: <b className="text-white">{liveTraffic.bikes}</b></span>
                    <span>Buses: <b className="text-white">{liveTraffic.buses}</b></span>
                    <span>Trucks: <b className="text-white">{liveTraffic.trucks}</b></span>
                    <span>Total: <b className="text-steel-300">{liveTraffic.total}</b></span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-steel-500">Green:</span>
                    <span className="font-bold text-emerald-400">{liveTraffic.green_time}s</span>
                  </div>
                  <div className="ml-auto text-xs text-steel-600">
                    {new Date(liveTraffic.timestamp).toLocaleTimeString()}
                  </div>
                </div>
              </div>
            )}

            {/* ── TWO COLUMN: VIOLATIONS + CHALLANS ── */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

              {/* VIOLATIONS PANEL */}
              <div className="glass-card-static overflow-hidden">
                <div className="px-5 py-4 border-b border-steel-700/15 flex items-center justify-between">
                  <div>
                    <h2 className="font-bold text-white">Red Light Violations</h2>
                    <p className="text-xs text-steel-500 mt-0.5">{violations.length} detected</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="pulse-dot bg-red-500" />
                    <span className="text-xs text-steel-500">Live</span>
                  </div>
                </div>
                <div className="max-h-80 overflow-y-auto">
                  {violations.length === 0 ? (
                    <p className="text-center text-steel-500 py-10 text-sm">
                      Waiting for violations...
                    </p>
                  ) : (
                    <div className="divide-y divide-steel-700/10">
                      {violations.map((v, i) => (
                        <div key={v.id || i} className="px-5 py-3 hover:bg-white/[0.02] transition">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span className={`w-2 h-2 rounded-full ${violationDot[v.violation_type] || "bg-steel-500"}`} />
                              <span className="text-sm font-semibold text-white">
                                {violationLabel[v.violation_type] || v.violation_type}
                              </span>
                              <span className="text-xs text-steel-500 capitalize">{v.vehicle_type}</span>
                            </div>
                            <span className="text-xs text-steel-600">
                              {new Date(v.timestamp).toLocaleTimeString()}
                            </span>
                          </div>
                          <div className="flex items-center gap-3 mt-1">
                            {v.number_plate ? (
                              <span className="font-mono bg-amber-500/10 text-amber-400 border border-amber-500/20 px-2 py-0.5 rounded text-xs font-bold">
                                {v.number_plate}
                              </span>
                            ) : (
                              <span className="text-xs text-steel-600">Plate not detected</span>
                            )}
                            {v.speed_kmh && (
                              <span className="text-xs text-red-400 font-medium">{v.speed_kmh} km/h</span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* CHALLANS PANEL */}
              <div className="glass-card-static overflow-hidden">
                <div className="px-5 py-4 border-b border-steel-700/15 flex items-center justify-between">
                  <div>
                    <h2 className="font-bold text-white">Challans Issued</h2>
                    <p className="text-xs text-steel-500 mt-0.5">
                      {challans.length} total — ₹{totalFines.toLocaleString()} in fines
                    </p>
                  </div>
                  <span className="badge badge-pending text-xs font-semibold">
                    {pendingChallans} Pending
                  </span>
                </div>
                <div className="max-h-80 overflow-y-auto">
                  {challans.length === 0 ? (
                    <p className="text-center text-steel-500 py-10 text-sm">
                      Challans will appear when violations are detected
                    </p>
                  ) : (
                    <div className="divide-y divide-steel-700/10">
                      {challans.map((c, i) => (
                        <div key={c.id || i} className="px-5 py-3 hover:bg-white/[0.02] transition">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-semibold text-white">
                                ₹{parseFloat(String(c.fine_amount)).toLocaleString()}
                              </span>
                              <span className={`badge text-[10px] ${
                                c.violation_type === "red_light" ? "badge-high" :
                                c.violation_type === "overspeeding" ? "bg-purple-500/10 text-purple-400 border border-purple-500/20" :
                                "bg-orange-500/10 text-orange-400 border border-orange-500/20"
                              }`}>
                                {violationLabel[c.violation_type] || c.violation_type}
                              </span>
                              <span className="text-xs text-steel-500 capitalize">{c.vehicle_type}</span>
                            </div>
                            <span className={`badge text-[10px] capitalize ${
                              c.status === "paid" ? "badge-paid" :
                              c.status === "pending" ? "badge-pending" :
                              "bg-steel-700/20 text-steel-400 border border-steel-700/20"
                            }`}>{c.status}</span>
                          </div>
                          <div className="flex items-center gap-3 mt-1">
                            {c.number_plate ? (
                              <span className="font-mono bg-steel-700/15 border border-steel-700/10 text-steel-300 px-2 py-0.5 rounded text-xs font-bold">
                                {c.number_plate}
                              </span>
                            ) : (
                              <span className="text-xs text-steel-600">Unknown plate</span>
                            )}
                            <span className="text-xs text-steel-600">
                              {new Date(c.issued_at).toLocaleTimeString()}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* ── DENSITY READINGS TABLE ──────────────── */}
            <div className="glass-card-static p-6">
              <h2 className="text-lg font-bold text-white mb-4">
                Density Readings
                <span className="text-sm font-normal text-steel-500 ml-2">({logs.length} entries)</span>
              </h2>
              <div className="overflow-x-auto">
                <table className="table-glass">
                  <thead>
                    <tr>
                      <th>Junction</th>
                      <th>Cars</th>
                      <th>Bikes</th>
                      <th>Buses</th>
                      <th>Trucks</th>
                      <th>Total</th>
                      <th>Density</th>
                      <th>Green Time</th>
                      <th>Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {logs.map((log, i) => (
                      <tr key={log.id || i}>
                        <td className="font-medium text-white">
                          {log.junctions?.name || "Junction B"}
                        </td>
                        <td>{log.cars}</td>
                        <td>{log.bikes}</td>
                        <td>{log.buses}</td>
                        <td>{log.trucks}</td>
                        <td className="font-bold text-white">{log.total}</td>
                        <td>
                          <span className={`badge ${densityBadge(log.density)}`}>
                            {log.density}
                          </span>
                        </td>
                        <td>{log.green_time}s</td>
                        <td className="text-steel-500 text-xs">
                          {new Date(log.timestamp).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                    {logs.length === 0 && (
                      <tr>
                        <td colSpan={9} className="py-8 text-center text-steel-500">
                          Start the ML service to begin monitoring
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </ProtectedLayout>
  );
}
