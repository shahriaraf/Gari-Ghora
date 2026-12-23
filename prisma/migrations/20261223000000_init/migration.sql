CREATE TYPE "Role" AS ENUM ('DRIVER', 'PASSENGER');
CREATE TYPE "CarType" AS ENUM ('SEDAN', 'SUV', 'MICROBUS');
CREATE TYPE "TripStatus" AS ENUM ('OPEN', 'BOOKED');
CREATE TYPE "OfferStatus" AS ENUM ('PENDING', 'COUNTERED', 'ACCEPTED', 'REJECTED', 'CLOSED');

CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "phone" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "trips" (
    "id" UUID NOT NULL,
    "driver_id" UUID NOT NULL,
    "from_city" TEXT NOT NULL,
    "to_city" TEXT NOT NULL,
    "departure_at" TIMESTAMPTZ(3) NOT NULL,
    "car_type" "CarType" NOT NULL,
    "asking_fare" INTEGER NOT NULL,
    "status" "TripStatus" NOT NULL DEFAULT 'OPEN',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "trips_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "trips_fare_positive" CHECK ("asking_fare" > 0),
    CONSTRAINT "trips_route_differs" CHECK ("from_city" <> "to_city")
);

CREATE TABLE "offers" (
    "id" UUID NOT NULL,
    "trip_id" UUID NOT NULL,
    "passenger_id" UUID NOT NULL,
    "amount" INTEGER NOT NULL,
    "counter_amount" INTEGER,
    "agreed_fare" INTEGER,
    "status" "OfferStatus" NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "offers_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "offers_amount_positive" CHECK ("amount" > 0)
);

CREATE UNIQUE INDEX "users_phone_key" ON "users"("phone");
CREATE INDEX "trips_from_city_to_city_departure_at_idx" ON "trips"("from_city", "to_city", "departure_at");
CREATE INDEX "trips_driver_id_idx" ON "trips"("driver_id");
CREATE INDEX "offers_trip_id_idx" ON "offers"("trip_id");
CREATE INDEX "offers_passenger_id_idx" ON "offers"("passenger_id");

ALTER TABLE "trips" ADD CONSTRAINT "trips_driver_id_fkey"
    FOREIGN KEY ("driver_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "offers" ADD CONSTRAINT "offers_trip_id_fkey"
    FOREIGN KEY ("trip_id") REFERENCES "trips"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "offers" ADD CONSTRAINT "offers_passenger_id_fkey"
    FOREIGN KEY ("passenger_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Booking rules that must hold even if application code is wrong.
CREATE UNIQUE INDEX "one_open_offer_per_passenger"
    ON "offers"("trip_id", "passenger_id") WHERE "status" IN ('PENDING', 'COUNTERED');
CREATE UNIQUE INDEX "one_accepted_offer_per_trip"
    ON "offers"("trip_id") WHERE "status" = 'ACCEPTED';
