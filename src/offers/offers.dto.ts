import { IsInt, Max, Min } from 'class-validator';

export class AmountDto {
  @IsInt({ message: 'amount must be a whole number' })
  @Min(1, { message: 'amount must be at least 1' })
  @Max(1_000_000, { message: 'amount is too large' })
  amount: number;
}
