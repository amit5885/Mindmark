import type { INestApplication } from "@nestjs/common";
import { Test, type TestingModuleBuilder } from "@nestjs/testing";
import type { Response } from "supertest";
import { AppModule } from "../src/app.module.js";
import { configureApp } from "../src/app.setup.js";

/**
 * The real app, wired exactly like main.ts, against the test database.
 * `override` can swap a provider, e.g. a fake AI model so tests cost nothing.
 */
export async function createTestApp(
  override: (builder: TestingModuleBuilder) => TestingModuleBuilder = (builder) => builder,
): Promise<INestApplication> {
  const moduleRef = await override(Test.createTestingModule({ imports: [AppModule] })).compile();
  const app = moduleRef.createNestApplication();
  configureApp(app);
  await app.init();
  return app;
}

export interface ParsedCookie {
  name: string;
  value: string;
  attributes: Record<string, string | true>;
}

/** The Set-Cookie header for `name` in a response, parsed; undefined if absent. */
export function setCookie(res: Response, name: string): ParsedCookie | undefined {
  const header = res.headers["set-cookie"] as unknown as string[] | undefined;
  const raw = header?.find((c) => c.startsWith(`${name}=`));
  if (!raw) return undefined;
  const [pair, ...attrs] = raw.split(";").map((s) => s.trim());
  const value = decodeURIComponent(pair!.slice(name.length + 1));
  const attributes: Record<string, string | true> = {};
  for (const attr of attrs) {
    const [key, ...rest] = attr.split("=");
    attributes[key!.toLowerCase()] = rest.length ? rest.join("=") : true;
  }
  return { name, value, attributes };
}

export const ALICE = {
  email: "alice@example.com",
  password: "alice-password-1",
  displayName: "Alice",
};
