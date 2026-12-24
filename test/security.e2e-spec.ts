import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { setupApp } from '../src/app.setup';
import { loadEnv } from '../src/common/env';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Security rules', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let url: string;
  let driver: string;
  let passenger: string;

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication();
    setupApp(app);
    await app.listen(0);
    url = `http://127.0.0.1:${app.getHttpServer().address().port}`;
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    process.env.LOGIN_LIMIT = '1000';
    await prisma.loginAttempt.deleteMany();
    await prisma.offer.deleteMany();
    await prisma.trip.deleteMany();
    await prisma.user.deleteMany();
    await prisma.user.create({ data: { phone: '01700000001', role: 'DRIVER', name: 'd' } });
    await prisma.user.create({ data: { phone: '01800000001', role: 'PASSENGER', name: 'p' } });
    driver = (await verify('01700000001', '123456')).body.token;
    passenger = (await verify('01800000001', '123456')).body.token;
  });

  afterAll(async () => {
    await app.close();
  });

  const verify = (phone: string, code: string) =>
    request(url).post('/auth/verify-otp').send({ phone, code });
  const post = (token: string, path: string, body?: object) =>
    request(url).post(path).set('Authorization', `Bearer ${token}`).send(body);
  const get = (token: string, path: string) =>
    request(url).get(path).set('Authorization', `Bearer ${token}`);
  const createTrip = (days = 1) =>
    post(driver, '/trips', {
      from: 'Dhaka',
      to: 'Sylhet',
      departureAt: new Date(Date.now() + days * 86_400_000).toISOString(),
      carType: 'SUV',
      askingFare: 5000,
    });

  it('returns the same success when an accept is retried', async () => {
    const trip = (await createTrip()).body;
    const offer = (await post(passenger, `/trips/${trip.id}/offers`, { amount: 4000 })).body;
    await post(driver, `/offers/${offer.id}/accept`).expect(200);
    await post(driver, `/offers/${offer.id}/accept`).expect(200);
  });

  it('counts wrong codes that arrive at the same moment', async () => {
    await prisma.loginAttempt.deleteMany();
    process.env.LOGIN_LIMIT = '5';
    const results = await Promise.all(
      Array.from({ length: 8 }, () => verify('01800000001', '000000')),
    );
    expect(results.map((r) => r.status).sort()).toEqual([401, 401, 401, 401, 401, 429, 429, 429]);
  });

  it('cancels the token on logout', async () => {
    await post(passenger, '/auth/logout').expect(204);
    await get(passenger, '/me').expect(401);
    await get(driver, '/me').expect(200);
  });

  it('limits trip dates, offers per trip and page size', async () => {
    await createTrip(91).expect(400);
    const trip = (await createTrip()).body;
    for (let i = 0; i < 3; i++) {
      const offer = await post(passenger, `/trips/${trip.id}/offers`, { amount: 4000 }).expect(201);
      await post(driver, `/offers/${offer.body.id}/reject`).expect(200);
    }
    const res = await post(passenger, `/trips/${trip.id}/offers`, { amount: 4000 }).expect(409);
    expect(res.body.code).toBe('OFFER_LIMIT_REACHED');
    expect((await get(passenger, '/me/offers?limit=2&offset=2').expect(200)).body).toHaveLength(1);
    await get(passenger, '/me/offers?limit=101').expect(400);
  });

  it('refuses to start with weak settings', () => {
    const good = { JWT_SECRET: 'x'.repeat(32), OTP_CODE: '123456' };
    expect(() => loadEnv(good)).not.toThrow();
    expect(() => loadEnv({ ...good, JWT_SECRET: 'short' })).toThrow();
    expect(() => loadEnv({ ...good, OTP_CODE: undefined })).toThrow();
  });

  it('sends no CORS header by default', async () => {
    const res = await request(url).get('/health').set('Origin', 'https://other.example');
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });
});
