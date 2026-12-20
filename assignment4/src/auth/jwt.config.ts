// Reads JWT configuration from environment variables.
// Fails clearly if JWT_SECRET is missing rather than using an insecure fallback.
export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.trim().length === 0) {
    throw new Error('JWT_SECRET environment variable is required');
  }
  return secret;
}

export function getJwtExpiresIn(): string {
  return process.env.JWT_EXPIRES_IN || '1h';
}
