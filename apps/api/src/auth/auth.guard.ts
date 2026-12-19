import {
  createParamDecorator,
  Inject,
  Injectable,
  SetMetadata,
  UnauthorizedException,
  type ExecutionContext,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { AuthGuard } from "@nestjs/passport";
import type { Request } from "express";
import type { AuthUser } from "./jwt.strategy.js";

const IS_PUBLIC = "isPublic";

/** Marks a route (or controller) as open to everyone, signed in or not. */
export const Public = () => SetMetadata(IS_PUBLIC, true);

/**
 * Registered for every route: a route is protected unless marked @Public().
 * Forgetting to protect a new route leaves it closed, not open.
 */
@Injectable()
export class JwtAuthGuard extends AuthGuard("jwt") {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {
    super();
  }

  override canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [
      context.getHandler(),
      context.getClass(),
    ]);
    return isPublic ? true : super.canActivate(context);
  }

  override handleRequest<T>(error: unknown, user: T | false): T {
    if (error || !user) throw new UnauthorizedException("Not signed in");
    return user;
  }
}

/** The signed-in user, in a route behind JwtAuthGuard. */
export const CurrentUser = createParamDecorator(
  (_: unknown, context: ExecutionContext): AuthUser => {
    const user = context.switchToHttp().getRequest<Request>().user;
    if (!user) throw new UnauthorizedException("Not signed in");
    return user as AuthUser;
  },
);
