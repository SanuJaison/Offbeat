import bcrypt from 'bcryptjs';

const HASH_ROUNDS = 12;

/**
 * A real bcrypt hash of a throwaway string. When an email does not exist we still run a
 * comparison against this, so response time does not reveal which accounts are registered.
 */
export const TIMING_SAFE_DUMMY_HASH =
  '$2b$12$Eu.olmOClaW/nuI4an6ba.G4jW2BcRPDbeynBMj0zZoSNm5/G9Xxm';

export function hashPassword(plain) {
  return bcrypt.hash(plain, HASH_ROUNDS);
}

export function verifyPassword(plain, hash) {
  return bcrypt.compare(plain, hash);
}
