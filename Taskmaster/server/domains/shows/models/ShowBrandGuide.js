const mongoose = require('mongoose');
const tenantPlugin = require('../../../plugins/tenantPlugin');
const { SHOW_BRANDS } = require('../services/showConstants');

const { Schema } = mongoose;
const str = (max) => ({ type: String, trim: true, maxlength: max, default: '' });

const linkSchema = new Schema({ label: str(120), url: str(1000) }, { _id: false });

/** One brand kit per show type (Sadhu Tiwari Live, Aanand, Mangal Naad, College...). */
const ShowBrandGuideSchema = new Schema({
  brand: { type: String, enum: SHOW_BRANDS, required: true },
  approverName: str(120),
  approverContact: str(200),
  logoUrl: str(1000),
  guidelines: str(10000),
  placementExamples: { type: [linkSchema], default: [] },
  assetLinks: { type: [linkSchema], default: [] },
  audioTechRider: str(20000),
  updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

ShowBrandGuideSchema.plugin(tenantPlugin);
ShowBrandGuideSchema.index({ tenantId: 1, brand: 1 }, { unique: true });

module.exports = mongoose.models.ShowBrandGuide || mongoose.model('ShowBrandGuide', ShowBrandGuideSchema);
