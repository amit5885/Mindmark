import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import { CurrentUser } from "../auth/auth.guard.js";
import type { AuthUser } from "../auth/jwt.strategy.js";
import { IdPipe } from "../common/uuid.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import {
  createContentSchema,
  listContentsQuerySchema,
  updateContentSchema,
  type CreateContentInput,
  type ListContentsQuery,
  type UpdateContentInput,
} from "./contents.schemas.js";
import {
  ContentsService,
  type ContentPage,
  type ContentView,
  type TagView,
} from "./contents.service.js";

const cardId = new IdPipe("Card not found");

/** The signed-in user's cards. Every route requires sign-in. */
@Controller("contents")
export class ContentsController {
  constructor(@Inject(ContentsService) private readonly contents: ContentsService) {}

  /** 201 with the card; 409 with details.existingId if the link is already saved. */
  @Post()
  async create(
    @CurrentUser() { userId }: AuthUser,
    @Body(new ZodValidationPipe(createContentSchema)) input: CreateContentInput,
  ): Promise<{ content: ContentView }> {
    return { content: await this.contents.create(userId, input) };
  }

  /** Newest first, a page at a time. Filters: ?tag=ai&type=youtube */
  @Get()
  list(
    @CurrentUser() { userId }: AuthUser,
    @Query(new ZodValidationPipe(listContentsQuerySchema)) query: ListContentsQuery,
  ): Promise<ContentPage> {
    return this.contents.list(userId, query);
  }

  @Get(":id")
  async get(
    @CurrentUser() { userId }: AuthUser,
    @Param("id", cardId) id: string,
  ): Promise<{ content: ContentView }> {
    return { content: await this.contents.get(userId, id) };
  }

  /** Change title, type and/or tags (tags are replaced, not added to). */
  @Patch(":id")
  async update(
    @CurrentUser() { userId }: AuthUser,
    @Param("id", cardId) id: string,
    @Body(new ZodValidationPipe(updateContentSchema)) input: UpdateContentInput,
  ): Promise<{ content: ContentView }> {
    return { content: await this.contents.update(userId, id, input) };
  }

  @Delete(":id")
  @HttpCode(204)
  async remove(
    @CurrentUser() { userId }: AuthUser,
    @Param("id", cardId) id: string,
  ): Promise<void> {
    await this.contents.remove(userId, id);
  }
}

/** The signed-in user's tags, e.g. for the sidebar. */
@Controller("tags")
export class TagsController {
  constructor(@Inject(ContentsService) private readonly contents: ContentsService) {}

  @Get()
  async list(@CurrentUser() { userId }: AuthUser): Promise<{ tags: TagView[] }> {
    return { tags: await this.contents.listTags(userId) };
  }
}
