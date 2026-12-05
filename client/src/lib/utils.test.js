import { describe, expect, it } from "vitest";
import { colorFor, initials, isOverdue } from "./utils";

describe("initials", () => {
  it("uses first and last name", () => expect(initials("Ada Byron Lovelace")).toBe("AL"));
  it("handles single names and blanks", () => {
    expect(initials("ada")).toBe("A");
    expect(initials("   ")).toBe("?");
  });
});

describe("colorFor", () => {
  it("is stable for the same seed", () => expect(colorFor("u1")).toBe(colorFor("u1")));
});

describe("isOverdue", () => {
  it("flags past dates only", () => {
    expect(isOverdue("2000-01-01")).toBe(true);
    expect(isOverdue("2999-01-01")).toBe(false);
    expect(isOverdue(null)).toBe(false);
  });
});
