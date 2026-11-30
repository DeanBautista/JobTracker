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

module.exports = { updateProfile, updatePreferences };
