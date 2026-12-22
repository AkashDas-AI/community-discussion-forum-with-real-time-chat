const verificationPromises = new Map();

/**
 * Ensures a single-use verification request runs at most once per unique key
 * during the current page session. Concurrent calls and React StrictMode
 * double-effects/remounts receive the exact same Promise so the backend token
 * is never consumed twice and the UI always reflects the true outcome.
 */
export function runSingleUseVerification(key, requestFn) {
  if (!key) {
    return Promise.reject(new Error('Missing verification token.'));
  }

  if (verificationPromises.has(key)) {
    return verificationPromises.get(key);
  }

  const promise = Promise.resolve().then(() => requestFn());
  verificationPromises.set(key, promise);
  return promise;
}

export function resetVerificationGuardForTesting() {
  verificationPromises.clear();
}
