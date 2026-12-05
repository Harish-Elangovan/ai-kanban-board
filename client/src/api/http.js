import { ApiError } from "./errors";

const enc = encodeURIComponent;

// Thin fetch wrapper around the REST API. `getHeaders` supplies auth and the
// realtime socket id per request.
export function createHttpApi({ baseUrl, getHeaders }) {
  async function request(method, path, body) {
    let res;
    try {
      res = await fetch(`${baseUrl}${path}`, {
        method,
        headers: { ...(body !== undefined && { "Content-Type": "application/json" }), ...getHeaders() },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new ApiError("Can't reach the server. Check your connection and try again.");
    }
    if (res.status === 204) return {};
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new ApiError(data.error || `Request failed (${res.status})`, res.status, data.details);
    return data;
  }

  const get = (p) => request("GET", p);
  const post = (p, b = {}) => request("POST", p, b);
  const patch = (p, b) => request("PATCH", p, b);
  const put = (p, b) => request("PUT", p, b);
  const del = (p) => request("DELETE", p);
  const board = (id) => `/boards/${enc(id)}`;

  return {
    auth: {
      register: (data) => post("/auth/register", data),
      login: (data) => post("/auth/login", data),
      me: () => get("/auth/me"),
    },
    users: {
      search: (q) => get(`/users/search?q=${enc(q)}`),
      team: () => get("/users/team"),
      updateProfile: (data) => patch("/users/me", data),
    },
    dashboard: () => get("/dashboard"),
    boards: {
      list: () => get("/boards"),
      create: (data) => post("/boards", data),
      get: (id) => get(board(id)),
      update: (id, data) => patch(board(id), data),
      remove: (id) => del(board(id)),
      activity: (id) => get(`${board(id)}/activity`),
    },
    members: {
      add: (boardId, data) => post(`${board(boardId)}/members`, data),
      update: (boardId, userId, data) => patch(`${board(boardId)}/members/${enc(userId)}`, data),
      remove: (boardId, userId) => del(`${board(boardId)}/members/${enc(userId)}`),
    },
    columns: {
      create: (boardId, data) => post(`${board(boardId)}/columns`, data),
      update: (boardId, columnId, data) => patch(`${board(boardId)}/columns/${enc(columnId)}`, data),
      reorder: (boardId, ids) => put(`${board(boardId)}/columns/order`, { ids }),
      remove: (boardId, columnId) => del(`${board(boardId)}/columns/${enc(columnId)}`),
    },
    tasks: {
      mine: () => get("/tasks/mine"),
      create: (boardId, data) => post(`${board(boardId)}/tasks`, data),
      bulkCreate: (boardId, data) => post(`${board(boardId)}/tasks/bulk`, data),
      update: (boardId, taskId, data) => patch(`${board(boardId)}/tasks/${enc(taskId)}`, data),
      move: (boardId, taskId, data) => patch(`${board(boardId)}/tasks/${enc(taskId)}/move`, data),
      remove: (boardId, taskId) => del(`${board(boardId)}/tasks/${enc(taskId)}`),
    },
    ai: {
      generate: (boardId, data) => post(`${board(boardId)}/ai/generate`, data),
      breakdown: (boardId, data) => post(`${board(boardId)}/ai/breakdown`, data),
      summary: (boardId) => post(`${board(boardId)}/ai/summary`),
    },
  };
}
