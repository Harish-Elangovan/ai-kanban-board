import { afterEach, describe, expect, it, vi } from "vitest";
import { createHttpApi } from "./http";
import { ApiError } from "./errors";

const api = createHttpApi({ baseUrl: "/api", getHeaders: () => ({ Authorization: "Bearer abc" }) });
const reply = (status, body) => vi.fn(async () => new Response(body === undefined ? null : JSON.stringify(body), { status }));

afterEach(() => vi.unstubAllGlobals());

describe("http api", () => {
  it("sends JSON with auth headers and returns the body", async () => {
    const fetch = reply(201, { task: { id: "t1" } });
    vi.stubGlobal("fetch", fetch);
    await expect(api.tasks.create("b 1", { title: "x" })).resolves.toEqual({ task: { id: "t1" } });
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe("/api/boards/b%201/tasks");
    expect(init.method).toBe("POST");
    expect(init.headers).toEqual({ "Content-Type": "application/json", Authorization: "Bearer abc" });
    expect(JSON.parse(init.body)).toEqual({ title: "x" });
  });

  it("maps column reorder onto the {ids} body", async () => {
    const fetch = reply(200, { columns: [] });
    vi.stubGlobal("fetch", fetch);
    await api.columns.reorder("b", ["c2", "c1"]);
    expect(fetch.mock.calls[0][0]).toBe("/api/boards/b/columns/order");
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({ ids: ["c2", "c1"] });
  });

  it("resolves 204 responses to an empty object", async () => {
    vi.stubGlobal("fetch", reply(204));
    await expect(api.boards.remove("b")).resolves.toEqual({});
  });

  it("raises ApiError with the server message and status", async () => {
    vi.stubGlobal("fetch", reply(409, { error: "Already a member" }));
    const err = await api.members.add("b", { user_id: "u" }).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ message: "Already a member", status: 409 });
  });

  it("reports network failures clearly", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await expect(api.dashboard()).rejects.toMatchObject({ status: 0, message: expect.stringMatching(/reach the server/) });
  });
});
