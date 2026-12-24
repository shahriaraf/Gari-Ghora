import 'dotenv/config';

// Tests wipe their database, so they never use DATABASE_URL.
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  'postgresql://postgres:postgres@localhost:5432/gari_ghora_test';
process.env.JWT_SECRET = 'test-secret-only-for-automated-tests-123';
process.env.OTP_CODE = '123456';

process.env.LOGIN_LIMIT = '1000';
process.env.LOGIN_IP_LIMIT = '1000';
