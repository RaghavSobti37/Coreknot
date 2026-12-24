const express = require('express');
const { protect, requirePlatformAdmin } = require('../middleware/authMiddleware');

// BullMQ queues are shared by every tenant — same platform-admin gate as /api/admin/scripts.
const scriptsAccess = requirePlatformAdmin;
const { getQueueAdminSnapshot, cleanFailedJobs } = require('../services/queueAdminService');

const router = express.Router();

router.get('/status', protect, scriptsAccess, async (_req, res) => {
  try {
    const snapshot = await getQueueAdminSnapshot();
    res.json(snapshot);
  } catch (error) {
    res.status(500).json({ error: error.message || 'Failed to load queue status' });
  }
});

router.post('/clean-failed', protect, scriptsAccess, async (_req, res) => {
  try {
    const result = await cleanFailedJobs();
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message || 'Failed to clean queue failures' });
  }
});

module.exports = router;
