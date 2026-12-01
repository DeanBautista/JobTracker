const PREFERENCE_BY_ORIGIN = {
  manual: 'reminder_due',
  auto_followup: 'reminder_due',
  auto_interview: 'interview_soon',
  auto_deadline: 'deadline_near',
  auto_stale: 'stale_job',
};

function filterRemindersByPreferences(reminders, notificationPrefs = {}) {
  return reminders.filter((reminder) => {
    const preference = PREFERENCE_BY_ORIGIN[reminder.origin];
    if (!preference) return true;

    const enabled = notificationPrefs?.[preference];
    return enabled == null || (enabled !== false && enabled !== 0 && enabled !== '0');
  });
}

module.exports = { filterRemindersByPreferences };
