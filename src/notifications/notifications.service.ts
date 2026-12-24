import { Injectable } from '@nestjs/common';
import { User } from '@prisma/client';
import { PageDto } from '../common/page.dto';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(user: User, { limit, offset }: PageDto) {
    const items = await this.prisma.notification.findMany({
      where: { userId: user.id },
      include: { offer: { include: { trip: true } } },
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      take: limit,
      skip: offset,
    });
    return items.map(({ id, type, amount, readAt, createdAt, offer }) => ({
      id,
      type,
      amount,
      tripId: offer.tripId,
      from: offer.trip.fromCity,
      to: offer.trip.toCity,
      read: readAt !== null,
      createdAt: createdAt.toISOString(),
    }));
  }

  /** The user filter keeps one user from changing another's notifications. */
  async markRead(user: User, ids: string[]) {
    await this.prisma.notification.updateMany({
      where: { id: { in: ids }, userId: user.id, readAt: null },
      data: { readAt: new Date() },
    });
  }
}
