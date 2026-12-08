const API_BASE_URL = (import.meta.env.VITE_API_URL || "http://localhost:2005").replace(/\/$/, "");

export class ApiError extends Error {
  constructor(message, status, code = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

async function request(path, { method = "GET", body, token, headers: extraHeaders } = {}) {
  const headers = { Accept: "application/json", ...extraHeaders };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError("Could not reach the Squawk API. Check that the backend is running.", 0);
  }

  const contentType = response.headers.get("content-type") || "";
  const data = contentType.includes("application/json") ? await response.json() : null;

  if (!response.ok) {
    throw new ApiError(
      data?.error || data?.message || "The request could not be completed.",
      response.status,
      data?.code || null
    );
  }

  return data;
}

export const signupUser = (credentials) =>
  request("/api/v1/auth/signup", { method: "POST", body: credentials });

export const loginUser = (credentials) =>
  request("/api/v1/auth/login", { method: "POST", body: credentials });

export const getCurrentUser = (token) => request("/api/v1/auth/me", { token });
export const getProjects = (token) => request("/api/v1/projects", { token });
export const createProject = (token, body) => request("/api/v1/projects", { method: "POST", body, token });
export const rotateProjectKey = (token, projectId) =>
  request(`/api/v1/projects/${projectId}/rotate-key`, { method: "POST", token });
export const createBrowserKey = (token, projectId) =>
  request(`/api/v1/projects/${projectId}/browser-key`, { method: "POST", token });
export const rotateBrowserKey = (token, projectId) =>
  request(`/api/v1/projects/${projectId}/rotate-browser-key`, { method: "POST", token });
export const revokeBrowserKey = (token, projectId) =>
  request(`/api/v1/projects/${projectId}/browser-key`, { method: "DELETE", token });
export const deleteProject = (token, projectId) =>
  request(`/api/v1/projects/${projectId}`, { method: "DELETE", token });
export const getIssues = (token, projectId, { status, page = 1, limit = 20 } = {}) => {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (status) params.set("status", status);
  return request(`/api/v1/projects/${projectId}/issues?${params}`, { token });
};
export const getIssue = (token, projectId, issueId) =>
  request(`/api/v1/projects/${projectId}/issues/${issueId}`, { token });
export const updateIssueStatus = (token, projectId, issueId, status) =>
  request(`/api/v1/projects/${projectId}/issues/${issueId}`, { method: "PATCH", body: { status }, token });
export const getProjectAnalytics = (token, projectId, range = "24h") =>
  request(`/api/v1/projects/${projectId}/analytics?range=${encodeURIComponent(range)}`, { token });
export const getDeveloperOverview = (token, developerKey = "") =>
  request("/api/v1/admin/overview", {
    token,
    headers: developerKey ? { "X-Developer-Key": developerKey } : undefined,
  });
