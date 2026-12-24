import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { AuthModule } from './auth/auth.module';
import { AuthGuard } from './common/auth.guard';
import { loadEnv } from './common/env';
import { HealthController } from './health.controller';
import { NotificationsModule } from './notifications/notifications.module';
import { OffersModule } from './offers/offers.module';
import { PrismaModule } from './prisma/prisma.module';
import { TripsModule } from './trips/trips.module';

@Module({
  imports: [
    JwtModule.registerAsync({
      global: true,
      useFactory: () => {
        const { jwtSecret, jwtExpiresInSeconds } = loadEnv();
        return {
          secret: jwtSecret,
          signOptions: { algorithm: 'HS256', expiresIn: jwtExpiresInSeconds },
          verifyOptions: { algorithms: ['HS256'] },
        };
      },
    }),
    PrismaModule,
    AuthModule,
    TripsModule,
    OffersModule,
    NotificationsModule,
  ],
  controllers: [HealthController],
  providers: [{ provide: APP_GUARD, useClass: AuthGuard }],
})
export class AppModule {}
