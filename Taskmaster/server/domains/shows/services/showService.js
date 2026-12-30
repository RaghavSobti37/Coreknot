const crypto = require('crypto');
const mongoose = require('mongoose');
const {
  SHOW_BRANDS, SHOW_STATUSES, STEP_STATUSES, STEP_KEYS, VIDEO_BYTE_PAYMENT_THRESHOLD,
  LOGISTICS_FIELDS, LOGISTICS_PARTIES, POST_SHOW_CHECKS,
} = require('./showConstants');

const MAX_LOGISTICS_CHANGES = 500;
const MAX_RIDER_VERSIONS = 100;
const MAX_ITINERARY_ITEMS = 150;
const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'AED'];

class ShowInputError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/** Strings only — objects/arrays are rejected so `{ $gt: '' }` style payloads never reach Mongo. */
const cleanString = (value, max, field) => {
  if (value === undefined) return undefined;
  if (value === null) return '';
  if (typeof value === 'number' || typeof value === 'boolean') value = String(value);
  if (typeof value !== 'string') throw new ShowInputError(`${field} must be text`);
  const trimmed = value.trim();
  if (trimmed.length > max) throw new ShowInputError(`${field} is too long (max ${max} characters)`);
  return trimmed;
};

const cleanBool = (value, field) => {
  if (value === undefined) return undefined;
  if (typeof value !== 'boolean') throw new ShowInputError(`${field} must be true or false`);
  return value;
};

const cleanMoney = (value, field) => {
  if (value === undefined) return undefined;
  const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  if (typeof n !== 'number' || !Number.isFinite(n) || n < 0 || n > 1e10) {
    throw new ShowInputError(`${field} must be a positive amount`);
  }
  return Math.round(n * 100) / 100;
};

const cleanDate = (value, field) => {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  if (typeof value !== 'string' && typeof value !== 'number') throw new ShowInputError(`${field} must be a date`);
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) throw new ShowInputError(`${field} must be a valid date`);
  return d;
};

const cleanEnum = (value, allowed, field) => {
  if (value === undefined) return undefined;
  if (typeof value !== 'string' || !allowed.includes(value)) {
    throw new ShowInputError(`${field} must be one of: ${allowed.join(', ')}`);
  }
  return value;
};

const cleanObjectId = (value, field) => {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  if (typeof value !== 'string' || !mongoose.Types.ObjectId.isValid(value)) {
    throw new ShowInputError(`${field} is not a valid id`);
  }
  return new mongoose.Types.ObjectId(value);
};

const cleanUrl = (value, field) => {
  const s = cleanString(value, 1000, field);
  if (!s) return s;
  let parsed;
  try {
    parsed = new URL(s);
  } catch {
    throw new ShowInputError(`${field} must be a full link starting with https://`);
  }
  if (!['https:', 'http:'].includes(parsed.protocol)) {
    throw new ShowInputError(`${field} must be an http(s) link`);
  }
  return s;
};

const setIfDefined = (target, key, value) => {
  if (value !== undefined) target[key] = value;
};

/** Whitelist the fields a team member may set on a show. Unknown keys are ignored. */
function pickShowInput(body, { requireTitle = false } = {}) {
  if (!isPlainObject(body)) throw new ShowInputError('Invalid request body');
  const out = {};
  const title = cleanString(body.title, 200, 'Title');
  if (requireTitle && !title) throw new ShowInputError('Title is required');
  if (title !== undefined && !title) throw new ShowInputError('Title cannot be empty');
  setIfDefined(out, 'title', title);
  setIfDefined(out, 'brand', cleanEnum(body.brand, SHOW_BRANDS, 'Brand'));
  setIfDefined(out, 'status', cleanEnum(body.status, SHOW_STATUSES, 'Status'));
  setIfDefined(out, 'city', cleanString(body.city, 120, 'City'));
  setIfDefined(out, 'venue', cleanString(body.venue, 300, 'Venue'));
  setIfDefined(out, 'showDate', cleanDate(body.showDate, 'Show date'));
  setIfDefined(out, 'artistId', cleanObjectId(body.artistId, 'Artist'));
  setIfDefined(out, 'manager', cleanObjectId(body.manager, 'Artist manager'));

  if (body.promoter !== undefined) {
    if (!isPlainObject(body.promoter)) throw new ShowInputError('Promoter must be an object');
    const p = body.promoter;
    out.promoter = {};
    setIfDefined(out.promoter, 'name', cleanString(p.name, 120, 'Promoter name'));
    setIfDefined(out.promoter, 'company', cleanString(p.company, 200, 'Promoter company'));
    setIfDefined(out.promoter, 'phone', cleanString(p.phone, 40, 'Promoter phone'));
    const email = cleanString(p.email, 200, 'Promoter email');
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ShowInputError('Promoter email is invalid');
    setIfDefined(out.promoter, 'email', email);
  }
  if (body.commercials !== undefined) {
    if (!isPlainObject(body.commercials)) throw new ShowInputError('Commercials must be an object');
    const c = body.commercials;
    out.commercials = {};
    setIfDefined(out.commercials, 'fee', cleanMoney(c.fee, 'Fee'));
    setIfDefined(out.commercials, 'currency', cleanEnum(c.currency, CURRENCIES, 'Currency'));
    setIfDefined(out.commercials, 'amountReceived', cleanMoney(c.amountReceived, 'Amount received'));
    setIfDefined(out.commercials, 'termSheetSigned', cleanBool(c.termSheetSigned, 'Term sheet signed'));
    setIfDefined(out.commercials, 'lawyerLooped', cleanBool(c.lawyerLooped, 'Lawyer looped in'));
    setIfDefined(out.commercials, 'notes', cleanString(c.notes, 4000, 'Commercial notes'));
  }
  if (body.creativeApprover !== undefined) {
    if (!isPlainObject(body.creativeApprover)) throw new ShowInputError('Creative approver must be an object');
    out.creativeApprover = {};
    setIfDefined(out.creativeApprover, 'name', cleanString(body.creativeApprover.name, 120, 'Approver name'));
    setIfDefined(out.creativeApprover, 'contact', cleanString(body.creativeApprover.contact, 200, 'Approver contact'));
  }
  if (body.videoByte !== undefined) {
    if (!isPlainObject(body.videoByte)) throw new ShowInputError('Video byte must be an object');
    out.videoByte = {};
    setIfDefined(out.videoByte, 'recorded', cleanBool(body.videoByte.recorded, 'Video byte recorded'));
    setIfDefined(out.videoByte, 'sharedAt', cleanDate(body.videoByte.sharedAt, 'Video byte shared date'));
  }
  if (body.postShow !== undefined) {
    if (!isPlainObject(body.postShow)) throw new ShowInputError('Post-show checklist must be an object');
    out.postShow = {};
    for (const check of POST_SHOW_CHECKS) {
      setIfDefined(out.postShow, check, cleanBool(body.postShow[check], check));
    }
  }
  if (body.logisticsLockAt !== undefined) out.logisticsLockAt = cleanDate(body.logisticsLockAt, 'Logistics lock date');
  if (body.techRiderLockAt !== undefined) out.techRiderLockAt = cleanDate(body.techRiderLockAt, 'Tech rider lock date');
  return out;
}

function paymentPercent(show) {
  const fee = Number(show.commercials?.fee) || 0;
  if (fee <= 0) return 0;
  return Math.min(100, Math.round(((Number(show.commercials?.amountReceived) || 0) / fee) * 100));
}

/** Apply validated input to a show document, enforcing the workflow gates. */
function applyShowInput(show, input) {
  const nested = ['promoter', 'commercials', 'creativeApprover', 'postShow'];
  for (const [key, value] of Object.entries(input)) {
    if (nested.includes(key)) {
      for (const [k, v] of Object.entries(value)) show.set(`${key}.${k}`, v);
    } else if (key === 'videoByte' || key === 'logisticsLockAt' || key === 'techRiderLockAt') {
      // handled below
    } else {
      show.set(key, value);
    }
  }
  if (input.logisticsLockAt !== undefined) show.set('logistics.lockAt', input.logisticsLockAt);
  if (input.techRiderLockAt !== undefined) show.set('techRider.lockAt', input.techRiderLockAt);

  const fee = Number(show.commercials?.fee) || 0;
  const received = Number(show.commercials?.amountReceived) || 0;
  if (fee > 0 && received > fee) throw new ShowInputError('Amount received cannot be more than the fee');

  show.set('videoByte.unlocked', paymentPercent(show) >= VIDEO_BYTE_PAYMENT_THRESHOLD);
  if (input.videoByte) {
    const wantsProgress = input.videoByte.recorded === true || Boolean(input.videoByte.sharedAt);
    if (wantsProgress && !show.videoByte.unlocked) {
      throw new ShowInputError(
        `Video byte unlocks once ${VIDEO_BYTE_PAYMENT_THRESHOLD}% of the fee is received (now ${paymentPercent(show)}%)`,
        409,
      );
    }
    if (input.videoByte.recorded !== undefined) show.set('videoByte.recorded', input.videoByte.recorded);
    if (input.videoByte.sharedAt !== undefined) show.set('videoByte.sharedAt', input.videoByte.sharedAt);
  }
}

function pickStepInput(body) {
  if (!isPlainObject(body)) throw new ShowInputError('Invalid request body');
  const out = {};
  setIfDefined(out, 'status', cleanEnum(body.status, STEP_STATUSES, 'Step status'));
  setIfDefined(out, 'assignee', cleanObjectId(body.assignee, 'Assignee'));
  setIfDefined(out, 'dueDate', cleanDate(body.dueDate, 'Due date'));
  setIfDefined(out, 'notes', cleanString(body.notes, 4000, 'Notes'));
  setIfDefined(out, 'ownerLabel', cleanString(body.ownerLabel, 120, 'Owner'));
  return out;
}

function applyStepInput(show, stepKey, input) {
  if (!STEP_KEYS.includes(stepKey)) throw new ShowInputError('Unknown workflow step', 404);
  const step = show.steps.find((s) => s.key === stepKey);
  if (!step) throw new ShowInputError('Unknown workflow step', 404);
  if (input.status === 'done' && stepKey === 'term_sheet' && !show.commercials?.termSheetSigned) {
    throw new ShowInputError('Mark the term sheet as signed (Commercials) before completing this step', 409);
  }
  for (const [k, v] of Object.entries(input)) step[k] = v;
  if (input.status !== undefined) step.completedAt = input.status === 'done' ? new Date() : null;
  show.markModified('steps');
  return step;
}

const hashToken = (token) => crypto.createHash('sha256').update(String(token)).digest('hex');

/** New random link token. Only its hash is stored, so a DB leak does not expose live links. */
function issueLogisticsToken(show) {
  const token = crypto.randomBytes(24).toString('base64url');
  show.set('logistics.tokenHash', hashToken(token));
  show.set('logistics.tokenHint', token.slice(-4));
  show.set('logistics.linkEnabled', true);
  return token;
}

const isValidTokenShape = (token) => typeof token === 'string' && /^[A-Za-z0-9_-]{32}$/.test(token);

/** `fixed` is used for the logged-in team edit: party 'team' and the user's own name. */
function pickLogisticsInput(body, fixed = null) {
  if (!isPlainObject(body)) throw new ShowInputError('Invalid request body');
  const party = fixed ? fixed.party : cleanEnum(body.party, LOGISTICS_PARTIES, 'Who is filling this');
  if (!party) throw new ShowInputError('Who is filling this is required');
  const name = fixed ? String(fixed.name || 'Team').slice(0, 120) : cleanString(body.name, 120, 'Your name');
  if (!name) throw new ShowInputError('Your name is required');
  if (!isPlainObject(body.fields)) throw new ShowInputError('Fields are required');
  const fields = {};
  for (const f of LOGISTICS_FIELDS) {
    const v = cleanString(body.fields[f], 4000, f);
    if (v !== undefined) fields[f] = v;
  }
  if (!Object.keys(fields).length) throw new ShowInputError('Nothing to update');
  return { party, name, fields };
}

/**
 * Build an atomic logistics update: changed fields are $set and the change log is $push-ed
 * (capped), so parallel edits from the artist and the promoter never overwrite each other's log
 * entries. Changes after the lock date are flagged as late add-ons.
 */
function buildLogisticsUpdate(show, { party, name, fields }, now = new Date()) {
  const lockAt = show.logistics?.lockAt ? new Date(show.logistics.lockAt) : null;
  const late = Boolean(lockAt && now > lockAt);
  const changes = [];
  const $set = {};
  for (const [field, to] of Object.entries(fields)) {
    const from = show.logistics?.fields?.[field] || '';
    if (from === to) continue;
    $set[`logistics.fields.${field}`] = to;
    changes.push({ party, name, field, from, to, late, at: now });
  }
  if (!changes.length) return { changes, late, update: null };
  $set['logistics.lastUpdatedAt'] = now;
  return {
    changes,
    late,
    update: { $set, $push: { 'logistics.changes': { $each: changes, $slice: -MAX_LOGISTICS_CHANGES } } },
  };
}

function pickRiderInput(body) {
  if (!isPlainObject(body)) throw new ShowInputError('Invalid request body');
  const content = cleanString(body.content, 20000, 'Tech rider');
  if (!content) throw new ShowInputError('Tech rider text is required');
  const note = cleanString(body.note, 500, 'Change note') || '';
  return { content, note };
}

/** Rider version doc; `version` comes from the atomic counter (see routes). Keeps the last 100. */
function buildRiderVersion(show, { content, note }, versionNumber, userId, now = new Date()) {
  const lockAt = show.techRider?.lockAt ? new Date(show.techRider.lockAt) : null;
  return {
    version: versionNumber,
    content,
    note,
    createdBy: userId,
    late: Boolean(lockAt && now > lockAt),
    createdAt: now,
  };
}

function pickItinerary(body) {
  const items = isPlainObject(body) ? body.items : undefined;
  if (!Array.isArray(items)) throw new ShowInputError('items must be a list');
  if (items.length > MAX_ITINERARY_ITEMS) throw new ShowInputError(`At most ${MAX_ITINERARY_ITEMS} itinerary items`);
  return items.map((item, i) => {
    if (!isPlainObject(item)) throw new ShowInputError(`Itinerary item ${i + 1} is invalid`);
    const title = cleanString(item.title, 200, `Item ${i + 1} title`);
    if (!title) throw new ShowInputError(`Itinerary item ${i + 1} needs a title`);
    return {
      date: cleanDate(item.date, `Item ${i + 1} date`) ?? null,
      approxTime: cleanString(item.approxTime, 40, `Item ${i + 1} time`) || '',
      title,
      location: cleanString(item.location, 300, `Item ${i + 1} location`) || '',
      owner: cleanString(item.owner, 120, `Item ${i + 1} owner`) || '',
      deliverable: cleanString(item.deliverable, 500, `Item ${i + 1} deliverable`) || '',
      notes: cleanString(item.notes, 1000, `Item ${i + 1} notes`) || '',
    };
  });
}

function pickBrandGuideInput(body) {
  if (!isPlainObject(body)) throw new ShowInputError('Invalid request body');
  const out = {};
  setIfDefined(out, 'approverName', cleanString(body.approverName, 120, 'Approver name'));
  setIfDefined(out, 'approverContact', cleanString(body.approverContact, 200, 'Approver contact'));
  setIfDefined(out, 'logoUrl', cleanUrl(body.logoUrl, 'Logo link'));
  setIfDefined(out, 'guidelines', cleanString(body.guidelines, 10000, 'Guidelines'));
  setIfDefined(out, 'audioTechRider', cleanString(body.audioTechRider, 20000, 'Audio tech rider'));
  for (const listKey of ['placementExamples', 'assetLinks']) {
    if (body[listKey] === undefined) continue;
    if (!Array.isArray(body[listKey]) || body[listKey].length > 50) {
      throw new ShowInputError(`${listKey} must be a list of at most 50 links`);
    }
    out[listKey] = body[listKey].map((l, i) => {
      if (!isPlainObject(l)) throw new ShowInputError(`${listKey} item ${i + 1} is invalid`);
      return {
        label: cleanString(l.label, 120, `${listKey} label`) || '',
        url: cleanUrl(l.url, `${listKey} link`) || '',
      };
    }).filter((l) => l.url);
  }
  return out;
}

module.exports = {
  ShowInputError,
  pickShowInput,
  applyShowInput,
  pickStepInput,
  applyStepInput,
  paymentPercent,
  hashToken,
  issueLogisticsToken,
  isValidTokenShape,
  pickLogisticsInput,
  buildLogisticsUpdate,
  pickRiderInput,
  buildRiderVersion,
  MAX_RIDER_VERSIONS,
  pickItinerary,
  pickBrandGuideInput,
  MAX_LOGISTICS_CHANGES,
};
