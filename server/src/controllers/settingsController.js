const bcrypt = require('bcryptjs');
const settingsModel = require('../models/settingsModel');
const userModel = require('../models/userModel');
const storage = require('../utils/storage');
const {
  validateProfile,
  validatePreferences,
  validateThemePreference,
  validateReminderSettings,
  validatePasswordChange,
  validatePasswordSet,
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
  const currentUser = await userModel.findById(req.userId);
  if (!currentUser) throw AppError.unauthorized('invalid_token');
  if (currentUser.is_demo) validateThemePreference(values);
  else validatePreferences(values);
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

const changePassword = async (req, res) => {
  const values = req.body || {};
  validatePasswordChange(values);

  const account = await userModel.findPasswordById(req.userId);
  if (!account) throw AppError.unauthorized('invalid_token');
  if (!account.password_hash) {
    throw AppError.conflict('password_not_set', 'Set a password before changing it');
  }

  const matches = await bcrypt.compare(values.current_password, account.password_hash);
  if (!matches) {
    throw AppError.badRequest('invalid_current_password', 'Current password is incorrect', {
      current_password: 'Current password is incorrect.',
    });
  }

  const passwordHash = await userModel.hashPassword(values.new_password);
  const changed = await userModel.updatePassword(
    req.userId,
    account.password_hash,
    passwordHash,
  );
  if (!changed) {
    throw AppError.conflict('password_changed', 'Password changed in another request. Try again.');
  }

  const user = await userModel.findById(req.userId);
  if (!user) throw AppError.unauthorized('invalid_token');
  res.json(user);
};

const setPassword = async (req, res) => {
  const values = req.body || {};
  validatePasswordSet(values);

  const account = await userModel.findPasswordById(req.userId);
  if (!account) throw AppError.unauthorized('invalid_token');
  if (account.password_hash) {
    throw AppError.conflict('password_already_set', 'This account already has a password');
  }

  const passwordHash = await userModel.hashPassword(values.new_password);
  const updated = await userModel.setPasswordIfUnset(req.userId, passwordHash);
  if (!updated) {
    throw AppError.conflict('password_already_set', 'This account already has a password');
  }

  const user = await userModel.findById(req.userId);
  if (!user) throw AppError.unauthorized('invalid_token');
  res.json(user);
};

const deleteAccount = async (req, res) => {
  const confirmName = req.body?.confirm_name;
  if (typeof confirmName !== 'string' || !confirmName.trim()) {
    throw AppError.badRequest('validation_failed', 'Type your name to confirm deletion', {
      confirm_name: 'Type your name to confirm deletion.',
    });
  }

  const user = await userModel.findById(req.userId);
  if (!user) throw AppError.unauthorized('invalid_token');
  if (confirmName.trim().toLowerCase() !== user.name.trim().toLowerCase()) {
    throw AppError.badRequest('confirmation_failed', 'The name does not match your account', {
      confirm_name: 'Enter your account name exactly to confirm deletion.',
    });
  }

  const keys = await userModel.getDocumentStorageKeys(req.userId);
  for (let i = 0; i < keys.length; i += 5) {
    const batch = keys.slice(i, i + 5);
    const results = await Promise.allSettled(batch.map((key) => storage.remove(key)));
    const failures = results.flatMap((result, index) =>
      result.status === 'rejected' ? [{ key: batch[index], error: result.reason }] : [],
    );
    if (failures.length) {
      failures.forEach(({ key, error }) => console.error('Failed to remove account file:', key, error));
      throw new AppError(
        502,
        'account_delete_failed',
        'We could not remove all uploaded files, so your account was not deleted. Please try again.',
      );
    }
  }

  if (!(await userModel.deleteAccount(req.userId))) {
    throw AppError.unauthorized('invalid_token');
  }
  res.status(204).end();
};

module.exports = {
  updateProfile,
  updatePreferences,
  updateReminderSettings,
  changePassword,
  setPassword,
  deleteAccount,
};
