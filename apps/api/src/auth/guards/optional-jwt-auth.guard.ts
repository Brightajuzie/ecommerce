import { ExecutionContext, Injectable } from "@nestjs/common";
import { AuthGuard } from "@nestjs/passport";
import type { Request } from "express";

/**
 * For public routes that show more to a signed-in caller. No token is fine;
 * an expired one still gets a 401 so the app refreshes it and tries again,
 * instead of silently being treated as signed out.
 */
@Injectable()
export class OptionalJwtAuthGuard extends AuthGuard("jwt") {
  canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<Request>();
    return request.headers.authorization ? super.canActivate(context) : true;
  }
}
