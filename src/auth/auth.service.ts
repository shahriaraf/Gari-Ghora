import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { User } from '@prisma/client';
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
    if (!user || code !== (process.env.OTP_CODE ?? '123456')) {
      throw Errors.unauthorized('Wrong phone number or code');
    }
    return {
      token: await this.jwt.signAsync({ sub: user.id }),
      user: this.profile(user),
    };
  }

  profile({ id, name, phone, role }: User) {
    return { id, name, phone, role };
  }
}
