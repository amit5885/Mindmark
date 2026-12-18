import {
  Global,
  Inject,
  Logger,
  Module,
  type OnApplicationShutdown,
  type OnModuleInit,
} from "@nestjs/common";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import pg from "pg";
import { describeError } from "../common/describe-error.js";
import { ENV } from "../config/config.module.js";
import type { Env } from "../config/env.js";
import * as schema from "./schema/index.js";

/** Injection token for the Drizzle database (type `Database`). */
export const DB = Symbol("DB");
const PG_POOL = Symbol("PG_POOL");

export type Database = NodePgDatabase<typeof schema>;

@Global()
@Module({
  providers: [
    {
      provide: PG_POOL,
      inject: [ENV],
      useFactory: (env: Env) =>
        new pg.Pool({
          connectionString: env.DATABASE_URL,
          max: 10,
          // Give up on a connection attempt instead of hanging forever.
          connectionTimeoutMillis: 5_000,
        }),
    },
    {
      provide: DB,
      inject: [PG_POOL],
      useFactory: (pool: pg.Pool): Database => drizzle({ client: pool, schema }),
    },
  ],
  exports: [DB],
})
export class DatabaseModule implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger(DatabaseModule.name);

  constructor(@Inject(PG_POOL) private readonly pool: pg.Pool) {
    // An idle connection can fail (e.g. the database restarts). Without a
    // listener, pg's "error" event would crash the whole process.
    this.pool.on("error", (error) =>
      this.logger.error(`Idle database connection failed: ${error.message}`),
    );
  }

  /** Fail fast: refuse to start if the database is unreachable. */
  async onModuleInit(): Promise<void> {
    try {
      await this.pool.query("SELECT 1");
    } catch (error) {
      throw new Error(
        `Cannot connect to the database: ${describeError(error)}`,
      );
    }
  }

  async onApplicationShutdown(): Promise<void> {
    await this.pool.end();
    this.logger.log("Database connections closed");
  }
}
