/** Display labels for the Shows module (keys mirror server showConstants). */
export const STATUS_LABELS = {
  planning: 'Planning',
  confirmed: 'Confirmed',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export const STATUS_BADGE = {
  planning: 'info',
  confirmed: 'success',
  completed: 'slate',
  cancelled: 'danger',
};

export const STEP_STATUS_LABELS = {
  todo: 'To do',
  in_progress: 'In progress',
  done: 'Done',
  blocked: 'Blocked',
};

export const LOGISTICS_LABELS = {
  arrivalDetails: 'Arrival (flight / train, times)',
  departureDetails: 'Departure (flight / train, times)',
  hotel: 'Hotel',
  localTransport: 'Local transport / cars',
  venueAddress: 'Venue address',
  venueContact: 'Venue contact on the day',
  soundcheckTime: 'Soundcheck time',
  showTime: 'Show time',
  hospitality: 'Hospitality / green room',
  techRequirements: 'Tech requirements / add-ons',
  crewList: 'Crew travelling',
  other: 'Anything else',
};

export const POST_SHOW_LABELS = {
  rawFootageReceived: 'Raw footage received from promoter',
  storiesPostedSameDay: 'Stories posted same day',
  reelsPostedSameDay: 'Reels posted same day',
  nextDayEditPosted: 'Next-day edit posted',
  thankYouPosted: 'Thank-you post for city & organiser',
};

export const BRAND_LABELS = {
  sadhu_tiwari_live: 'Sadhu Tiwari Live',
  aanand: 'Aanand',
  mangal_naad: 'Mangal Naad',
  college: 'College show',
  other: 'Other',
};

export const apiErrorMessage = (err, fallback = 'Something went wrong. Try again.') =>
  err?.response?.data?.error || err?.message || fallback;

export const toDateInput = (value) => {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
};

export const formatMoney = (amount, currency = 'INR') => {
  const n = Number(amount) || 0;
  try {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 0 }).format(n);
  } catch {
    return `${currency} ${n}`;
  }
};
