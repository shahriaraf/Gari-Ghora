import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Role, User } from '@prisma/client';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { setupApp } from '../src/app.setup';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Booking rules', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let url: string;
  let driver: string;
  let otherDriver: string;
  let p1: string;
  let p2: string;
  let p3: string;
  let users: User[];

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication();
    setupApp(app);
    // Listen for real so that concurrent requests hit one running server.
    await app.listen(0);
    url = `http://127.0.0.1:${app.getHttpServer().address().port}`;
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await prisma.offer.deleteMany();
    await prisma.trip.deleteMany();
    await prisma.user.deleteMany();
    const make = (phone: string, role: Role) =>
      prisma.user.create({ data: { phone, role, name: phone } });
    users = [
      await make('01700000001', 'DRIVER'),
      await make('01700000002', 'DRIVER'),
      await make('01800000001', 'PASSENGER'),
      await make('01800000002', 'PASSENGER'),
      await make('01800000003', 'PASSENGER'),
    ];
    [driver, otherDriver, p1, p2, p3] = await Promise.all(users.map((u) => signIn(u.phone)));
  });

  afterAll(async () => {
    await app.close();
  });

  const signIn = async (phone: string): Promise<string> => {
    const res = await request(url).post('/auth/verify-otp').send({ phone, code: '123456' }).expect(200);
    return res.body.token;
  };

  const post = (token: string, path: string, body?: object) =>
    request(url).post(path).set('Authorization', `Bearer ${token}`).send(body);

  const get = (token: string, path: string) =>
    request(url).get(path).set('Authorization', `Bearer ${token}`);

  const tomorrow = () => new Date(Date.now() + 86_400_000).toISOString();

  const createTrip = async (): Promise<string> => {
    const res = await post(driver, '/trips', {
      from: 'Sylhet',
      to: 'Dhaka',
      departureAt: tomorrow(),
      carType: 'SEDAN',
      askingFare: 5000,
    }).expect(201);
    return res.body.id;
  };

  const offer = async (token: string, tripId: string, amount: number): Promise<string> => {
    const res = await post(token, `/trips/${tripId}/offers`, { amount }).expect(201);
    return res.body.id;
  };

  const depart = (tripId: string) =>
    prisma.trip.update({ where: { id: tripId }, data: { departureAt: new Date(Date.now() - 1000) } });

  const acceptedCount = (tripId: string) =>
    prisma.offer.count({ where: { tripId, status: 'ACCEPTED' } });

  it('books only once when two accepts arrive at the same moment', async () => {
    // Repeated, because a race does not show up on every run.
    for (let round = 0; round < 10; round++) {
      const tripId = await createTrip();
      const a = await offer(p1, tripId, 4000);
      const b = await offer(p2, tripId, 4200);

      const results = await Promise.all([
        post(driver, `/offers/${a}/accept`),
        post(driver, `/offers/${b}/accept`),
      ]);

      expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
      expect(results.find((r) => r.status === 409)!.body.code).toBe('TRIP_ALREADY_BOOKED');
      expect(await acceptedCount(tripId)).toBe(1);
    }
  });

  it('books only once when a driver accept races a counter accept', async () => {
    for (let round = 0; round < 10; round++) {
      const tripId = await createTrip();
      const a = await offer(p1, tripId, 4000);
      const b = await offer(p2, tripId, 4200);
      await post(driver, `/offers/${a}/counter`, { amount: 4500 }).expect(200);

      const results = await Promise.all([
        post(p1, `/offers/${a}/counter/accept`),
        post(driver, `/offers/${b}/accept`),
      ]);

      expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
      expect(await acceptedCount(tripId)).toBe(1);
    }
  });

  it('closes every other open offer and records the agreed fare', async () => {
    const tripId = await createTrip();
    const a = await offer(p1, tripId, 4000);
    const b = await offer(p2, tripId, 4200);
    await offer(p3, tripId, 4100);
    await post(driver, `/offers/${b}/counter`, { amount: 4600 }).expect(200);

    const res = await post(driver, `/offers/${a}/accept`).expect(200);
    expect(res.body.agreedFare).toBe(4000);

    const offers = await prisma.offer.findMany({ where: { tripId, id: { not: a } } });
    expect(offers.map((o) => o.status)).toEqual(['CLOSED', 'CLOSED']);
    await post(p3, `/trips/${tripId}/offers`, { amount: 4500 }).expect(409);
  });

  it('allows one open offer per passenger, even when sent twice at once', async () => {
    const tripId = await createTrip();
    const results = await Promise.all([
      post(p1, `/trips/${tripId}/offers`, { amount: 4000 }),
      post(p1, `/trips/${tripId}/offers`, { amount: 4100 }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
  });

  it('allows a new offer after a rejection', async () => {
    const tripId = await createTrip();
    const a = await offer(p1, tripId, 4000);
    await post(driver, `/offers/${a}/reject`).expect(200);
    await offer(p1, tripId, 4300);
  });

  it('allows only one counter, within the fare limits', async () => {
    const tripId = await createTrip();
    const a = await offer(p1, tripId, 4000);
    await post(driver, `/offers/${a}/counter`, { amount: 4000 }).expect(400);
    await post(driver, `/offers/${a}/counter`, { amount: 5001 }).expect(400);
    await post(driver, `/offers/${a}/counter`, { amount: 4500 }).expect(200);
    await post(driver, `/offers/${a}/counter`, { amount: 4600 }).expect(409);
    await post(driver, `/offers/${a}/accept`).expect(409);

    const res = await post(p1, `/offers/${a}/counter/accept`).expect(200);
    expect(res.body.agreedFare).toBe(4500);
  });

  it('rejects offers and accepts on a departed trip', async () => {
    const tripId = await createTrip();
    const a = await offer(p1, tripId, 4000);
    await depart(tripId);

    const accept = await post(driver, `/offers/${a}/accept`).expect(409);
    expect(accept.body.code).toBe('TRIP_DEPARTED');
    await post(p2, `/trips/${tripId}/offers`, { amount: 4000 }).expect(409);

    const mine = await get(p1, '/me/offers').expect(200);
    expect(mine.body[0].status).toBe('EXPIRED');
  });

  it('hides trips and offers from everyone but their owners', async () => {
    const tripId = await createTrip();
    const a = await offer(p1, tripId, 4000);

    await get(otherDriver, `/driver/trips/${tripId}/offers`).expect(404);
    await post(otherDriver, `/offers/${a}/accept`).expect(404);
    await post(driver, `/offers/${a}/counter`, { amount: 4500 }).expect(200);
    await post(p2, `/offers/${a}/counter/accept`).expect(404);

    expect((await get(p2, '/me/offers').expect(200)).body).toEqual([]);
    expect((await get(p2, `/trips/${tripId}`).expect(200)).body.myOffer).toBeNull();
  });

  it('enforces roles and sign in', async () => {
    const tripId = await createTrip();
    await post(p1, '/trips', {}).expect(403);
    await post(driver, `/trips/${tripId}/offers`, { amount: 4000 }).expect(403);
    await request(url).get('/me/offers').expect(401);
    await request(url)
      .post('/auth/verify-otp')
      .send({ phone: users[0].phone, code: '000000' })
      .expect(401);
  });

  it('returns a clear error for invalid input', async () => {
    const tripId = await createTrip();
    const valid = { from: 'Sylhet', to: 'Dhaka', departureAt: tomorrow(), carType: 'SEDAN', askingFare: 5000 };

    for (const bad of [
      { to: 'Sylhet' },
      { from: 'Nowhere' },
      { departureAt: '2020-01-01T10:00:00Z' },
      { departureAt: new Date(Date.now() + 86_400_000).toISOString().slice(0, 19) },
      { askingFare: -5 },
      { askingFare: '5000' },
      { extra: true },
    ]) {
      const res = await post(driver, '/trips', { ...valid, ...bad }).expect(400);
      expect(res.body.message).toEqual(expect.any(String));
    }
    await post(p1, `/trips/${tripId}/offers`, { amount: 5001 }).expect(400);
    await post(p1, '/trips/not-an-id/offers', { amount: 100 }).expect(400);
    await get(p1, '/trips?from=Sylhet&to=Dhaka&date=2027-02-30').expect(400);
  });

  it('finds a trip by route and Bangladesh date', async () => {
    const tripId = await createTrip();
    const trip = await prisma.trip.findUniqueOrThrow({ where: { id: tripId } });
    const date = new Date(trip.departureAt.getTime() + 6 * 3_600_000).toISOString().slice(0, 10);

    const found = await get(p1, `/trips?from=Sylhet&to=Dhaka&date=${date}`).expect(200);
    expect(found.body.map((t: { id: string }) => t.id)).toEqual([tripId]);
  });

  it('notifies the other side of each step, once, and only its owner', async () => {
    const tripId = await createTrip();
    const a = await offer(p1, tripId, 4000);
    await offer(p2, tripId, 4200);
    await post(driver, `/offers/${a}/counter`, { amount: 4500 }).expect(200);
    await post(p1, `/offers/${a}/counter/accept`).expect(200);
    // A retry of the same accept must not notify again.
    await post(p1, `/offers/${a}/counter/accept`).expect(200);

    const types = async (token: string) =>
      (await get(token, '/notifications').expect(200)).body.map((n: { type: string }) => n.type).sort();

    expect(await types(driver)).toEqual(['COUNTER_ACCEPTED', 'OFFER_RECEIVED', 'OFFER_RECEIVED']);
    expect(await types(p1)).toEqual(['OFFER_COUNTERED']);
    expect(await types(p2)).toEqual(['OFFER_CLOSED']);
    expect(await types(otherDriver)).toEqual([]);

    // Marking someone else's notification as read does nothing.
    const [theirs] = (await get(p2, '/notifications').expect(200)).body;
    await post(p1, '/notifications/read', { ids: [theirs.id] }).expect(204);
    expect((await get(p2, '/notifications')).body[0].read).toBe(false);
    await post(p2, '/notifications/read', { ids: [theirs.id] }).expect(204);
    expect((await get(p2, '/notifications')).body[0].read).toBe(true);
    await post(p2, '/notifications/read', { ids: ['nope'] }).expect(400);
  });

  it('sends no notification when an action is refused', async () => {
    const tripId = await createTrip();
    const a = await offer(p1, tripId, 4000);
    await depart(tripId);
    await post(driver, `/offers/${a}/accept`).expect(409);
    expect((await get(p1, '/notifications').expect(200)).body).toEqual([]);
  });
});
