import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { SignIn, useAuth as useClerkAuth } from '@clerk/react';
import { isClerkConfigured } from '../../config/clerk';
import { getClerkSignInRedirectProps } from '../../config/siteUrls';
import { isClerkReadyForCoreKnotEstablish, resolveClerkSignInPathname } from '../../lib/clerkSignInFlow';
import { Spinner } from '../ui/Spinner';
import {
  clerkAuthAppearance,
  clerkAuthLocalization,
  clerkAuthShellClass,
} from '../../config/clerkAppearance';

const CLERK_SLOW_MS = 8000;

function ClerkSignInLoading() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), CLERK_SLOW_MS);
    return () => clearTimeout(timer);
  }, []);

  if (slow) {
    return (
      <div className="flex min-h-[12rem] flex-col items-center justify-center gap-3 py-8 text-center" role="alert">
        <p className="text-sm font-semibold text-teal-50">The sign-in form could not load</p>
        <p className="text-xs leading-relaxed text-teal-100/90">
          An ad blocker, browser shield or slow connection may be blocking it. Turn blockers off for this site, then reload.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded-lg bg-teal-300 px-4 py-2 text-sm font-semibold text-teal-950 hover:bg-teal-200 transition"
        >
          Reload sign-in
        </button>
      </div>
    );
  }

  return (
    <div className="flex min-h-[12rem] flex-col items-center justify-center gap-3 py-8" aria-busy="true" aria-live="polite">
      <Spinner size="lg" />
      <p className="text-sm text-teal-100">Loading sign-in…</p>
    </div>
  );
}

/** Clerk keeps the password box out of tab order until autofill; index.css shows it, so make it reachable. */
function usePasswordTabbable(shellRef, active) {
  useEffect(() => {
    const shell = shellRef.current;
    if (!active || !shell) return undefined;
    const fix = () => shell
      .querySelectorAll('.cl-formFieldInput__password[tabindex="-1"]')
      .forEach((input) => input.removeAttribute('tabindex'));
    fix();
    const observer = new MutationObserver(fix);
    observer.observe(shell, { subtree: true, childList: true, attributes: true, attributeFilter: ['tabindex'] });
    return () => observer.disconnect();
  }, [shellRef, active]);
}

export default function ClerkSignInBlock() {
  if (!isClerkConfigured()) return null;
  return <ClerkSignInInner />;
}

function ClerkSignInInner() {
  const { isLoaded, isSignedIn, sessionId } = useClerkAuth();
  const location = useLocation();
  const signInRedirectProps = useMemo(() => getClerkSignInRedirectProps(), []);
  const appearance = useMemo(() => clerkAuthAppearance, []);
  const localization = useMemo(() => clerkAuthLocalization, []);
  const signInPath = resolveClerkSignInPathname(location.pathname);
  const readyToHideSignIn = isClerkReadyForCoreKnotEstablish({
    pathname: signInPath,
    isLoaded,
    isSignedIn,
    sessionId,
  });
  const shellRef = useRef(null);
  usePasswordTabbable(shellRef, isLoaded && !readyToHideSignIn);

  if (readyToHideSignIn) {
    return null;
  }

  if (!isLoaded) {
    return (
      <div className={clerkAuthShellClass} data-clerk-sign-in-shell>
        <ClerkSignInLoading />
      </div>
    );
  }

  return (
    <div ref={shellRef} className={clerkAuthShellClass} data-clerk-sign-in-shell>
      <SignIn
        key="coreknot-sign-in"
        routing="path"
        path="/login"
        signUpUrl="/register"
        {...signInRedirectProps}
        appearance={appearance}
        localization={localization}
      />
    </div>
  );
}
