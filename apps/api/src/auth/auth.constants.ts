/** How long an access token (and its cookie) is valid. */
export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;

/** A session ends after this long without use; every refresh restarts it. */
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * After a refresh, the token it replaced is still tolerated (rejected, but
 * without ending the session) for this long. Covers two tabs refreshing at
 * the same moment with the same cookie.
 */
export const ROTATION_GRACE_MS = 60 * 1000;

export const ACCESS_COOKIE = "mm_access";
export const REFRESH_COOKIE = "mm_refresh";
