const STORAGE_PREFIX = 'coreknot_onboarding_v1';
const VERSION = 1;

export function onboardingStorageKey(userId) {
  return `${STORAGE_PREFIX}_${userId || 'anon'}`;
}

export function hasCompletedOnboarding(userId) {
  if (!userId || typeof window === 'undefined') return true;
  try {
    const raw = localStorage.getItem(onboardingStorageKey(userId));
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    return parsed?.version === VERSION && parsed?.completed === true;
  } catch {
    return false;
  }
}

export function markOnboardingCompleted(userId) {
  if (!userId || typeof window === 'undefined') return;
  try {
    localStorage.setItem(
      onboardingStorageKey(userId),
      JSON.stringify({ version: VERSION, completed: true, completedAt: new Date().toISOString() })
    );
  } catch {
    /* ignore quota errors */
  }
  // Section tips wait for the welcome tour; tell them it is over.
  window.dispatchEvent(new Event('coreknot:onboarding-changed'));
}

export function resetOnboarding(userId) {
  if (!userId || typeof window === 'undefined') return;
  try {
    localStorage.removeItem(onboardingStorageKey(userId));
  } catch {
    /* ignore */
  }
}

/* ── Section tips (first visit to each section) ─────────────────────────── */

const SECTION_PREFIX = 'coreknot_section_intros_v1';
export const ONBOARDING_CHANGED_EVENT = 'coreknot:onboarding-changed';

function sectionKey(userId) {
  return `${SECTION_PREFIX}_${userId || 'anon'}`;
}

/** { version, seen: string[], off: boolean } — never throws. */
export function readSectionIntros(userId, version = 1) {
  const empty = { version, seen: [], off: false };
  if (!userId || typeof window === 'undefined') return { ...empty, off: true };
  try {
    const parsed = JSON.parse(localStorage.getItem(sectionKey(userId)) || 'null');
    if (!parsed || parsed.version !== version) return empty;
    return { version, seen: Array.isArray(parsed.seen) ? parsed.seen : [], off: parsed.off === true };
  } catch {
    return empty;
  }
}

function writeSectionIntros(userId, state) {
  if (!userId || typeof window === 'undefined') return;
  try {
    localStorage.setItem(sectionKey(userId), JSON.stringify(state));
  } catch {
    /* ignore quota errors */
  }
}

export function markSectionIntroSeen(userId, section, version = 1) {
  const state = readSectionIntros(userId, version);
  if (!state.seen.includes(section)) state.seen.push(section);
  writeSectionIntros(userId, state);
}

export function turnOffSectionIntros(userId, version = 1) {
  writeSectionIntros(userId, { ...readSectionIntros(userId, version), off: true });
}

/** Bring back section tips only (keeps the welcome tour state). */
export function resetSectionIntros(userId) {
  if (!userId || typeof window === 'undefined') return;
  try {
    localStorage.removeItem(sectionKey(userId));
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event(ONBOARDING_CHANGED_EVENT));
}
