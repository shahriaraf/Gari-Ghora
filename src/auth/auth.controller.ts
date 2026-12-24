import { Body, Controller, Get, HttpCode, Post, UseGuards } from '@nestjs/common';
import { User } from '@prisma/client';
import { CurrentUser, Public } from '../common/decorators';
import { RequestOtpDto, VerifyOtpDto } from './auth.dto';
import { AuthService } from './auth.service';
import { LoginLimitGuard } from './login-limit.guard';

@Controller()
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('auth/request-otp')
  @HttpCode(200)
  requestOtp(@Body() _dto: RequestOtpDto) {
    // No SMS is sent. The test code is fixed.
    return { message: 'Enter the 6 digit code' };
  }

  @Public()
  @UseGuards(LoginLimitGuard)
  @Post('auth/verify-otp')
  @HttpCode(200)
  verifyOtp(@Body() dto: VerifyOtpDto) {
    return this.auth.verifyOtp(dto);
  }

  /** Ends every session of this user, on all devices. */
  @Post('auth/logout')
  @HttpCode(204)
  async logout(@CurrentUser() user: User) {
    await this.auth.logout(user);
  }

  @Get('me')
  me(@CurrentUser() user: User) {
    return this.auth.profile(user);
  }
}
