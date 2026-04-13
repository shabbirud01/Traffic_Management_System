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
      red_light: "text-red-800 bg-red-200",
      wrong_lane: "text-orange-700 bg-orange-100",
      illegal_turn: "text-red-700 bg-red-100",
      overspeeding: "text-purple-700 bg-purple-100",
      unknown: "text-gray-700 bg-gray-100",
    };
    return colors[type] || "text-gray-700 bg-gray-100";
  };

  const vehicleTypeColor = (type: string) => {
    const colors: Record<string, string> = {
      car: "text-blue-700 bg-blue-100",
      bike: "text-orange-700 bg-orange-100",
      bus: "text-red-700 bg-red-100",
      truck: "text-purple-700 bg-purple-100",
    };
    return colors[type] || "text-gray-700 bg-gray-100";
  };

  return (
    <div className="bg-white rounded-xl shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b flex items-center justify-between">
        <h3 className="font-semibold text-gray-900">Live Violations</h3>
        <div className="flex items-center gap-2">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
          </span>
          <span className="text-xs text-gray-500">Real-time</span>
        </div>
      </div>

      <div className="max-h-96 overflow-y-auto">
        {violations.length === 0 ? (
          <div className="py-12 text-center">
            <svg
              className="w-10 h-10 text-gray-300 mx-auto mb-2"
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
            <p className="text-gray-400 text-sm">No violations detected yet</p>
            <p className="text-gray-300 text-xs mt-1">Violations will appear here in real-time</p>
          </div>
        ) : (
          <div className="divide-y">
            {violations.map((v, i) => (
              <div
                key={v.id || i}
                className="px-5 py-3 hover:bg-gray-50 transition animate-in"
              >
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded text-xs font-medium ${violationTypeColor(
                        v.violation_type
                      )}`}
                    >
                      {violationTypeLabel(v.violation_type)}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-xs font-medium capitalize ${vehicleTypeColor(
                        v.vehicle_type
                      )}`}
                    >
                      {v.vehicle_type}
                    </span>
                  </div>
                  <span className="text-xs text-gray-400">
                    {new Date(v.timestamp).toLocaleTimeString()}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-xs text-gray-500">
                  {v.number_plate && (
                    <span className="font-mono bg-gray-100 px-2 py-0.5 rounded font-medium text-gray-700">
                      {v.number_plate}
                    </span>
                  )}
                  {v.speed_kmh && (
                    <span className="text-red-600 font-medium">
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
