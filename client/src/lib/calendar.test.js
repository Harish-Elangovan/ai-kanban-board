import { describe, expect, it } from "vitest";
import { groupByDate, monthGrid } from "./calendar";

describe("monthGrid", () => {
  it("starts on the Monday on or before the 1st and spans six weeks", () => {
    const grid = monthGrid(2025, 0); // Jan 1 2025 is a Wednesday
    expect(grid).toHaveLength(42);
    expect(grid[0]).toBe("2024-12-30");
    expect(grid[2]).toBe("2025-01-01");
    expect(grid[41]).toBe("2025-02-09");
  });

  it("does not pad when the month starts on a Monday", () => {
    expect(monthGrid(2025, 8)[0]).toBe("2025-09-01");
  });
});

describe("groupByDate", () => {
  it("buckets tasks by day and skips undated ones", () => {
    const map = groupByDate([
      { id: 1, due_date: "2025-01-02" },
      { id: 2, due_date: "2025-01-02T10:00:00Z" },
      { id: 3, due_date: null },
    ]);
    expect([...map.keys()]).toEqual(["2025-01-02"]);
    expect(map.get("2025-01-02").map((t) => t.id)).toEqual([1, 2]);
  });
});
