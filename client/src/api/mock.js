// In-browser stand-in for the REST API so the UI can be built before the
// server exists. State lives in localStorage; every method resolves to the
// same shape the real endpoint returns.
import { moveTask, tasksInColumn, byPosition } from "../lib/ordering";

const KEY = "taskflow-mock-db-v2";
const wait = (ms = 200) => new Promise((r) => setTimeout(r, ms));
const uid = () => crypto.randomUUID();
const now = () => new Date().toISOString();
const daysFromNow = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);

export class ApiError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

function seed() {
  const demo = { id: uid(), name: "Demo User", email: "demo@taskflow.dev", password: "demo1234", created_at: now() };
  const priya = { id: uid(), name: "Priya Shah", email: "priya@taskflow.dev", password: "demo1234", created_at: now() };
  const sam = { id: uid(), name: "Sam Carter", email: "sam@taskflow.dev", password: "demo1234", created_at: now() };
  const board = { id: uid(), name: "Website relaunch", description: "Q3 marketing site refresh", color: "#4f46e5", owner_id: demo.id, created_at: now(), updated_at: now() };
  const cols = ["To do", "In progress", "Review", "Done"].map((name, position) => ({ id: uid(), board_id: board.id, name, position }));
  const task = (col, position, title, priority, extra = {}) => ({
    id: uid(), board_id: board.id, column_id: cols[col].id, position, title, priority,
    description: "", due_date: null, assignee_id: null, created_by: demo.id, created_at: now(), updated_at: now(), ...extra,
  });
  return {
    users: [demo, priya, sam],
    boards: [board],
    members: [
      { board_id: board.id, user_id: demo.id, role: "owner" },
      { board_id: board.id, user_id: priya.id, role: "member" },
    ],
    columns: cols,
    tasks: [
      task(0, 0, "Write homepage copy", "high", { due_date: daysFromNow(3), assignee_id: priya.id }),
      task(0, 1, "Collect customer logos", "low"),
      task(1, 0, "Design new navigation", "urgent", { due_date: daysFromNow(1), assignee_id: demo.id }),
      task(2, 0, "Set up analytics events", "medium", { assignee_id: demo.id }),
      task(3, 0, "Audit current pages", "medium", { due_date: daysFromNow(-2) }),
    ],
    activity: [{ id: uid(), board_id: board.id, user_id: demo.id, action: "board.created", details: {}, created_at: now() }],
  };
}

let db;
function store() {
  if (!db) {
    try {
      db = JSON.parse(localStorage.getItem(KEY));
    } catch {
      db = null;
    }
    if (!db) {
      db = seed();
      persist();
    }
  }
  return db;
}
const persist = () => localStorage.setItem(KEY, JSON.stringify(db));

const publicUser = (u) => u && { id: u.id, name: u.name, email: u.email, created_at: u.created_at };
const userById = (id) => publicUser(store().users.find((u) => u.id === id));

function membership(boardId, userId) {
  const m = store().members.find((x) => x.board_id === boardId && x.user_id === userId);
  if (!m) throw new ApiError("Board not found", 404);
  return m;
}

function requireRole(boardId, userId, roles) {
  const m = membership(boardId, userId);
  if (!roles.includes(m.role)) throw new ApiError("You don't have permission to do that", 403);
  return m;
}

function doneColumnId(boardId) {
  const cols = store().columns.filter((c) => c.board_id === boardId).sort(byPosition);
  return cols.at(-1)?.id;
}

function log(boardId, userId, action, details = {}) {
  store().activity.unshift({ id: uid(), board_id: boardId, user_id: userId, action, details, created_at: now() });
}

function boardSummary(board, userId) {
  const d = store();
  const tasks = d.tasks.filter((t) => t.board_id === board.id);
  const doneId = doneColumnId(board.id);
  const members = d.members.filter((m) => m.board_id === board.id);
  return {
    ...board,
    role: members.find((m) => m.user_id === userId)?.role,
    task_count: tasks.length,
    done_count: tasks.filter((t) => t.column_id === doneId).length,
    member_count: members.length,
    members: members.map((m) => ({ ...userById(m.user_id), role: m.role })),
  };
}

const myBoards = (userId) =>
  store()
    .members.filter((m) => m.user_id === userId)
    .map((m) => store().boards.find((b) => b.id === m.board_id))
    .filter(Boolean);

function findTask(boardId, taskId) {
  const t = store().tasks.find((x) => x.id === taskId && x.board_id === boardId);
  if (!t) throw new ApiError("Task not found", 404);
  return t;
}

const TASK_FIELDS = ["title", "description", "priority", "due_date", "assignee_id"];
const pick = (obj, keys) => Object.fromEntries(keys.filter((k) => k in obj).map((k) => [k, obj[k]]));

export function createMockApi(getToken) {
  function me() {
    const token = getToken();
    const id = token?.startsWith("mock.") ? token.slice(5) : null;
    const user = store().users.find((u) => u.id === id);
    if (!user) throw new ApiError("Not authenticated", 401);
    return user;
  }

  // Wraps a handler with latency + persistence, like a network round-trip.
  const endpoint = (fn) => async (...args) => {
    await wait();
    const result = fn(...args);
    persist();
    return structuredClone(result);
  };

  return {
    auth: {
      register: endpoint(({ name, email, password }) => {
        email = email.trim().toLowerCase();
        if (store().users.some((u) => u.email === email)) throw new ApiError("An account with this email already exists", 409);
        const user = { id: uid(), name: name.trim(), email, password, created_at: now() };
        store().users.push(user);
        return { token: `mock.${user.id}`, user: publicUser(user) };
      }),
      login: endpoint(({ email, password }) => {
        const user = store().users.find((u) => u.email === email.trim().toLowerCase());
        if (!user || user.password !== password) throw new ApiError("Invalid email or password", 401);
        return { token: `mock.${user.id}`, user: publicUser(user) };
      }),
      me: endpoint(() => ({ user: publicUser(me()) })),
    },

    users: {
      search: endpoint((q) => {
        const term = q.trim().toLowerCase();
        if (term.length < 2) return { users: [] };
        const users = store()
          .users.filter((u) => u.id !== me().id && (u.name.toLowerCase().includes(term) || u.email.includes(term)))
          .slice(0, 8)
          .map(publicUser);
        return { users };
      }),
      team: endpoint(() => {
        const mine = myBoards(me().id).map((b) => b.id);
        const people = new Map();
        for (const m of store().members) {
          if (!mine.includes(m.board_id) || m.user_id === me().id) continue;
          const entry = people.get(m.user_id) ?? { ...userById(m.user_id), shared_boards: 0 };
          entry.shared_boards += 1;
          people.set(m.user_id, entry);
        }
        return { users: [...people.values()] };
      }),
      updateProfile: endpoint(({ name }) => {
        const user = me();
        user.name = name.trim();
        return { user: publicUser(user) };
      }),
    },

    dashboard: endpoint(() => {
      const user = me();
      const boards = myBoards(user.id).map((b) => boardSummary(b, user.id));
      const ids = boards.map((b) => b.id);
      const tasks = store().tasks.filter((t) => ids.includes(t.board_id));
      const doneIds = new Set(ids.map(doneColumnId));
      const today = new Date().toISOString().slice(0, 10);
      return {
        stats: {
          boards: boards.length,
          tasks: tasks.length,
          completed: tasks.filter((t) => doneIds.has(t.column_id)).length,
          overdue: tasks.filter((t) => t.due_date && t.due_date < today && !doneIds.has(t.column_id)).length,
          assigned_to_me: tasks.filter((t) => t.assignee_id === user.id).length,
        },
        boards,
        activity: store()
          .activity.filter((a) => ids.includes(a.board_id))
          .slice(0, 10)
          .map((a) => ({ ...a, user: userById(a.user_id), board_name: store().boards.find((b) => b.id === a.board_id)?.name })),
      };
    }),

    boards: {
      list: endpoint(() => ({ boards: myBoards(me().id).map((b) => boardSummary(b, me().id)) })),
      create: endpoint(({ name, description = "", color = "#4f46e5" }) => {
        const user = me();
        const board = { id: uid(), name: name.trim(), description, color, owner_id: user.id, created_at: now(), updated_at: now() };
        store().boards.push(board);
        store().members.push({ board_id: board.id, user_id: user.id, role: "owner" });
        ["To do", "In progress", "Done"].forEach((n, position) => store().columns.push({ id: uid(), board_id: board.id, name: n, position }));
        log(board.id, user.id, "board.created");
        return { board: boardSummary(board, user.id) };
      }),
      get: endpoint((id) => {
        const user = me();
        membership(id, user.id);
        const board = store().boards.find((b) => b.id === id);
        const summary = boardSummary(board, user.id);
        return {
          board: summary,
          members: summary.members,
          columns: store().columns.filter((c) => c.board_id === id).sort(byPosition),
          tasks: store().tasks.filter((t) => t.board_id === id).sort(byPosition),
        };
      }),
      update: endpoint((id, data) => {
        requireRole(id, me().id, ["owner", "admin"]);
        const board = store().boards.find((b) => b.id === id);
        Object.assign(board, pick(data, ["name", "description", "color"]), { updated_at: now() });
        log(id, me().id, "board.updated");
        return { board: boardSummary(board, me().id) };
      }),
      remove: endpoint((id) => {
        requireRole(id, me().id, ["owner"]);
        const d = store();
        for (const k of ["columns", "tasks", "members", "activity"]) d[k] = d[k].filter((x) => x.board_id !== id);
        d.boards = d.boards.filter((b) => b.id !== id);
        return {};
      }),
      activity: endpoint((id) => {
        membership(id, me().id);
        return {
          activity: store()
            .activity.filter((a) => a.board_id === id)
            .slice(0, 30)
            .map((a) => ({ ...a, user: userById(a.user_id) })),
        };
      }),
    },

    members: {
      add: endpoint((boardId, { user_id, role = "member" }) => {
        requireRole(boardId, me().id, ["owner", "admin"]);
        const user = userById(user_id);
        if (!user) throw new ApiError("User not found", 404);
        if (store().members.some((m) => m.board_id === boardId && m.user_id === user_id)) throw new ApiError("Already a member", 409);
        store().members.push({ board_id: boardId, user_id, role });
        log(boardId, me().id, "member.added", { name: user.name, role });
        return { member: { ...user, role } };
      }),
      update: endpoint((boardId, userId, { role }) => {
        requireRole(boardId, me().id, ["owner", "admin"]);
        const m = membership(boardId, userId);
        if (m.role === "owner") throw new ApiError("The owner's role can't be changed", 400);
        m.role = role;
        log(boardId, me().id, "member.updated", { name: userById(userId).name, role });
        return { member: { ...userById(userId), role } };
      }),
      remove: endpoint((boardId, userId) => {
        if (userId !== me().id) requireRole(boardId, me().id, ["owner", "admin"]);
        const m = membership(boardId, userId);
        if (m.role === "owner") throw new ApiError("The owner can't be removed", 400);
        store().members = store().members.filter((x) => x !== m);
        store().tasks.forEach((t) => t.board_id === boardId && t.assignee_id === userId && (t.assignee_id = null));
        log(boardId, me().id, "member.removed", { name: userById(userId).name });
        return {};
      }),
    },

    columns: {
      create: endpoint((boardId, { name }) => {
        requireRole(boardId, me().id, ["owner", "admin"]);
        const position = store().columns.filter((c) => c.board_id === boardId).length;
        const column = { id: uid(), board_id: boardId, name: name.trim(), position };
        store().columns.push(column);
        log(boardId, me().id, "column.created", { name: column.name });
        return { column };
      }),
      update: endpoint((boardId, columnId, { name }) => {
        requireRole(boardId, me().id, ["owner", "admin"]);
        const column = store().columns.find((c) => c.id === columnId && c.board_id === boardId);
        if (!column) throw new ApiError("Column not found", 404);
        column.name = name.trim();
        log(boardId, me().id, "column.updated", { name: column.name });
        return { column };
      }),
      reorder: endpoint((boardId, orderedIds) => {
        requireRole(boardId, me().id, ["owner", "admin"]);
        const cols = store().columns.filter((c) => c.board_id === boardId);
        orderedIds.forEach((id, i) => {
          const c = cols.find((x) => x.id === id);
          if (c) c.position = i;
        });
        return { columns: cols.sort(byPosition) };
      }),
      remove: endpoint((boardId, columnId) => {
        requireRole(boardId, me().id, ["owner", "admin"]);
        const d = store();
        const column = d.columns.find((c) => c.id === columnId && c.board_id === boardId);
        if (!column) throw new ApiError("Column not found", 404);
        d.tasks = d.tasks.filter((t) => t.column_id !== columnId);
        d.columns = d.columns.filter((c) => c !== column);
        d.columns.filter((c) => c.board_id === boardId).sort(byPosition).forEach((c, i) => (c.position = i));
        log(boardId, me().id, "column.deleted", { name: column.name });
        return {};
      }),
    },

    tasks: {
      mine: endpoint(() => {
        const user = me();
        const boards = myBoards(user.id);
        const tasks = store()
          .tasks.filter((t) => boards.some((b) => b.id === t.board_id))
          .map((t) => {
            const board = boards.find((b) => b.id === t.board_id);
            return {
              ...t,
              board_name: board.name,
              board_color: board.color,
              column_name: store().columns.find((c) => c.id === t.column_id)?.name,
              is_done: t.column_id === doneColumnId(t.board_id),
              assignee: userById(t.assignee_id) ?? null,
            };
          });
        return { tasks };
      }),
      create: endpoint((boardId, data) => {
        const user = me();
        membership(boardId, user.id);
        const position = tasksInColumn(store().tasks, data.column_id).length;
        const task = {
          id: uid(), board_id: boardId, column_id: data.column_id, position,
          title: data.title.trim(), description: data.description ?? "", priority: data.priority ?? "medium",
          due_date: data.due_date || null, assignee_id: data.assignee_id || null,
          created_by: user.id, created_at: now(), updated_at: now(),
        };
        store().tasks.push(task);
        log(boardId, user.id, "task.created", { title: task.title });
        return { task };
      }),
      bulkCreate: endpoint((boardId, { column_id, tasks }) => {
        const user = me();
        membership(boardId, user.id);
        let position = tasksInColumn(store().tasks, column_id).length;
        const created = tasks.map((t) => ({
          id: uid(), board_id: boardId, column_id, position: position++,
          title: t.title.trim(), description: t.description ?? "", priority: t.priority ?? "medium",
          due_date: null, assignee_id: null, created_by: user.id, created_at: now(), updated_at: now(),
        }));
        store().tasks.push(...created);
        log(boardId, user.id, "ai.tasks_added", { count: created.length });
        return { tasks: created };
      }),
      update: endpoint((boardId, taskId, data) => {
        membership(boardId, me().id);
        const task = findTask(boardId, taskId);
        Object.assign(task, pick(data, TASK_FIELDS), { updated_at: now() });
        log(boardId, me().id, "task.updated", { title: task.title });
        return { task };
      }),
      move: endpoint((boardId, taskId, { column_id, position }) => {
        membership(boardId, me().id);
        const task = findTask(boardId, taskId);
        const fromCol = task.column_id;
        const d = store();
        const others = d.tasks.filter((t) => t.board_id !== boardId);
        d.tasks = [...others, ...moveTask(d.tasks.filter((t) => t.board_id === boardId), taskId, column_id, position)];
        const to = fromCol !== column_id ? d.columns.find((c) => c.id === column_id)?.name : null;
        log(boardId, me().id, "task.moved", { title: task.title, to });
        return { task: d.tasks.find((t) => t.id === taskId) };
      }),
      remove: endpoint((boardId, taskId) => {
        membership(boardId, me().id);
        const task = findTask(boardId, taskId);
        const d = store();
        d.tasks = d.tasks.filter((t) => t.id !== taskId);
        tasksInColumn(d.tasks, task.column_id).forEach((t, i) => (t.position = i));
        log(boardId, me().id, "task.deleted", { title: task.title });
        return {};
      }),
    },

    ai: {
      generate: endpoint((boardId, { goal, count = 5 }) => {
        membership(boardId, me().id);
        const steps = ["Research", "Plan", "Design", "Build", "Test", "Document", "Launch", "Review"];
        const priorities = ["high", "high", "medium", "medium", "medium", "low", "urgent", "low"];
        return {
          tasks: steps.slice(0, count).map((s, i) => ({
            title: `${s}: ${goal}`.slice(0, 120),
            description: `Mock suggestion — connect the server to get real Gemini output.`,
            priority: priorities[i],
          })),
        };
      }),
      breakdown: endpoint((boardId, { task_id }) => {
        const task = findTask(boardId, task_id);
        return {
          subtasks: ["Clarify scope", "Implement", "Review & test"].map((s) => ({ title: `${s} — ${task.title}`, priority: task.priority })),
        };
      }),
      summary: endpoint((boardId) => {
        membership(boardId, me().id);
        const cols = store().columns.filter((c) => c.board_id === boardId).sort(byPosition);
        const lines = cols.map((c) => `- **${c.name}**: ${tasksInColumn(store().tasks, c.id).length} task(s)`);
        return { summary: `Mock sprint summary\n\n${lines.join("\n")}` };
      }),
    },
  };
}
