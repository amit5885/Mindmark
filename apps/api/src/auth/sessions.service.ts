import { Inject, Injectable, Logger, UnauthorizedException } from "@nestjs/common";
import { and, eq, lt, or } from "drizzle-orm";
import { DB, type Database } from "../database/database.module.js";
import { sessions } from "../database/schema/index.js";
import { ROTATION_GRACE_MS, SESSION_TTL_MS } from "./auth.constants.js";
import {
  formatRefreshToken,
  hashSecret,
  newSecret,
  parseRefreshToken,
  sameHash,
} from "./refresh-token.js";

export interface IssuedSession {
  userId: string;
  refreshToken: string;
  expiresAt: Date;
}

type RotateOutcome =
  | { kind: "rotated"; session: IssuedSession }
  | { kind: "rejected"; message: string; retry?: true };

/**
 * Creates, rotates and ends login sessions (refresh tokens).
 *
 * Rotation: every refresh replaces the token. Presenting an older token
 * means it was copied, so the whole session is ended: whoever stole it and
 * the real user both have to log in again, and the thief is locked out.
 */
@Injectable()
export class SessionsService {
  private readonly logger = new Logger(SessionsService.name);

  constructor(@Inject(DB) private readonly db: Database) {}

  async create(userId: string, now = new Date()): Promise<IssuedSession> {
    const secret = newSecret();
    const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);
    // Housekeeping: drop this user's sessions that have run out.
    await this.db
      .delete(sessions)
      .where(and(eq(sessions.userId, userId), lt(sessions.expiresAt, now)));
    const [session] = await this.db
      .insert(sessions)
      .values({ userId, tokenHash: hashSecret(secret), expiresAt })
      .returning({ id: sessions.id });
    return {
      userId,
      refreshToken: formatRefreshToken({ sessionId: session!.id, secret }),
      expiresAt,
    };
  }

  /** Swaps a valid refresh token for a new one. Throws 401 otherwise. */
  async rotate(rawToken: unknown, now = new Date()): Promise<IssuedSession> {
    const token = parseRefreshToken(rawToken);
    if (!token) throw new UnauthorizedException("Not signed in");

    // The transaction returns an outcome instead of throwing: throwing would
    // roll back the deletes below (expired or stolen sessions must stay gone).
    const outcome = await this.db.transaction(async (tx): Promise<RotateOutcome> => {
      // Lock the row: a concurrent refresh of the same session waits here,
      // then sees the rotated hash instead of rotating a second time.
      const [session] = await tx
        .select()
        .from(sessions)
        .where(eq(sessions.id, token.sessionId))
        .for("update");
      if (!session) return { kind: "rejected", message: "Not signed in" };

      if (session.expiresAt <= now) {
        await tx.delete(sessions).where(eq(sessions.id, session.id));
        return { kind: "rejected", message: "Session expired" };
      }

      const presented = hashSecret(token.secret);

      if (sameHash(presented, session.tokenHash)) {
        const secret = newSecret();
        const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);
        await tx
          .update(sessions)
          .set({
            tokenHash: hashSecret(secret),
            previousTokenHash: session.tokenHash,
            rotatedAt: now,
            expiresAt,
          })
          .where(eq(sessions.id, session.id));
        return {
          kind: "rotated",
          session: {
            userId: session.userId,
            refreshToken: formatRefreshToken({ sessionId: session.id, secret }),
            expiresAt,
          },
        };
      }

      const justRotated =
        session.rotatedAt !== null &&
        now.getTime() - session.rotatedAt.getTime() < ROTATION_GRACE_MS;
      if (justRotated && sameHash(presented, session.previousTokenHash)) {
        // Another tab won the race moments ago; its new cookie is already in
        // the browser. Reject this one without ending the session.
        return { kind: "rejected", message: "Session was just refreshed, retry", retry: true };
      }

      await tx.delete(sessions).where(eq(sessions.id, session.id));
      this.logger.warn(
        `Refresh token reuse detected; ended session ${session.id} of user ${session.userId}`,
      );
      return { kind: "rejected", message: "Not signed in" };
    });

    if (outcome.kind === "rejected") {
      // details.retry tells the website to simply retry, not to sign out.
      throw new UnauthorizedException(
        outcome.retry ? { message: outcome.message, details: { retry: true } } : outcome.message,
      );
    }
    return outcome.session;
  }

  /**
   * Ends the session the token belongs to. Needs the token's secret (current
   * or just-replaced), not only the session id. Unknown tokens are ignored.
   */
  async revoke(rawToken: unknown): Promise<void> {
    const token = parseRefreshToken(rawToken);
    if (!token) return;
    const presented = hashSecret(token.secret);
    await this.db
      .delete(sessions)
      .where(
        and(
          eq(sessions.id, token.sessionId),
          or(
            eq(sessions.tokenHash, presented),
            eq(sessions.previousTokenHash, presented),
          ),
        ),
      );
  }
}
