/** Read once at startup, so a bad setting stops the app instead of weakening it. */
export function loadEnv(env: NodeJS.ProcessEnv = process.env) {
  const jwtSecret = env.JWT_SECRET ?? '';
  if (jwtSecret.length < 32 || jwtSecret.startsWith('change-this')) {
    throw new Error('JWT_SECRET must be a random string of at least 32 characters');
  }
  const otpCode = env.OTP_CODE ?? '';
  if (!/^[0-9]{6}$/.test(otpCode)) throw new Error('OTP_CODE must be set to 6 digits');
  return { jwtSecret, otpCode, jwtExpiresInSeconds: 24 * 60 * 60 };
}
