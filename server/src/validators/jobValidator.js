const { CLOSE_REASONS } = require('../models/jobModel');

const STATUSES = ['wishlist', 'applied', 'screening', 'interview', 'offer', 'accepted', 'rejected', 'withdrawn', 'ghosted'];
const WORK_MODES = ['onsite', 'hybrid', 'remote'];
const EMPLOYMENT_TYPES = ['full_time', 'part_time', 'contract', 'internship'];
const PERIODS = ['hour', 'month', 'year'];
const PRIORITIES = ['low', 'medium', 'high'];

// Stages that carry extra fields when a job is created.
const CLOSING_STAGES = ['rejected', 'withdrawn', 'ghosted']; // closing reason + note
const OFFER_STAGES = ['offer', 'accepted']; // offer details

const SORT_KEYS = ['title', 'company', 'stage', 'priority', 'applied', 'days', 'added'];
const PAGE_SIZES = [10, 25, 50];
const DATE_RANGES = [30, 90];

const MAX_BULK = 100;

const text = (v) => (typeof v === 'string' && v.trim() !== '' ? v.trim() : null);
const isBlank = (v) => v === undefined || v === null || v === '';
const str = (v) => (typeof v === 'string' ? v.trim() : '');

const isHttpUrl = (value) => {
  try {
    const { protocol } = new URL(value);
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
};

const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

// Returns { errors, values }. values is cleaned and ready for the model.
function validateCreateJob(body) {
  const errors = {};

  const title = text(body.title);
  const company = text(body.company);
  const link = text(body.link);

  if (!title) errors.title = 'Enter a job title.';
  else if (title.length > 200) errors.title = 'Keep the title under 200 characters.';

  if (!company) errors.company = 'Enter a company.';
  else if (company.length > 160) errors.company = 'Keep the company under 160 characters.';

  if (link && (link.length > 2048 || !isHttpUrl(link))) {
    errors.link = 'Enter a valid URL including https://.';
  }

  const status = body.stage || 'wishlist';
  if (!STATUSES.includes(status)) errors.stage = 'Choose a valid stage.';

  const pick = (key, allowed, fallback = null) => {
    const v = body[key];
    if (isBlank(v)) return fallback;
    if (!allowed.includes(v)) {
      errors[key] = 'Choose a valid option.';
      return null;
    }
    return v;
  };

  const workMode = pick('workMode', WORK_MODES);
  const employmentType = pick('employmentType', EMPLOYMENT_TYPES);
  const salaryPeriod = pick('salaryPeriod', PERIODS);
  const priority = pick('priority', PRIORITIES, 'medium');

  const currencyCode = (key) => {
    const c = text(body[key]);
    if (c && !/^[A-Za-z]{3}$/.test(c)) {
      errors[key] = 'Use a 3-letter code, like PHP.';
      return null;
    }
    return c ? c.toUpperCase() : null;
  };
  const currency = currencyCode('currency');

  const money = (key) => {
    if (isBlank(body[key])) return null;
    const n = Number(body[key]);
    if (!Number.isFinite(n) || n < 0) {
      errors[key] = 'Enter a non-negative amount.';
      return null;
    }
    return n;
  };
  const salaryMin = money('salaryMin');
  const salaryMax = money('salaryMax');
  if (salaryMin !== null && salaryMax !== null && salaryMax < salaryMin) {
    errors.salaryMax = 'Max salary must be at least min salary.';
  }

  const date = (key) => {
    if (isBlank(body[key])) return null;
    if (!isDate(body[key])) {
      errors[key] = 'Enter a valid date.';
      return null;
    }
    return body[key];
  };

  const description = text(body.description);
  if (description && description.length > 20000) {
    errors.description = 'Keep the description under 20,000 characters.';
  }

  const limited = (key, max) => {
    const v = text(body[key]);
    if (v && v.length > max) errors[key] = `Keep this under ${max} characters.`;
    return v;
  };

  // Closing and offer fields are only read for the stages that use them; otherwise they stay null.
  const closing = CLOSING_STAGES.includes(status);
  const closedReason = closing ? pick('closedReason', CLOSE_REASONS) : null;
  const closingNote = closing ? limited('closingNote', 1000) : null;

  const hasOffer = OFFER_STAGES.includes(status);
  const offerSalary = hasOffer ? money('offerSalary') : null;
  const offerCurrency = hasOffer ? currencyCode('offerCurrency') : null;
  const offerPeriod = hasOffer ? pick('offerPeriod', PERIODS) : null;
  const offerRespondBy = hasOffer ? date('offerRespondBy') : null;
  const offerNotes = hasOffer ? limited('offerNotes', 5000) : null;

  const values = {
    title,
    company,
    link,
    status,
    priority,
    source: limited('source', 80),
    referredBy: limited('referredBy', 120),
    location: limited('location', 160),
    workMode,
    employmentType,
    salaryMin,
    salaryMax,
    currency,
    salaryPeriod,
    datePosted: date('datePosted'),
    dateApplied: date('dateApplied'),
    deadline: date('deadline'),
    description,
    closedReason,
    closingNote,
    offerSalary,
    offerCurrency,
    offerPeriod,
    offerRespondBy,
    offerNotes,
  };

  return { errors, values };
}

// Never throws: an unknown value falls back to its default, so a stale URL still loads.
function parseListQuery(query) {
  const stage = str(query.stage);
  const mode = str(query.mode);
  const priority = str(query.priority);
  const sort = str(query.sort);
  const page = parseInt(query.page, 10);
  const size = parseInt(query.size, 10);
  const date = parseInt(query.date, 10);

  return {
    q: str(query.q).slice(0, 100),
    stage: stage === 'closed' || STATUSES.includes(stage) ? stage : '',
    mode: WORK_MODES.includes(mode) ? mode : '',
    priority: PRIORITIES.includes(priority) ? priority : '',
    source: str(query.source).slice(0, 80),
    date: DATE_RANGES.includes(date) ? date : 0,
    archived: str(query.archived) === '1',
    sort: SORT_KEYS.includes(sort) ? sort : 'added',
    dir: str(query.dir) === 'asc' ? 'asc' : 'desc',
    page: page > 0 ? Math.min(page, 100000) : 1,
    size: PAGE_SIZES.includes(size) ? size : 10,
  };
}

// Returns a de-duplicated array of positive integer ids, or null if invalid.
function parseIds(value) {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_BULK) return null;
  const ids = value.map(Number);
  if (!ids.every((n) => Number.isInteger(n) && n > 0)) return null;
  return [...new Set(ids)];
}

module.exports = { validateCreateJob, parseListQuery, parseIds, MAX_BULK };