import { describe, expect, it } from "vitest";
import { describeActivity } from "./activity";

describe("describeActivity", () => {
  it("formats known actions", () => {
    expect(describeActivity({ action: "task.moved", details: { title: "Ship", to: "Done" } })).toBe('moved "Ship" to Done');
    expect(describeActivity({ action: "ai.tasks_added", details: { count: 1 } })).toBe("added 1 AI-suggested task");
  });
  it("falls back to the raw action", () => {
    expect(describeActivity({ action: "custom.thing" })).toBe("custom.thing");
  });
});
