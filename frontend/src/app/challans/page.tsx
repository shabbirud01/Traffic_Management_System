"use client";

import { useEffect, useState } from "react";
import ProtectedLayout from "@/components/ProtectedLayout";
import StatCard from "@/components/StatCard";
import { getChallans, getChallanStats, updateChallanStatus } from "@/lib/api";
import { getSocket } from "@/lib/socket";

interface Challan {
  id: string;
  junction_id: string;
  vehicle_type: string;
  violation_type: string;
  number_plate: string | null;
  fine_amount: number;
  status: string;
  vehicle_image_url: string | null;
  snapshot_url: string | null;
  issued_at: string;
  junctions?: { name: string; location: string };
}

interface ChallanStats {
  total: number;
  pending: number;
  paid: number;
  disputed: number;
  totalFines: number;
  collectedFines: number;
  byType: Record<string, number>;
}

const violationLabel: Record<string, string> = {
  wrong_lane: "Wrong Lane",
  illegal_turn: "Illegal Turn",
  overspeeding: "Overspeeding",
  unknown: "Unknown",
};

const fineAmounts: Record<string, number> = {
  wrong_lane: 1000,
  illegal_turn: 1500,
  overspeeding: 2000,
  unknown: 500,
};

const statusBadge: Record<string, string> = {
  pending: "badge-pending",
  paid: "badge-paid",
  disputed: "badge-disputed",
  cancelled: "bg-steel-700/20 text-steel-400 border border-steel-700/20",
};

export default function ChallansPage() {
  const [challans, setChallans] = useState<Challan[]>([]);
  const [stats, setStats] = useState<ChallanStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>("all");

  useEffect(() => {
    async function fetchData() {
      try {
        const statusFilter = filter === "all" ? undefined : filter;
        const [challansRes, statsRes] = await Promise.all([
          getChallans(100, statusFilter),
          getChallanStats(),
        ]);
        setChallans(challansRes.data);
        setStats(statsRes.data);
      } catch (err) {
        console.error("Failed to fetch challans:", err);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [filter]);

  // Real-time new challans
  useEffect(() => {
    const socket = getSocket();
    const handleChallan = (data: Challan) => {
      setChallans((prev) => [data, ...prev].slice(0, 100));
      setStats((prev) =>
        prev
          ? {
              ...prev,
              total: prev.total + 1,
              pending: prev.pending + 1,
              totalFines: prev.totalFines + parseFloat(String(data.fine_amount)),
            }
          : prev
      );
    };
    socket.on("new_challan", handleChallan);
    return () => {
      socket.off("new_challan", handleChallan);
    };
  }, []);

  const handleStatusUpdate = async (id: string, newStatus: string) => {
    try {
      await updateChallanStatus(id, newStatus);
      setChallans((prev) =>
        prev.map((c) => (c.id === id ? { ...c, status: newStatus } : c))
      );
    } catch (err) {
      console.error("Failed to update challan:", err);
    }
  };

  return (
    <ProtectedLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white">
              Challan Management
            </h1>
            <p className="text-steel-500 mt-1">
              Traffic violation fines — auto-generated from detected violations
            </p>
          </div>
          <select
            value={filter}
            onChange={(e) => {
              setLoading(true);
              setFilter(e.target.value);
            }}
            className="select-glass"
          >
            <option value="all">All Challans</option>
            <option value="pending">Pending</option>
            <option value="paid">Paid</option>
            <option value="disputed">Disputed</option>
          </select>
        </div>

        {/* Stats */}
        {stats && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              title="Total Challans"
              value={stats.total}
              color="blue"
            />
            <StatCard
              title="Pending"
              value={stats.pending}
              color="yellow"
            />
            <StatCard
              title="Total Fines"
              value={`₹${stats.totalFines.toLocaleString()}`}
              color="red"
            />
            <StatCard
              title="Collected"
              value={`₹${stats.collectedFines.toLocaleString()}`}
              color="green"
            />
          </div>
        )}

        {/* Challans table */}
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
                    <th>Fine</th>
                    <th>Status</th>
                    <th>Issued</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {challans.map((c, i) => (
                    <tr key={c.id}>
                      <td className="text-steel-500">{i + 1}</td>
                      <td className="font-medium text-white">
                        {c.junctions?.name || "—"}
                      </td>
                      <td>
                        <span className="badge badge-high text-xs">
                          {violationLabel[c.violation_type] || c.violation_type}
                        </span>
                      </td>
                      <td className="capitalize">{c.vehicle_type}</td>
                      <td>
                        {c.number_plate ? (
                          <span className="font-mono bg-steel-700/15 border border-steel-700/10 px-2 py-1 rounded text-xs font-bold text-steel-300">
                            {c.number_plate}
                          </span>
                        ) : (
                          <span className="text-steel-600 text-xs">Unknown</span>
                        )}
                      </td>
                      <td className="font-semibold text-white">
                        ₹{parseFloat(String(c.fine_amount)).toLocaleString()}
                      </td>
                      <td>
                        <span className={`badge capitalize text-xs ${statusBadge[c.status] || statusBadge.cancelled}`}>
                          {c.status}
                        </span>
                      </td>
                      <td className="text-steel-500 text-xs">
                        {new Date(c.issued_at).toLocaleString()}
                      </td>
                      <td>
                        {c.status === "pending" && (
                          <div className="flex gap-1.5">
                            <button
                              onClick={() => handleStatusUpdate(c.id, "paid")}
                              className="px-2.5 py-1 text-xs bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-lg hover:bg-emerald-500/20 transition font-medium"
                            >
                              Paid
                            </button>
                            <button
                              onClick={() => handleStatusUpdate(c.id, "disputed")}
                              className="px-2.5 py-1 text-xs bg-orange-500/10 text-orange-400 border border-orange-500/20 rounded-lg hover:bg-orange-500/20 transition font-medium"
                            >
                              Dispute
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                  {challans.length === 0 && (
                    <tr>
                      <td colSpan={9} className="py-8 text-center text-steel-500">
                        No challans issued yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </ProtectedLayout>
  );
}
