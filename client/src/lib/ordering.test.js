import { describe, expect, it } from "vitest";
import { moveTask, tasksInColumn } from "./ordering";

const t = (id, column_id, position) => ({ id, column_id, position });
const ids = (tasks, col) => tasksInColumn(tasks, col).map((x) => `${x.id}:${x.position}`);

const base = [t("a", "todo", 0), t("b", "todo", 1), t("c", "todo", 2), t("d", "done", 0)];

describe("moveTask", () => {
  it("reorders within a column", () => {
    const out = moveTask(base, "c", "todo", 0);
    expect(ids(out, "todo")).toEqual(["c:0", "a:1", "b:2"]);
  });

  it("moves across columns and closes the gap", () => {
    const out = moveTask(base, "a", "done", 1);
    expect(ids(out, "todo")).toEqual(["b:0", "c:1"]);
    expect(ids(out, "done")).toEqual(["d:0", "a:1"]);
  });

  it("clamps out-of-range indexes and handles empty columns", () => {
    expect(ids(moveTask(base, "b", "done", 99), "done")).toEqual(["d:0", "b:1"]);
    expect(ids(moveTask(base, "b", "review", 3), "review")).toEqual(["b:0"]);
  });

  it("does not mutate the input", () => {
    const copy = structuredClone(base);
    moveTask(base, "a", "done", 0);
    expect(base).toEqual(copy);
  });
});
