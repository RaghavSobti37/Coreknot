import { afterEach, expect, it, vi } from 'vitest';
import { registerClerkSignOut, runClerkSignOut } from './clerkLogoutRegistry';

afterEach(() => {
  registerClerkSignOut(null);
  vi.useRealTimers();
});

it('does not hang when Clerk sign-out never settles', async () => {
  vi.useFakeTimers();
  registerClerkSignOut(() => new Promise(() => {}));
  const done = vi.fn();
  runClerkSignOut().then(done);
  await vi.advanceTimersByTimeAsync(3000);
  expect(done).toHaveBeenCalled();
});
