/** Registered by ClerkSessionBridge when Clerk is active. */
let signOutFn = null;

/** Clerk's signOut() waits for clerk-js to load and never settles when the script is blocked. */
const SIGN_OUT_TIMEOUT_MS = 3000;

export function registerClerkSignOut(fn) {
  signOutFn = typeof fn === 'function' ? fn : null;
}

export async function runClerkSignOut() {
  if (!signOutFn) return;
  let timer;
  try {
    await Promise.race([
      signOutFn(),
      new Promise((resolve) => { timer = setTimeout(resolve, SIGN_OUT_TIMEOUT_MS); }),
    ]);
  } catch {
    // CoreKnot cookie logout still runs
  } finally {
    clearTimeout(timer);
  }
}
