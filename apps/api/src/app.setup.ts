import type { INestApplication } from "@nestjs/common";
import type { NestExpressApplication } from "@nestjs/platform-express";
import cookieParser from "cookie-parser";
import { AllExceptionsFilter } from "./common/all-exceptions.filter.js";
import { ENV } from "./config/config.module.js";
import type { Env } from "./config/env.js";

export const API_PREFIX = "api/v1";

/**
 * App-wide settings, shared by main.ts and the end-to-end tests so the tests
 * run exactly the app that ships.
 */
export function configureApp(app: INestApplication): void {
  // Express reads the visitor's address through this many proxies (see env.ts).
  (app as NestExpressApplication).set("trust proxy", app.get<Env>(ENV).TRUST_PROXY);
  app.setGlobalPrefix(API_PREFIX);
  app.use(cookieParser());
  app.useGlobalFilters(new AllExceptionsFilter());
  app.enableShutdownHooks();
}
