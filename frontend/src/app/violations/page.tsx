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
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-steel-700/15">
          <div>
            <h3 className="text-lg font-semibold text-white">
              Violation Evidence
            </h3>
            <p className="text-sm text-steel-500 mt-0.5">
              {new Date(violation.timestamp).toLocaleString()}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-steel-700/15 rounded-lg transition text-steel-500 hover:text-white"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Violation details */}
        <div className="px-6 py-4 bg-navy-800/50 border-b border-steel-700/15">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <p className="text-xs text-steel-600 mb-1">Violation Type</p>
              <span className={`badge ${violationTypeColor(violation.violation_type)}`}>
                {violationTypeLabel(violation.violation_type)}
              </span>
            </div>
            <div>
              <p className="text-xs text-steel-600 mb-1">Vehicle Type</p>
              <span className={`badge capitalize ${vehicleTypeColor(violation.vehicle_type)}`}>
                {violation.vehicle_type}
              </span>
            </div>
            <div>
              <p className="text-xs text-steel-600 mb-1">Number Plate</p>
              {violation.number_plate ? (
                <span className="font-mono bg-steel-700/15 border border-steel-700/10 px-2 py-1 rounded text-sm font-bold text-white">
                  {violation.number_plate}
                </span>
              ) : (
                <span className="text-steel-500 text-sm">Not detected</span>
              )}
            </div>
            <div>
              <p className="text-xs text-steel-600 mb-1">Speed</p>
              {violation.speed_kmh ? (
                <span className="text-red-400 font-bold text-sm">
                  {violation.speed_kmh} km/h
                </span>
              ) : (
                <span className="text-steel-500 text-sm">N/A</span>
              )}
            </div>
          </div>
        </div>

        {/* Evidence images */}
        <div className="p-6 space-y-6">
          {violation.vehicle_image_url && (
            <div>
              <h4 className="text-sm font-semibold text-steel-300 mb-2">
                Vehicle Image
              </h4>
              <div className="bg-navy-950 rounded-xl overflow-hidden border border-steel-700/10">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={violation.vehicle_image_url}
                  alt="Violating vehicle"
                  className="w-full max-h-64 object-contain"
                  onError={(e) => {
                    (e.target as HTMLImageElement).style.display = "none";
                    (e.target as HTMLImageElement).nextElementSibling?.classList.remove("hidden");
                  }}
                />
                <p className="hidden text-steel-500 text-sm text-center py-8">
                  Image unavailable
                </p>
              </div>
            </div>
          )}

          {violation.image_url && (
            <div>
              <h4 className="text-sm font-semibold text-steel-300 mb-2">
                Full Scene Snapshot
              </h4>
              <div className="bg-navy-950 rounded-xl overflow-hidden border border-steel-700/10">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={violation.image_url}
                  alt="Scene snapshot at time of violation"
                  className="w-full max-h-96 object-contain"
                  onError={(e) => {
                    (e.target as HTMLImageElement).style.display = "none";
                    (e.target as HTMLImageElement).nextElementSibling?.classList.remove("hidden");
                  }}
                />
                <p className="hidden text-steel-500 text-sm text-center py-8">
                  Image unavailable
                </p>
              </div>
            </div>
          )}

          {!violation.vehicle_image_url && !violation.image_url && (
            <div className="text-center py-8">
              <div className="w-14 h-14 rounded-2xl bg-steel-700/15 flex items-center justify-center mx-auto mb-3">
                <svg className="w-7 h-7 text-steel-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </div>
              <p className="text-steel-400">No evidence images available for this violation</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const vehicleTypeColor = (type: string) => {
  const colors: Record<string, string> = {
    car: "badge-info",
    bike: "bg-orange-500/10 text-orange-400 border border-orange-500/20",
    bus: "bg-red-500/10 text-red-400 border border-red-500/20",
    truck: "bg-purple-500/10 text-purple-400 border border-purple-500/20",
  };
  return colors[type] || "bg-steel-700/20 text-steel-400 border border-steel-700/20";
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
    red_light: "badge-high",
    wrong_lane: "bg-orange-500/10 text-orange-400 border border-orange-500/20",
    illegal_turn: "bg-red-500/10 text-red-400 border border-red-500/20",
    overspeeding: "bg-purple-500/10 text-purple-400 border border-purple-500/20",
    unknown: "bg-steel-700/20 text-steel-400 border border-steel-700/20",
  };
  return colors[type] || "bg-steel-700/20 text-steel-400 border border-steel-700/20";
};

export default function ViolationsPage() {
  const [violations, setViolations] = useState<Violation[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>("all");
  const [selectedViolation, setSelectedViolation] = useState<Violation | null>(null);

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
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white">
              Violation Records
            </h1>
            <p className="text-steel-500 mt-1">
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
            className="select-glass"
          >
            <option value="all">All Violations</option>
            <option value="red_light">Red Light</option>
            <option value="wrong_lane">Wrong Lane</option>
            <option value="illegal_turn">Illegal Turn</option>
            <option value="overspeeding">Overspeeding</option>
          </select>
        </div>

        <div className="glass-card-static p-6">
          {loading ? (
            <div className="flex justify-center py-20">
              <div className="spinner" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="table-glass">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Junction</th>
                    <th>Violation</th>
                    <th>Vehicle</th>
                    <th>Number Plate</th>
                    <th>Speed</th>
                    <th>Timestamp</th>
                    <th>Evidence</th>
                  </tr>
                </thead>
                <tbody>
                  {violations.map((v, i) => (
                    <tr
                      key={v.id}
                      className="cursor-pointer"
                      onClick={() => setSelectedViolation(v)}
                    >
                      <td className="text-steel-500">{i + 1}</td>
                      <td className="font-medium text-white">
                        {v.junctions?.name || "—"}
                      </td>
                      <td>
                        <span className={`badge ${violationTypeColor(v.violation_type)}`}>
                          {violationTypeLabel(v.violation_type)}
                        </span>
                      </td>
                      <td>
                        <span className={`badge capitalize ${vehicleTypeColor(v.vehicle_type)}`}>
                          {v.vehicle_type}
                        </span>
                      </td>
                      <td>
                        {v.number_plate ? (
                          <span className="font-mono bg-steel-700/15 border border-steel-700/10 px-2 py-1 rounded text-xs font-semibold text-steel-300">
                            {v.number_plate}
                          </span>
                        ) : (
                          <span className="text-steel-600 text-xs">
                            Not detected
                          </span>
                        )}
                      </td>
                      <td>
                        {v.speed_kmh ? (
                          <span className="text-red-400 font-medium text-xs">
                            {v.speed_kmh} km/h
                          </span>
                        ) : (
                          <span className="text-steel-600 text-xs">—</span>
                        )}
                      </td>
                      <td className="text-steel-500 text-xs">
                        {new Date(v.timestamp).toLocaleString()}
                      </td>
                      <td>
                        <div className="flex items-center gap-2">
                          {v.vehicle_image_url ? (
                            <div className="w-12 h-9 rounded-lg overflow-hidden bg-navy-800 flex-shrink-0 border border-steel-700/10">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={v.vehicle_image_url}
                                alt="Vehicle"
                                className="w-full h-full object-cover"
                                onError={(e) => {
                                  (e.target as HTMLImageElement).style.display = "none";
                                }}
                              />
                            </div>
                          ) : null}
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedViolation(v);
                            }}
                            className="text-steel-300 hover:text-white text-xs font-medium hover:underline transition-colors"
                          >
                            View
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {violations.length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-steel-500">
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
