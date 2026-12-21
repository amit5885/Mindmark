import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Post,
  Req,
  Res,
  UseGuards,
} from "@nestjs/common";
import { ThrottlerGuard } from "@nestjs/throttler";
import type { Request, Response } from "express";
import { ENV } from "../config/config.module.js";
import type { Env } from "../config/env.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { clearAuthCookies, setAuthCookies } from "./auth.cookies.js";
import { REFRESH_COOKIE } from "./auth.constants.js";
import { CurrentUser, Public } from "./auth.guard.js";
import {
  signinSchema,
  signupSchema,
  type SigninInput,
  type SignupInput,
  type UserResponse,
} from "@mindmark/shared";
import { AuthService, type AuthResult } from "./auth.service.js";
import { SigninEmailRateLimitGuard } from "./signin-email-rate-limit.guard.js";
import type { AuthUser } from "./jwt.strategy.js";

/**
 * Tokens travel only in httpOnly cookies, never in response bodies, so page
 * scripts never see them. Bodies carry the user, for the website to show.
 */
@Controller("auth")
export class AuthController {
  private readonly secureCookies: boolean;

  constructor(
    @Inject(AuthService) private readonly auth: AuthService,
    @Inject(ENV) env: Env,
  ) {
    this.secureCookies = env.NODE_ENV === "production";
  }

  /** Creates an account and signs it in. 201, or 409 if the email is taken. */
  @Public()
  @UseGuards(ThrottlerGuard)
  @Post("signup")
  async signup(
    @Body(new ZodValidationPipe(signupSchema)) input: SignupInput,
    @Res({ passthrough: true }) res: Response,
  ): Promise<UserResponse> {
    return this.respond(res, await this.auth.signup(input));
  }

  /** 200 with the user, or 401 "Invalid email or password". */
  @Public()
  @UseGuards(ThrottlerGuard, SigninEmailRateLimitGuard)
  @Post("signin")
  @HttpCode(200)
  async signin(
    @Body(new ZodValidationPipe(signinSchema)) input: SigninInput,
    @Res({ passthrough: true }) res: Response,
  ): Promise<UserResponse> {
    return this.respond(res, await this.auth.signin(input));
  }

  /** Swaps the refresh cookie for new cookies. 401 if it is not valid. */
  @Public()
  @Post("refresh")
  @HttpCode(200)
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<UserResponse> {
    return this.respond(res, await this.auth.refresh(req.cookies?.[REFRESH_COOKIE]));
  }

  /** Ends this session and clears the cookies. Always 204, even if signed out. */
  @Public()
  @Post("logout")
  @HttpCode(204)
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    await this.auth.logout(req.cookies?.[REFRESH_COOKIE]);
    clearAuthCookies(res, this.secureCookies);
  }

  /** The signed-in user. 401 if not signed in. */
  @Get("me")
  async me(@CurrentUser() { userId }: AuthUser): Promise<UserResponse> {
    return { user: await this.auth.me(userId) };
  }

  private respond(res: Response, result: AuthResult): UserResponse {
    setAuthCookies(
      res,
      {
        accessToken: result.accessToken,
        refreshToken: result.session.refreshToken,
        refreshExpiresAt: result.session.expiresAt,
      },
      this.secureCookies,
    );
    return { user: result.user };
  }
}
