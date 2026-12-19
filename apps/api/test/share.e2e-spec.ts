import type { INestApplication } from "@nestjs/common";
import { eq } from "drizzle-orm";
import request from "supertest";
import type TestAgent from "supertest/lib/agent.js";
import { shareLinks, users } from "../src/database/schema/index.js";
import { createTestApp } from "./test-app.js";
import { connectTestDb, truncateAll, type TestDb } from "./test-db.js";

const SHARE = "/api/v1/share";
const SHARED = "/api/v1/shared";

describe("share (e2e)", () => {
  let app: INestApplication;
  let t: TestDb;
  let alice: TestAgent;
  let bob: TestAgent;

  beforeAll(async () => {
    app = await createTestApp();
    t = connectTestDb();
  });
  afterAll(async () => {
    await app.close();
    await t.pool.end();
  });
  beforeEach(async () => {
    await truncateAll(t.db);
    alice = await signedIn("alice@example.com", "Alice");
    bob = await signedIn("bob@example.com", "Bob");
  });

  async function signedIn(email: string, displayName: string): Promise<TestAgent> {
    const agent = request.agent(app.getHttpServer());
    await agent
      .post("/api/v1/auth/signup")
      .send({ email, password: "password-123", displayName })
      .expect(201);
    return agent;
  }

  const visitor = () => request(app.getHttpServer());

  async function enable(agent: TestAgent): Promise<string> {
    const res = await agent.post(SHARE).expect(200);
    return res.body.token as string;
  }

  describe("owner", () => {
    it("requires sign-in", async () => {
      await visitor().get(SHARE).expect(401);
      await visitor().post(SHARE).expect(401);
      await visitor().delete(SHARE).expect(401);
    });

    it("starts with sharing off", async () => {
      const res = await alice.get(SHARE).expect(200);
      expect(res.body).toEqual({ shared: false, token: null, sharedSince: null });
    });

    it("turns sharing on, with an unguessable token", async () => {
      const res = await alice.post(SHARE).expect(200);
      expect(res.body).toEqual({
        shared: true,
        token: expect.stringMatching(/^[A-Za-z0-9_-]{32}$/),
        sharedSince: expect.any(String),
      });
      const status = await alice.get(SHARE).expect(200);
      expect(status.body).toEqual(res.body);
    });

    it("keeps the same link when turned on again", async () => {
      const first = await enable(alice);
      expect(await enable(alice)).toBe(first);
    });

    it("creates one link when turned on several times at once", async () => {
      const results = await Promise.all(Array.from({ length: 5 }, () => alice.post(SHARE)));
      expect(results.map((r) => r.status)).toEqual([200, 200, 200, 200, 200]);
      expect(new Set(results.map((r) => r.body.token)).size).toBe(1);
      expect(await t.db.select().from(shareLinks)).toHaveLength(1);
    });

    it("turns sharing off, and a new link replaces the old one", async () => {
      const old = await enable(alice);
      await alice.delete(SHARE).expect(204);
      expect((await alice.get(SHARE)).body.shared).toBe(false);
      await visitor().get(`${SHARED}/${old}`).expect(404);

      const fresh = await enable(alice);
      expect(fresh).not.toBe(old);
      await visitor().get(`${SHARED}/${fresh}`).expect(200);
      await visitor().get(`${SHARED}/${old}`).expect(404);
    });

    it("turning off when already off is fine", async () => {
      await alice.delete(SHARE).expect(204);
    });

    it("each user has their own link", async () => {
      expect(await enable(alice)).not.toBe(await enable(bob));
      await bob.delete(SHARE).expect(204);
      expect((await alice.get(SHARE)).body.shared).toBe(true);
    });
  });

  describe("visitor", () => {
    beforeEach(async () => {
      for (const [i, tags] of [["ai"], ["ai", "video"], ["cooking"]].entries()) {
        await alice
          .post("/api/v1/contents")
          .send({ url: `https://example.com/${i}`, title: `alice ${i}`, tags })
          .expect(201);
      }
      await bob
        .post("/api/v1/contents")
        .send({ url: "https://example.com/bob", title: "bob's card" })
        .expect(201);
    });

    it("sees the owner's display name and all their cards, without signing in", async () => {
      const token = await enable(alice);
      const res = await visitor().get(`${SHARED}/${token}`).expect(200);
      expect(res.body.owner).toEqual({ displayName: "Alice" });
      expect(res.body.items.map((c: { title: string }) => c.title)).toEqual([
        "alice 2",
        "alice 1",
        "alice 0",
      ]);
      expect(res.body.nextCursor).toBeNull();
    });

    it("never sees the owner's email or account id", async () => {
      const token = await enable(alice);
      const res = await visitor().get(`${SHARED}/${token}`).expect(200);
      const [owner] = await t.db.select().from(users).where(eq(users.email, "alice@example.com"));
      const body = JSON.stringify(res.body);
      expect(body).not.toContain("alice@example.com");
      expect(body).not.toContain(owner!.id);
      expect(body).not.toMatch(/password|hash|email|userId/i);
    });

    it("can filter and page like the owner can", async () => {
      const token = await enable(alice);
      const byTag = await visitor().get(`${SHARED}/${token}`).query({ tag: "AI" }).expect(200);
      expect(byTag.body.items).toHaveLength(2);

      const first = await visitor().get(`${SHARED}/${token}`).query({ limit: 2 }).expect(200);
      expect(first.body.items).toHaveLength(2);
      const rest = await visitor()
        .get(`${SHARED}/${token}`)
        .query({ limit: 2, cursor: first.body.nextCursor })
        .expect(200);
      expect(rest.body.items.map((c: { title: string }) => c.title)).toEqual(["alice 0"]);
    });

    it("is told not to cache, index or pass on the page address", async () => {
      const token = await enable(alice);
      const res = await visitor().get(`${SHARED}/${token}`).expect(200);
      expect(res.headers["cache-control"]).toBe("no-store");
      expect(res.headers["x-robots-tag"]).toBe("noindex, nofollow");
      expect(res.headers["referrer-policy"]).toBe("no-referrer");
    });

    it("can't change anything through the share link", async () => {
      const token = await enable(alice);
      const res = await visitor().get(`${SHARED}/${token}`);
      const cardId = res.body.items[0].id as string;
      await visitor().delete(`/api/v1/contents/${cardId}`).expect(401);
      await visitor().post(`${SHARED}/${token}`).expect(404);
      await visitor().delete(`${SHARED}/${token}`).expect(404);
    });

    it("gets 404 for an unknown, malformed or turned-off link", async () => {
      const token = await enable(alice);
      await alice.delete(SHARE).expect(204);
      for (const bad of [token, "a".repeat(32), "short", "../contents"]) {
        const res = await visitor().get(`${SHARED}/${encodeURIComponent(bad)}`).expect(404);
        expect(res.body).toEqual({
          statusCode: 404,
          error: "Not Found",
          message: "Share link not found",
        });
      }
    });

    it("gets 404 once the owner's account is deleted", async () => {
      const token = await enable(alice);
      await t.db.delete(users).where(eq(users.email, "alice@example.com"));
      await visitor().get(`${SHARED}/${token}`).expect(404);
    });
  });
});
