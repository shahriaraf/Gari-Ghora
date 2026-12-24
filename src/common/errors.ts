import { HttpException, HttpStatus } from '@nestjs/common';

export class AppError extends HttpException {
  constructor(status: HttpStatus, code: string, message: string) {
    super({ statusCode: status, code, message }, status);
  }
}

export const Errors = {
  validation: (message: string) =>
    new AppError(HttpStatus.BAD_REQUEST, 'VALIDATION_ERROR', message),
  invalidAmount: (message: string) =>
    new AppError(HttpStatus.BAD_REQUEST, 'INVALID_AMOUNT', message),
  unauthorized: (message = 'Please sign in again') =>
    new AppError(HttpStatus.UNAUTHORIZED, 'UNAUTHORIZED', message),
  forbidden: () =>
    new AppError(HttpStatus.FORBIDDEN, 'FORBIDDEN', 'Your role cannot do this'),
  notFound: (what: string) =>
    new AppError(HttpStatus.NOT_FOUND, 'NOT_FOUND', `${what} not found`),
  alreadyBooked: () =>
    new AppError(HttpStatus.CONFLICT, 'TRIP_ALREADY_BOOKED', 'This trip is already booked'),
  departed: () =>
    new AppError(HttpStatus.CONFLICT, 'TRIP_DEPARTED', 'This trip has already departed'),
  openOfferExists: () =>
    new AppError(HttpStatus.CONFLICT, 'OPEN_OFFER_EXISTS', 'You already have an open offer on this trip'),
  offerLimit: () =>
    new AppError(HttpStatus.CONFLICT, 'OFFER_LIMIT_REACHED', 'You cannot send more offers on this trip'),
  tooManyRequests: () =>
    new AppError(HttpStatus.TOO_MANY_REQUESTS, 'TOO_MANY_REQUESTS', 'Too many tries. Wait one minute'),
  invalidOfferState: () =>
    new AppError(HttpStatus.CONFLICT, 'INVALID_OFFER_STATE', 'This offer can no longer be changed this way'),
};
