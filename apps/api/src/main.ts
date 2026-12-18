import { Logger } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module.js";
import { configureApp } from "./app.setup.js";
import { describeError } from "./common/describe-error.js";
import { parseEnv } from "./config/env.js";
import { loadEnvFile } from "./config/load-env-file.js";

const logger = new Logger("Bootstrap");

async function bootstrap(): Promise<void> {
  loadEnvFile();
  // Checked before Nest starts, so a bad config gives one clear message.
  const env = parseEnv(process.env);

  // abortOnError: false makes startup errors (e.g. no database) throw
  // normally, so they are logged below, instead of Nest calling process.abort().
  const app = await NestFactory.create(AppModule, { abortOnError: false });
  configureApp(app);

  await app.listen(env.PORT);
  logger.log(`API listening on http://localhost:${env.PORT}`);
}

try {
  await bootstrap();
} catch (error) {
  logger.error(describeError(error));
  process.exit(1);
}
