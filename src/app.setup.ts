import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Errors } from './common/errors';
import { HttpExceptionFilter } from './common/http-exception.filter';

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
  app.enableCors();
  app.enableShutdownHooks();
}
