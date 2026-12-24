const mongoose = require('mongoose');
const { getTenantId, tenantStorage } = require('../utils/tenantContext');

/** True when an authenticated request runs without any org (see authMiddleware authContext). */
const isTenantlessRequest = () => Boolean(tenantStorage?.getStore?.()?.tenantless);
const { tenantIdFilter } = require('../utils/mongoId');

module.exports = function tenantPlugin(schema, options = {}) {
  // Add tenantId to the schema if it doesn't exist
  if (!schema.path('tenantId')) {
    schema.add({
      tenantId: { 
        type: mongoose.Schema.Types.ObjectId, 
        ref: 'Tenant', 
        required: false, // Set to false to support fallback contexts, validated on save/validate
        index: true 
      }
    });
  }

  // Pre-validate hook to automatically populate tenantId from AsyncLocalStorage context on document creation
  schema.pre('validate', async function () {
    if (!this.tenantId) {
      const tenantId = getTenantId();
      if (tenantId) {
        this.tenantId = tenantId;
      } else if (
        options.allowMissingTenant
        && String(process.env.OPEN_MULTI_TENANT || 'true').trim().toLowerCase() !== 'false'
        && process.env.NODE_ENV === 'production'
      ) {
        // Open multi-tenant prod: User may exist before org create
        return;
      } else if (
        process.env.NODE_ENV !== 'production'
        && (
          process.env.NODE_ENV === 'test'
          || String(process.env.ALLOW_DEFAULT_TENANT_FALLBACK || '').trim().toLowerCase() === 'true'
        )
      ) {
        const Tenant = require('../models/Tenant');
        const { allFeatureUnlocks } = require('../../shared/orgFeatures.cjs');
        let defaultTenant = await Tenant.findOne({ name: 'Default Tenant' }).setOptions({ bypassTenant: true });
        if (!defaultTenant) {
          defaultTenant = await Tenant.create({
            name: 'Default Tenant',
            contactEmail: 'helloworld@theshakticollective',
            status: 'active',
            featureUnlocks: allFeatureUnlocks(),
          });
        } else {
          const unlocks = allFeatureUnlocks();
          const current = defaultTenant.featureUnlocks?.toObject?.() || defaultTenant.featureUnlocks || {};
          const needsUnlockRepair = Object.entries(unlocks).some(([key, value]) => current[key] !== value);
          if (needsUnlockRepair) {
            defaultTenant.featureUnlocks = unlocks;
            defaultTenant.markModified('featureUnlocks');
            await defaultTenant.save();
          }
        }
        this.tenantId = defaultTenant._id;
      } else {
        throw new Error('tenantId required: missing tenant context');
      }
    }
  });

  // ponytail: merge tenant via $and — mongoose .where(tenant $or) overwrites an existing filter $or
  const mergeTenantIntoQuery = (query, tenantId) => mergeFilterIntoQuery(query, tenantIdFilter(tenantId));

  /** Tenantless (no-org) sessions: rows without a tenant only; for User, only the caller's own record. */
  const tenantlessFilter = () => {
    const filter = tenantIdFilter(null);
    if (!options.allowMissingTenant) return filter;
    const userId = tenantStorage?.getStore?.()?.userId;
    return userId ? { ...filter, _id: userId } : filter;
  };

  const mergeFilterIntoQuery = (query, tenantMatch) => {
    const current = query.getFilter();
    if (!current || Object.keys(current).length === 0) {
      query.setQuery(tenantMatch);
      return;
    }
    if (current.$and) {
      query.setQuery({ $and: [...current.$and, tenantMatch] });
      return;
    }
    query.setQuery({ $and: [current, tenantMatch] });
  };

  const injectTenantId = function () {
    if (this.options && this.options.bypassTenant) {
      return;
    }

    const tenantId = (this.options && this.options.tenantId) || getTenantId();
    if (tenantId) {
      mergeTenantIntoQuery(this, tenantId);
    } else if (isTenantlessRequest()) {
      // Fail closed: an authenticated user without an org never gets an unscoped (cross-tenant) query.
      mergeFilterIntoQuery(this, tenantlessFilter());
    }
  };

  // Apply to all query methods
  const queryMethods = [
    'find',
    'findOne',
    'findOneAndUpdate',
    'findOneAndRemove',
    'findOneAndDelete',
    'update',
    'updateOne',
    'updateMany',
    'count',
    'countDocuments',
    'deleteMany',
    'deleteOne',
    'distinct',
  ];

  queryMethods.forEach((method) => {
    schema.pre(method, injectTenantId);
  });

  // aggregate() bypasses query middleware — prepend tenant $match to pipeline
  schema.pre('aggregate', function injectTenantAggregate() {
    if (this.options && this.options.bypassTenant) {
      return;
    }

    const tenantId = (this.options && this.options.tenantId) || getTenantId();
    if (!tenantId) {
      if (isTenantlessRequest()) {
        const match = tenantlessFilter();
        if (match._id) match._id = new mongoose.Types.ObjectId(String(match._id));
        this.pipeline().unshift({ $match: match });
      }
      return;
    }

    const pipeline = this.pipeline();
    const tenantMatch = { $match: tenantIdFilter(tenantId) };
    const first = pipeline[0];
    if (first && first.$match && first.$match.$or && tenantIdFilter(tenantId).$or) {
      pipeline[0] = {
        $match: { $and: [tenantIdFilter(tenantId), first.$match] },
      };
    } else {
      pipeline.unshift(tenantMatch);
    }
  });
};
