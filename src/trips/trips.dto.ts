import { CarType } from '@prisma/client';
import { IsEnum, IsIn, IsInt, IsISO8601, Matches, Max, Min } from 'class-validator';
import { CITIES } from '../common/cities';
import { PageDto } from '../common/page.dto';

export class CreateTripDto {
  @IsIn(CITIES, { message: 'from must be a city from GET /locations' })
  from: string;

  @IsIn(CITIES, { message: 'to must be a city from GET /locations' })
  to: string;

  // A time zone is required, otherwise the server would have to guess it.
  @IsISO8601({ strict: true }, { message: 'departureAt must be a valid ISO 8601 date and time' })
  @Matches(/T.+(Z|[+-]\d{2}:\d{2})$/, { message: 'departureAt must include a time zone' })
  departureAt: string;

  @IsEnum(CarType, { message: 'carType must be SEDAN, SUV or MICROBUS' })
  carType: CarType;

  @IsInt({ message: 'askingFare must be a whole number' })
  @Min(1, { message: 'askingFare must be at least 1' })
  @Max(1_000_000, { message: 'askingFare is too large' })
  askingFare: number;
}

export class SearchTripsDto extends PageDto {
  @IsIn(CITIES, { message: 'from must be a city from GET /locations' })
  from: string;

  @IsIn(CITIES, { message: 'to must be a city from GET /locations' })
  to: string;

  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'date must be YYYY-MM-DD' })
  @IsISO8601({ strict: true }, { message: 'date is not a real date' })
  date: string;
}
