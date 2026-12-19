import { Module } from "@nestjs/common";
import { ContentsModule } from "../contents/contents.module.js";
import { ShareController, SharedController } from "./share.controller.js";
import { ShareService } from "./share.service.js";

@Module({
  imports: [ContentsModule],
  controllers: [ShareController, SharedController],
  providers: [ShareService],
})
export class ShareModule {}
