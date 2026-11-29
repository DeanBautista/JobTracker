const m = require('../models/jobDetailModel');
const AppError = require('../utils/AppError');
const { validateReminder, validateSnooze } = require('../validators/reminderValidator');

const reminderNotFound = () => AppError.notFound('reminder_not_found', 'Reminder not found');
const jobNotFound = () => AppError.notFound('job_not_found', 'Job not found');
const nothingToUpdate = () =>
  AppError.validation('nothing_to_update', 'Nothing to update', { body: 'Nothing to update' });

const parseReminderId = (req) => {
  const id = Number(req.params.reminderId);
  if (!Number.isInteger(id) || id < 1) {
    throw AppError.validation('invalid_reminder_id', 'Invalid reminder id', { reminderId: 'Invalid reminder id' });
  }
  return id;
};

const applicationId = (body, { partial = false } = {}) => {
  if (partial && body.applicationId === undefined) return { value: undefined };
  if (body.applicationId === undefined || body.applicationId === null) return { value: null };
  if (!Number.isInteger(body.applicationId) || body.applicationId < 1) {
    return { error: 'Choose a valid job or leave it blank' };
  }
  return { value: body.applicationId };
};

const getReminders = async (req, res) => {
  res.json(await m.getReminderPageData(req.userId));
};

const createReminder = async (req, res) => {
  const body = req.body || {};
  const { errors, values } = validateReminder(body);
  const job = applicationId(body);
  if (job.error) errors.applicationId = job.error;
  if (Object.keys(errors).length > 0) {
    throw AppError.validation('validation_failed', 'Some fields are invalid', errors);
  }

  const result = await m.createPageReminder(req.userId, job.value, values);
  if (!result) throw jobNotFound();
  res.status(201).json(result);
};

const updateReminder = async (req, res) => {
  const reminderId = parseReminderId(req);
  const body = req.body || {};
  const { errors, values } = validateReminder(body, { partial: true });
  const job = applicationId(body, { partial: true });
  if (job.error) errors.applicationId = job.error;
  if (job.value !== undefined) values.application_id = job.value;
  if (Object.keys(errors).length > 0) {
    throw AppError.validation('validation_failed', 'Some fields are invalid', errors);
  }
  if (Object.keys(values).length === 0) throw nothingToUpdate();

  const result = await m.updatePageReminder(req.userId, reminderId, values);
  if (result?.invalidJob) throw jobNotFound();
  if (!result) throw reminderNotFound();
  res.json(result);
};

const setReminderStatus = async (req, res) => {
  const reminderId = parseReminderId(req);
  const status = req.body?.status;
  if (!['done', 'pending', 'dismissed'].includes(status)) {
    throw AppError.validation('invalid_status', 'Must be done, pending or dismissed', {
      status: 'Must be done, pending or dismissed',
    });
  }
  const result = await m.setPageReminderStatus(req.userId, reminderId, status);
  if (!result) throw reminderNotFound();
  res.json(result);
};

const snoozeReminder = async (req, res) => {
  const reminderId = parseReminderId(req);
  const { error, value } = validateSnooze(req.body || {});
  if (error) {
    throw AppError.validation('validation_failed', 'Some fields are invalid', { snoozedUntil: error });
  }
  const result = await m.snoozePageReminder(req.userId, reminderId, value);
  if (!result) throw reminderNotFound();
  res.json(result);
};

const deleteReminder = async (req, res) => {
  const reminderId = parseReminderId(req);
  const result = await m.deletePageReminder(req.userId, reminderId);
  if (!result) throw reminderNotFound();
  res.json(result);
};

const restoreReminder = async (req, res) => {
  const reminderId = parseReminderId(req);
  const status = req.body?.status;
  if (status !== 'pending' && status !== 'done') {
    throw AppError.validation('invalid_status', 'Must be pending or done', {
      status: 'Must be pending or done',
    });
  }
  const result = await m.restorePageReminder(req.userId, reminderId, status);
  if (!result) throw reminderNotFound();
  res.json(result);
};

module.exports = {
  getReminders,
  createReminder,
  updateReminder,
  setReminderStatus,
  snoozeReminder,
  deleteReminder,
  restoreReminder,
};
