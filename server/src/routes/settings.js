const express = require('express');
const { requireAuth, blockDemo } = require('../middleware/auth');
const c = require('../controllers/settingsController');

const router = express.Router();

router.patch('/profile', requireAuth, blockDemo, c.updateProfile);
router.patch('/preferences', requireAuth, blockDemo, c.updatePreferences);
router.patch('/reminders', requireAuth, blockDemo, c.updateReminderSettings);
router.post('/password', requireAuth, blockDemo, c.changePassword);
router.post('/set-password', requireAuth, blockDemo, c.setPassword);
router.delete('/account', requireAuth, blockDemo, c.deleteAccount);

module.exports = router;
