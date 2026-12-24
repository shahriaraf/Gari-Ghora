import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { LoginLimitGuard } from './login-limit.guard';

@Module({
  controllers: [AuthController],
  providers: [AuthService, LoginLimitGuard],
})
export class AuthModule {}
