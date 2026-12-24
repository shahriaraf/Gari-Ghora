import { Injectable } from '@nestjs/common';
import { Offer, Prisma, Trip, User } from '@prisma/client';
import { Errors } from '../common/errors';
import { PageDto } from '../common/page.dto';
import { notify } from '../notifications/notify';
import { hasDeparted, offerView, tripView } from '../common/views';
import { PrismaService } from '../prisma/prisma.service';

type Tx = Prisma.TransactionClient;

const MAX_OFFERS_PER_TRIP = 3;

@Injectable()
export class OffersService {
  constructor(private readonly prisma: PrismaService) {}

  create(passenger: User, tripId: string, amount: number) {
    return this.withTripLock(tripId, async (tx, trip) => {
      this.assertBookable(trip);
      if (amount > trip.askingFare) {
        throw Errors.invalidAmount(`Offer cannot be higher than the asking fare of ${trip.askingFare}`);
      }
      const open = await tx.offer.findFirst({
        where: { tripId, passengerId: passenger.id, status: { in: ['PENDING', 'COUNTERED'] } },
      });
      if (open) throw Errors.openOfferExists();
      const sent = await tx.offer.count({ where: { tripId, passengerId: passenger.id } });
      if (sent >= MAX_OFFERS_PER_TRIP) throw Errors.offerLimit();

      const offer = await tx.offer.create({
        data: { tripId, passengerId: passenger.id, amount },
      });
      await notify(tx, [{ userId: trip.driverId, offerId: offer.id, type: 'OFFER_RECEIVED', amount }]);
      return offerView(offer, trip.departureAt);
    });
  }

  async listForPassenger(passenger: User, { limit, offset }: PageDto) {
    const offers = await this.prisma.offer.findMany({
      where: { passengerId: passenger.id },
      include: { trip: { include: { driver: true } } },
      orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
      take: limit,
      skip: offset,
    });
    return offers.map((offer) => ({
      ...offerView(offer, offer.trip.departureAt),
      trip: tripView(offer.trip),
    }));
  }

  accept(driver: User, offerId: string) {
    return this.changeOffer(offerId, this.ownedByDriver(driver), async (tx, trip, offer) => {
      if (offer.status !== 'PENDING') throw Errors.invalidOfferState();
      const accepted = await this.book(tx, trip, offer, offer.amount);
      await notify(tx, [
        { userId: offer.passengerId, offerId: offer.id, type: 'OFFER_ACCEPTED', amount: offer.amount },
      ]);
      return accepted;
    }, (offer) => offer.status === 'ACCEPTED' && offer.agreedFare === offer.amount);
  }

  reject(driver: User, offerId: string) {
    return this.changeOffer(offerId, this.ownedByDriver(driver), async (tx, _trip, offer) => {
      if (offer.status !== 'PENDING') throw Errors.invalidOfferState();
      await notify(tx, [
        { userId: offer.passengerId, offerId: offer.id, type: 'OFFER_REJECTED', amount: offer.amount },
      ]);
      return tx.offer.update({ where: { id: offer.id }, data: { status: 'REJECTED' } });
    });
  }

  /** Allowed only from PENDING, which limits each offer to one counter. */
  counter(driver: User, offerId: string, amount: number) {
    return this.changeOffer(offerId, this.ownedByDriver(driver), async (tx, trip, offer) => {
      if (offer.status !== 'PENDING') throw Errors.invalidOfferState();
      if (amount <= offer.amount || amount > trip.askingFare) {
        throw Errors.invalidAmount(
          `Counter must be above ${offer.amount} and not above ${trip.askingFare}`,
        );
      }
      await notify(tx, [
        { userId: offer.passengerId, offerId: offer.id, type: 'OFFER_COUNTERED', amount },
      ]);
      return tx.offer.update({
        where: { id: offer.id },
        data: { status: 'COUNTERED', counterAmount: amount },
      });
    });
  }

  acceptCounter(passenger: User, offerId: string) {
    return this.changeOffer(offerId, this.ownedByPassenger(passenger), async (tx, trip, offer) => {
      if (offer.status !== 'COUNTERED' || offer.counterAmount === null) {
        throw Errors.invalidOfferState();
      }
      const accepted = await this.book(tx, trip, offer, offer.counterAmount);
      await notify(tx, [
        { userId: trip.driverId, offerId: offer.id, type: 'COUNTER_ACCEPTED', amount: offer.counterAmount },
      ]);
      return accepted;
    }, (offer) => offer.status === 'ACCEPTED' && offer.agreedFare === offer.counterAmount);
  }

  rejectCounter(passenger: User, offerId: string) {
    return this.changeOffer(offerId, this.ownedByPassenger(passenger), async (tx, trip, offer) => {
      if (offer.status !== 'COUNTERED' || offer.counterAmount === null) {
        throw Errors.invalidOfferState();
      }
      await notify(tx, [
        { userId: trip.driverId, offerId: offer.id, type: 'COUNTER_REJECTED', amount: offer.counterAmount },
      ]);
      return tx.offer.update({ where: { id: offer.id }, data: { status: 'REJECTED' } });
    });
  }

  private ownedByDriver(driver: User) {
    return (trip: Trip, _offer: Offer) => trip.driverId === driver.id;
  }

  private ownedByPassenger(passenger: User) {
    return (_trip: Trip, offer: Offer) => offer.passengerId === passenger.id;
  }

  /** Books the whole car and closes every other open offer. Runs inside the trip lock. */
  private async book(tx: Tx, trip: Trip, offer: Offer, agreedFare: number) {
    const accepted = await tx.offer.update({
      where: { id: offer.id },
      data: { status: 'ACCEPTED', agreedFare },
    });
    await tx.trip.update({ where: { id: trip.id }, data: { status: 'BOOKED' } });
    // Read before closing, so each affected passenger can be told.
    const others = await tx.offer.findMany({
      where: { tripId: trip.id, id: { not: offer.id }, status: { in: ['PENDING', 'COUNTERED'] } },
    });
    await tx.offer.updateMany({
      where: { id: { in: others.map((o) => o.id) } },
      data: { status: 'CLOSED' },
    });
    await notify(
      tx,
      others.map((o) => ({ userId: o.passengerId, offerId: o.id, type: 'OFFER_CLOSED', amount: o.amount })),
    );
    return accepted;
  }

  private assertBookable(trip: Trip) {
    if (trip.status === 'BOOKED') throw Errors.alreadyBooked();
    if (hasDeparted(trip.departureAt)) throw Errors.departed();
  }

  private async changeOffer(
    offerId: string,
    isOwner: (trip: Trip, offer: Offer) => boolean,
    change: (tx: Tx, trip: Trip, offer: Offer) => Promise<Offer>,
    alreadyDone?: (offer: Offer) => boolean,
  ) {
    // tripId never changes, so it is safe to read before taking the lock.
    const found = await this.prisma.offer.findUnique({
      where: { id: offerId },
      select: { tripId: true },
    });
    if (!found) throw Errors.notFound('Offer');

    return this.withTripLock(found.tripId, async (tx, trip) => {
      // Read again under the lock: the status may have just changed.
      const offer = await tx.offer.findUniqueOrThrow({ where: { id: offerId } });
      // 404 rather than 403, so strangers cannot learn that the offer exists.
      if (!isOwner(trip, offer)) throw Errors.notFound('Offer');
      // A retry after a lost response gets the same success, not an error.
      if (alreadyDone?.(offer)) return offerView(offer, trip.departureAt);
      this.assertBookable(trip);
      return offerView(await change(tx, trip, offer), trip.departureAt);
    });
  }

  /**
   * Every offer write goes through here. SELECT ... FOR UPDATE on the trip row
   * makes writes on one trip run one at a time, so a trip cannot be booked twice.
   */
  private withTripLock<T>(tripId: string, work: (tx: Tx, trip: Trip) => Promise<T>) {
    return this.prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT id FROM trips WHERE id = ${tripId}::uuid FOR UPDATE`;
        const trip = await tx.trip.findUnique({ where: { id: tripId } });
        if (!trip) throw Errors.notFound('Trip');
        return work(tx, trip);
      },
      { maxWait: 10_000, timeout: 10_000 },
    );
  }
}
