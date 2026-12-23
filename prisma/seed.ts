import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, Role } from '@prisma/client';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

// Placeholder test accounts. Never call or message these numbers.
const users: { phone: string; name: string; role: Role }[] = [
  { phone: '01700000001', name: 'Test Driver One', role: 'DRIVER' },
  { phone: '01700000002', name: 'Test Driver Two', role: 'DRIVER' },
  { phone: '01800000001', name: 'Test Passenger One', role: 'PASSENGER' },
  { phone: '01800000002', name: 'Test Passenger Two', role: 'PASSENGER' },
  { phone: '01800000003', name: 'Test Passenger Three', role: 'PASSENGER' },
];

const daysFromNow = (days: number) => new Date(Date.now() + days * 24 * 60 * 60 * 1000);

async function main() {
  const [driverOne, driverTwo] = await Promise.all(
    users.map((user) =>
      prisma.user.upsert({ where: { phone: user.phone }, update: user, create: user }),
    ),
  );

  // Safe to run again: trips are added only when no upcoming trip exists.
  const upcoming = await prisma.trip.count({ where: { departureAt: { gt: new Date() } } });
  if (upcoming === 0) {
    await prisma.trip.createMany({
      data: [
        { driverId: driverOne.id, fromCity: 'Sylhet', toCity: 'Dhaka', departureAt: daysFromNow(1), carType: 'SEDAN', askingFare: 4500 },
        { driverId: driverOne.id, fromCity: 'Dhaka', toCity: 'Sylhet', departureAt: daysFromNow(3), carType: 'SEDAN', askingFare: 4500 },
        { driverId: driverTwo.id, fromCity: 'Chattogram', toCity: 'Dhaka', departureAt: daysFromNow(2), carType: 'MICROBUS', askingFare: 7000 },
      ],
    });
  }
  console.log('Seed complete');
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
