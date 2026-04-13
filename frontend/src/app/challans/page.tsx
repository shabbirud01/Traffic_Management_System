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

const statusColors: Record<string, string> = {
  pending: "text-yellow-700 bg-yellow-100",
  paid: "text-green-700 bg-green-100",
  disputed: "text-orange-700 bg-orange-100",
  cancelled: "text-gray-700 bg-gray-100",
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
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              Challan Management
            </h1>
            <p className="text-gray-500 mt-1">
              Traffic violation fines — auto-generated from detected violations
            </p>
          </div>
          <select
            value={filter}
            onChange={(e) => {
              setLoading(true);
              setFilter(e.target.value);
            }}
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-700 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
          >
            <option value="all">All Challans</option>
            <option value="pending">Pending</option>
            <option value="paid">Paid</option>
            <option value="disputed">Disputed</option>
          </select>
        </div>

        {/* Stats */}
        {stats && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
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
              value={`Rs ${stats.totalFines.toLocaleString()}`}
              color="red"
            />
            <StatCard
              title="Collected"
              value={`Rs ${stats.collectedFines.toLocaleString()}`}
              color="green"
            />
          </div>
        )}

        {/* Challans table */}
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
                    <th className="pb-3 pr-4">Fine</th>
                    <th className="pb-3 pr-4">Status</th>
                    <th className="pb-3 pr-4">Issued</th>
                    <th className="pb-3">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {challans.map((c, i) => (
                    <tr
                      key={c.id}
                      className="border-b last:border-0 hover:bg-gray-50"
                    >
                      <td className="py-3 pr-4 text-gray-500">{i + 1}</td>
                      <td className="py-3 pr-4 font-medium text-gray-900">
                        {c.junctions?.name || "—"}
                      </td>
                      <td className="py-3 pr-4">
                        <span className="px-2 py-1 rounded text-xs font-medium text-red-700 bg-red-100">
                          {violationLabel[c.violation_type] || c.violation_type}
                        </span>
                      </td>
                      <td className="py-3 pr-4 capitalize text-gray-700">
                        {c.vehicle_type}
                      </td>
                      <td className="py-3 pr-4">
                        {c.number_plate ? (
                          <span className="font-mono bg-gray-100 px-2 py-1 rounded text-xs font-bold text-gray-900">
                            {c.number_plate}
                          </span>
                        ) : (
                          <span className="text-gray-400 text-xs">Unknown</span>
                        )}
                      </td>
                      <td className="py-3 pr-4 font-semibold text-gray-900">
                        Rs {parseFloat(String(c.fine_amount)).toLocaleString()}
                      </td>
                      <td className="py-3 pr-4">
                        <span
                          className={`px-2 py-1 rounded text-xs font-medium capitalize ${
                            statusColors[c.status] || "text-gray-700 bg-gray-100"
                          }`}
                        >
                          {c.status}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-gray-600 text-xs">
                        {new Date(c.issued_at).toLocaleString()}
                      </td>
                      <td className="py-3">
                        {c.status === "pending" && (
                          <div className="flex gap-1">
                            <button
                              onClick={() => handleStatusUpdate(c.id, "paid")}
                              className="px-2 py-1 text-xs bg-green-100 text-green-700 rounded hover:bg-green-200 transition"
                            >
                              Paid
                            </button>
                            <button
                              onClick={() => handleStatusUpdate(c.id, "disputed")}
                              className="px-2 py-1 text-xs bg-orange-100 text-orange-700 rounded hover:bg-orange-200 transition"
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
                      <td
                        colSpan={9}
                        className="py-8 text-center text-gray-400"
                      >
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
