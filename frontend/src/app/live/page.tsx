"use client";

import { useEffect, useState } from "react";
import ProtectedLayout from "@/components/ProtectedLayout";
import LiveFeed from "@/components/LiveFeed";
import LiveViolations from "@/components/LiveViolations";
import { DENSITY_STREAM_URL, VIOLATION_STREAM_URL } from "@/lib/api";
import { getSocket } from "@/lib/socket";

interface TrafficData {
  cars: number;
  bikes: number;
  buses: number;
  trucks: number;
  total: number;
  density: string;
  green_time: number;
  timestamp: string;
}

export default function LivePage() {
  const [trafficData, setTrafficData] = useState<TrafficData | null>(null);
  const [activeTab, setActiveTab] = useState<"both" | "density" | "violation">("both");

  useEffect(() => {
    const socket = getSocket();
    const handleTraffic = (data: TrafficData) => setTrafficData(data);
    socket.on("traffic_update", handleTraffic);
    return () => {
      socket.off("traffic_update", handleTraffic);
    };
  }, []);

  const densityBadge = (d: string) => {
    if (d === "Low") return "badge-low";
    if (d === "Medium") return "badge-medium";
    return "badge-high";
  };

  return (
    <ProtectedLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white">Live Monitoring</h1>
            <p className="text-steel-500 mt-1">
              Dual camera feeds — density analysis & violation detection
            </p>
          </div>

          {/* View toggle */}
          <div className="flex bg-navy-800 rounded-xl p-1 border border-steel-700/15">
            {(["both", "density", "violation"] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                  activeTab === tab
                    ? "bg-steel-700/25 text-white shadow-sm border border-steel-700/15"
                    : "text-steel-500 hover:text-steel-300"
                }`}
              >
                {tab === "both" ? "Both Feeds" : tab === "density" ? "Density" : "Violations"}
              </button>
            ))}
          </div>
        </div>

        {/* Video feeds */}
        <div className={`grid gap-6 ${
          activeTab === "both" ? "grid-cols-1 lg:grid-cols-2" : "grid-cols-1"
        }`}>
          {(activeTab === "both" || activeTab === "density") && (
            <LiveFeed
              streamUrl={DENSITY_STREAM_URL}
              title="Feed 1 — Density Monitor (Aerial View)"
            />
          )}
          {(activeTab === "both" || activeTab === "violation") && (
            <LiveFeed
              streamUrl={VIOLATION_STREAM_URL}
              title="Feed 2 — Violation Detector (Street View)"
            />
          )}
        </div>

        {/* Real-time stats bar */}
        {trafficData && (
          <div className="glass-card-static p-4">
            <div className="flex flex-wrap items-center gap-4 sm:gap-6 text-sm">
              <div className="flex items-center gap-2">
                <span className="text-steel-500">Density:</span>
                <span className={`badge ${densityBadge(trafficData.density)}`}>
                  {trafficData.density}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-steel-500">Vehicles:</span>
                <span className="font-semibold text-white">
                  {trafficData.total}
                </span>
              </div>
              <div className="flex items-center gap-3 text-steel-400">
                <span>Cars: <b className="text-white">{trafficData.cars}</b></span>
                <span>Bikes: <b className="text-white">{trafficData.bikes}</b></span>
                <span>Buses: <b className="text-white">{trafficData.buses}</b></span>
                <span>Trucks: <b className="text-white">{trafficData.trucks}</b></span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-steel-500">Green Time:</span>
                <span className="font-semibold text-emerald-400">
                  {trafficData.green_time}s
                </span>
              </div>
              <div className="ml-auto text-xs text-steel-600">
                Last update: {new Date(trafficData.timestamp).toLocaleTimeString()}
              </div>
            </div>
          </div>
        )}

        {/* Live violations feed */}
        <LiveViolations />
      </div>
    </ProtectedLayout>
  );
}
