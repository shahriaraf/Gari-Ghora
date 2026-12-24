import { Type } from 'class-transformer';
import { IsInt, Max, Min } from 'class-validator';

/** ?limit=&offset= on list routes. Responses stay plain arrays. */
export class PageDto {
  @Type(() => Number)
  @IsInt({ message: 'limit must be a whole number' })
  @Min(1, { message: 'limit must be at least 1' })
  @Max(100, { message: 'limit cannot be above 100' })
  limit: number = 50;

  @Type(() => Number)
  @IsInt({ message: 'offset must be a whole number' })
  @Min(0, { message: 'offset cannot be negative' })
  @Max(100_000, { message: 'offset is too large' })
  offset: number = 0;
}
