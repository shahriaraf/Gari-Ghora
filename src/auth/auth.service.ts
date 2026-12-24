import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { User } from '@prisma/client';
import { loadEnv } from '../common/env';
import { Errors } from '../common/errors';
import { PrismaService } from '../prisma/prisma.service';
import { VerifyOtpDto } from './auth.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async verifyOtp({ phone, code }: VerifyOtpDto) {
    const user = await this.prisma.user.findUnique({ where: { phone } });
    if (!user || code !== loadEnv().otpCode) {
      throw Errors.unauthorized('Wrong phone number or code');
    }
    return {
      token: await this.jwt.signAsync({ sub: user.id, ver: user.tokenVersion }),
      user: this.profile(user),
    };
  }

  async logout(user: User) {
    await this.prisma.user.update({
      where: { id: user.id },
      data: { tokenVersion: { increment: 1 } },
    });
  }

  profile({ id, name, phone, role }: User) {
    return { id, name, phone, role };
  }
}
