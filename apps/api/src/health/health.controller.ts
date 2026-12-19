import {
  Controller,
  Get,
  Inject,
  Logger,
  ServiceUnavailableException,
} from "@nestjs/common";
import { sql } from "drizzle-orm";
import { Public } from "../auth/auth.guard.js";
import { describeError } from "../common/describe-error.js";
import { DB, type Database } from "../database/database.module.js";

export const DB_CHECK_TIMEOUT_MS = 2_000;

export interface HealthStatus {
  status: "ok";
  database: "up";
}

/**
 * GET /api/v1/health: 200 when the API can reach the database, 503 when it
 * cannot. Used by humans, uptime monitors and deploy platforms.
 */
@Public()
@Controller("health")
export class HealthController {
  private readonly logger = new Logger(HealthController.name);

  constructor(@Inject(DB) private readonly db: Database) {}

  @Get()
  async check(): Promise<HealthStatus> {
    try {
      await withTimeout(this.db.execute(sql`SELECT 1`), DB_CHECK_TIMEOUT_MS);
    } catch (error) {
      this.logger.warn(`Database check failed: ${describeError(error)}`);
      throw new ServiceUnavailableException("Database is unreachable");
    }
    return { status: "ok", database: "up" };
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`timed out after ${ms} ms`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}
