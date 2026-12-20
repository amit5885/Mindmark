import { HttpException, HttpStatus, Inject, Injectable, type CanActivate, type ExecutionContext } from "@nestjs/common";
import { ThrottlerStorage } from "@nestjs/throttler";
import type { Request, Response } from "express";
import { ENV } from "../config/config.module.js";
import type { Env } from "../config/env.js";
import type { AuthUser } from "../auth/jwt.strategy.js";

const MINUTE = 60_000;

/**
 * Limits questions per user (not per address, as sign-in does): each one
 * costs money. Uses the throttler's in-memory store, so the same caveat
 * applies: per server, reset on restart.
 */
@Injectable()
export class ChatRateLimitGuard implements CanActivate {
  constructor(
    @Inject(ThrottlerStorage) private readonly storage: ThrottlerStorage,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const http = context.switchToHttp();
    const { userId } = http.getRequest<Request & { user: AuthUser }>().user;
    const limit = this.env.CHAT_RATE_LIMIT_PER_MINUTE;
    const record = await this.storage.increment(`chat:${userId}`, MINUTE, limit, MINUTE, "chat");
    if (record.isBlocked) {
      http.getResponse<Response>().setHeader("Retry-After", String(record.timeToBlockExpire));
      throw new HttpException("Too many questions, try again in a minute", HttpStatus.TOO_MANY_REQUESTS);
    }
    return true;
  }
}
