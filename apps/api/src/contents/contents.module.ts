import { Module } from "@nestjs/common";
import { ContentsController, TagsController } from "./contents.controller.js";
import { ContentsService } from "./contents.service.js";

@Module({
  controllers: [ContentsController, TagsController],
  providers: [ContentsService],
})
export class ContentsModule {}
