const knex = require('../db/knex');

const updateProfile = (userId, values) =>
  knex('users')
    .where({ id: userId })
    .update({
      name: values.name.trim(),
      target_role: values.target_role.trim() || null,
      home_location: values.home_location.trim() || null,
      updated_at: knex.fn.now(),
    });

const updatePreferences = async (userId, values) => {
  await knex('user_settings')
    .insert({ user_id: userId, ...values })
    .onConflict('user_id')
    .merge(values);
};

const parseNotificationPrefs = (value) => {
  if (value == null) return {};
  const parsed = typeof value === 'string' ? JSON.parse(value) : value;
  if (typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Stored notification preferences must be an object.');
  }
  return parsed;
};

const updateReminderSettings = async (userId, { notification_prefs, ...values }) => {
  const current = await knex('user_settings')
    .where({ user_id: userId })
    .first('notification_prefs');
  const updates = {
    ...values,
    notification_prefs: JSON.stringify({
      ...parseNotificationPrefs(current?.notification_prefs),
      ...notification_prefs,
    }),
  };
  await knex('user_settings')
    .insert({ user_id: userId, ...updates })
    .onConflict('user_id')
    .merge(updates);
};

module.exports = { updateProfile, updatePreferences, updateReminderSettings };
