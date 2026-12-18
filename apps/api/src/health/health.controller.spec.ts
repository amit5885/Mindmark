import { ServiceUnavailableException } from "@nestjs/common";
import type { Database } from "../database/database.module.js";
import { DB_CHECK_TIMEOUT_MS, HealthController } from "./health.controller.js";

function controllerWith(execute: () => Promise<unknown>): HealthController {
  return new HealthController({ execute } as unknown as Database);
}

describe("HealthController", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("reports ok when the database answers", async () => {
    const controller = controllerWith(() => Promise.resolve({ rows: [] }));
    await expect(controller.check()).resolves.toEqual({
      status: "ok",
      database: "up",
    });
  });

  it("returns 503 when the database query fails", async () => {
    const controller = controllerWith(() =>
      Promise.reject(new Error("connect ECONNREFUSED")),
    );
    await expect(controller.check()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it("returns 503 when the database does not answer in time", async () => {
    vi.useFakeTimers();
    const controller = controllerWith(() => new Promise(() => {}));
    const result = expect(controller.check()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    await vi.advanceTimersByTimeAsync(DB_CHECK_TIMEOUT_MS);
    await result;
  });
});
