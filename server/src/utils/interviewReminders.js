const sqlUtc = (date) => date.toISOString().slice(0, 19).replace('T', ' ');

// Accepts a Date, 'YYYY-MM-DD HH:mm:ss' (treated as UTC), or an ISO string with Z/offset.
function toUtcDate(value) {
  if (value instanceof Date) return value;
  const s = String(value).trim().replace(' ', 'T');
  const hasZone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(s);
  return new Date(hasZone ? s : `${s}Z`);
}

const ROUND_LABEL = {
  phone_screen: 'Phone screen',
  technical: 'Technical interview',
  behavioral: 'Behavioral interview',
  panel: 'Panel interview',
  take_home: 'Take-home',
  onsite: 'Onsite interview',
  final: 'Final interview',
};

function buildInterviewReminderRows(userId, applicationId, interviewId, roundType, scheduledAt, now = new Date()) {
  if (!scheduledAt) return [];

  const start = toUtcDate(scheduledAt);
  if (Number.isNaN(start.getTime()) || start <= now) return [];

  const label = ROUND_LABEL[roundType] ?? roundType;
  const dayBefore = new Date(start.getTime() - 24 * 3_600_000);
  const hourBefore = new Date(start.getTime() - 3_600_000);
  const reminderAt = dayBefore > now ? dayBefore : hourBefore > now ? hourBefore : now;

  return [{
    user_id: userId,
    application_id: applicationId,
    interview_id: interviewId,
    title: `${label} reminder`,
    due_at: sqlUtc(reminderAt),
    origin: 'auto_interview',
  }];
}

async function syncInterviewReminders(
  trx,
  userId,
  applicationId,
  interviewId,
  roundType,
  scheduledAt,
  { replaceExisting = false, now = new Date() } = {},
) {
  const auto = () => trx('reminders').where({ interview_id: interviewId, origin: 'auto_interview' });

  if (replaceExisting) {
    await auto().del();
  } else {
    // Keep done/dismissed ones, and don't create a second reminder if one already exists.
    await auto().where('status', 'pending').del();
    const handled = await auto().first('id');
    if (handled) return;
  }

  const rows = buildInterviewReminderRows(userId, applicationId, interviewId, roundType, scheduledAt, now);
  if (rows.length) await trx('reminders').insert(rows);
}

module.exports = { ROUND_LABEL, toUtcDate, buildInterviewReminderRows, syncInterviewReminders };