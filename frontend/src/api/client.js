const API_BASE = import.meta.env.VITE_API_BASE_URL || "";

const TOKEN_STORAGE_KEY = "ipa_access_token";

export function getStoredToken() {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

export class ApiError extends Error {
  constructor(message, status, data = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

async function request(path, options = {}) {
  const token = getStoredToken();
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (response.status === 204) {
    return null;
  }

  let data = null;
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    data = await response.json();
  } else {
    const text = await response.text();
    data = text ? { detail: text } : null;
  }

  if (!response.ok) {
    const message =
      (Array.isArray(data?.detail) ? data.detail[0]?.msg : data?.detail) ||
      `Request failed (${response.status})`;
    throw new ApiError(message, response.status, data);
  }

  return data;
}

export const api = {
  health: () => request("/api/health"),

  // Auth
  register: (payload) =>
    request("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  login: (payload) =>
    request("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  me: () => request("/api/auth/me"),
  updateProfile: (payload) =>
    request("/api/auth/me", {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  // Interviews
  createInterview: (payload) =>
    request("/api/interviews", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  listInterviews: () => request("/api/interviews"),
  getInterview: (sessionId) => request(`/api/interviews/${sessionId}`),
  submitAnswer: (sessionId, payload) =>
    request(`/api/interviews/${sessionId}/answer`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  requestFollowup: (sessionId, questionId) =>
    request(`/api/interviews/${sessionId}/followup`, {
      method: "POST",
      body: JSON.stringify({ question_id: questionId }),
    }),
  skipQuestion: (sessionId, questionId) =>
    request(`/api/interviews/${sessionId}/skip`, {
      method: "POST",
      body: JSON.stringify({ question_id: questionId }),
    }),
  advanceQuestion: (sessionId, index) =>
    request(`/api/interviews/${sessionId}/advance`, {
      method: "POST",
      body: JSON.stringify({ index }),
    }),
  finishInterview: (sessionId) =>
    request(`/api/interviews/${sessionId}/finish`, {
      method: "POST",
    }),
  deleteInterview: (sessionId) =>
    request(`/api/interviews/${sessionId}`, {
      method: "DELETE",
    }),

  // Analytics
  getAnalyticsOverview: () => request("/api/analytics/overview"),
};
