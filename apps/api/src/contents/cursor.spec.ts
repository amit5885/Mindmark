import { decodeCursor, encodeCursor } from "./cursor.js";

const cursor = {
  createdAt: new Date("2026-12-19T10:00:00.123Z"),
  id: "3f2b8c1e-9d4a-4b6f-8e2d-1a2b3c4d5e6f",
};

describe("cursor", () => {
  it("decodes what it encodes, to the millisecond", () => {
    expect(decodeCursor(encodeCursor(cursor))).toEqual(cursor);
  });

  it("is URL-safe", () => {
    expect(encodeCursor(cursor)).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it.each([
    ["garbage", "not-a-cursor"],
    ["empty", ""],
    ["not JSON", Buffer.from("hello").toString("base64url")],
    ["JSON array", Buffer.from("[1,2]").toString("base64url")],
    ["bad id", Buffer.from('{"t":"2026-12-19T10:00:00.123Z","id":"x"}').toString("base64url")],
    ["bad time", Buffer.from(`{"t":"yesterday","id":"${cursor.id}"}`).toString("base64url")],
    ["non-ISO time", Buffer.from(`{"t":"2026-12-19","id":"${cursor.id}"}`).toString("base64url")],
  ])("rejects %s", (_, raw) => {
    expect(decodeCursor(raw)).toBeNull();
  });
});
