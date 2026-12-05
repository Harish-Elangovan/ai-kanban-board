import { createMockApi } from "./mock";

const TOKEN_KEY = "taskflow_token";

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

export const api = createMockApi(tokenStore.get);
