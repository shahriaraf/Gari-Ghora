# Gari Ghora: Return Car API

NestJS, PostgreSQL and Prisma backend for selling empty return trips with fare negotiation.

## Setup

With Docker (migrates and seeds on start):

```bash
cp .env.example .env      # set JWT_SECRET (openssl rand -hex 32)
docker compose up --build
```

Without Docker (Node 20+ and PostgreSQL 14+):

```bash
cp .env.example .env      # set DATABASE_URL and JWT_SECRET
npm install
npm run db:migrate
npm run db:seed
npm run start:dev         # http://localhost:3000/health
```

## Tests

```bash
docker compose up -d db   # or use a local PostgreSQL
npm test
```

Tests run against `TEST_DATABASE_URL` and **delete all data in it**. The database is created by the migration step if it is missing. `docker compose` needs `.env` to exist, so copy it first.

## Test accounts

The OTP is always `123456`. No SMS is sent. These are placeholder numbers: do not call or message them.

| Phone | Role |
| --- | --- |
| 01700000001 | Driver |
| 01700000002 | Driver |
| 01800000001 | Passenger |
| 01800000002 | Passenger |
| 01800000003 | Passenger |

Seeded trips are dated relative to the day you seed.

## API

Every route except `/health` and `/auth/*` needs `Authorization: Bearer <token>`.

| Method and path | Role | Body or query |
| --- | --- | --- |
| GET /health | Public | |
| POST /auth/request-otp | Public | `{ phone }` |
| POST /auth/verify-otp | Public | `{ phone, code }` returns `{ token, user }` |
| GET /me | Any | |
| POST /auth/logout | Any | ends all sessions of the user |
| GET /locations | Any | |
| POST /trips | Driver | `{ from, to, departureAt, carType, askingFare }` |
| GET /driver/trips | Driver | |
| GET /driver/trips/:id/offers | Trip owner | |
| GET /trips | Passenger | `?from=&to=&date=YYYY-MM-DD` |
| GET /trips/:id | Passenger | returns the trip and `myOffer` |
| POST /trips/:id/offers | Passenger | `{ amount }` |
| GET /me/offers | Passenger | |
| POST /offers/:id/accept | Trip owner | |
| POST /offers/:id/reject | Trip owner | |
| POST /offers/:id/counter | Trip owner | `{ amount }` |
| POST /offers/:id/counter/accept | Offer's passenger | |
| POST /offers/:id/counter/reject | Offer's passenger | |
| GET /notifications | Any | own notifications, newest first |
| POST /notifications/read | Any | `{ ids }`, marks own notifications as read |

- `departureAt` is ISO 8601 with a time zone, such as `2027-01-05T09:00:00+06:00`.
- `carType` is `SEDAN`, `SUV` or `MICROBUS`.
- Offer status: `PENDING`, `COUNTERED`, `ACCEPTED`, `REJECTED`, `CLOSED`, `EXPIRED`.
- Trip status: `OPEN`, `BOOKED`, `DEPARTED`.

- List routes accept `?limit=` (default 50, max 100) and `?offset=`.
- A trip can be posted up to 90 days ahead.
- A passenger can send 3 offers on one trip.

Errors look like `{ "statusCode": 409, "code": "TRIP_ALREADY_BOOKED", "message": "This trip is already booked" }`.

| Status | Codes |
| --- | --- |
| 400 | VALIDATION_ERROR, INVALID_AMOUNT, BAD_REQUEST |
| 401 | UNAUTHORIZED |
| 403 | FORBIDDEN (wrong role) |
| 404 | NOT_FOUND (also used for other people's trips and offers) |
| 409 | TRIP_ALREADY_BOOKED, TRIP_DEPARTED, OPEN_OFFER_EXISTS, INVALID_OFFER_STATE, OFFER_LIMIT_REACHED |
| 429 | TOO_MANY_REQUESTS |

## Security

- The app does not start without a strong `JWT_SECRET` and a 6 digit `OTP_CODE`.
- Sign-in allows 5 tries a minute per IP and phone, and 30 per IP. The counts are stored in PostgreSQL.
- Tokens last 24 hours. Logout cancels them.
- CORS is off unless `CORS_ORIGINS` is set. Behind a proxy, set `TRUST_PROXY` (1 is assumed on Vercel).
- Test accounts are seeded in Docker only when `SEED_DATA=true`.
- The fixed test code is for evaluation only. Real users need a random, short-lived, single-use OTP.

## Database design

| Table | Columns |
| --- | --- |
| users | id, phone (unique), name, role, token_version, created_at |
| trips | id, driver_id, from_city, to_city, departure_at, car_type, asking_fare, status, created_at |
| offers | id, trip_id, passenger_id, amount, counter_amount, agreed_fare, status, created_at, updated_at |
| notifications | id, user_id, offer_id, type, amount, read_at, created_at |
| login_attempts | key, count, expires_at (sign-in rate limit) |

```
users (driver)    1--* trips
trips             1--* offers
users (passenger) 1--* offers
offers            1--* notifications
users             1--* notifications
```

The database also enforces the main rules itself:

- one accepted offer per trip
- one open offer (pending or countered) per passenger per trip
- fares and offers above zero, and pickup different from destination
- a counter above the offer, and an agreed fare only on an accepted offer

The booking is the accepted offer on a trip. Money is whole BDT. Times are stored as `timestamptz`; search dates are Bangladesh calendar days.

Notifications are written in the same transaction as the change they describe, so there are no false or duplicate ones. A retried accept adds nothing.

## Deploying (Vercel + Neon)

Set `DATABASE_URL`, `JWT_SECRET` and `OTP_CODE` in Vercel. Run migrations against the production database **before** deploying new code:

```bash
DATABASE_URL="<neon url>" npm run db:migrate
DATABASE_URL="<neon url>" npm run db:seed
```

Seeded trips depart within three days. Run the seed again once they have all departed.

## How double booking is prevented

1. Every offer write runs in a transaction that first locks the trip row (`SELECT ... FOR UPDATE`), so writes on one trip run one at a time.
2. State is checked after the lock is held.
3. Partial unique indexes allow one accepted offer per trip and one open offer per passenger per trip.

## Decisions and assumptions

- Only seeded users can sign in; registration was not requested.
- An offer cannot exceed the asking fare. A counter must be above the offer and at most the asking fare.
- A passenger may offer again after a rejection.
- `EXPIRED` and `DEPARTED` are computed when read, so there is no scheduled job.

## AI use

An AI assistant (Claude) helped with the system design and code review, and generated the backend code, tests and documentation.