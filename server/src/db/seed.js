import bcrypt from "bcryptjs";

export const DEMO_PASSWORD = "demo1234";

const USERS = [
  { key: "demo", name: "Demo User", email: "demo@taskflow.dev" },
  { key: "priya", name: "Priya Shah", email: "priya@taskflow.dev" },
  { key: "sam", name: "Sam Carter", email: "sam@taskflow.dev" },
];

// Tasks: [column index, title, priority, due in days (or null), assignee key (or null), description]
const BOARDS = [
  {
    name: "Website relaunch",
    description: "Q3 marketing site refresh",
    color: "#4f46e5",
    owner: "demo",
    members: { priya: "admin", sam: "member" },
    columns: ["To do", "In progress", "Review", "Done"],
    tasks: [
      [0, "Write homepage copy", "high", 3, "priya", "Hero, value props and the three feature blocks."],
      [0, "Collect customer logos", "low", null, null, "Ask sales for approved logos in SVG."],
      [0, "Plan launch announcement", "medium", 10, "sam", ""],
      [1, "Design new navigation", "urgent", 1, "demo", "Mega-menu for product pages, simplified on mobile."],
      [1, "Build pricing page", "high", 5, "sam", ""],
      [2, "Set up analytics events", "medium", -1, "demo", "Track sign-up funnel steps."],
      [3, "Audit current pages", "medium", -6, "priya", "List pages to keep, merge or retire."],
      [3, "Pick a CMS", "high", -4, "demo", ""],
    ],
  },
  {
    name: "Mobile app",
    description: "v2 of the iOS and Android app",
    color: "#059669",
    owner: "priya",
    members: { demo: "member" },
    columns: ["Backlog", "In progress", "Done"],
    tasks: [
      [0, "Offline mode for task lists", "high", 14, null, ""],
      [0, "Dark theme", "low", null, null, ""],
      [1, "Push notification settings", "medium", 2, "demo", "Per-board mute and quiet hours."],
      [2, "Upgrade React Native", "urgent", -3, "priya", ""],
    ],
  },
];

const isoDate = (days) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

// Recreates the demo accounts and boards. `db` must be a client inside a transaction.
export async function seedDemo(db) {
  await db.query("DELETE FROM users WHERE lower(email) = ANY($1)", [USERS.map((u) => u.email)]);

  const hash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const ids = {};
  for (const u of USERS) {
    const { rows } = await db.query("INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id", [u.name, u.email, hash]);
    ids[u.key] = rows[0].id;
  }

  for (const b of BOARDS) {
    const { rows } = await db.query("INSERT INTO boards (name, description, color, owner_id) VALUES ($1, $2, $3, $4) RETURNING id", [
      b.name,
      b.description,
      b.color,
      ids[b.owner],
    ]);
    const boardId = rows[0].id;
    const members = { [b.owner]: "owner", ...b.members };
    for (const [key, role] of Object.entries(members)) {
      await db.query("INSERT INTO board_members (board_id, user_id, role) VALUES ($1, $2, $3)", [boardId, ids[key], role]);
    }

    const columnIds = [];
    for (const [position, name] of b.columns.entries()) {
      const col = await db.query("INSERT INTO columns (board_id, name, position) VALUES ($1, $2, $3) RETURNING id", [boardId, name, position]);
      columnIds.push(col.rows[0].id);
    }

    const nextPosition = columnIds.map(() => 0);
    for (const [col, title, priority, due, assignee, description] of b.tasks) {
      await db.query(
        `INSERT INTO tasks (board_id, column_id, title, description, priority, due_date, assignee_id, position, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [boardId, columnIds[col], title, description, priority, due === null ? null : isoDate(due), assignee && ids[assignee], nextPosition[col]++, ids[b.owner]]
      );
    }
    await db.query("INSERT INTO activity (board_id, user_id, action) VALUES ($1, $2, 'board.created')", [boardId, ids[b.owner]]);
  }

  return { users: USERS.map((u) => ({ email: u.email, id: ids[u.key] })), boards: BOARDS.length };
}
