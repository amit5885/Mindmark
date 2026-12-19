import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import { eq } from "drizzle-orm";
import { ContentsService, type ContentPage } from "../contents/contents.service.js";
import type { ListContentsQuery } from "../contents/contents.schemas.js";
import { DB, type Database } from "../database/database.module.js";
import { shareLinks, users } from "../database/schema/index.js";
import { isShareToken, newShareToken } from "./share-token.js";

export interface ShareStatus {
  shared: boolean;
  token: string | null;
  sharedSince: string | null;
}

/** What a visitor sees: the owner's display name (never the email) and cards. */
export interface SharedCollection extends ContentPage {
  owner: { displayName: string };
}

const NOT_FOUND = "Share link not found";

@Injectable()
export class ShareService {
  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(ContentsService) private readonly contents: ContentsService,
  ) {}

  async status(userId: string): Promise<ShareStatus> {
    const [link] = await this.db
      .select()
      .from(shareLinks)
      .where(eq(shareLinks.userId, userId));
    return link
      ? { shared: true, token: link.token, sharedSince: link.createdAt.toISOString() }
      : { shared: false, token: null, sharedSince: null };
  }

  /**
   * Turns sharing on. Idempotent: if it's already on, the existing link is
   * kept. Two requests at once can't create two links: user_id is the
   * primary key, so the second insert does nothing and both read the winner.
   */
  async enable(userId: string): Promise<ShareStatus> {
    await this.db
      .insert(shareLinks)
      .values({ userId, token: newShareToken() })
      .onConflictDoNothing({ target: shareLinks.userId });
    return this.status(userId);
  }

  /** Turns sharing off; the link stops working immediately. Idempotent. */
  async disable(userId: string): Promise<void> {
    await this.db.delete(shareLinks).where(eq(shareLinks.userId, userId));
  }

  /** Public: the collection behind a token, or 404. */
  async view(token: string, query: ListContentsQuery): Promise<SharedCollection> {
    if (!isShareToken(token)) throw new NotFoundException(NOT_FOUND);
    const [owner] = await this.db
      .select({ id: users.id, displayName: users.displayName })
      .from(shareLinks)
      .innerJoin(users, eq(users.id, shareLinks.userId))
      .where(eq(shareLinks.token, token));
    if (!owner) throw new NotFoundException(NOT_FOUND);
    const page = await this.contents.list(owner.id, query);
    return { owner: { displayName: owner.displayName }, ...page };
  }
}
