import { Module } from "@nestjs/common";
import { ContentsController, TagsController } from "./contents.controller.js";
import { ContentsService } from "./contents.service.js";

@Module({
  controllers: [ContentsController, TagsController],
  providers: [ContentsService],
  // The share module shows a user's cards on their public page.
  exports: [ContentsService],
})
export class ContentsModule {}
