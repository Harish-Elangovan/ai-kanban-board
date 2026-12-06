import { describe, expect, it } from "vitest";
import { POST, relayTarget } from "./gemini.js";

describe("gemini relay", () => {
  it("only allows generateContent calls", () => {
    expect(relayTarget("v1beta/models/gemini-3.5-flash:generateContent")).toBe(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent",
    );
    for (const bad of [null, "", "v1beta/models", "v1beta/files:upload", "v1beta/models/x:streamGenerateContent", "../x:generateContent"]) {
      expect(relayTarget(bad)).toBeNull();
    }
  });

  it("rejects disallowed paths and missing keys without calling upstream", async () => {
    const req = (path, headers = {}) =>
      new Request(`https://x.test/api/gemini?path=${encodeURIComponent(path)}`, { method: "POST", headers, body: "{}" });
    expect((await POST(req("v1beta/files"))).status).toBe(404);
    expect((await POST(req("v1beta/models/m:generateContent"))).status).toBe(401);
  });
});
