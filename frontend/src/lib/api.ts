import axios from "axios";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

const api = axios.create({
  baseURL: API_BASE,
});

// Attach JWT token to requests
api.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    const token = localStorage.getItem("token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

// Auth
export const login = (email: string, password: string) =>
  api.post("/auth/login", { email, password });

export const register = (email: string, password: string) =>
  api.post("/auth/register", { email, password });

// Junctions
export const getJunctions = () => api.get("/junctions");

// Traffic
export const getTrafficLogs = (limit = 50) =>
  api.get(`/traffic?limit=${limit}`);

export const getTrafficByJunction = (junctionId: string, limit = 50) =>
  api.get(`/traffic/${junctionId}?limit=${limit}`);

// Violations
export const getViolations = (limit = 50, violationType?: string) => {
  let url = `/violations?limit=${limit}`;
  if (violationType) url += `&violation_type=${violationType}`;
  return api.get(url);
};

// Challans
export const getChallans = (limit = 50, status?: string) => {
  let url = `/challans?limit=${limit}`;
  if (status) url += `&status=${status}`;
  return api.get(url);
};

export const updateChallanStatus = (id: string, status: string) =>
  api.patch(`/challans/${id}/status`, { status });

export const getChallanStats = () => api.get("/challans/stats");

// Analytics
export const getAnalyticsSummary = () => api.get("/analytics/summary");
export const getTrafficTrends = () => api.get("/analytics/trends");
export const getVehicleDistribution = () =>
  api.get("/analytics/vehicle-distribution");
export const getJunctionStats = () => api.get("/analytics/junctions");

// Dual stream URLs (ML service MJPEG endpoints)
const ML_STREAM_BASE =
  process.env.NEXT_PUBLIC_ML_STREAM_URL || "http://localhost:5002";

export const DENSITY_STREAM_URL = `${ML_STREAM_BASE}/stream/density`;
export const VIOLATION_STREAM_URL = `${ML_STREAM_BASE}/stream/violation`;

// Legacy single stream (fallback)
export const ML_STREAM_URL = `${ML_STREAM_BASE}/stream`;

// Backend base URL for Socket.IO
export const SOCKET_URL =
  process.env.NEXT_PUBLIC_SOCKET_URL || "http://localhost:5000";

export default api;
