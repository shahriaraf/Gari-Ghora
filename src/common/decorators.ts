import { createParamDecorator, ExecutionContext, ParseUUIDPipe, SetMetadata } from '@nestjs/common';
import { Role, User } from '@prisma/client';
import { Errors } from './errors';

export const IS_PUBLIC = 'isPublic';
export const ROLES = 'roles';

export const Public = () => SetMetadata(IS_PUBLIC, true);
export const Roles = (...roles: Role[]) => SetMetadata(ROLES, roles);

export const CurrentUser = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): User => ctx.switchToHttp().getRequest().user,
);

export const UuidPipe = new ParseUUIDPipe({
  exceptionFactory: () => Errors.validation('Invalid id'),
});
