/**
 * Live-show workflow — the 9 steps the team runs for every show.
 * Owner labels are defaults; each step can be assigned to a CoreKnot user.
 */
const SHOW_BRANDS = ['sadhu_tiwari_live', 'aanand', 'mangal_naad', 'college', 'other'];

const SHOW_BRAND_LABELS = {
  sadhu_tiwari_live: 'Sadhu Tiwari Live',
  aanand: 'Aanand',
  mangal_naad: 'Mangal Naad',
  college: 'College show',
  other: 'Other',
};

const SHOW_STATUSES = ['planning', 'confirmed', 'completed', 'cancelled'];
const STEP_STATUSES = ['todo', 'in_progress', 'done', 'blocked'];

const SHOW_STEPS = [
  { key: 'commercials', title: 'Finalise commercial understanding with the promoter', ownerLabel: 'Neelam' },
  { key: 'music_artist', title: 'Finalise the music artist for the show', ownerLabel: 'Music team + Sadhu' },
  { key: 'term_sheet', title: 'Sign term sheet and receive advance / full payment', ownerLabel: 'Neelam' },
  { key: 'promotion', title: 'Promo content, press release, local activity and city pages', ownerLabel: 'Harshika' },
  { key: 'logistics', title: 'Collect logistics from artist and promoter (shared link)', ownerLabel: 'Artist manager' },
  { key: 'creatives', title: 'Lock show creatives — audio, video, look, tech rider', ownerLabel: 'Sadhu + team, Sushant, RS' },
  { key: 'travel', title: 'Travel, car, hotel and venue details from promoter shared with band', ownerLabel: 'Artist manager' },
  { key: 'itinerary', title: 'Full itinerary shared with crew and promoter', ownerLabel: 'Artist manager' },
  { key: 'post_show', title: 'Shoot the show, get raw footage, same-day reels and thank-you posts', ownerLabel: 'Harshika' },
];

const STEP_KEYS = SHOW_STEPS.map((s) => s.key);

/** Video byte for the client is unlocked only once this share of the fee has been received. */
const VIDEO_BYTE_PAYMENT_THRESHOLD = 50;

/** Fields the artist and the promoter can fill through the shared logistics link. */
const LOGISTICS_FIELDS = [
  'arrivalDetails', 'departureDetails', 'hotel', 'localTransport', 'venueAddress',
  'venueContact', 'soundcheckTime', 'showTime', 'hospitality', 'techRequirements',
  'crewList', 'other',
];

const LOGISTICS_PARTIES = ['artist', 'promoter'];

const POST_SHOW_CHECKS = [
  'rawFootageReceived', 'storiesPostedSameDay', 'reelsPostedSameDay',
  'nextDayEditPosted', 'thankYouPosted',
];

module.exports = {
  SHOW_BRANDS,
  SHOW_BRAND_LABELS,
  SHOW_STATUSES,
  STEP_STATUSES,
  SHOW_STEPS,
  STEP_KEYS,
  VIDEO_BYTE_PAYMENT_THRESHOLD,
  LOGISTICS_FIELDS,
  LOGISTICS_PARTIES,
  POST_SHOW_CHECKS,
};
