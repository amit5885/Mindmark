import { Inject, Injectable } from "@nestjs/common";
import { PassportStrategy } from "@nestjs/passport";
import type { Request } from "express";
import { ExtractJwt, Strategy } from "passport-jwt";
import { ENV } from "../config/config.module.js";
import type { Env } from "../config/env.js";
import { ACCESS_COOKIE } from "./auth.constants.js";

/** Attached to the request once the access token checks out. */
export interface AuthUser {
  userId: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Reads the access token from its cookie and verifies signature and expiry. */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, "jwt") {
  constructor(@Inject(ENV) env: Env) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        (req: Request) => {
          const token: unknown = req.cookies?.[ACCESS_COOKIE];
          return typeof token === "string" ? token : null;
        },
      ]),
      secretOrKey: env.JWT_ACCESS_SECRET,
      // Pin the algorithm, so a forged token can't pick a weaker one.
      algorithms: ["HS256"],
      ignoreExpiration: false,
    });
  }

  validate(payload: { sub?: unknown }): AuthUser | false {
    if (typeof payload.sub !== "string" || !UUID.test(payload.sub)) return false;
    return { userId: payload.sub };
  }
}
