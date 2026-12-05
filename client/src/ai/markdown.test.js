import { describe, expect, it } from "vitest";
import { parseBlocks } from "./markdown";

describe("parseBlocks", () => {
  it("groups consecutive bullets and recognises headings", () => {
    expect(parseBlocks("# Status\n- one\n* two\n\nWrap up")).toEqual([
      { type: "heading", text: "Status" },
      { type: "list", items: ["one", "two"] },
      { type: "paragraph", text: "Wrap up" },
    ]);
  });
});
