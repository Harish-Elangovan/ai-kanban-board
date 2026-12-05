// In-browser stand-in for the REST API so the UI can be built before the
// server exists. State lives in localStorage; every method mirrors the shape
// the real endpoint will return.

const KEY = "taskflow-mock-db";
const wait = (ms = 250) => new Promise((r) => setTimeout(r, ms));
const uid = () => crypto.randomUUID();
const now = () => new Date().toISOString();

function seed() {
  const demo = { id: uid(), name: "Demo User", email: "demo@taskflow.dev", password: "demo1234", created_at: now() };
  return { users: [demo] };
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    /* corrupted state — reseed */
  }
  const db = seed();
  localStorage.setItem(KEY, JSON.stringify(db));
  return db;
}

const db = load();
const save = () => localStorage.setItem(KEY, JSON.stringify(db));

export class ApiError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

const publicUser = ({ password: _password, ...u }) => u;
const tokenFor = (user) => `mock.${user.id}`;

function currentUser(token) {
  const id = token?.startsWith("mock.") ? token.slice(5) : null;
  const user = db.users.find((u) => u.id === id);
  if (!user) throw new ApiError("Not authenticated", 401);
  return user;
}

export function createMockApi(getToken) {
  const me = () => currentUser(getToken());

  return {
    auth: {
      async register({ name, email, password }) {
        await wait();
        email = email.trim().toLowerCase();
        if (db.users.some((u) => u.email === email)) throw new ApiError("An account with this email already exists", 409);
        const user = { id: uid(), name: name.trim(), email, password, created_at: now() };
        db.users.push(user);
        save();
        return { token: tokenFor(user), user: publicUser(user) };
      },
      async login({ email, password }) {
        await wait();
        const user = db.users.find((u) => u.email === email.trim().toLowerCase());
        if (!user || user.password !== password) throw new ApiError("Invalid email or password", 401);
        return { token: tokenFor(user), user: publicUser(user) };
      },
      async me() {
        await wait(100);
        return { user: publicUser(me()) };
      },
    },
  };
}
