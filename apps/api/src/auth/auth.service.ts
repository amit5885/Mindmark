import {
  ConflictException,
  Inject,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { eq } from "drizzle-orm";
import { DB, type Database } from "../database/database.module.js";
import { users, type User } from "../database/schema/index.js";
import type { SigninInput, SignupInput } from "./auth.schemas.js";
import { hashPassword, verifyAgainstDummy, verifyPassword } from "./password.js";
import { SessionsService, type IssuedSession } from "./sessions.service.js";

/** What the API ever reveals about a user. Never the password hash. */
export interface PublicUser {
  id: string;
  email: string;
  displayName: string;
  createdAt: string;
}

export interface AuthResult {
  user: PublicUser;
  accessToken: string;
  session: IssuedSession;
}

export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    createdAt: user.createdAt.toISOString(),
  };
}

/** Postgres error for a unique constraint, as wrapped by Drizzle. */
function isUniqueViolation(error: unknown, constraint: string): boolean {
  const pg = ((error as Error | undefined)?.cause ?? error) as {
    code?: string;
    constraint?: string;
  };
  return pg?.code === "23505" && pg.constraint === constraint;
}

@Injectable()
export class AuthService {
  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(JwtService) private readonly jwt: JwtService,
    @Inject(SessionsService) private readonly sessions: SessionsService,
  ) {}

  async signup(input: SignupInput): Promise<AuthResult> {
    const passwordHash = await hashPassword(input.password);
    let user: User;
    try {
      // No "does this email exist?" check first: two signups at the same
      // moment would both pass it. The unique constraint decides, atomically.
      [user] = (await this.db
        .insert(users)
        .values({ email: input.email, displayName: input.displayName, passwordHash })
        .returning()) as [User];
    } catch (error) {
      if (isUniqueViolation(error, "users_email_unique")) {
        throw new ConflictException("An account with this email already exists");
      }
      throw error;
    }
    return this.startSession(user);
  }

  async signin(input: SigninInput): Promise<AuthResult> {
    const [user] = await this.db
      .select()
      .from(users)
      .where(eq(users.email, input.email));
    // Same message and same work whether the email or the password is wrong.
    const valid = user
      ? await verifyPassword(user.passwordHash, input.password)
      : await verifyAgainstDummy(input.password);
    if (!user || !valid) {
      throw new UnauthorizedException("Invalid email or password");
    }
    return this.startSession(user);
  }

  async refresh(refreshToken: unknown): Promise<AuthResult> {
    const session = await this.sessions.rotate(refreshToken);
    const user = await this.findUser(session.userId);
    if (!user) throw new UnauthorizedException("Not signed in");
    return { user: toPublicUser(user), accessToken: await this.signAccess(user), session };
  }

  logout(refreshToken: unknown): Promise<void> {
    return this.sessions.revoke(refreshToken);
  }

  async me(userId: string): Promise<PublicUser> {
    const user = await this.findUser(userId);
    // The token was valid but the account is gone (deleted meanwhile).
    if (!user) throw new UnauthorizedException("Not signed in");
    return toPublicUser(user);
  }

  private async findUser(id: string): Promise<User | undefined> {
    const [user] = await this.db.select().from(users).where(eq(users.id, id));
    return user;
  }

  private async startSession(user: User): Promise<AuthResult> {
    const session = await this.sessions.create(user.id);
    return { user: toPublicUser(user), accessToken: await this.signAccess(user), session };
  }

  private signAccess(user: User): Promise<string> {
    return this.jwt.signAsync({ sub: user.id });
  }
}
