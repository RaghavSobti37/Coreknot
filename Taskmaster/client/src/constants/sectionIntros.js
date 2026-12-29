/**
 * First-visit tips per section. Each section gets 2–3 short beats; each beat pairs one plain
 * sentence with an animated scene (see components/onboarding/SectionIntroScene.jsx).
 *
 * `target` is a CSS selector for "Show me where" — the spotlight scrolls to it if it is on screen.
 * Bump INTRO_VERSION when the copy changes enough that people should see it again.
 */

export const INTRO_VERSION = 1;

export const SECTION_INTROS = {
  dashboard: {
    title: 'Your day, on one page',
    beats: [
      { scene: 'summary', text: 'The top line tells you what is due, what is late and what is waiting on you. Click any of it to jump there.' },
      { scene: 'board', text: 'Widgets show today’s tasks, reviews, calendar and team news. Customize moves, resizes or hides them.' },
    ],
    target: '[data-tour="dashboard-customize"]',
    targetLabel: 'Customize',
  },
  projects: {
    title: 'Projects keep the team on one plan',
    beats: [
      { scene: 'board', text: 'Each project is a board. Drag a card to change its status, and everyone sees it straight away.' },
      { scene: 'assign', text: 'Open a card to set an owner, a due date and a reviewer. Work moves from assigned to review to done.' },
    ],
  },
  todo: {
    title: 'Everything assigned to you',
    beats: [
      { scene: 'checklist', text: 'Tick a task to finish it. If it needs review, it goes to the reviewer instead of closing.' },
      { scene: 'filters', text: 'Today, Overdue and In review filters show what needs you first.' },
    ],
  },
  inbox: {
    title: 'Approvals and mentions land here',
    beats: [
      { scene: 'inbox', text: 'Reviews, leave requests and @mentions arrive as cards. Approve or send back without leaving the page.' },
      { scene: 'badge', text: 'The red badge in the sidebar counts what still needs your answer.' },
    ],
  },
  attendance: {
    title: 'Check in, check out',
    beats: [
      { scene: 'clock', text: 'One tap checks you in for the day, from the office or from home. Check out the same way.' },
      { scene: 'calendar', text: 'Your month shows present, leave and holidays, so payroll and leave line up.' },
    ],
  },
  calendar: {
    title: 'One calendar for the team',
    beats: [
      { scene: 'calendar', text: 'Shows, meetings and deadlines sit together. Drag an event to move it.' },
      { scene: 'assign', text: 'Click an empty slot to add an event and invite people from your team.' },
    ],
  },
  logs: {
    title: 'A short daily log',
    beats: [
      { scene: 'note', text: 'Write two lines on what you did today. Managers read the team’s logs in one place.' },
      { scene: 'chart', text: 'Logs feed the monthly report, so nobody has to write one from memory.' },
    ],
  },
  notes: {
    title: 'Notes you can share',
    beats: [
      { scene: 'note', text: 'Write with headings, lists and checklists. Notes save as you type.' },
      { scene: 'share', text: 'Share a note with a teammate or pin it to the dashboard for everyone.' },
    ],
  },
  assets: {
    title: 'Files and gear in one place',
    beats: [
      { scene: 'upload', text: 'Drop in posters, press kits and photos. Everyone finds the latest version here.' },
      { scene: 'share', text: 'Copy a link to send a file to a promoter, without giving them an account.' },
    ],
  },
  schedule: {
    title: 'Who is on what, and when',
    beats: [
      { scene: 'calendar', text: 'The grid shows each person’s work across the week. Spot clashes before they happen.' },
      { scene: 'board', text: 'Drag a block to move work between people or days.' },
    ],
  },
  crm: {
    title: 'Leads to deals',
    beats: [
      { scene: 'pipeline', text: 'Every promoter and lead sits on a pipeline. Move them along as the conversation goes.' },
      { scene: 'chart', text: 'See what is open, won and lost this month at a glance.' },
    ],
  },
  office: {
    title: 'Office admin',
    beats: [
      { scene: 'inbox', text: 'Leave requests, reimbursements and office tasks are approved here.' },
      { scene: 'checklist', text: 'Track what the office still needs to sort this week.' },
    ],
  },
  management: {
    title: 'The management desk',
    beats: [
      { scene: 'chart', text: 'Finance, announcements and documents for the people who run the org.' },
      { scene: 'badge', text: 'Post an announcement and it shows on everyone’s dashboard.' },
    ],
  },
  shows: {
    title: 'Run a live show end to end',
    beats: [
      { scene: 'checklist', text: 'Every show follows the same 9 steps, each with an owner, from commercials to post-show reels.' },
      { scene: 'share', text: 'Send one logistics link to the artist and promoter. They fill in travel, hotel and timings, and you see every change.' },
      { scene: 'unlock', text: 'Once 50% of the fee is in, the video byte unlocks. Term sheet, lawyer and tech rider are tracked here too.' },
    ],
  },
  admin: {
    title: 'People and permissions',
    beats: [
      { scene: 'assign', text: 'Add a teammate and pick their department. They get a temporary password to sign in.' },
      { scene: 'filters', text: 'Departments decide which pages each person can open.' },
    ],
  },
};

const APP_SECTIONS = new Set([
  'dashboard', 'projects', 'todo', 'inbox', 'attendance', 'calendar', 'logs', 'notes', 'assets',
  'schedule', 'crm', 'office', 'management', 'admin', 'settings', 'emails',
]);

/** Strip an org slug prefix: /shakti-collective/todo -> /todo */
function stripOrgSlug(pathname) {
  const parts = String(pathname || '').split('/').filter(Boolean);
  if (parts.length > 1 && !APP_SECTIONS.has(parts[0]) && APP_SECTIONS.has(parts[1])) parts.shift();
  return `/${parts.join('/')}`;
}

/** Which section a URL belongs to, or null when it has no tips (settings, public pages, etc.). */
export function resolveSectionKey(pathname, search = '') {
  const path = stripOrgSlug(pathname);
  const first = path.split('/')[1] || '';
  if (first === 'management') {
    const tab = new URLSearchParams(search).get('tab');
    return tab === 'shows' ? 'shows' : 'management';
  }
  if (first === 'admin') {
    return path.startsWith('/admin/users') || path.startsWith('/admin/console') ? 'admin' : null;
  }
  return SECTION_INTROS[first] ? first : null;
}
