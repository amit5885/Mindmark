import {
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Inject,
  Param,
  Post,
  Query,
} from "@nestjs/common";
import { CurrentUser, Public } from "../auth/auth.guard.js";
import type { AuthUser } from "../auth/jwt.strategy.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import {
  listContentsQuerySchema,
  type ListContentsQuery,
  type SharedCollection,
  type ShareStatus,
} from "@mindmark/shared";
import { ShareService } from "./share.service.js";

/** The signed-in user's share link: see it, turn it on, turn it off. */
@Controller("share")
export class ShareController {
  constructor(@Inject(ShareService) private readonly share: ShareService) {}

  @Get()
  status(@CurrentUser() { userId }: AuthUser): Promise<ShareStatus> {
    return this.share.status(userId);
  }

  @Post()
  @HttpCode(200)
  enable(@CurrentUser() { userId }: AuthUser): Promise<ShareStatus> {
    return this.share.enable(userId);
  }

  @Delete()
  @HttpCode(204)
  async disable(@CurrentUser() { userId }: AuthUser): Promise<void> {
    await this.share.disable(userId);
  }
}

/** Public, read-only view of a shared collection. No sign-in needed. */
@Public()
@Controller("shared")
export class SharedController {
  constructor(@Inject(ShareService) private readonly share: ShareService) {}

  @Get(":token")
  // Never kept by browsers or proxies, so turning sharing off takes effect
  // at once; kept out of search engines; and the secret token in the address
  // is never passed on to other sites.
  @Header("Cache-Control", "no-store")
  @Header("X-Robots-Tag", "noindex, nofollow")
  @Header("Referrer-Policy", "no-referrer")
  view(
    @Param("token") token: string,
    @Query(new ZodValidationPipe(listContentsQuerySchema)) query: ListContentsQuery,
  ): Promise<SharedCollection> {
    return this.share.view(token, query);
  }
}
