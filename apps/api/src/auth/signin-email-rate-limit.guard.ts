import { HttpException, HttpStatus, Inject, Injectable, type CanActivate, type ExecutionContext } from "@nestjs/common";
import { ThrottlerStorage } from "@nestjs/throttler";
import type { Request, Response } from "express";
import { ENV } from "../config/config.module.js";
import type { Env } from "../config/env.js";

const MINUTE = 60_000;

/**
 * Limits sign-in attempts per email address, on top of the per-address limit.
 * Password guessing against one account stays slow even when the attacker
 * changes IP address, or when the visitor's address can't be trusted (e.g.
 * behind a proxy that isn't set up right).
 *
 * Trade-off: someone who knows your email can make sign-in refuse you for up
 * to a minute. That's the usual price of protecting the account itself.
 *
 * Same in-memory store as the other limits: per server, reset on restart.
 */
@Injectable()
export class SigninEmailRateLimitGuard implements CanActivate {
  constructor(
    @Inject(ThrottlerStorage) private readonly storage: ThrottlerStorage,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const http = context.switchToHttp();
    const email: unknown = http.getRequest<Request>().body?.email;
    // Not an email at all: validation answers 400 right after this.
    if (typeof email !== "string") return true;
    const key = `signin-email:${email.trim().toLowerCase()}`;
    const limit = this.env.AUTH_RATE_LIMIT_PER_MINUTE;
    const record = await this.storage.increment(key, MINUTE, limit, MINUTE, "signin-email");
    if (record.isBlocked) {
      http.getResponse<Response>().setHeader("Retry-After", String(record.timeToBlockExpire));
      throw new HttpException("Too many attempts, try again in a minute", HttpStatus.TOO_MANY_REQUESTS);
    }
    return true;
  }
}
