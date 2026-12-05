import { createHttpApi } from "./http";
import { closeSocket, currentSocketId } from "./socket";

const TOKEN_KEY = "taskflow_token";

export { ApiError } from "./errors";

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => {
    localStorage.removeItem(TOKEN_KEY);
    closeSocket();
  },
};

// Any 401 while holding a token means the session is no longer valid.
function handleUnauthorized(err) {
  if (err?.status === 401 && tokenStore.get()) {
    tokenStore.clear();
    if (!location.pathname.startsWith("/login")) location.assign("/login");
  }
  throw err;
}

function guard(node) {
  if (typeof node === "function") return (...args) => node(...args).catch(handleUnauthorized);
  return Object.fromEntries(Object.entries(node).map(([k, v]) => [k, guard(v)]));
}

function headers() {
  const h = {};
  const auth = tokenStore.get();
  if (auth) h.Authorization = `Bearer ${auth}`;
  const sid = currentSocketId();
  if (sid) h["X-Socket-Id"] = sid;
  return h;
}

export const api = guard(createHttpApi({ baseUrl: import.meta.env.VITE_API_URL || "/api", getHeaders: headers }));
