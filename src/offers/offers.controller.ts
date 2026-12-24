import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { User } from '@prisma/client';
import { CurrentUser, Roles, UuidPipe } from '../common/decorators';
import { PageDto } from '../common/page.dto';
import { AmountDto } from './offers.dto';
import { OffersService } from './offers.service';

@Controller()
export class OffersController {
  constructor(private readonly offers: OffersService) {}

  @Roles('PASSENGER')
  @Post('trips/:id/offers')
  create(@CurrentUser() user: User, @Param('id', UuidPipe) id: string, @Body() dto: AmountDto) {
    return this.offers.create(user, id, dto.amount);
  }

  @Roles('PASSENGER')
  @Get('me/offers')
  mine(@CurrentUser() user: User, @Query() page: PageDto) {
    return this.offers.listForPassenger(user, page);
  }

  @Roles('DRIVER')
  @Post('offers/:id/accept')
  @HttpCode(200)
  accept(@CurrentUser() user: User, @Param('id', UuidPipe) id: string) {
    return this.offers.accept(user, id);
  }

  @Roles('DRIVER')
  @Post('offers/:id/reject')
  @HttpCode(200)
  reject(@CurrentUser() user: User, @Param('id', UuidPipe) id: string) {
    return this.offers.reject(user, id);
  }

  @Roles('DRIVER')
  @Post('offers/:id/counter')
  @HttpCode(200)
  counter(@CurrentUser() user: User, @Param('id', UuidPipe) id: string, @Body() dto: AmountDto) {
    return this.offers.counter(user, id, dto.amount);
  }

  @Roles('PASSENGER')
  @Post('offers/:id/counter/accept')
  @HttpCode(200)
  acceptCounter(@CurrentUser() user: User, @Param('id', UuidPipe) id: string) {
    return this.offers.acceptCounter(user, id);
  }

  @Roles('PASSENGER')
  @Post('offers/:id/counter/reject')
  @HttpCode(200)
  rejectCounter(@CurrentUser() user: User, @Param('id', UuidPipe) id: string) {
    return this.offers.rejectCounter(user, id);
  }
}
