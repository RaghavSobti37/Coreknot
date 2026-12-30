/**
 * CoreKnot marketing & product copy — single source of truth.
 *
 * Information architecture:
 * 1. Landing — value prop, feature pillars, sign-in CTAs
 * 2. Auth — login/register, PWA install guide
 * 3. App shell — sidebar, onboarding tour, command palette
 * 4. Hub modules — CRM, Office, Management, Admin console
 * 5. Legal — privacy, user data deletion
 *
 * Icon keys on feature pillars map to lucide-react in the landing page.
 */

export const brand = {
  name: 'CoreKnot',
  tagline: 'Workspace Suite',
  /** Meta, PWA, OG — keep manifest.json in sync manually */
  description: 'Project management, CRM, and team workspace for modern operations.',
  pwaDescription: 'Project management, CRM, and team workspace for modern operations.',
  parentOrg: 'The Shakti Collective',
  copyrightYear: 2026,
  supportEmail: 'helloworld@theshakticollective.in',
  siteUrl: 'https://tsccoreknot.com/',
};

export const landingNavLinks = [
  { label: 'How it works', href: '#features' },
  { label: 'What’s included', href: '#included' },
  { label: 'Download', href: '#desktop-download' },
];

export const landingHero = {
  title: 'Every project and every show, in one place',
  description:
    'Tasks, boards, show logistics, approvals and attendance in one workspace. Nobody has to ask where the hotel booking is.',
  ctaPrimary: 'Get started free',
  ctaSecondary: 'Try it as a guest',
  note: 'No credit card required.',
};

/** Landing scroll story. `clip` names a file in client/src/assets/landing. */
export const landingChapters = [
  {
    clip: 'todo',
    title: 'Tick it off',
    description: 'If a task needs a review, it goes to the reviewer instead of closing.',
  },
  {
    clip: 'projects',
    title: 'Projects are boards',
    description: 'Drag a card to change its status. The whole team sees the move.',
  },
  {
    clip: 'shows',
    title: 'Every show runs on the same 9 steps',
    description: 'Each step has an owner, from commercials to post-show reels.',
  },
  {
    clip: 'logistics',
    title: 'One link for the artist and promoter',
    description: 'They fill in travel and hotel without a login. You see every change.',
  },
  {
    clip: 'payments',
    title: 'Half the fee in? The video byte unlocks',
    description: 'Fee, advance and term sheet are tracked on the show itself.',
  },
  {
    clip: 'inbox',
    title: 'Approvals land in your inbox',
    description: 'Approve or send back without opening another page.',
  },
  {
    clip: 'attendance',
    title: 'Check in with one tap',
    description: 'From the office or from home.',
  },
];

export const landingIncluded = {
  title: 'Also in the workspace',
  items: [
    { title: 'CRM', description: 'Import leads, assign them and schedule the next follow-up.' },
    { title: 'Email campaigns', description: 'Send newsletters and see opens and clicks.' },
    { title: 'Calendar', description: 'Deadlines and events, with optional Google Calendar sync.' },
    { title: 'Notes', description: 'Headings, lists and checklists that save as you type.' },
    { title: 'Finance documents', description: 'Invoices and reimbursements filed by project.' },
    { title: 'Roles', description: 'Admins choose which pages each person can open.' },
  ],
};

export const landingFinalCta = {
  title: 'Bring your next project in',
  description: 'Create your organization, or look around the sample workspace first.',
  demo: 'Book a demo',
};

export const loginCopy = {
  subtitle: 'Projects, CRM, attendance, and team ops — your org only.',
  installCta: 'Install CoreKnot app',
  installCtaInstalled: 'App install guide',
};

export const registerCopy = {
  title: 'Create your workspace',
  subtitle: 'Sign up free, then create your organization. You only see your org’s data.',
  submitLabel: 'Continue',
  signInPrompt: 'Already have an account?',
  signInLink: 'Sign in',
  closedSystemNote: 'Your admin will create your account and share a temporary password. Self sign-up is disabled.',
  openSystemNote: 'After sign-up you will create your organization. Invites keep teammates inside your org boundary.',
  successMessage: 'Account ready. Create your organization to continue.',
};

export const inAppFeatures = {
  missionTitle: 'Mission Ready',
  missionBody:
    'CoreKnot syncs with your Google account where enabled. Your workspace data is saved securely and updates across devices in real time.',
};

export const footer = {
  privacyLabel: 'Privacy Policy',
  userDataLabel: 'User Data Deletion',
  contactLabel: 'Contact Support',
  copyright: (year = brand.copyrightYear) =>
    `© ${year} ${brand.name} / ${brand.parentOrg}. All rights reserved.`,
};

export const legalCopy = {
  privacyAppliesLine: `Applies to ${brand.name} Workspace and cross-platform analytics pipelines.`,
  productNameInBody: brand.name,
};

/**
 * Three distinct artist surfaces — use in UI labels/tooltips to reduce confusion.
 */
export const artistProductGlossary = {
  artistPath: {
    label: 'Artist Path',
    summary: 'Accelerator program application intake and review (admin).',
  },
  artistOs: {
    label: 'Artist OS',
    summary: 'Internal roster tooling for TSC team — gigs, finance, content, and analytics.',
  },
  artistWorkspace: {
    label: 'Artist Workspace',
    summary: 'Member portal for artists invited into the TSC ecosystem.',
  },
};

/** Onboarding welcome — shared product definition */
export const productSummary = {
  mobile:
    "CoreKnot is TSC's work hub — projects, tasks, CRM, attendance, email campaigns, and team ops in one place.",
  desktop:
    "CoreKnot is TSC's unified operations platform — project governance, CRM, attendance, finance docs, email campaigns, gamification, and admin tooling.",
};

export const meta = {
  title: brand.name,
  description: brand.description,
  ogImage: `${brand.siteUrl}icons/og-preview.png`,
  ogUrl: brand.siteUrl,
  themeColor: '#126d5e',
};
