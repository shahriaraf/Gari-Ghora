import { INestApplication, ValidationPipe } from '@nestjs/common';
import helmet from 'helmet';
import { Errors } from './common/errors';
import { HttpExceptionFilter } from './common/http-exception.filter';
import { requestLog } from './common/request-log';

/** Shared by main.ts and the tests, so both run with the same rules. */
export function setupApp(app: INestApplication) {
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      stopAtFirstError: true,
      exceptionFactory: (errors) =>
        Errors.validation(
          errors.flatMap((e) => Object.values(e.constraints ?? {})).join(', ') || 'Invalid input',
        ),
    }),
  );
  app.useGlobalFilters(new HttpExceptionFilter());
  // Number of proxies in front of the app. Without it, the client IP is wrong behind a proxy.
  const proxies = Number(process.env.TRUST_PROXY ?? (process.env.VERCEL ? 1 : 0));
  app.getHttpAdapter().getInstance().set('trust proxy', proxies);
  app.use(requestLog);
  app.use(helmet());
  // Mobile apps do not need CORS. Set CORS_ORIGINS only for a website.
  const origins = process.env.CORS_ORIGINS?.split(',').map((o) => o.trim()).filter(Boolean);
  if (origins?.length) app.enableCors({ origin: origins });
  app.enableShutdownHooks();
}
