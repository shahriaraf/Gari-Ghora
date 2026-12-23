import { Offer, OfferStatus, Trip, TripStatus, User } from '@prisma/client';

export type TripViewStatus = TripStatus | 'DEPARTED';
export type OfferViewStatus = OfferStatus | 'EXPIRED';

export const hasDeparted = (departureAt: Date) => departureAt.getTime() <= Date.now();

export function tripView(trip: Trip & { driver: User }) {
  const status: TripViewStatus =
    trip.status === 'OPEN' && hasDeparted(trip.departureAt) ? 'DEPARTED' : trip.status;
  return {
    id: trip.id,
    from: trip.fromCity,
    to: trip.toCity,
    departureAt: trip.departureAt.toISOString(),
    carType: trip.carType,
    askingFare: trip.askingFare,
    status,
    driverName: trip.driver.name,
  };
}

/** EXPIRED is derived when reading, so no background job is needed. */
export function offerView(offer: Offer, departureAt: Date) {
  const open = offer.status === 'PENDING' || offer.status === 'COUNTERED';
  const status: OfferViewStatus = open && hasDeparted(departureAt) ? 'EXPIRED' : offer.status;
  return {
    id: offer.id,
    tripId: offer.tripId,
    amount: offer.amount,
    counterAmount: offer.counterAmount,
    agreedFare: offer.agreedFare,
    status,
    createdAt: offer.createdAt.toISOString(),
    updatedAt: offer.updatedAt.toISOString(),
  };
}
