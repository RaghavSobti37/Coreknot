import React, { useRef, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { Apple, MonitorDown, Pause, Play } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import BootScreen from '../components/BootScreen';
import WithClerkWhenConfigured from '../components/auth/WithClerkWhenConfigured';
import BrandLogo from '../components/brand/BrandLogo';
import LandingStory, { clipUrl } from '../components/landing/LandingStory';
import ProductClip from '../components/landing/ProductClip';
import { authUrl, appUrl, hasSameOriginAuthRoutes } from '../config/siteUrls';
import { isClerkConfigured } from '../config/clerk';
import { orgPathFromUser } from '../lib/orgPaths';
import {
  brand,
  footer,
  landingFinalCta,
  landingHero,
  landingIncluded,
  landingNavLinks,
} from '../constants/marketingContent';

const DESKTOP_BETA_RELEASE_BASE_URL = import.meta.env.VITE_DESKTOP_BETA_RELEASE_BASE_URL
  || [
    'https://github.com',
    ['Raghav', 'Sobti37'].join(''),
    'Coreknot',
    'releases',
    'download',
    import.meta.env.VITE_DESKTOP_BETA_RELEASE_TAG || 'v1.0.8-beta.3',
  ].join('/');
export const DESKTOP_BETA_INSTALLERS = [
  {
    os: 'Windows',
    label: 'Download for Windows',
    fileName: 'CoreKnot-Beta-win-x64.exe',
    icon: MonitorDown,
    note: 'Run the .exe setup file after download.',
  },
  {
    os: 'Mac',
    label: 'Download for Mac',
    fileName: 'CoreKnot-Beta-mac-arm64.dmg',
    icon: Apple,
    note: 'Open the .dmg file, then drag CoreKnot to Applications.',
  },
].map((installer) => ({
  ...installer,
  href: `${DESKTOP_BETA_RELEASE_BASE_URL}/${installer.fileName}`,
}));

function AuthLink({ to, className, children, ...props }) {
  if (hasSameOriginAuthRoutes()) {
    return (
      <Link to={to} className={className} {...props}>
        {children}
      </Link>
    );
  }
  return (
    <a href={authUrl(to)} className={className} {...props}>
      {children}
    </a>
  );
}

export default function LandingPage() {
  return (
    <WithClerkWhenConfigured>
      {({ isLoaded: clerkLoaded, isSignedIn: clerkSignedIn }) => (
        <LandingPageView clerkLoaded={clerkLoaded} clerkSignedIn={clerkSignedIn} />
      )}
    </WithClerkWhenConfigured>
  );
}

function LandingPageView({ clerkLoaded, clerkSignedIn }) {
  const { user, loading, loginAsGuest } = useAuth();
  const [guestBusy, setGuestBusy] = useState(false);
  const [guestError, setGuestError] = useState('');
  const reducedMotion = useReducedMotion();
  const [motionChoice, setMotionChoice] = useState(null);
  const playing = motionChoice ?? !reducedMotion;

  const clerkSessionPending = isClerkConfigured()
    && clerkLoaded
    && clerkSignedIn
    && !user;

  if (loading || clerkSessionPending) {
    return <BootScreen />;
  }

  if (user) {
    const dest = orgPathFromUser(user, '/dashboard');
    if (hasSameOriginAuthRoutes()) {
      return <Navigate to={dest} replace />;
    }
    window.location.replace(appUrl(dest));
    return null;
  }

  const demoHref = `mailto:${brand.supportEmail}?subject=CoreKnot%20Demo%20Request`;

  const handleContinueAsGuest = async () => {
    if (guestBusy) return;
    setGuestError('');
    setGuestBusy(true);
    try {
      const sessionUser = await loginAsGuest();
      const dest = orgPathFromUser(sessionUser, '/dashboard');
      if (hasSameOriginAuthRoutes()) {
        window.location.assign(dest);
        return;
      }
      window.location.assign(appUrl(dest));
    } catch (err) {
      const msg = err?.response?.data?.error || err?.message || 'Could not start guest session.';
      setGuestError(msg);
      setGuestBusy(false);
    }
  };

  const guestLabel = guestBusy ? 'Opening sandbox…' : landingHero.ctaSecondary;

  return (
    <div className="tm-marketing-page tm-landing flex min-h-screen flex-col bg-[var(--landing-beige-wash)] font-sans text-[var(--landing-green-dark)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:shadow-lg"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-50 bg-[var(--landing-beige-wash)]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex shrink-0 items-center gap-2.5">
            <BrandLogo size={34} />
            <span className="text-base font-bold tracking-tight">{brand.name}</span>
          </div>
          <nav className="hidden items-center gap-7 text-sm font-medium text-[var(--landing-green-mid)] lg:flex" aria-label="Primary">
            {landingNavLinks.map((link) => (
              <a key={link.href} href={link.href} className="transition-colors hover:text-[var(--landing-green-dark)]">
                {link.label}
              </a>
            ))}
          </nav>
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <AuthLink to="/login" className="rounded-lg px-3.5 py-2.5 text-sm font-semibold transition-colors hover:bg-[var(--landing-beige)]">
              Sign In
            </AuthLink>
            <AuthLink to="/register" className="rounded-lg bg-[var(--landing-green-dark)] px-3.5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--landing-green-mid)]">
              Get Started
            </AuthLink>
          </div>
        </div>
      </header>

      <main id="main-content" className="flex-1">
        <section className="mx-auto max-w-6xl px-4 pt-14 sm:px-6 sm:pt-20" aria-labelledby="landing-hero-title">
          <h1
            id="landing-hero-title"
            className="max-w-4xl text-[2.6rem] font-bold leading-[1.02] tracking-[-0.035em] text-balance sm:text-6xl lg:text-7xl"
          >
            {landingHero.title}
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-[var(--landing-green-mid)]">{landingHero.description}</p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <AuthLink to="/register" className="rounded-xl bg-[var(--landing-green-dark)] px-6 py-3.5 text-base font-semibold text-white transition-colors hover:bg-[var(--landing-green-mid)]">
              {landingHero.ctaPrimary}
            </AuthLink>
            <button
              type="button"
              onClick={handleContinueAsGuest}
              disabled={guestBusy}
              className="rounded-xl bg-[var(--landing-beige)] px-6 py-3.5 text-base font-semibold transition-colors hover:bg-[#eadfce] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {guestLabel}
            </button>
          </div>
          <p className="mt-4 text-sm text-[var(--landing-green-mid)]">{landingHero.note}</p>
          {guestError ? <p className="mt-3 text-sm text-red-700" role="alert">{guestError}</p> : null}
          <HeroFilm playing={playing} onToggle={() => setMotionChoice(!playing)} still={reducedMotion} />
        </section>

        <section id="features" className="scroll-mt-20 pt-24 sm:pt-32" aria-labelledby="landing-story-title">
          <h2 id="landing-story-title" className="sr-only">How it works</h2>
          <LandingStory playing={playing} />
        </section>

        <section id="included" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-24 sm:px-6 sm:py-32" aria-labelledby="landing-included-title">
          <h2 id="landing-included-title" className="text-3xl font-bold tracking-tight sm:text-4xl">{landingIncluded.title}</h2>
          <dl className="mt-10 grid gap-x-14 sm:grid-cols-2">
            {landingIncluded.items.map((item) => (
              <div key={item.title} className="border-t border-[var(--landing-green-dark)]/15 py-5">
                <dt className="text-lg font-semibold">{item.title}</dt>
                <dd className="mt-1 text-base leading-relaxed text-[var(--landing-green-mid)]">{item.description}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section id="desktop-download" className="scroll-mt-20 bg-[var(--landing-beige)] py-16 sm:py-20" aria-labelledby="desktop-download-title">
          <div className="mx-auto flex max-w-6xl flex-col justify-between gap-8 px-4 sm:px-6 lg:flex-row lg:items-center">
            <div>
              <h2 id="desktop-download-title" className="text-2xl font-bold tracking-tight sm:text-3xl">CoreKnot on your desktop</h2>
              <p className="mt-2 text-base text-[var(--landing-green-mid)]">The desktop app is in beta. It opens the same workspace.</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {DESKTOP_BETA_INSTALLERS.map(({ os, label, fileName, href, note, icon: Icon }) => (
                <a
                  key={os}
                  href={href}
                  download={fileName}
                  className="flex items-start gap-3 rounded-xl bg-white px-5 py-4 transition-colors hover:bg-[var(--landing-beige-wash)]"
                >
                  <Icon size={20} className="mt-0.5 shrink-0" aria-hidden />
                  <span>
                    <span className="block text-base font-semibold">{label}</span>
                    <span className="mt-0.5 block text-sm text-[var(--landing-green-mid)]">{note}</span>
                  </span>
                </a>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-[var(--landing-green-dark)] py-20 text-white sm:py-28" aria-labelledby="landing-cta-title">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <h2 id="landing-cta-title" className="max-w-3xl text-4xl font-bold leading-[1.05] tracking-[-0.03em] text-balance sm:text-6xl">
              {landingFinalCta.title}
            </h2>
            <p className="mt-5 max-w-xl text-lg text-white/80">{landingFinalCta.description}</p>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
              <AuthLink to="/register" className="rounded-xl bg-[var(--landing-accent)] px-6 py-3.5 text-base font-semibold text-[var(--landing-green-dark)] transition-[filter] hover:brightness-110">
                {landingHero.ctaPrimary}
              </AuthLink>
              <button type="button" onClick={handleContinueAsGuest} disabled={guestBusy} className="py-3 text-base font-semibold underline-offset-4 hover:underline disabled:opacity-60">
                {guestLabel}
              </button>
              <a href={demoHref} className="py-3 text-base font-semibold underline-offset-4 hover:underline">{landingFinalCta.demo}</a>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-[var(--landing-green-dark)] pb-10 text-sm text-white/75">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 border-t border-white/15 px-4 pt-8 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <span>{footer.copyright()}</span>
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            <Link to="/privacy" className="py-2 hover:text-white">{footer.privacyLabel}</Link>
            <Link to="/userdata" className="py-2 hover:text-white">{footer.userDataLabel}</Link>
            <a href={`mailto:${brand.supportEmail}`} className="py-2 hover:text-white">{footer.contactLabel}</a>
          </div>
        </div>
      </footer>
    </div>
  );
}

/** Opening scene of the product film: grows to full width as it scrolls into view. */
function HeroFilm({ playing, onToggle, still }) {
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'start 20%'] });
  const scale = useTransform(scrollYProgress, [0, 1], [0.92, 1]);
  const Icon = playing ? Pause : Play;
  return (
    <motion.div ref={ref} style={still ? undefined : { scale }} className="relative mt-12 sm:mt-16">
      <ProductClip
        src={clipUrl('hero', 'mp4')}
        poster={clipUrl('hero', 'jpg')}
        label="Scattered chats, sheets and reminders fold into the CoreKnot home page"
        playing={playing}
        className="aspect-video w-full rounded-2xl bg-[#070809] shadow-2xl shadow-[var(--landing-green-dark)]/25"
      />
      <button
        type="button"
        onClick={onToggle}
        aria-label={playing ? 'Pause animations' : 'Play animations'}
        className="absolute bottom-3 right-3 grid size-11 place-items-center rounded-full bg-black/60 text-white transition-colors hover:bg-black/80"
      >
        <Icon size={18} aria-hidden />
      </button>
    </motion.div>
  );
}
