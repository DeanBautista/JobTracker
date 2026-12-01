const settingsModel = require('../models/settingsModel');
const userModel = require('../models/userModel');
const {
  validateProfile,
  validatePreferences,
  validateReminderSettings,
} = require('../validators/settingsValidator');
const AppError = require('../utils/AppError');

const updateProfile = async (req, res) => {
  const values = req.body || {};
  validateProfile(values);
  await settingsModel.updateProfile(req.userId, values);

  const user = await userModel.findById(req.userId);
  if (!user) throw AppError.unauthorized('invalid_token');
  res.json(user);
};

const updatePreferences = async (req, res) => {
  const values = req.body || {};
  validatePreferences(values);
  await settingsModel.updatePreferences(req.userId, values);

  const user = await userModel.findById(req.userId);
  if (!user) throw AppError.unauthorized('invalid_token');
  res.json(user);
};

const updateReminderSettings = async (req, res) => {
  const values = validateReminderSettings(req.body || {});
  await settingsModel.updateReminderSettings(req.userId, values);

  const user = await userModel.findById(req.userId);
  if (!user) throw AppError.unauthorized('invalid_token');
  res.json(user);
};

module.exports = { updateProfile, updatePreferences, updateReminderSettings };
