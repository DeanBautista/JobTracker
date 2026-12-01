const express = require('express');
const { requireAuth, blockDemo } = require('../middleware/auth');
const c = require('../controllers/settingsController');

const router = express.Router();

router.patch('/profile', requireAuth, blockDemo, c.updateProfile);
router.patch('/preferences', requireAuth, blockDemo, c.updatePreferences);
router.patch('/reminders', requireAuth, blockDemo, c.updateReminderSettings);

module.exports = router;
