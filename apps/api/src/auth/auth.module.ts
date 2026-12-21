import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { JwtModule } from "@nestjs/jwt";
import { PassportModule } from "@nestjs/passport";
import { ThrottlerModule } from "@nestjs/throttler";
import { ENV } from "../config/config.module.js";
import type { Env } from "../config/env.js";
import { AuthController } from "./auth.controller.js";
import { ACCESS_TOKEN_TTL_SECONDS } from "./auth.constants.js";
import { JwtAuthGuard } from "./auth.guard.js";
import { AuthService } from "./auth.service.js";
import { JwtStrategy } from "./jwt.strategy.js";
import { SessionsService } from "./sessions.service.js";
import { SigninEmailRateLimitGuard } from "./signin-email-rate-limit.guard.js";

@Module({
  imports: [
    PassportModule,
    JwtModule.registerAsync({
      inject: [ENV],
      useFactory: (env: Env) => ({
        secret: env.JWT_ACCESS_SECRET,
        signOptions: { algorithm: "HS256", expiresIn: ACCESS_TOKEN_TTL_SECONDS },
      }),
    }),
    // In memory: resets on restart and is per server. Fine for one server;
    // a shared store (e.g. Redis) is needed once there are several.
    ThrottlerModule.forRootAsync({
      inject: [ENV],
      useFactory: (env: Env) => ({
        throttlers: [{ ttl: 60_000, limit: env.AUTH_RATE_LIMIT_PER_MINUTE }],
        errorMessage: "Too many attempts, try again in a minute",
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    SessionsService,
    JwtStrategy,
    SigninEmailRateLimitGuard,
    // Every route in the app requires sign-in unless marked @Public().
    { provide: APP_GUARD, useClass: JwtAuthGuard },
  ],
})
export class AuthModule {}
