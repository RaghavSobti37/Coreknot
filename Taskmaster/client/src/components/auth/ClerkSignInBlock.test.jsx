import { act, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const clerk = vi.hoisted(() => ({ state: { isLoaded: false } }));

vi.mock('@clerk/react', () => ({
  useAuth: () => clerk.state,
  SignIn: () => <input aria-label="Password" type="password" className="cl-formFieldInput__password" tabIndex={-1} />,
}));
vi.mock('../../config/clerk', () => ({ isClerkConfigured: () => true }));

import ClerkSignInBlock from './ClerkSignInBlock';

const renderBlock = () => render(<MemoryRouter initialEntries={['/login']}><ClerkSignInBlock /></MemoryRouter>);

describe('ClerkSignInBlock', () => {
  beforeEach(() => { clerk.state = { isLoaded: false }; });
  afterEach(() => vi.useRealTimers());

  it('offers a reload when Clerk never loads', () => {
    vi.useFakeTimers();
    renderBlock();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    act(() => vi.advanceTimersByTime(8000));
    expect(screen.getByRole('alert')).toHaveTextContent('could not load');
    expect(screen.getByRole('button', { name: 'Reload sign-in' })).toBeInTheDocument();
  });

  it('keeps the password box reachable by keyboard', async () => {
    clerk.state = { isLoaded: true, isSignedIn: false };
    renderBlock();
    const input = screen.getByLabelText('Password');
    expect(input).not.toHaveAttribute('tabindex');
    input.setAttribute('tabindex', '-1');
    await waitFor(() => expect(input).not.toHaveAttribute('tabindex'));
  });
});
