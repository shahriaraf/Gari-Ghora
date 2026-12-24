import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { Errors } from '../common/errors';
import { PrismaService } from '../prisma/prisma.service';

const WINDOW_SECONDS = 60;

/** Counted in the database, so every server instance shares the same limit. */
@Injectable()
export class LoginLimitGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext) {
    const http = context.switchToHttp();
    const { ip, body } = http.getRequest();
    const perPhone = Number(process.env.LOGIN_LIMIT ?? 5);
    const perIp = Number(process.env.LOGIN_IP_LIMIT ?? 30);

    await this.prisma.$executeRaw`DELETE FROM login_attempts WHERE expires_at <= now()`;
    // The IP limit comes first: it stops one caller from trying many phone numbers.
    if (
      (await this.hit(`ip:${ip}`)) > perIp ||
      (await this.hit(`phone:${ip}:${String(body?.phone)}`)) > perPhone
    ) {
      http.getResponse().setHeader('Retry-After', String(WINDOW_SECONDS));
      throw Errors.tooManyRequests();
    }
    return true;
  }

  /** One statement, so requests that arrive together are all counted. */
  private async hit(value: string) {
    const key = createHash('sha256').update(value).digest('hex');
    const [row] = await this.prisma.$queryRaw<{ count: number }[]>`
      INSERT INTO login_attempts (key, count, expires_at)
      VALUES (${key}, 1, now() + make_interval(secs => ${WINDOW_SECONDS}::int))
      ON CONFLICT (key) DO UPDATE SET
        count = CASE WHEN login_attempts.expires_at <= now() THEN 1 ELSE login_attempts.count + 1 END,
        expires_at = CASE WHEN login_attempts.expires_at <= now() THEN EXCLUDED.expires_at ELSE login_attempts.expires_at END
      RETURNING count`;
    return row.count;
  }
}
