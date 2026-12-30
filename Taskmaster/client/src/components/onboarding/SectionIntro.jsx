import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { X, Crosshair, ArrowRight } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useIsMobile } from '../../hooks/useBreakpoint';
import { SECTION_INTROS, INTRO_VERSION, resolveSectionKey } from '../../constants/sectionIntros';
import { TOUR_ATTR_BY_PATH } from '../../constants/onboardingSteps';
import {
  hasCompletedOnboarding,
  readSectionIntros,
  markSectionIntroSeen,
  turnOffSectionIntros,
  ONBOARDING_CHANGED_EVENT,
} from '../../utils/onboardingStorage';
import SectionIntroScene from './SectionIntroScene';

const OPEN_DELAY_MS = 900;
const BEAT_MS = 6500;
// Below the welcome tour (9990) and modals, above page content and the bottom nav.
const Z_INDEX = 9970;

function targetFor(section, intro) {
  if (intro.target) return intro.target;
  const navPath = section === 'shows' ? '/management' : section === 'admin' ? '/admin/console' : `/${section}`;
  const attr = TOUR_ATTR_BY_PATH[navPath];
  return attr ? `[data-tour="${attr}"]` : null;
}

function visibleRect(selector) {
  if (!selector || typeof document === 'undefined') return null;
  const el = document.querySelector(selector);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return null;
  // Off-canvas (e.g. the sidebar drawer on phones) counts as not on screen.
  if (r.right <= 0 || r.left >= window.innerWidth || r.bottom <= 0 || r.top >= window.innerHeight) return null;
  if (window.getComputedStyle(el).visibility === 'hidden') return null;
  return { el, top: r.top, left: r.left, width: r.width, height: r.height };
}

/**
 * First-visit tip for each section: a short animated guide that does not block the page.
 * Shows once per section per user, waits for the welcome tour, never stacks, Esc closes.
 */
export default function SectionIntro() {
  const { user, sessionReady } = useAuth();
  const location = useLocation();
  const isMobile = useIsMobile();
  const reduce = useReducedMotion();
  const section = resolveSectionKey(location.pathname, location.search);
  const [storageTick, setStorageTick] = useState(0);
  const [openKey, setOpenKey] = useState(null);
  const [beat, setBeat] = useState(0);
  const [paused, setPaused] = useState(false);
  const [spot, setSpot] = useState(null);
  const spotTimer = useRef(null);

  const intro = openKey ? SECTION_INTROS[openKey] : null;
  const beats = intro?.beats || [];
  const isLast = beat >= beats.length - 1;
  const target = useMemo(() => (intro ? targetFor(openKey, intro) : null), [intro, openKey]);
  const [canPoint, setCanPoint] = useState(false);

  useEffect(() => {
    const bump = () => setStorageTick((n) => n + 1);
    window.addEventListener(ONBOARDING_CHANGED_EVENT, bump);
    window.addEventListener('coreknot:onboarding-complete', bump);
    return () => {
      window.removeEventListener(ONBOARDING_CHANGED_EVENT, bump);
      window.removeEventListener('coreknot:onboarding-complete', bump);
    };
  }, []);

  // A new page closes the old tip, then decides whether this page gets one.
  useEffect(() => {
    setOpenKey((cur) => (cur && cur !== section ? null : cur));
    if (!user?._id || !sessionReady || !section) return undefined;
    const state = readSectionIntros(user._id, INTRO_VERSION);
    if (state.off || state.seen.includes(section)) return undefined;
    // The welcome tour runs on the dashboard first; its end re-runs this effect.
    if (section === 'dashboard' && !hasCompletedOnboarding(user._id)) return undefined;
    const timer = window.setTimeout(() => {
      markSectionIntroSeen(user._id, section, INTRO_VERSION);
      setBeat(0);
      setPaused(false);
      setOpenKey(section);
    }, OPEN_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [section, user?._id, sessionReady, storageTick]);

  // Check after open whether the "Show me where" target is on screen.
  useEffect(() => {
    if (!openKey) return undefined;
    const t = window.setTimeout(() => setCanPoint(Boolean(visibleRect(target))), 50);
    return () => window.clearTimeout(t);
  }, [openKey, target, isMobile]);

  const close = useCallback(() => {
    setOpenKey(null);
    setSpot(null);
  }, []);

  const next = useCallback(() => {
    if (isLast) close();
    else setBeat((b) => b + 1);
  }, [isLast, close]);

  // Auto-advance like a story; pauses on hover/focus; stops on the last beat.
  useEffect(() => {
    if (!openKey || paused || reduce || isLast) return undefined;
    const t = window.setTimeout(() => setBeat((b) => b + 1), BEAT_MS);
    return () => window.clearTimeout(t);
  }, [openKey, beat, paused, reduce, isLast]);

  useEffect(() => {
    if (!openKey) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openKey, close]);

  useEffect(() => () => window.clearTimeout(spotTimer.current), []);

  const pointAt = () => {
    const first = visibleRect(target);
    if (!first) return;
    first.el.scrollIntoView?.({ block: 'nearest', inline: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
    window.requestAnimationFrame(() => {
      setSpot(visibleRect(target));
      window.clearTimeout(spotTimer.current);
      spotTimer.current = window.setTimeout(() => setSpot(null), 2600);
    });
  };

  const turnOff = () => {
    if (user?._id) turnOffSectionIntros(user._id, INTRO_VERSION);
    close();
  };

  if (typeof document === 'undefined') return null;

  const placement = isMobile
    ? { left: 12, right: 12, bottom: 'calc(env(safe-area-inset-bottom, 0px) + 76px)' }
    : { right: 20, bottom: 88, width: 340 }; // clears the quick-add button

  return createPortal(
    <>
      <AnimatePresence>
        {spot && (
          <motion.div
            key="spot"
            aria-hidden
            className="pointer-events-none fixed rounded-[var(--radius-lg)]"
            style={{ zIndex: Z_INDEX - 1, top: spot.top - 4, left: spot.left - 4, width: spot.width + 8, height: spot.height + 8, outline: '2px solid var(--color-action-primary)', outlineOffset: 2, background: 'color-mix(in srgb, var(--color-action-primary) 16%, transparent)', boxShadow: '0 0 0 6px color-mix(in srgb, var(--color-action-primary) 22%, transparent)' }}
            initial={{ opacity: 0, scale: reduce ? 1 : 1.15 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduce ? 0.01 : 0.35 }}
          >
            {!reduce && (
              <motion.span
                className="absolute inset-0 rounded-[inherit]"
                initial={{ opacity: 0.7, scale: 1 }}
                animate={{ opacity: 0, scale: 1.12 }}
                transition={{ duration: 1.1, repeat: Infinity, ease: 'easeOut' }}
                style={{ border: '2px solid var(--color-action-primary)' }}
              />
            )}
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {intro && (
          <motion.section
            key={openKey}
            role="dialog"
            aria-modal="false"
            aria-labelledby="section-intro-title"
            data-testid="section-intro"
            className="tm-floating fixed overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg-surface)] text-[var(--color-text-primary)]"
            style={{ zIndex: Z_INDEX, ...placement }}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.98 }}
            transition={{ duration: reduce ? 0.01 : 0.36, ease: [0.22, 1, 0.36, 1] }}
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onFocusCapture={() => setPaused(true)}
            onBlurCapture={() => setPaused(false)}
          >
            <div className="flex items-center gap-1 px-3 pt-3" aria-hidden={beats.length < 2}>
              {beats.map((b, i) => (
                <button
                  key={b.scene + i}
                  type="button"
                  onClick={() => setBeat(i)}
                  aria-label={`Tip ${i + 1} of ${beats.length}`}
                  aria-current={i === beat ? 'step' : undefined}
                  className="relative h-1 flex-1 overflow-hidden rounded-full bg-[var(--color-border)]"
                >
                  {i < beat && <span className="absolute inset-0 bg-[var(--color-action-primary)]" />}
                  {i === beat && (
                    <motion.span
                      key={`${beat}-${paused}`}
                      className="absolute inset-y-0 left-0 bg-[var(--color-action-primary)]"
                      initial={{ width: reduce || isLast ? '100%' : '0%' }}
                      // Hover pauses and restarts the beat timer, so the bar restarts too.
                      animate={{ width: paused && !isLast && !reduce ? '0%' : '100%' }}
                      transition={{ duration: reduce || isLast || paused ? 0 : BEAT_MS / 1000, ease: 'linear' }}
                    />
                  )}
                </button>
              ))}
              <button
                type="button"
                onClick={close}
                aria-label="Close tip"
                className="ml-1 rounded p-1 text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-action-primary)]"
              >
                <X size={14} />
              </button>
            </div>

            <div className="px-3 pt-2.5">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={beat}
                  initial={reduce ? { opacity: 0 } : { opacity: 0, x: 16 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={reduce ? { opacity: 0 } : { opacity: 0, x: -16 }}
                  transition={{ duration: reduce ? 0.01 : 0.22 }}
                >
                  <SectionIntroScene scene={beats[beat]?.scene} still={Boolean(reduce)} />
                </motion.div>
              </AnimatePresence>
            </div>

            <div className="px-4 pb-3 pt-3">
              <p className="tm-data-meta text-[var(--color-text-muted)]">New here · tip {beat + 1} of {beats.length}</p>
              <h2 id="section-intro-title" className="mt-0.5 text-[15px] font-semibold leading-snug">{intro.title}</h2>
              <AnimatePresence mode="wait" initial={false}>
                <motion.p
                  key={beat}
                  aria-live="polite"
                  className="mt-1 min-h-[3.75rem] text-[13px] leading-relaxed text-[var(--color-text-secondary)]"
                  initial={{ opacity: 0, y: reduce ? 0 : 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: reduce ? 0.01 : 0.2 }}
                >
                  {beats[beat]?.text}
                </motion.p>
              </AnimatePresence>

              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={turnOff}
                  className="mr-auto text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] focus-visible:outline-none focus-visible:underline"
                >
                  Turn off tips
                </button>
                {canPoint && (
                  <button
                    type="button"
                    onClick={pointAt}
                    className="inline-flex items-center gap-1 rounded-[var(--radius-md,8px)] border border-[var(--color-border)] px-2.5 py-1.5 text-xs font-medium hover:border-[var(--color-action-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-action-primary)]"
                  >
                    <Crosshair size={13} aria-hidden /> Show me where
                  </button>
                )}
                <button
                  type="button"
                  onClick={next}
                  className="inline-flex items-center gap-1 rounded-[var(--radius-md,8px)] bg-[var(--color-action-primary)] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[var(--color-action-primary)]"
                >
                  {isLast ? 'Got it' : <>Next <ArrowRight size={13} aria-hidden /></>}
                </button>
              </div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </>,
    document.body
  );
}
