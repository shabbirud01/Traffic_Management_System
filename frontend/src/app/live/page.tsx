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

  const densityColor = (d: string) => {
    if (d === "Low") return "text-green-600 bg-green-100";
    if (d === "Medium") return "text-yellow-600 bg-yellow-100";
    return "text-red-600 bg-red-100";
  };

  return (
    <ProtectedLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Live Monitoring</h1>
            <p className="text-gray-500 mt-1">
              Dual camera feeds — density analysis & violation detection
            </p>
          </div>

          {/* View toggle */}
          <div className="flex bg-gray-100 rounded-lg p-1">
            {(["both", "density", "violation"] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-4 py-2 rounded-md text-sm font-medium transition ${
                  activeTab === tab
                    ? "bg-white text-gray-900 shadow-sm"
                    : "text-gray-500 hover:text-gray-700"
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
          <div className="bg-white rounded-xl shadow-sm p-4">
            <div className="flex flex-wrap items-center gap-6 text-sm">
              <div className="flex items-center gap-2">
                <span className="text-gray-500">Density:</span>
                <span
                  className={`px-2 py-1 rounded text-xs font-medium ${densityColor(
                    trafficData.density
                  )}`}
                >
                  {trafficData.density}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-gray-500">Vehicles:</span>
                <span className="font-semibold text-gray-900">
                  {trafficData.total}
                </span>
              </div>
              <div className="flex items-center gap-4 text-gray-600">
                <span>Cars: {trafficData.cars}</span>
                <span>Bikes: {trafficData.bikes}</span>
                <span>Buses: {trafficData.buses}</span>
                <span>Trucks: {trafficData.trucks}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-gray-500">Green Time:</span>
                <span className="font-semibold text-gray-900">
                  {trafficData.green_time}s
                </span>
              </div>
              <div className="ml-auto text-xs text-gray-400">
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
