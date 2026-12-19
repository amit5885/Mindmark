import { z } from "zod";

// Input rules for sign-up and sign-in. Used by the API to validate requests
// and by the website to check forms, so both sides apply the same rules.

/** Trimmed and lowercased, so "  Amit@X.com " and "amit@x.com" are one account. */
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, "Email is too long")
  .pipe(z.email("Enter a valid email address"));

/**
 * Length is what makes a password strong (NIST SP 800-63B), so there are no
 * "must contain a symbol" rules. The maximum stops very long inputs from
 * being used to make hashing slow on purpose.
 */
export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password must be at most 128 characters");

export const signupSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  displayName: z
    .string()
    .trim()
    .min(1, "Display name is required")
    .max(50, "Display name must be at most 50 characters"),
});

// Sign-in only checks shape: rules may change, old passwords must still work.
export const signinSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required").max(128),
});

export type SignupInput = z.infer<typeof signupSchema>;
export type SigninInput = z.infer<typeof signinSchema>;
