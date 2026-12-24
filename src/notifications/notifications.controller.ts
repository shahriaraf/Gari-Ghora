import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import { User } from '@prisma/client';
import { CurrentUser } from '../common/decorators';
import { PageDto } from '../common/page.dto';
import { MarkReadDto } from './notifications.dto';
import { NotificationsService } from './notifications.service';

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  list(@CurrentUser() user: User, @Query() page: PageDto) {
    return this.notifications.list(user, page);
  }

  @Post('read')
  @HttpCode(204)
  async markRead(@CurrentUser() user: User, @Body() dto: MarkReadDto) {
    await this.notifications.markRead(user, dto.ids);
  }
}
