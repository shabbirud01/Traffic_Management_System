"use client";

import { useEffect, useState } from "react";
import { getSocket } from "@/lib/socket";
import { getViolations } from "@/lib/api";

interface LiveViolation {
  id: string;
  vehicle_type: string;
  violation_type: string;
  number_plate: string | null;
  speed_kmh: number | null;
  timestamp: string;
}

export default function LiveViolations() {
  const [violations, setViolations] = useState<LiveViolation[]>([]);

  // Load recent violations from DB on mount
  useEffect(() => {
    async function loadRecent() {
      try {
        const res = await getViolations(10);
        setViolations(res.data);
      } catch (err) {
        // Ignore — will populate from socket
      }
    }
    loadRecent();
  }, []);

  // Listen for new real-time violations
  useEffect(() => {
    const socket = getSocket();

    const handleViolation = (data: LiveViolation) => {
      setViolations((prev) => [data, ...prev].slice(0, 20));
    };

    socket.on("new_violation", handleViolation);

    return () => {
      socket.off("new_violation", handleViolation);
    };
  }, []);

  const violationTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
      red_light: "Red Light",
      wrong_lane: "Wrong Lane",
      illegal_turn: "Illegal Turn",
      overspeeding: "Overspeeding",
      unknown: "Unknown",
    };
    return labels[type] || type;
  };

  const violationTypeColor = (type: string) => {
    const colors: Record<string, string> = {
      red_light: "badge-high",
      wrong_lane: "bg-orange-500/10 text-orange-400 border border-orange-500/20",
      illegal_turn: "bg-red-500/10 text-red-400 border border-red-500/20",
      overspeeding: "bg-purple-500/10 text-purple-400 border border-purple-500/20",
      unknown: "bg-steel-700/20 text-steel-400 border border-steel-700/20",
    };
    return colors[type] || "bg-steel-700/20 text-steel-400 border border-steel-700/20";
  };

  const vehicleTypeColor = (type: string) => {
    const colors: Record<string, string> = {
      car: "badge-info",
      bike: "bg-orange-500/10 text-orange-400 border border-orange-500/20",
      bus: "bg-red-500/10 text-red-400 border border-red-500/20",
      truck: "bg-purple-500/10 text-purple-400 border border-purple-500/20",
    };
    return colors[type] || "bg-steel-700/20 text-steel-400 border border-steel-700/20";
  };

  return (
    <div className="glass-card-static overflow-hidden">
      <div className="px-5 py-4 border-b border-steel-700/15 flex items-center justify-between">
        <h3 className="font-semibold text-white">Live Violations</h3>
        <div className="flex items-center gap-2">
          <span className="pulse-dot bg-red-500" />
          <span className="text-xs text-steel-500">Real-time</span>
        </div>
      </div>

      <div className="max-h-96 overflow-y-auto">
        {violations.length === 0 ? (
          <div className="py-12 text-center">
            <div className="w-12 h-12 rounded-2xl bg-steel-700/15 flex items-center justify-center mx-auto mb-3">
              <svg
                className="w-6 h-6 text-steel-600"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            </div>
            <p className="text-steel-400 text-sm">No violations detected yet</p>
            <p className="text-steel-600 text-xs mt-1">Violations will appear here in real-time</p>
          </div>
        ) : (
          <div className="divide-y divide-steel-700/10">
            {violations.map((v, i) => (
              <div
                key={v.id || i}
                className="px-5 py-3 hover:bg-white/[0.02] transition animate-fadeInUp"
              >
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`badge text-[11px] ${violationTypeColor(v.violation_type)}`}
                    >
                      {violationTypeLabel(v.violation_type)}
                    </span>
                    <span
                      className={`badge text-[11px] capitalize ${vehicleTypeColor(v.vehicle_type)}`}
                    >
                      {v.vehicle_type}
                    </span>
                  </div>
                  <span className="text-xs text-steel-600">
                    {new Date(v.timestamp).toLocaleTimeString()}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-xs text-steel-500">
                  {v.number_plate && (
                    <span className="font-mono bg-steel-700/15 border border-steel-700/10 px-2 py-0.5 rounded text-steel-300 font-medium">
                      {v.number_plate}
                    </span>
                  )}
                  {v.speed_kmh && (
                    <span className="text-red-400 font-medium">
                      {v.speed_kmh} km/h
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
