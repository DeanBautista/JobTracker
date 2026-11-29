const express = require('express');
const { requireAuth } = require('../middleware/auth');
const c = require('../controllers/remindersController');

const router = express.Router();

router.get('/', requireAuth, c.getReminders);
router.post('/', requireAuth, c.createReminder);
router.patch('/:reminderId', requireAuth, c.updateReminder);
router.patch('/:reminderId/status', requireAuth, c.setReminderStatus);
router.patch('/:reminderId/snooze', requireAuth, c.snoozeReminder);
router.patch('/:reminderId/restore', requireAuth, c.restoreReminder);
router.delete('/:reminderId', requireAuth, c.deleteReminder);

module.exports = router;
