import 'dotenv/config';

// Tests wipe their database, so they never use DATABASE_URL.
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  'postgresql://postgres:postgres@localhost:5432/gari_ghora_test';
process.env.JWT_SECRET = 'test-secret';
process.env.OTP_CODE = '123456';
