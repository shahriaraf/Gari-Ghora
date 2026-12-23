import { IsString, Matches } from 'class-validator';

export class RequestOtpDto {
  @Matches(/^01[0-9]{9}$/, { message: 'phone must be an 11 digit number starting with 01' })
  phone: string;
}

export class VerifyOtpDto extends RequestOtpDto {
  @IsString()
  @Matches(/^[0-9]{6}$/, { message: 'code must be 6 digits' })
  code: string;
}
