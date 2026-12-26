export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "http://localhost:5000").replace(/\/$/, "");
export const WS_BASE_URL = import.meta.env.VITE_WS_BASE_URL || `${API_BASE_URL.replace(/^http/, "ws")}/ws`;

export const API = {
  health: "/api/health",
  signup: "/api/auth/signup",
  login: "/api/auth/login",
  me: "/api/auth/me",
  matches: "/api/matches",
  match: (id) => `/api/matches/${id}`,
  balls: (id, since = 0) => `/api/matches/${id}/balls?since=${since}`,
  scorecard: (id) => `/api/matches/${id}/scorecard`,
  predictions: (id) => `/api/matches/${id}/predictions`,
  myPredictions: (id) => `/api/matches/${id}/my-predictions`,
  leaderboard: (id) => `/api/matches/${id}/leaderboard`,
  chat: (id) => `/api/matches/${id}/chat`,
  commentary: (id) => `/api/matches/${id}/commentary`,
  ask: (id) => `/api/matches/${id}/ask`,
  summary: (id) => `/api/matches/${id}/summary`
};
