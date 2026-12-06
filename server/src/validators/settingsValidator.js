const AppError = require('../utils/AppError');
const { passwordError } = require('./userValidator');

const THEMES = ['system', 'light', 'dark'];
const DEFAULT_PAGES = ['dashboard', 'board', 'list'];
const CURRENCY_RE = /^[A-Z]{3}$/;

const hasOnlyKeys = (body, allowed) => Object.keys(body).every((key) => allowed.includes(key));

function validateProfile(body = {}) {
  const errors = {};
  const allowed = ['name', 'target_role', 'home_location'];

  if (!hasOnlyKeys(body, allowed)) errors.form = 'Unexpected profile field.';
  if (typeof body.name !== 'string' || !body.name.trim()) {
    errors.name = 'Enter your name.';
  } else if (body.name.trim().length > 120) {
    errors.name = 'Name must be 120 characters or fewer.';
  }

  for (const field of ['target_role', 'home_location']) {
    if (typeof body[field] !== 'string') {
      errors[field] = 'Enter text or leave this field blank.';
    } else if (body[field].trim().length > 120) {
      errors[field] = 'Must be 120 characters or fewer.';
    }
  }

  if (Object.keys(errors).length) {
    throw AppError.badRequest('validation_failed', 'Invalid input', errors);
  }
}

function validatePreferences(body = {}) {
  const errors = {};
  const allowed = ['theme', 'timezone', 'default_currency', 'default_page'];

  if (!hasOnlyKeys(body, allowed)) errors.form = 'Unexpected preference field.';
  for (const [field, values] of Object.entries({
    theme: THEMES,
    default_page: DEFAULT_PAGES,
  })) {
    if (!values.includes(body[field])) errors[field] = 'Choose a valid option.';
  }

  if (typeof body.default_currency !== 'string' || !CURRENCY_RE.test(body.default_currency)) {
    errors.default_currency = 'Enter a three-letter currency code.';
  }

  if (typeof body.timezone !== 'string' || !body.timezone.trim() || body.timezone.length > 64) {
    errors.timezone = 'Choose a valid timezone.';
  } else {
    try {
      Intl.DateTimeFormat('en', { timeZone: body.timezone }).format();
    } catch {
      errors.timezone = 'Choose a valid timezone.';
    }
  }

  if (Object.keys(errors).length) {
    throw AppError.badRequest('validation_failed', 'Invalid input', errors);
  }
}

function validateThemePreference(body = {}) {
  const errors = {};
  if (Object.keys(body).length !== 1 || !hasOnlyKeys(body, ['theme'])) {
    errors.form = 'Only the theme can be changed on the demo account.';
  }
  if (!THEMES.includes(body.theme)) errors.theme = 'Choose a valid option.';
  if (Object.keys(errors).length) {
    throw AppError.badRequest('validation_failed', 'Invalid input', errors);
  }
}

function validateReminderSettings(body = {}) {
  const errors = {};
  const notificationTypes = {
    n_reminder: 'reminder_due',
    n_interview: 'interview_soon',
    n_deadline: 'deadline_near',
    n_stale: 'stale_job',
  };
  const allowed = ['weekly_goal', 'stale_days', ...Object.keys(notificationTypes)];

  if (!hasOnlyKeys(body, allowed)) errors.form = 'Unexpected reminder setting.';

  const values = {};
  for (const [field, min, max] of [
    ['weekly_goal', 1, 100],
    ['stale_days', 1, 365],
  ]) {
    const value = Number(body[field]);
    if (!Number.isInteger(value) || value < min || value > max) {
      errors[field] = `Enter a number from ${min} to ${max}.`;
    } else {
      values[field === 'stale_days' ? 'stale_after_days' : field] = value;
    }
  }

  const notification_prefs = {};
  for (const [field, preference] of Object.entries(notificationTypes)) {
    if (typeof body[field] !== 'boolean') errors[field] = 'Choose whether to enable this reminder.';
    else notification_prefs[preference] = body[field];
  }

  if (Object.keys(errors).length) {
    throw AppError.badRequest('validation_failed', 'Invalid input', errors);
  }
  return { ...values, notification_prefs };
}

function validatePasswordChange(body = {}) {
  const errors = {};
  if (!hasOnlyKeys(body, ['current_password', 'new_password'])) {
    errors.form = 'Unexpected password field.';
  }
  if (typeof body.current_password !== 'string' || !body.current_password) {
    errors.current_password = 'Enter your current password.';
  }
  const newPasswordError = passwordError(body.new_password);
  if (newPasswordError) errors.new_password = newPasswordError;

  if (Object.keys(errors).length) {
    throw AppError.badRequest('validation_failed', 'Invalid input', errors);
  }
}

function validatePasswordSet(body = {}) {
  const errors = {};
  if (!hasOnlyKeys(body, ['new_password'])) errors.form = 'Unexpected password field.';
  const newPasswordError = passwordError(body.new_password);
  if (newPasswordError) errors.new_password = newPasswordError;

  if (Object.keys(errors).length) {
    throw AppError.badRequest('validation_failed', 'Invalid input', errors);
  }
}

module.exports = {
  validateProfile,
  validatePreferences,
  validateThemePreference,
  validateReminderSettings,
  validatePasswordChange,
  validatePasswordSet,
};
