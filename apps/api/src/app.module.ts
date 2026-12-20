import { Module } from "@nestjs/common";
import { AuthModule } from "./auth/auth.module.js";
import { ChatModule } from "./chat/chat.module.js";
import { ConfigModule } from "./config/config.module.js";
import { ContentsModule } from "./contents/contents.module.js";
import { DatabaseModule } from "./database/database.module.js";
import { HealthController } from "./health/health.controller.js";
import { ShareModule } from "./share/share.module.js";

@Module({
  imports: [ConfigModule, DatabaseModule, AuthModule, ContentsModule, ShareModule, ChatModule],
  controllers: [HealthController],
})
export class AppModule {}
