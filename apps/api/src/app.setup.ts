import type { INestApplication } from "@nestjs/common";
import { AllExceptionsFilter } from "./common/all-exceptions.filter.js";

export const API_PREFIX = "api/v1";

/**
 * App-wide settings, shared by main.ts and the end-to-end tests so the tests
 * run exactly the app that ships.
 */
export function configureApp(app: INestApplication): void {
  app.setGlobalPrefix(API_PREFIX);
  app.useGlobalFilters(new AllExceptionsFilter());
  app.enableShutdownHooks();
}
