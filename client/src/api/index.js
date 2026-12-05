import { createMockApi } from "./mock";

const TOKEN_KEY = "taskflow_token";

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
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

export const api = guard(createMockApi(tokenStore.get));
