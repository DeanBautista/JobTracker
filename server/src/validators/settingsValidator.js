const AppError = require('../utils/AppError');

const THEMES = ['system', 'light', 'dark'];
const WEEK_STARTS = ['mon', 'sun'];
const DEFAULT_PAGES = ['dashboard', 'board', 'list'];
const DATE_FORMATS = ['DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD'];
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
  const allowed = ['theme', 'timezone', 'date_format', 'default_currency', 'week_start', 'default_page'];

  if (!hasOnlyKeys(body, allowed)) errors.form = 'Unexpected preference field.';
  for (const [field, values] of Object.entries({
    theme: THEMES,
    date_format: DATE_FORMATS,
    week_start: WEEK_STARTS,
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

module.exports = { validateProfile, validatePreferences };
