import { Injectable } from '@nestjs/common';
import { User } from '@prisma/client';
import { Errors } from '../common/errors';
import { PageDto } from '../common/page.dto';
import { offerView, tripView } from '../common/views';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTripDto, SearchTripsDto } from './trips.dto';

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_DAYS_AHEAD = 90;

@Injectable()
export class TripsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(driver: User, dto: CreateTripDto) {
    if (dto.from === dto.to) throw Errors.validation('from and to must be different');
    const departureAt = new Date(dto.departureAt);
    // Also catches values that pass the format check but are not parseable.
    if (!(departureAt.getTime() > Date.now())) {
      throw Errors.validation('departureAt must be in the future');
    }
    if (departureAt.getTime() > Date.now() + MAX_DAYS_AHEAD * DAY_MS) {
      throw Errors.validation(`departureAt cannot be more than ${MAX_DAYS_AHEAD} days ahead`);
    }
    const trip = await this.prisma.trip.create({
      data: {
        driverId: driver.id,
        fromCity: dto.from,
        toCity: dto.to,
        departureAt,
        carType: dto.carType,
        askingFare: dto.askingFare,
      },
      include: { driver: true },
    });
    return tripView(trip);
  }

  async listForDriver(driver: User, { limit, offset }: PageDto) {
    const trips = await this.prisma.trip.findMany({
      where: { driverId: driver.id },
      include: { driver: true, offers: true },
      orderBy: [{ departureAt: 'desc' }, { id: 'asc' }],
      take: limit,
      skip: offset,
    });
    return trips.map((trip) => {
      const view = tripView(trip);
      const accepted = trip.offers.find((o) => o.status === 'ACCEPTED');
      return {
        ...view,
        offerCount: trip.offers.length,
        pendingOfferCount:
          view.status === 'OPEN' ? trip.offers.filter((o) => o.status === 'PENDING').length : 0,
        agreedFare: accepted?.agreedFare ?? null,
      };
    });
  }

  async offersForDriver(driver: User, tripId: string, { limit, offset }: PageDto) {
    const trip = await this.prisma.trip.findUnique({
      where: { id: tripId },
      include: {
        driver: true,
        offers: { include: { passenger: true }, orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
          take: limit,
          skip: offset,
        },
      },
    });
    if (!trip || trip.driverId !== driver.id) throw Errors.notFound('Trip');
    return {
      trip: tripView(trip),
      offers: trip.offers.map((offer) => ({
        ...offerView(offer, trip.departureAt),
        passengerName: offer.passenger.name,
      })),
    };
  }

  /** The date is a calendar day in Bangladesh (UTC+6, no daylight saving). */
  async search({ from, to, date, limit, offset }: SearchTripsDto) {
    const dayStart = new Date(`${date}T00:00:00+06:00`);
    const dayEnd = new Date(dayStart.getTime() + DAY_MS);
    const now = new Date();
    const trips = await this.prisma.trip.findMany({
      where: {
        fromCity: from,
        toCity: to,
        status: 'OPEN',
        departureAt: { gte: dayStart, lt: dayEnd, gt: now },
      },
      include: { driver: true },
      orderBy: [{ departureAt: 'asc' }, { id: 'asc' }],
      take: limit,
      skip: offset,
    });
    return trips.map(tripView);
  }

  /** Trip details with the passenger's own latest offer. Other offers stay hidden. */
  async detailsForPassenger(passenger: User, tripId: string) {
    const trip = await this.prisma.trip.findUnique({
      where: { id: tripId },
      include: {
        driver: true,
        offers: { where: { passengerId: passenger.id }, orderBy: { createdAt: 'desc' }, take: 1 },
      },
    });
    if (!trip) throw Errors.notFound('Trip');
    const [mine] = trip.offers;
    return { ...tripView(trip), myOffer: mine ? offerView(mine, trip.departureAt) : null };
  }
}
