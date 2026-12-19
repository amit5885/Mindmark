import type { INestApplication } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { eq } from "drizzle-orm";
import request from "supertest";
import { ROTATION_GRACE_MS, SESSION_TTL_MS } from "../src/auth/auth.constants.js";
import { SessionsService } from "../src/auth/sessions.service.js";
import { sessions, users } from "../src/database/schema/index.js";
import { ALICE, createTestApp, setCookie } from "./test-app.js";
import { connectTestDb, truncateAll, type TestDb } from "./test-db.js";

const SIGNUP = "/api/v1/auth/signup";
const SIGNIN = "/api/v1/auth/signin";
const REFRESH = "/api/v1/auth/refresh";
const LOGOUT = "/api/v1/auth/logout";
const ME = "/api/v1/auth/me";

describe("auth (e2e)", () => {
  let app: INestApplication;
  let t: TestDb;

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
  });

  /** Waits until `n` queries are blocked waiting for a row lock. */
  async function waitForBlockedQueries(n: number): Promise<void> {
    for (let i = 0; i < 100; i++) {
      const { rows } = await t.pool.query<{ waiting: number }>(
        "SELECT count(*)::int AS waiting FROM pg_locks WHERE NOT granted",
      );
      if (rows[0]!.waiting >= n) return;
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    throw new Error(`expected ${n} blocked queries`);
  }

  const http = () => request(app.getHttpServer());
  /** A cookie-keeping client, like a browser. */
  const browser = () => request.agent(app.getHttpServer());

  async function signedUpBrowser() {
    const agent = browser();
    const res = await agent.post(SIGNUP).send(ALICE).expect(201);
    return { agent, res, refresh: setCookie(res, "mm_refresh")!.value };
  }

  describe("signup", () => {
    it("creates the account, signs it in, and returns the public user only", async () => {
      const res = await http()
        .post(SIGNUP)
        .send({ ...ALICE, email: "  Alice@Example.COM " })
        .expect(201);

      expect(res.body).toEqual({
        user: {
          id: expect.stringMatching(/^[0-9a-f-]{36}$/),
          email: "alice@example.com",
          displayName: "Alice",
          createdAt: expect.any(String),
        },
      });
      expect(JSON.stringify(res.body)).not.toMatch(/password|hash|token/i);

      const [row] = await t.db.select().from(users);
      expect(row!.passwordHash).toMatch(/^\$argon2id\$/);
      expect(row!.passwordHash).not.toContain(ALICE.password);
    });

    it("sets both cookies httpOnly + SameSite=Strict, each on its own path", async () => {
      const res = await http().post(SIGNUP).send(ALICE).expect(201);
      const access = setCookie(res, "mm_access")!;
      const refresh = setCookie(res, "mm_refresh")!;

      for (const cookie of [access, refresh]) {
        expect(cookie.attributes.httponly).toBe(true);
        expect(cookie.attributes.samesite).toBe("Strict");
        // Not production, so not Secure (plain http on localhost).
        expect(cookie.attributes.secure).toBeUndefined();
      }
      expect(access.attributes.path).toBe("/api");
      expect(access.attributes["max-age"]).toBe("900");
      expect(refresh.attributes.path).toBe("/api/v1/auth");
      const expires = Date.parse(refresh.attributes.expires as string);
      expect(expires - Date.now()).toBeGreaterThan(SESSION_TTL_MS - 60_000);
    });

    it("stores only a hash of the refresh token", async () => {
      const { refresh } = await signedUpBrowser();
      const [session] = await t.db.select().from(sessions);
      const secret = refresh.split(".")[1]!;
      expect(session!.tokenHash).toMatch(/^[0-9a-f]{64}$/);
      expect(JSON.stringify(session)).not.toContain(secret);
    });

    it("signs the new user in right away", async () => {
      const { agent } = await signedUpBrowser();
      const res = await agent.get(ME).expect(200);
      expect(res.body.user.email).toBe(ALICE.email);
    });

    it("refuses a second account with the same email, whatever its case", async () => {
      await http().post(SIGNUP).send(ALICE).expect(201);
      const res = await http()
        .post(SIGNUP)
        .send({ ...ALICE, email: "ALICE@example.com" })
        .expect(409);
      expect(res.body).toEqual({
        statusCode: 409,
        error: "Conflict",
        message: "An account with this email already exists",
      });
    });

    it("creates exactly one account when the same email signs up twice at once", async () => {
      const results = await Promise.all(
        Array.from({ length: 5 }, () => http().post(SIGNUP).send(ALICE)),
      );
      const statuses = results.map((r) => r.status).sort();
      expect(statuses).toEqual([201, 409, 409, 409, 409]);
      expect(await t.db.select().from(users)).toHaveLength(1);
    });

    it("rejects invalid input with one detail per field", async () => {
      const res = await http()
        .post(SIGNUP)
        .send({ email: "nope", password: "short" })
        .expect(400);
      expect(res.body).toMatchObject({ message: "Validation failed" });
      expect(res.body.details.map((d: { field: string }) => d.field)).toEqual([
        "email",
        "password",
        "displayName",
      ]);
    });
  });

  describe("signin", () => {
    beforeEach(async () => {
      await http().post(SIGNUP).send(ALICE).expect(201);
    });

    it("signs in with the right password, ignoring email case", async () => {
      const agent = browser();
      const res = await agent
        .post(SIGNIN)
        .send({ email: "ALICE@example.com", password: ALICE.password })
        .expect(200);
      expect(res.body.user.email).toBe(ALICE.email);
      expect(setCookie(res, "mm_access")).toBeDefined();
      await agent.get(ME).expect(200);
    });

    it("gives the same answer for a wrong password and an unknown email", async () => {
      const wrongPassword = await http()
        .post(SIGNIN)
        .send({ email: ALICE.email, password: "wrong-password" })
        .expect(401);
      const unknownEmail = await http()
        .post(SIGNIN)
        .send({ email: "nobody@example.com", password: "wrong-password" })
        .expect(401);
      expect(wrongPassword.body).toEqual(unknownEmail.body);
      expect(wrongPassword.body.message).toBe("Invalid email or password");
      expect(setCookie(wrongPassword, "mm_access")).toBeUndefined();
    });

    it("starts a separate session per sign-in (one per device)", async () => {
      await http().post(SIGNIN).send({ email: ALICE.email, password: ALICE.password });
      await http().post(SIGNIN).send({ email: ALICE.email, password: ALICE.password });
      expect(await t.db.select().from(sessions)).toHaveLength(3);
    });
  });

  describe("protected routes", () => {
    it("refuses requests without the access cookie", async () => {
      const res = await http().get(ME).expect(401);
      expect(res.body).toEqual({
        statusCode: 401,
        error: "Unauthorized",
        message: "Not signed in",
      });
    });

    it("refuses a tampered, foreign-signed, expired or unsigned token", async () => {
      const { res } = await signedUpBrowser();
      const good = setCookie(res, "mm_access")!.value;
      const userId = res.body.user.id as string;
      const jwt = app.get(JwtService);
      const [header, payload] = good.split(".");

      const forged = [
        `${header}.${payload}.${"A".repeat(43)}`, // tampered signature
        new JwtService({ secret: "another-secret-that-is-long-enough!!" }).sign({
          sub: userId,
        }),
        await jwt.signAsync({ sub: userId }, { expiresIn: -10 }), // expired
        `${Buffer.from('{"alg":"none","typ":"JWT"}').toString("base64url")}.${payload}.`,
        await jwt.signAsync({ sub: "not-a-uuid" }),
      ];
      for (const token of forged) {
        await http().get(ME).set("Cookie", `mm_access=${token}`).expect(401);
      }
      await http().get(ME).set("Cookie", `mm_access=${good}`).expect(200);
    });

    it("refuses a valid token whose account was deleted", async () => {
      const { agent } = await signedUpBrowser();
      await t.db.delete(users);
      await agent.get(ME).expect(401);
    });
  });

  describe("refresh", () => {
    it("swaps the refresh token for a new one and issues a new access token", async () => {
      const { agent, refresh } = await signedUpBrowser();
      const res = await agent.post(REFRESH).expect(200);
      const next = setCookie(res, "mm_refresh")!.value;
      expect(next).not.toBe(refresh);
      expect(next.split(".")[0]).toBe(refresh.split(".")[0]); // same session
      expect(setCookie(res, "mm_access")).toBeDefined();
      expect(res.body.user.email).toBe(ALICE.email);
      await agent.get(ME).expect(200);
    });

    it("refuses without a refresh cookie, or with a malformed one", async () => {
      await http().post(REFRESH).expect(401);
      await http().post(REFRESH).set("Cookie", "mm_refresh=garbage").expect(401);
    });

    it("ends the session when a replaced token is reused later (stolen token)", async () => {
      const { refresh } = await signedUpBrowser();
      const service = app.get(SessionsService);
      const rotated = await service.rotate(refresh);

      // Well after the grace period, someone presents the old token.
      const later = new Date(Date.now() + ROTATION_GRACE_MS + 1_000);
      await expect(service.rotate(refresh, later)).rejects.toMatchObject({
        status: 401,
      });
      // The session is gone: even the newest token no longer works.
      expect(await t.db.select().from(sessions)).toHaveLength(0);
      await expect(service.rotate(rotated.refreshToken, later)).rejects.toMatchObject({
        status: 401,
      });
    });

    it("tolerates the just-replaced token for a moment (two tabs), without ending the session", async () => {
      const { refresh } = await signedUpBrowser();
      const service = app.get(SessionsService);
      const rotated = await service.rotate(refresh);

      await expect(service.rotate(refresh)).rejects.toMatchObject({
        status: 401,
        message: "Session was just refreshed, retry",
      });
      await expect(service.rotate(rotated.refreshToken)).resolves.toMatchObject({
        userId: rotated.userId,
      });
    });

    it("rotates only once when the same token is refreshed twice at the same moment", async () => {
      const { refresh } = await signedUpBrowser();
      const sessionId = refresh.split(".")[0]!;

      // Force the race every time: hold a lock on the session row, start
      // both refreshes, wait until Postgres shows both waiting on that lock,
      // then release it so they run against each other.
      const blocker = await t.pool.connect();
      let results: request.Response[];
      try {
        await blocker.query("BEGIN");
        await blocker.query("SELECT 1 FROM sessions WHERE id = $1 FOR UPDATE", [
          sessionId,
        ]);
        const pending = [1, 2].map(() =>
          http()
            .post(REFRESH)
            .set("Cookie", `mm_refresh=${encodeURIComponent(refresh)}`)
            .then((r) => r),
        );
        await waitForBlockedQueries(2);
        await blocker.query("COMMIT");
        results = await Promise.all(pending);
      } finally {
        blocker.release();
      }

      expect(results.map((r) => r.status).sort()).toEqual([200, 401]);
      const winner = results.find((r) => r.status === 200)!;
      const loser = results.find((r) => r.status === 401)!;
      expect(loser.body).toEqual({
        statusCode: 401,
        error: "Unauthorized",
        message: "Session was just refreshed, retry",
        details: { retry: true },
      });

      // The session survived, and the winner's token keeps working.
      const next = setCookie(winner, "mm_refresh")!.value;
      await http()
        .post(REFRESH)
        .set("Cookie", `mm_refresh=${encodeURIComponent(next)}`)
        .expect(200);
    });

    it("refuses and deletes an expired session", async () => {
      const { refresh } = await signedUpBrowser();
      await t.db.update(sessions).set({ expiresAt: new Date(Date.now() - 1000) });
      const res = await http()
        .post(REFRESH)
        .set("Cookie", `mm_refresh=${encodeURIComponent(refresh)}`)
        .expect(401);
      expect(res.body.message).toBe("Session expired");
      expect(await t.db.select().from(sessions)).toHaveLength(0);
    });

    it("cleans up a user's expired sessions when they sign in again", async () => {
      await signedUpBrowser();
      await t.db.update(sessions).set({ expiresAt: new Date(Date.now() - 1000) });
      await http().post(SIGNIN).send({ email: ALICE.email, password: ALICE.password });
      const rows = await t.db.select().from(sessions);
      expect(rows).toHaveLength(1);
      expect(rows[0]!.expiresAt.getTime()).toBeGreaterThan(Date.now());
    });
  });

  describe("logout", () => {
    it("ends the session and clears both cookies", async () => {
      const { agent, refresh } = await signedUpBrowser();
      const res = await agent.post(LOGOUT).expect(204);

      for (const name of ["mm_access", "mm_refresh"]) {
        const cleared = setCookie(res, name)!;
        expect(cleared.value).toBe("");
        expect(Date.parse(cleared.attributes.expires as string)).toBeLessThan(Date.now());
      }
      expect(await t.db.select().from(sessions)).toHaveLength(0);
      await agent.get(ME).expect(401);
      await http()
        .post(REFRESH)
        .set("Cookie", `mm_refresh=${encodeURIComponent(refresh)}`)
        .expect(401);
    });

    it("succeeds when already signed out", async () => {
      await http().post(LOGOUT).expect(204);
    });

    it("does not end a session given only its id with a wrong secret", async () => {
      const { refresh } = await signedUpBrowser();
      const sessionId = refresh.split(".")[0]!;
      await http()
        .post(LOGOUT)
        .set("Cookie", `mm_refresh=${sessionId}.${"A".repeat(43)}`)
        .expect(204);
      const rows = await t.db.select().from(sessions).where(eq(sessions.id, sessionId));
      expect(rows).toHaveLength(1);
    });

    it("ends only this device's session", async () => {
      const laptop = await signedUpBrowser();
      const phone = browser();
      await phone.post(SIGNIN).send({ email: ALICE.email, password: ALICE.password });

      await laptop.agent.post(LOGOUT).expect(204);
      await laptop.agent.get(ME).expect(401);
      await phone.get(ME).expect(200);
      await phone.post(REFRESH).expect(200);
    });
  });
});
