import type { CookieOptions, Response } from "express";
import { API_PREFIX } from "../app.setup.js";
import {
  ACCESS_COOKIE,
  ACCESS_TOKEN_TTL_SECONDS,
  REFRESH_COOKIE,
} from "./auth.constants.js";

/**
 * Both cookies are:
 * - httpOnly: page scripts can't read them, so an XSS bug can't steal them;
 * - SameSite=Strict: browsers never send them on requests from other sites,
 *   which is our protection against CSRF (website and API share a domain);
 * - Secure in production: only sent over HTTPS.
 * The refresh cookie is only sent to the auth routes, nowhere else.
 */
function baseOptions(secure: boolean): CookieOptions {
  return { httpOnly: true, sameSite: "strict", secure };
}

const ACCESS_PATH = `/${API_PREFIX.split("/")[0]}`; // "/api"
const REFRESH_PATH = `/${API_PREFIX}/auth`; // "/api/v1/auth"

export function setAuthCookies(
  res: Response,
  tokens: { accessToken: string; refreshToken: string; refreshExpiresAt: Date },
  secure: boolean,
): void {
  res.cookie(ACCESS_COOKIE, tokens.accessToken, {
    ...baseOptions(secure),
    path: ACCESS_PATH,
    maxAge: ACCESS_TOKEN_TTL_SECONDS * 1000,
  });
  res.cookie(REFRESH_COOKIE, tokens.refreshToken, {
    ...baseOptions(secure),
    path: REFRESH_PATH,
    expires: tokens.refreshExpiresAt,
  });
}

export function clearAuthCookies(res: Response, secure: boolean): void {
  res.clearCookie(ACCESS_COOKIE, { ...baseOptions(secure), path: ACCESS_PATH });
  res.clearCookie(REFRESH_COOKIE, { ...baseOptions(secure), path: REFRESH_PATH });
}
