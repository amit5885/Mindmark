import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { ALICE, createTestApp } from "./test-app.js";
import { connectTestDb, truncateAll } from "./test-db.js";

// A separate app with a small limit (the other tests use a large one).
describe("auth rate limit (e2e)", () => {
  const LIMIT = 3;
  let app: INestApplication;
  const original = process.env.AUTH_RATE_LIMIT_PER_MINUTE;

  beforeAll(async () => {
    const t = connectTestDb();
    await truncateAll(t.db);
    await t.pool.end();
    process.env.AUTH_RATE_LIMIT_PER_MINUTE = String(LIMIT);
    app = await createTestApp();
  });
  afterAll(async () => {
    process.env.AUTH_RATE_LIMIT_PER_MINUTE = original;
    await app.close();
  });

  it("allows a few sign-in attempts per minute, then answers 429", async () => {
    const attempt = () =>
      request(app.getHttpServer())
        .post("/api/v1/auth/signin")
        .send({ email: ALICE.email, password: "guess" });

    for (let i = 0; i < LIMIT; i++) await attempt().expect(401);
    const blocked = await attempt().expect(429);
    expect(blocked.body).toEqual({
      statusCode: 429,
      error: "Too Many Requests",
      message: "Too many attempts, try again in a minute",
    });
    expect(blocked.headers["retry-after"]).toBeDefined();
  });

  it("limits sign-up too", async () => {
    const attempt = (i: number) =>
      request(app.getHttpServer())
        .post("/api/v1/auth/signup")
        .send({ ...ALICE, email: `user${i}@example.com` });
    for (let i = 0; i < LIMIT; i++) await attempt(i).expect(201);
    await attempt(99).expect(429);
  });

  it("does not limit routes outside sign-in and sign-up", async () => {
    for (let i = 0; i < LIMIT + 2; i++) {
      await request(app.getHttpServer()).get("/api/v1/health").expect(200);
    }
  });
});
