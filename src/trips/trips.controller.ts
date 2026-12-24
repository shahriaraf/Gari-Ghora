import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { User } from '@prisma/client';
import { CITIES } from '../common/cities';
import { CurrentUser, Roles, UuidPipe } from '../common/decorators';
import { PageDto } from '../common/page.dto';
import { CreateTripDto, SearchTripsDto } from './trips.dto';
import { TripsService } from './trips.service';

@Controller()
export class TripsController {
  constructor(private readonly trips: TripsService) {}

  @Get('locations')
  locations() {
    return CITIES;
  }

  @Roles('DRIVER')
  @Post('trips')
  create(@CurrentUser() user: User, @Body() dto: CreateTripDto) {
    return this.trips.create(user, dto);
  }

  @Roles('DRIVER')
  @Get('driver/trips')
  mine(@CurrentUser() user: User, @Query() page: PageDto) {
    return this.trips.listForDriver(user, page);
  }

  @Roles('DRIVER')
  @Get('driver/trips/:id/offers')
  offers(
    @CurrentUser() user: User,
    @Param('id', UuidPipe) id: string,
    @Query() page: PageDto,
  ) {
    return this.trips.offersForDriver(user, id, page);
  }

  @Roles('PASSENGER')
  @Get('trips')
  search(@Query() query: SearchTripsDto) {
    return this.trips.search(query);
  }

  @Roles('PASSENGER')
  @Get('trips/:id')
  details(@CurrentUser() user: User, @Param('id', UuidPipe) id: string) {
    return this.trips.detailsForPassenger(user, id);
  }
}
