import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { MemoryRouter } from 'react-router-dom';
import SectionIntro from './SectionIntro.jsx';
import { SECTION_INTROS, resolveSectionKey } from '../../constants/sectionIntros';
import { SCENE_NAMES } from './SectionIntroScene.jsx';
import { isDashboardRoute } from './OnboardingTour.jsx';
import {
  markOnboardingCompleted,
  readSectionIntros,
  turnOffSectionIntros,
  resetSectionIntros,
} from '../../utils/onboardingStorage';

const mockUseAuth = vi.fn();
vi.mock('../../contexts/AuthContext', () => ({ useAuth: () => mockUseAuth() }));
vi.mock('../../hooks/useBreakpoint', () => ({ useIsMobile: () => false }));

// Behaviour, not animation: render motion.* as plain elements and drop exit transitions.
vi.mock('framer-motion', async () => {
  const React = await import('react');
  const strip = ({ initial, animate, exit, transition, layout, ...rest }) => rest; // eslint-disable-line no-unused-vars
  const motion = new Proxy({}, {
    get: (_, tag) => React.forwardRef((props, ref) => React.createElement(tag, { ref, ...strip(props) })),
  });
  return {
    motion,
    AnimatePresence: ({ children }) => React.createElement(React.Fragment, null, children),
    useReducedMotion: () => false,
  };
});

const USER = { _id: 'u-intro-1' };

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <SectionIntro />
    </MemoryRouter>,
  );
}

const openAfterDelay = () => act(() => { vi.advanceTimersByTime(1000); });

describe('section tips — config', () => {
  it('every beat uses a scene that exists and has plain copy', () => {
    for (const [key, intro] of Object.entries(SECTION_INTROS)) {
      expect(intro.title, key).toBeTruthy();
      expect(intro.beats.length, key).toBeGreaterThanOrEqual(2);
      expect(intro.beats.length, key).toBeLessThanOrEqual(3);
      for (const beat of intro.beats) {
        expect(SCENE_NAMES, `${key}:${beat.scene}`).toContain(beat.scene);
        expect(beat.text.length, key).toBeLessThan(160);
        expect(beat.text, key).not.toMatch(/!/);
      }
    }
  });

  it('maps URLs (with or without an org slug) to sections', () => {
    expect(resolveSectionKey('/todo')).toBe('todo');
    expect(resolveSectionKey('/shakti-collective/projects/123')).toBe('projects');
    expect(resolveSectionKey('/acme/management', '?tab=shows')).toBe('shows');
    expect(resolveSectionKey('/acme/management', '?tab=finance')).toBe('management');
    expect(resolveSectionKey('/acme/admin/users')).toBe('admin');
    expect(resolveSectionKey('/acme/settings')).toBeNull();
    expect(resolveSectionKey('/s/logistics/abc')).toBeNull();
    expect(resolveSectionKey('/admin/tenant-sso')).toBeNull();
  });

  it('the welcome tour recognises org-scoped dashboard URLs', () => {
    expect(isDashboardRoute('/dashboard')).toBe(true);
    expect(isDashboardRoute('/shakti-collective/dashboard')).toBe(true);
    expect(isDashboardRoute('/shakti-collective/todo')).toBe(false);
  });
});

describe('SectionIntro', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
    mockUseAuth.mockReturnValue({ user: USER, sessionReady: true });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows the tip on first visit, once', () => {
    const { unmount } = renderAt('/acme/todo');
    expect(screen.queryByTestId('section-intro')).toBeNull();
    openAfterDelay();
    expect(screen.getByRole('dialog', { name: SECTION_INTROS.todo.title })).toBeInTheDocument();
    expect(readSectionIntros(USER._id).seen).toContain('todo');
    unmount();

    renderAt('/acme/todo');
    openAfterDelay();
    expect(screen.queryByTestId('section-intro')).toBeNull();
  });

  it('Next walks the beats and Got it closes', () => {
    renderAt('/acme/management?tab=shows');
    openAfterDelay();
    expect(screen.getByText(SECTION_INTROS.shows.beats[0].text)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    act(() => { vi.advanceTimersByTime(400); });
    expect(screen.getByText(SECTION_INTROS.shows.beats[1].text)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    act(() => { vi.advanceTimersByTime(400); });
    fireEvent.click(screen.getByRole('button', { name: 'Got it' }));
    act(() => { vi.advanceTimersByTime(600); });
    expect(screen.queryByTestId('section-intro')).toBeNull();
  });

  it('Escape closes it', () => {
    renderAt('/acme/notes');
    openAfterDelay();
    fireEvent.keyDown(window, { key: 'Escape' });
    act(() => { vi.advanceTimersByTime(600); });
    expect(screen.queryByTestId('section-intro')).toBeNull();
  });

  it('waits for the welcome tour on the dashboard, then appears when it ends', () => {
    renderAt('/acme/dashboard');
    openAfterDelay();
    expect(screen.queryByTestId('section-intro')).toBeNull();
    act(() => { markOnboardingCompleted(USER._id); });
    openAfterDelay();
    expect(screen.getByRole('dialog', { name: SECTION_INTROS.dashboard.title })).toBeInTheDocument();
  });

  it('Turn off tips stops every section; Profile can bring them back', () => {
    turnOffSectionIntros(USER._id);
    const { unmount } = renderAt('/acme/crm');
    openAfterDelay();
    expect(screen.queryByTestId('section-intro')).toBeNull();
    unmount();

    resetSectionIntros(USER._id);
    renderAt('/acme/crm');
    openAfterDelay();
    expect(screen.getByRole('dialog', { name: SECTION_INTROS.crm.title })).toBeInTheDocument();
  });

  it('shows nothing on pages without tips or when signed out', () => {
    renderAt('/acme/settings');
    openAfterDelay();
    expect(screen.queryByTestId('section-intro')).toBeNull();

    mockUseAuth.mockReturnValue({ user: null, sessionReady: true });
    renderAt('/acme/todo');
    openAfterDelay();
    expect(screen.queryByTestId('section-intro')).toBeNull();
  });
});
