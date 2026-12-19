import { hash, verify } from "@node-rs/argon2";

// Argon2id with the library defaults (19 MiB memory, 2 passes, 1 lane):
// the minimum OWASP recommends. Settings are stored inside each hash, so
// they can be raised later without breaking existing passwords.

export function hashPassword(password: string): Promise<string> {
  return hash(password);
}

export async function verifyPassword(
  passwordHash: string,
  password: string,
): Promise<boolean> {
  try {
    return await verify(passwordHash, password);
  } catch {
    // A malformed stored hash must never let anyone in.
    return false;
  }
}

let dummyHash: Promise<string> | undefined;

/**
 * Spends the same time as checking a real password. Used when the email is
 * unknown, so response times don't reveal which emails have accounts.
 */
export async function verifyAgainstDummy(password: string): Promise<false> {
  dummyHash ??= hash("dummy password for timing only");
  await verifyPassword(await dummyHash, password);
  return false;
}
