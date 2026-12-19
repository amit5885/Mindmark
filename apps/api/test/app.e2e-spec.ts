import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { createTestApp } from "./test-app.js";

describe("API (e2e)", () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it("GET /api/v1/health reports the database as up, without signing in", async () => {
    const res = await request(app.getHttpServer()).get("/api/v1/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok", database: "up" });
  });

  it("answers unknown routes with the standard error body", async () => {
    const res = await request(app.getHttpServer()).get("/api/v1/nope");
    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      statusCode: 404,
      error: "Not Found",
      message: "Cannot GET /api/v1/nope",
    });
  });

  it("serves nothing outside the /api/v1 prefix", async () => {
    const res = await request(app.getHttpServer()).get("/health");
    expect(res.status).toBe(404);
  });

  it("answers malformed JSON with the standard error body", async () => {
    const res = await request(app.getHttpServer())
      .post("/api/v1/auth/signin")
      .set("Content-Type", "application/json")
      .send('{"broken": ');
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ statusCode: 400, error: "Bad Request" });
    expect(typeof res.body.message).toBe("string");
  });
});
