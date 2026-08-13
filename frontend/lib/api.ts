export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
export const WS_BASE_URL = process.env.NEXT_PUBLIC_WS_URL || "ws://localhost:8000";

// Helper for standard JSON headers and authorization
const getHeaders = () => {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (typeof window !== "undefined") {
    const token = localStorage.getItem("fraudhive_token");
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }
  }
  return headers;
};

export async function apiRequest<T = any>(
  path: string,
  method: "GET" | "POST" | "PUT" | "DELETE" = "GET",
  body?: any
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: getHeaders(),
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error(
      `Cannot reach the FraudHive API at ${API_BASE_URL}. Start the backend: python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000`
    );
  }

  if (!response.ok) {
    let errorDetail = "API Request failed";
    try {
      const err = await response.json();
      errorDetail = err.detail || errorDetail;
    } catch (_) {}
    throw new Error(errorDetail);
  }

  return response.json();
}

// Authentication
export async function loginUser(email: string, password: string) {
  const res = await apiRequest("/api/auth/login", "POST", { email, password });
  if (res.access_token) {
    localStorage.setItem("fraudhive_token", res.access_token);
    localStorage.setItem("fraudhive_user", JSON.stringify({ email: res.user_email, name: res.user_name }));
  }
  return res;
}

export function logoutUser() {
  localStorage.removeItem("fraudhive_token");
  localStorage.removeItem("fraudhive_user");
}

export function getLoggedInUser() {
  if (typeof window === "undefined") return null;
  const user = localStorage.getItem("fraudhive_user");
  return user ? JSON.parse(user) : null;
}

// Dashboard & Simulation
export async function fetchDashboardMetrics() {
  return apiRequest("/api/dashboard");
}

export async function pauseLiveFeed() {
  return apiRequest("/api/simulation/pause", "POST");
}

export async function resumeLiveFeed() {
  return apiRequest("/api/simulation/resume", "POST");
}

// Transactions
export async function fetchTransactions(limit = 50) {
  return apiRequest(`/api/transactions?limit=${limit}`);
}

export async function fetchTransaction(id: string) {
  return apiRequest(`/api/transactions/${id}`);
}

// Investigations
export async function fetchInvestigations() {
  return apiRequest("/api/investigations");
}

export async function fetchInvestigation(id: string) {
  return apiRequest(`/api/investigations/${id}`);
}

export async function createInvestigation(ringId: string) {
  return apiRequest(`/api/investigations?fraud_ring_id=${ringId}`, "POST");
}

export async function startInvestigationAutopilot(id: string) {
  return apiRequest(`/api/investigations/${id}/run`, "POST");
}

// Countermeasures & Approval
export async function processCountermeasures(
  investigationId: string,
  approvedIds: string[],
  rejectedIds: string[]
) {
  return apiRequest(`/api/countermeasures/${investigationId}/approve`, "POST", {
    approved_action_ids: approvedIds,
    rejected_action_ids: rejectedIds,
  });
}

// Fraud Rings & Graph Traversal
export async function fetchFraudRings() {
  return apiRequest("/api/fraud-rings");
}

export async function fetchFraudRing(id: string) {
  return apiRequest(`/api/fraud-rings/${id}`);
}

export async function fetchExpandedRingGraph(id: string) {
  return apiRequest(`/api/fraud-rings/${id}/expand`);
}

// PDF Download Helper
export function getPdfReportUrl(investigationId: string): string {
  return `${API_BASE_URL}/api/reports/${investigationId}/pdf`;
}

export async function fetchFraudRingExplain(id: string) {
  return apiRequest(`/api/fraud-rings/${id}/explain`);
}

export async function rejectAllCountermeasures(investigationId: string) {
  return apiRequest(`/api/countermeasures/${investigationId}/reject`, "POST");
}

export async function fetchInvestigationTimeline(id: string) {
  return apiRequest(`/api/investigations/${id}/timeline`);
}
