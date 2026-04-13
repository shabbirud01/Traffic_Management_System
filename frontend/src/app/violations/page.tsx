"use client";

import { useEffect, useState } from "react";
import ProtectedLayout from "@/components/ProtectedLayout";
import { getViolations } from "@/lib/api";
import { getSocket } from "@/lib/socket";

interface Violation {
  id: string;
  junction_id: string;
  vehicle_type: string;
  violation_type: string;
  number_plate: string | null;
  speed_kmh: number | null;
  timestamp: string;
  image_url: string | null;
  vehicle_image_url: string | null;
  junctions?: { name: string; location: string };
}

function EvidenceModal({
  violation,
  onClose,
}: {
  violation: Violation;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full mx-4 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b">
          <div>
            <h3 className="text-lg font-semibold text-gray-900">
              Violation Evidence
            </h3>
            <p className="text-sm text-gray-500 mt-0.5">
              {new Date(violation.timestamp).toLocaleString()}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition"
          >
            <svg
              className="w-5 h-5 text-gray-500"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        {/* Violation details */}
        <div className="px-6 py-4 bg-gray-50 border-b">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <p className="text-xs text-gray-500 mb-1">Violation Type</p>
              <span
                className={`px-2 py-1 rounded text-xs font-medium ${violationTypeColor(
                  violation.violation_type
                )}`}
              >
                {violationTypeLabel(violation.violation_type)}
              </span>
            </div>
            <div>
              <p className="text-xs text-gray-500 mb-1">Vehicle Type</p>
              <span
                className={`px-2 py-1 rounded text-xs font-medium capitalize ${vehicleTypeColor(
                  violation.vehicle_type
                )}`}
              >
                {violation.vehicle_type}
              </span>
            </div>
            <div>
              <p className="text-xs text-gray-500 mb-1">Number Plate</p>
              {violation.number_plate ? (
                <span className="font-mono bg-white border px-2 py-1 rounded text-sm font-bold text-gray-900">
                  {violation.number_plate}
                </span>
              ) : (
                <span className="text-gray-400 text-sm">Not detected</span>
              )}
            </div>
            <div>
              <p className="text-xs text-gray-500 mb-1">Speed</p>
              {violation.speed_kmh ? (
                <span className="text-red-600 font-bold text-sm">
                  {violation.speed_kmh} km/h
                </span>
              ) : (
                <span className="text-gray-400 text-sm">N/A</span>
              )}
            </div>
          </div>
        </div>

        {/* Evidence images */}
        <div className="p-6 space-y-6">
          {violation.vehicle_image_url && (
            <div>
              <h4 className="text-sm font-semibold text-gray-700 mb-2">
                Vehicle Image
              </h4>
              <div className="bg-gray-900 rounded-lg overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={violation.vehicle_image_url}
                  alt="Violating vehicle"
                  className="w-full max-h-64 object-contain"
                  onError={(e) => {
                    (e.target as HTMLImageElement).style.display = "none";
                    (
                      e.target as HTMLImageElement
                    ).nextElementSibling?.classList.remove("hidden");
                  }}
                />
                <p className="hidden text-gray-500 text-sm text-center py-8">
                  Image unavailable
                </p>
              </div>
            </div>
          )}

          {violation.image_url && (
            <div>
              <h4 className="text-sm font-semibold text-gray-700 mb-2">
                Full Scene Snapshot
              </h4>
              <div className="bg-gray-900 rounded-lg overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={violation.image_url}
                  alt="Scene snapshot at time of violation"
                  className="w-full max-h-96 object-contain"
                  onError={(e) => {
                    (e.target as HTMLImageElement).style.display = "none";
                    (
                      e.target as HTMLImageElement
                    ).nextElementSibling?.classList.remove("hidden");
                  }}
                />
                <p className="hidden text-gray-500 text-sm text-center py-8">
                  Image unavailable
                </p>
              </div>
            </div>
          )}

          {!violation.vehicle_image_url && !violation.image_url && (
            <div className="text-center py-8 text-gray-400">
              <svg
                className="w-12 h-12 mx-auto mb-3 text-gray-300"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                />
              </svg>
              <p>No evidence images available for this violation</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const vehicleTypeColor = (type: string) => {
  const colors: Record<string, string> = {
    car: "text-blue-700 bg-blue-100",
    bike: "text-orange-700 bg-orange-100",
    bus: "text-red-700 bg-red-100",
    truck: "text-purple-700 bg-purple-100",
  };
  return colors[type] || "text-gray-700 bg-gray-100";
};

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

export default function ViolationsPage() {
  const [violations, setViolations] = useState<Violation[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>("all");
  const [selectedViolation, setSelectedViolation] = useState<Violation | null>(
    null
  );

  useEffect(() => {
    async function fetchData() {
      try {
        const violationType = filter === "all" ? undefined : filter;
        const res = await getViolations(100, violationType);
        setViolations(res.data);
      } catch (err) {
        console.error("Failed to fetch violations:", err);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [filter]);

  // Real-time: prepend new violations as they come in
  useEffect(() => {
    const socket = getSocket();

    const handleViolation = (data: Violation) => {
      if (filter === "all" || data.violation_type === filter) {
        setViolations((prev) => [data, ...prev].slice(0, 100));
      }
    };

    socket.on("new_violation", handleViolation);
    return () => {
      socket.off("new_violation", handleViolation);
    };
  }, [filter]);

  return (
    <ProtectedLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              Violation Records
            </h1>
            <p className="text-gray-500 mt-1">
              Traffic violations detected with vehicle & number plate evidence
            </p>
          </div>

          {/* Filter by violation type */}
          <select
            value={filter}
            onChange={(e) => {
              setLoading(true);
              setFilter(e.target.value);
            }}
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-700 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
          >
            <option value="all">All Violations</option>
            <option value="red_light">Red Light</option>
            <option value="wrong_lane">Wrong Lane</option>
            <option value="illegal_turn">Illegal Turn</option>
            <option value="overspeeding">Overspeeding</option>
          </select>
        </div>

        <div className="bg-white rounded-xl shadow-sm p-6">
          {loading ? (
            <div className="flex justify-center py-20">
              <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-gray-500">
                    <th className="pb-3 pr-4">#</th>
                    <th className="pb-3 pr-4">Junction</th>
                    <th className="pb-3 pr-4">Violation</th>
                    <th className="pb-3 pr-4">Vehicle</th>
                    <th className="pb-3 pr-4">Number Plate</th>
                    <th className="pb-3 pr-4">Speed</th>
                    <th className="pb-3 pr-4">Timestamp</th>
                    <th className="pb-3">Evidence</th>
                  </tr>
                </thead>
                <tbody>
                  {violations.map((v, i) => (
                    <tr
                      key={v.id}
                      className="border-b last:border-0 hover:bg-gray-50 cursor-pointer"
                      onClick={() => setSelectedViolation(v)}
                    >
                      <td className="py-3 pr-4 text-gray-500">{i + 1}</td>
                      <td className="py-3 pr-4 font-medium text-gray-900">
                        {v.junctions?.name || "—"}
                      </td>
                      <td className="py-3 pr-4">
                        <span
                          className={`px-2 py-1 rounded text-xs font-medium ${violationTypeColor(
                            v.violation_type
                          )}`}
                        >
                          {violationTypeLabel(v.violation_type)}
                        </span>
                      </td>
                      <td className="py-3 pr-4">
                        <span
                          className={`px-2 py-1 rounded text-xs font-medium capitalize ${vehicleTypeColor(
                            v.vehicle_type
                          )}`}
                        >
                          {v.vehicle_type}
                        </span>
                      </td>
                      <td className="py-3 pr-4">
                        {v.number_plate ? (
                          <span className="font-mono bg-gray-100 px-2 py-1 rounded text-xs font-semibold text-gray-800">
                            {v.number_plate}
                          </span>
                        ) : (
                          <span className="text-gray-400 text-xs">
                            Not detected
                          </span>
                        )}
                      </td>
                      <td className="py-3 pr-4">
                        {v.speed_kmh ? (
                          <span className="text-red-600 font-medium text-xs">
                            {v.speed_kmh} km/h
                          </span>
                        ) : (
                          <span className="text-gray-400 text-xs">—</span>
                        )}
                      </td>
                      <td className="py-3 pr-4 text-gray-600">
                        {new Date(v.timestamp).toLocaleString()}
                      </td>
                      <td className="py-3">
                        <div className="flex items-center gap-2">
                          {v.vehicle_image_url ? (
                            <div className="w-12 h-9 rounded overflow-hidden bg-gray-100 flex-shrink-0">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={v.vehicle_image_url}
                                alt="Vehicle"
                                className="w-full h-full object-cover"
                                onError={(e) => {
                                  (e.target as HTMLImageElement).style.display =
                                    "none";
                                }}
                              />
                            </div>
                          ) : null}
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedViolation(v);
                            }}
                            className="text-blue-600 hover:text-blue-800 text-xs font-medium hover:underline"
                          >
                            View
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {violations.length === 0 && (
                    <tr>
                      <td
                        colSpan={8}
                        className="py-8 text-center text-gray-400"
                      >
                        No violations recorded yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Evidence Modal */}
      {selectedViolation && (
        <EvidenceModal
          violation={selectedViolation}
          onClose={() => setSelectedViolation(null)}
        />
      )}
    </ProtectedLayout>
  );
}
