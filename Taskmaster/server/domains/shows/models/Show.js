const mongoose = require('mongoose');
const tenantPlugin = require('../../../plugins/tenantPlugin');
const {
  SHOW_BRANDS, SHOW_STATUSES, STEP_STATUSES, SHOW_STEPS, STEP_KEYS,
  LOGISTICS_FIELDS, LOGISTICS_PARTIES, POST_SHOW_CHECKS,
} = require('../services/showConstants');

const { Schema } = mongoose;
const str = (max) => ({ type: String, trim: true, maxlength: max, default: '' });

const stepSchema = new Schema({
  key: { type: String, enum: STEP_KEYS, required: true },
  title: str(200),
  ownerLabel: str(120),
  assignee: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  status: { type: String, enum: STEP_STATUSES, default: 'todo' },
  dueDate: { type: Date, default: null },
  notes: str(4000),
  completedAt: { type: Date, default: null },
}, { _id: false });

const logisticsShape = Object.fromEntries(LOGISTICS_FIELDS.map((f) => [f, str(4000)]));

const logisticsChangeSchema = new Schema({
  party: { type: String, enum: [...LOGISTICS_PARTIES, 'team'], required: true },
  name: str(120),
  field: { type: String, enum: LOGISTICS_FIELDS, required: true },
  from: str(4000),
  to: str(4000),
  late: { type: Boolean, default: false },
  at: { type: Date, default: Date.now },
}, { _id: false });

const riderVersionSchema = new Schema({
  version: { type: Number, required: true },
  content: str(20000),
  note: str(500),
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  late: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
}, { _id: false });

const itineraryItemSchema = new Schema({
  date: { type: Date, default: null },
  approxTime: str(40),
  title: str(200),
  location: str(300),
  owner: str(120),
  deliverable: str(500),
  notes: str(1000),
}, { _id: false });

const ShowSchema = new Schema({
  title: { type: String, required: true, trim: true, maxlength: 200 },
  brand: { type: String, enum: SHOW_BRANDS, default: 'other', index: true },
  status: { type: String, enum: SHOW_STATUSES, default: 'planning', index: true },
  city: str(120),
  venue: str(300),
  showDate: { type: Date, default: null, index: true },
  artistId: { type: Schema.Types.ObjectId, ref: 'Artist', default: null },
  manager: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  promoter: {
    name: str(120),
    company: str(200),
    phone: str(40),
    email: str(200),
  },
  commercials: {
    fee: { type: Number, min: 0, max: 1e10, default: 0 },
    currency: { type: String, enum: ['INR', 'USD', 'EUR', 'GBP', 'AED'], default: 'INR' },
    amountReceived: { type: Number, min: 0, max: 1e10, default: 0 },
    termSheetSigned: { type: Boolean, default: false },
    lawyerLooped: { type: Boolean, default: false },
    notes: str(4000),
  },
  creativeApprover: { name: str(120), contact: str(200) },
  steps: { type: [stepSchema], default: () => SHOW_STEPS.map((s) => ({ ...s })) },
  videoByte: {
    unlocked: { type: Boolean, default: false },
    recorded: { type: Boolean, default: false },
    sharedAt: { type: Date, default: null },
  },
  logistics: {
    tokenHash: { type: String, default: null, select: false },
    tokenHint: { type: String, default: '' },
    linkEnabled: { type: Boolean, default: false },
    lockAt: { type: Date, default: null },
    fields: logisticsShape,
    changes: { type: [logisticsChangeSchema], default: [] },
    lastUpdatedAt: { type: Date, default: null },
  },
  techRider: {
    lockAt: { type: Date, default: null },
    /** Atomic counter so parallel saves never hand out the same version number. */
    versionCounter: { type: Number, default: 0 },
    versions: { type: [riderVersionSchema], default: [] },
  },
  itinerary: { type: [itineraryItemSchema], default: [] },
  postShow: Object.fromEntries(POST_SHOW_CHECKS.map((c) => [c, { type: Boolean, default: false }])),
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

ShowSchema.index({ 'logistics.tokenHash': 1 }, { sparse: true });
ShowSchema.index({ tenantId: 1, showDate: -1 });

ShowSchema.virtual('paymentPercent').get(function paymentPercent() {
  const fee = Number(this.commercials?.fee) || 0;
  if (fee <= 0) return 0;
  return Math.min(100, Math.round(((Number(this.commercials?.amountReceived) || 0) / fee) * 100));
});

ShowSchema.set('toJSON', {
  virtuals: true,
  transform: (_doc, ret) => {
    if (ret.logistics) delete ret.logistics.tokenHash;
    delete ret.id;
    return ret;
  },
});
ShowSchema.set('toObject', { virtuals: true });
ShowSchema.plugin(tenantPlugin);

module.exports = mongoose.models.Show || mongoose.model('Show', ShowSchema);
