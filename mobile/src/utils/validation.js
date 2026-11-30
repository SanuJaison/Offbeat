const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_PATTERN = /^[a-z0-9_.]+$/;

/**
 * Fast, friendly client-side checks that mirror the server rules.
 * The server remains the source of truth; these only save a round trip.
 */
export function validateSignIn({ email, password }) {
  const errors = {};

  if (!email.trim()) errors.email = 'Email is required';
  else if (!EMAIL_PATTERN.test(email.trim())) errors.email = 'Enter a valid email address';

  if (!password) errors.password = 'Password is required';

  return errors;
}

export function validateSignUp({ username, displayName, email, password }) {
  const errors = {};

  const cleanUsername = username.trim().toLowerCase();
  if (!cleanUsername) errors.username = 'Username is required';
  else if (cleanUsername.length < 3) errors.username = 'Use at least 3 characters';
  else if (cleanUsername.length > 24) errors.username = 'Use at most 24 characters';
  else if (!USERNAME_PATTERN.test(cleanUsername)) {
    errors.username = 'Use only letters, numbers, dots and underscores';
  }

  if (!displayName.trim()) errors.displayName = 'Display name is required';
  else if (displayName.trim().length > 40) errors.displayName = 'Use at most 40 characters';

  if (!email.trim()) errors.email = 'Email is required';
  else if (!EMAIL_PATTERN.test(email.trim())) errors.email = 'Enter a valid email address';

  if (!password) errors.password = 'Password is required';
  else if (password.length < 8) errors.password = 'Use at least 8 characters';
  else if (password.length > 72) errors.password = 'Use at most 72 characters';

  return errors;
}
