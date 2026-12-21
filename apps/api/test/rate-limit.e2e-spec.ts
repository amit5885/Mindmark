import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { ALICE, createTestApp } from "./test-app.js";
import { connectTestDb, truncateAll } from "./test-db.js";

// Separate apps with a small limit (the other tests use a large one). The
// limiter counts each route separately, so sign-in and sign-up each get LIMIT.
const LIMIT = 3;

/** A test app built with these environment variables, restored afterwards. */
function appWith(vars: Record<string, string>) {
  const original = Object.fromEntries(Object.keys(vars).map((key) => [key, process.env[key]]));
  let app!: INestApplication;
  beforeAll(async () => {
    const t = connectTestDb();
    await truncateAll(t.db);
    await t.pool.end();
    Object.assign(process.env, vars);
    app = await createTestApp();
  });
  afterAll(async () => {
    for (const [key, value] of Object.entries(original)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    await app.close();
  });
  return () => app;
}

const signin = (app: INestApplication, email: string, ip?: string) => {
  const req = request(app.getHttpServer()).post("/api/v1/auth/signin");
  if (ip) req.set("X-Forwarded-For", ip);
  return req.send({ email, password: "guess" });
};

const signup = (app: INestApplication, i: number, ip?: string) => {
  const req = request(app.getHttpServer()).post("/api/v1/auth/signup");
  if (ip) req.set("X-Forwarded-For", ip);
  return req.send({ ...ALICE, email: `user${i}@example.com` });
};

describe("auth rate limit (e2e)", () => {
  const app = appWith({ AUTH_RATE_LIMIT_PER_MINUTE: String(LIMIT) });

  it("allows a few sign-in attempts per minute, then answers 429", async () => {
    for (let i = 0; i < LIMIT; i++) await signin(app(), `someone${i}@example.com`).expect(401);
    const blocked = await signin(app(), "someone-else@example.com").expect(429);
    expect(blocked.body).toEqual({
      statusCode: 429,
      error: "Too Many Requests",
      message: "Too many attempts, try again in a minute",
    });
    expect(blocked.headers["retry-after"]).toBeDefined();
  });

  it("limits sign-up too, and a faked X-Forwarded-For doesn't get around it", async () => {
    // With no proxy set up (the default) the header is ignored.
    for (let i = 0; i < LIMIT; i++) await signup(app(), i, `203.0.113.${i}`).expect(201);
    await signup(app(), 99, "203.0.113.99").expect(429);
  });

  it("does not limit routes outside sign-in and sign-up", async () => {
    for (let i = 0; i < LIMIT + 2; i++) {
      await request(app().getHttpServer()).get("/api/v1/health").expect(200);
    }
  });
});

describe("auth rate limit behind a proxy (e2e)", () => {
  const app = appWith({ AUTH_RATE_LIMIT_PER_MINUTE: String(LIMIT), TRUST_PROXY: "1" });

  it("counts each visitor's own address, as the proxy reports it", async () => {
    for (let i = 0; i < LIMIT + 2; i++) await signup(app(), i, `198.51.100.${i}`).expect(201);
  });

  it("limits sign-in per email address, whatever address the attempts come from", async () => {
    for (let i = 0; i < LIMIT; i++) await signin(app(), ALICE.email, `192.0.2.${i}`).expect(401);
    // Same account, written differently, from yet another address.
    const blocked = await signin(app(), " ALICE@Example.com", "192.0.2.50").expect(429);
    expect(blocked.body.message).toBe("Too many attempts, try again in a minute");
    expect(blocked.headers["retry-after"]).toBeDefined();
    // Other accounts are not affected.
    await signin(app(), "bob@example.com", "192.0.2.51").expect(401);
  });
});
