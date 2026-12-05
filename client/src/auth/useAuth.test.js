import { describe, expect, it } from "vitest";
import { validateRegistration } from "./useAuth";

describe("validateRegistration", () => {
  it("accepts a valid form", () => {
    expect(validateRegistration({ name: "Ada", email: "ada@x.io", password: "longenough" })).toEqual({});
  });
  it("reports each invalid field", () => {
    const errors = validateRegistration({ name: " ", email: "nope", password: "short" });
    expect(Object.keys(errors).sort()).toEqual(["email", "name", "password"]);
  });
});
