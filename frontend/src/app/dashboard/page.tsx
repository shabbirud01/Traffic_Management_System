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

const densityColor = (d: string) => {
  if (d === "Low") return "text-green-400 bg-green-900/40 border-green-500";
  if (d === "Medium") return "text-yellow-400 bg-yellow-900/40 border-yellow-500";
  return "text-red-400 bg-red-900/40 border-red-500";
};

const violationLabel: Record<string, string> = {
  red_light: "Red Light",
  wrong_lane: "Wrong Lane",
  illegal_turn: "Illegal Turn",
  overspeeding: "Overspeeding",
  unknown: "Unknown",
};

const violationColor: Record<string, string> = {
  red_light: "bg-red-600",
  wrong_lane: "bg-orange-500",
  illegal_turn: "bg-yellow-500",
  overspeeding: "bg-purple-500",
  unknown: "bg-gray-500",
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
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-gray-500 mt-1">
            Dual-feed traffic monitoring — density analysis & violation detection
          </p>
        </div>

        {loading ? (
          <div className="flex justify-center py-20">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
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
              <div className="bg-gray-900 rounded-xl p-4 text-white">
                <div className="flex flex-wrap items-center gap-6 text-sm">
                  <div className="flex items-center gap-2">
                    <span className="text-gray-400">Junction:</span>
                    <span className="font-semibold">{liveTraffic.junctions?.name || "—"}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-gray-400">Density:</span>
                    <span className={`px-2 py-0.5 rounded text-xs font-bold border ${densityColor(liveTraffic.density)}`}>
                      {liveTraffic.density}
                    </span>
                  </div>
                  <div className="flex items-center gap-4 text-gray-300">
                    <span>Cars: <b className="text-white">{liveTraffic.cars}</b></span>
                    <span>Bikes: <b className="text-white">{liveTraffic.bikes}</b></span>
                    <span>Buses: <b className="text-white">{liveTraffic.buses}</b></span>
                    <span>Trucks: <b className="text-white">{liveTraffic.trucks}</b></span>
                    <span>Total: <b className="text-cyan-400">{liveTraffic.total}</b></span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-gray-400">Green:</span>
                    <span className="font-bold text-green-400">{liveTraffic.green_time}s</span>
                  </div>
                  <div className="ml-auto text-xs text-gray-500">
                    {new Date(liveTraffic.timestamp).toLocaleTimeString()}
                  </div>
                </div>
              </div>
            )}

            {/* ── TWO COLUMN: VIOLATIONS + CHALLANS ── */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

              {/* VIOLATIONS PANEL */}
              <div className="bg-white rounded-xl shadow-sm overflow-hidden">
                <div className="px-5 py-4 border-b bg-red-50 flex items-center justify-between">
                  <div>
                    <h2 className="font-bold text-gray-900">Red Light Violations</h2>
                    <p className="text-xs text-gray-500 mt-0.5">{violations.length} detected</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="relative flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
                    </span>
                    <span className="text-xs text-gray-500">Live</span>
                  </div>
                </div>
                <div className="max-h-80 overflow-y-auto">
                  {violations.length === 0 ? (
                    <p className="text-center text-gray-400 py-10 text-sm">
                      Waiting for violations...
                    </p>
                  ) : (
                    <div className="divide-y">
                      {violations.map((v, i) => (
                        <div key={v.id || i} className="px-5 py-3 hover:bg-gray-50">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span className={`w-2 h-2 rounded-full ${violationColor[v.violation_type] || "bg-gray-400"}`}></span>
                              <span className="text-sm font-semibold text-gray-900">
                                {violationLabel[v.violation_type] || v.violation_type}
                              </span>
                              <span className="text-xs text-gray-500 capitalize">{v.vehicle_type}</span>
                            </div>
                            <span className="text-xs text-gray-400">
                              {new Date(v.timestamp).toLocaleTimeString()}
                            </span>
                          </div>
                          <div className="flex items-center gap-3 mt-1">
                            {v.number_plate ? (
                              <span className="font-mono bg-yellow-100 text-yellow-900 px-2 py-0.5 rounded text-xs font-bold">
                                {v.number_plate}
                              </span>
                            ) : (
                              <span className="text-xs text-gray-400">Plate not detected</span>
                            )}
                            {v.speed_kmh && (
                              <span className="text-xs text-red-600 font-medium">{v.speed_kmh} km/h</span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* CHALLANS PANEL */}
              <div className="bg-white rounded-xl shadow-sm overflow-hidden">
                <div className="px-5 py-4 border-b bg-yellow-50 flex items-center justify-between">
                  <div>
                    <h2 className="font-bold text-gray-900">Challans Issued</h2>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {challans.length} total — Rs {totalFines.toLocaleString()} in fines
                    </p>
                  </div>
                  <span className="text-xs font-semibold px-2 py-1 bg-yellow-200 text-yellow-800 rounded">
                    {pendingChallans} Pending
                  </span>
                </div>
                <div className="max-h-80 overflow-y-auto">
                  {challans.length === 0 ? (
                    <p className="text-center text-gray-400 py-10 text-sm">
                      Challans will appear when violations are detected
                    </p>
                  ) : (
                    <div className="divide-y">
                      {challans.map((c, i) => (
                        <div key={c.id || i} className="px-5 py-3 hover:bg-gray-50">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-semibold text-gray-900">
                                Rs {parseFloat(String(c.fine_amount)).toLocaleString()}
                              </span>
                              <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold text-white ${violationColor[c.violation_type] || "bg-gray-400"}`}>
                                {violationLabel[c.violation_type] || c.violation_type}
                              </span>
                              <span className="text-xs text-gray-500 capitalize">{c.vehicle_type}</span>
                            </div>
                            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded capitalize ${
                              c.status === "paid" ? "bg-green-100 text-green-700" :
                              c.status === "pending" ? "bg-yellow-100 text-yellow-700" :
                              "bg-gray-100 text-gray-600"
                            }`}>{c.status}</span>
                          </div>
                          <div className="flex items-center gap-3 mt-1">
                            {c.number_plate ? (
                              <span className="font-mono bg-gray-100 text-gray-800 px-2 py-0.5 rounded text-xs font-bold">
                                {c.number_plate}
                              </span>
                            ) : (
                              <span className="text-xs text-gray-400">Unknown plate</span>
                            )}
                            <span className="text-xs text-gray-400">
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
            <div className="bg-white rounded-xl shadow-sm p-6">
              <h2 className="text-lg font-bold text-gray-900 mb-4">
                Density Readings
                <span className="text-sm font-normal text-gray-400 ml-2">({logs.length} entries)</span>
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-gray-500">
                      <th className="pb-3 pr-4">Junction</th>
                      <th className="pb-3 pr-4">Cars</th>
                      <th className="pb-3 pr-4">Bikes</th>
                      <th className="pb-3 pr-4">Buses</th>
                      <th className="pb-3 pr-4">Trucks</th>
                      <th className="pb-3 pr-4">Total</th>
                      <th className="pb-3 pr-4">Density</th>
                      <th className="pb-3 pr-4">Green Time</th>
                      <th className="pb-3">Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {logs.map((log, i) => (
                      <tr key={log.id || i} className="border-b last:border-0 hover:bg-gray-50">
                        <td className="py-3 pr-4 font-medium text-gray-900">
                          {log.junctions?.name || "Junction B"}
                        </td>
                        <td className="py-3 pr-4 text-gray-700">{log.cars}</td>
                        <td className="py-3 pr-4 text-gray-700">{log.bikes}</td>
                        <td className="py-3 pr-4 text-gray-700">{log.buses}</td>
                        <td className="py-3 pr-4 text-gray-700">{log.trucks}</td>
                        <td className="py-3 pr-4 font-bold text-gray-900">{log.total}</td>
                        <td className="py-3 pr-4">
                          <span className={`px-2 py-1 rounded text-xs font-bold ${
                            log.density === "Low" ? "text-green-700 bg-green-100" :
                            log.density === "Medium" ? "text-yellow-700 bg-yellow-100" :
                            "text-red-700 bg-red-100"
                          }`}>{log.density}</span>
                        </td>
                        <td className="py-3 pr-4 text-gray-700">{log.green_time}s</td>
                        <td className="py-3 text-gray-500 text-xs">
                          {new Date(log.timestamp).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                    {logs.length === 0 && (
                      <tr>
                        <td colSpan={9} className="py-8 text-center text-gray-400">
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
