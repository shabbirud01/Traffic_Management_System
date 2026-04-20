"use client";

import { useEffect, useState } from "react";
import ProtectedLayout from "@/components/ProtectedLayout";
import StatCard from "@/components/StatCard";
import {
  getAnalyticsSummary,
  getTrafficTrends,
  getVehicleDistribution,
} from "@/lib/api";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
} from "recharts";

interface TrendData {
  timestamp: string;
  cars: number;
  bikes: number;
  buses: number;
  trucks: number;
  total: number;
  density: string;
}

// Color palette matching the user's theme
const COLORS = ["#7BBDE8", "#fb923c", "#f87171", "#a78bfa"];
const DENSITY_COLORS = ["#34d399", "#fbbf24", "#f87171"];

const chartTooltipStyle = {
  backgroundColor: "rgba(0, 29, 57, 0.95)",
  border: "1px solid rgba(110, 162, 179, 0.2)",
  borderRadius: "12px",
  color: "#BDD8E9",
  fontSize: "13px",
  boxShadow: "0 8px 32px rgba(0,0,0,0.4)",
};

export default function AnalyticsPage() {
  const [summary, setSummary] = useState<any>(null);
  const [trends, setTrends] = useState<TrendData[]>([]);
  const [distribution, setDistribution] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchData() {
      try {
        const [summaryRes, trendsRes, distRes] = await Promise.all([
          getAnalyticsSummary(),
          getTrafficTrends(),
          getVehicleDistribution(),
        ]);
        setSummary(summaryRes.data);
        setTrends(
          trendsRes.data.map((t: TrendData) => ({
            ...t,
            time: new Date(t.timestamp).toLocaleTimeString(),
          }))
        );
        setDistribution(distRes.data);
      } catch (err) {
        console.error("Failed to fetch analytics:", err);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  const pieData = distribution
    ? [
        { name: "Cars", value: distribution.cars },
        { name: "Bikes", value: distribution.bikes },
        { name: "Buses", value: distribution.buses },
        { name: "Trucks", value: distribution.trucks },
      ]
    : [];

  const densityPieData = summary
    ? [
        { name: "Low", value: summary.densityDistribution.Low },
        { name: "Medium", value: summary.densityDistribution.Medium },
        { name: "High", value: summary.densityDistribution.High },
      ]
    : [];

  return (
    <ProtectedLayout>
      <div className="space-y-8">
        <div>
          <h1 className="text-2xl font-bold text-white">Analytics</h1>
          <p className="text-steel-500 mt-1">Traffic trends and vehicle distribution</p>
        </div>

        {loading ? (
          <div className="flex justify-center py-20">
            <div className="spinner" />
          </div>
        ) : (
          <>
            {/* Summary */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard title="Total Logs" value={summary?.totalLogs || 0} color="blue" />
              <StatCard title="Total Violations" value={summary?.totalViolations || 0} color="red" />
              <StatCard
                title="Vehicles Tracked"
                value={
                  distribution
                    ? distribution.cars + distribution.bikes + distribution.buses + distribution.trucks
                    : 0
                }
                color="green"
              />
              <StatCard title="Junctions" value={summary?.totalJunctions || 0} color="purple" />
            </div>

            {/* Traffic Trends Chart */}
            <div className="glass-card-static p-6">
              <h2 className="text-lg font-semibold text-white mb-6">Traffic Trends</h2>
              {trends.length > 0 ? (
                <ResponsiveContainer width="100%" height={350}>
                  <LineChart data={trends}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(110, 162, 179, 0.08)" />
                    <XAxis
                      dataKey="time"
                      fontSize={12}
                      stroke="#49769F"
                      tick={{ fill: "#49769F" }}
                      axisLine={{ stroke: "rgba(110, 162, 179, 0.1)" }}
                    />
                    <YAxis
                      fontSize={12}
                      stroke="#49769F"
                      tick={{ fill: "#49769F" }}
                      axisLine={{ stroke: "rgba(110, 162, 179, 0.1)" }}
                    />
                    <Tooltip contentStyle={chartTooltipStyle} />
                    <Legend
                      wrapperStyle={{ color: "#BDD8E9", fontSize: "13px" }}
                    />
                    <Line
                      type="monotone"
                      dataKey="cars"
                      stroke="#7BBDE8"
                      strokeWidth={2}
                      dot={{ fill: "#7BBDE8", r: 3 }}
                      activeDot={{ r: 5, fill: "#7BBDE8" }}
                    />
                    <Line
                      type="monotone"
                      dataKey="bikes"
                      stroke="#fb923c"
                      strokeWidth={2}
                      dot={{ fill: "#fb923c", r: 3 }}
                      activeDot={{ r: 5, fill: "#fb923c" }}
                    />
                    <Line
                      type="monotone"
                      dataKey="buses"
                      stroke="#f87171"
                      strokeWidth={2}
                      dot={{ fill: "#f87171", r: 3 }}
                      activeDot={{ r: 5, fill: "#f87171" }}
                    />
                    <Line
                      type="monotone"
                      dataKey="trucks"
                      stroke="#a78bfa"
                      strokeWidth={2}
                      dot={{ fill: "#a78bfa", r: 3 }}
                      activeDot={{ r: 5, fill: "#a78bfa" }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="text-center py-16">
                  <div className="w-14 h-14 rounded-2xl bg-steel-700/15 flex items-center justify-center mx-auto mb-3">
                    <svg className="w-7 h-7 text-steel-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                    </svg>
                  </div>
                  <p className="text-steel-400">No trend data available yet.</p>
                </div>
              )}
            </div>

            {/* Charts Row */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Vehicle Distribution */}
              <div className="glass-card-static p-6">
                <h2 className="text-lg font-semibold text-white mb-6">Vehicle Distribution</h2>
                {pieData.some((d) => d.value > 0) ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie
                        data={pieData}
                        cx="50%"
                        cy="50%"
                        outerRadius={100}
                        innerRadius={55}
                        dataKey="value"
                        label={({ name, percent }) =>
                          `${name} ${(percent * 100).toFixed(0)}%`
                        }
                        stroke="rgba(0, 29, 57, 0.5)"
                        strokeWidth={2}
                      >
                        {pieData.map((_, i) => (
                          <Cell key={i} fill={COLORS[i % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={chartTooltipStyle} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="text-center py-16">
                    <p className="text-steel-400">No data available.</p>
                  </div>
                )}
              </div>

              {/* Density Distribution */}
              <div className="glass-card-static p-6">
                <h2 className="text-lg font-semibold text-white mb-6">Density Distribution</h2>
                {densityPieData.some((d) => d.value > 0) ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={densityPieData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(110, 162, 179, 0.08)" />
                      <XAxis
                        dataKey="name"
                        stroke="#49769F"
                        tick={{ fill: "#49769F" }}
                        axisLine={{ stroke: "rgba(110, 162, 179, 0.1)" }}
                      />
                      <YAxis
                        stroke="#49769F"
                        tick={{ fill: "#49769F" }}
                        axisLine={{ stroke: "rgba(110, 162, 179, 0.1)" }}
                      />
                      <Tooltip contentStyle={chartTooltipStyle} />
                      <Bar dataKey="value" radius={[8, 8, 0, 0]}>
                        {densityPieData.map((_, i) => (
                          <Cell key={i} fill={DENSITY_COLORS[i]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="text-center py-16">
                    <p className="text-steel-400">No data available.</p>
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </ProtectedLayout>
  );
}
