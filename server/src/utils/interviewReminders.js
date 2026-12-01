const sqlUtc = (date) => date.toISOString().slice(0, 19).replace('T', ' ');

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

  const start = new Date(`${scheduledAt.replace(' ', 'T')}Z`);
  if (start <= now) return [];

  const label = ROUND_LABEL[roundType] ?? roundType;
  const dayBefore = new Date(start.getTime() - 24 * 3_600_000);
  const hourBefore = new Date(start.getTime() - 3_600_000);
  const reminder = dayBefore > now
    ? { at: dayBefore, text: 'tomorrow' }
    : hourBefore > now
      ? { at: hourBefore, text: 'in 1 hour' }
      : { at: now, text: 'soon' };

  return [{
    user_id: userId,
    application_id: applicationId,
    interview_id: interviewId,
    title: `${label} ${reminder.text}`,
    due_at: sqlUtc(reminder.at),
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
  const existing = trx('reminders').where({
    interview_id: interviewId,
    origin: 'auto_interview',
  });

  if (replaceExisting) {
    await existing.del();
  } else {
    await existing.where('status', 'pending').del();
  }

  const rows = buildInterviewReminderRows(
    userId,
    applicationId,
    interviewId,
    roundType,
    scheduledAt,
    now,
  );
  if (rows.length) await trx('reminders').insert(rows);
}

module.exports = { ROUND_LABEL, buildInterviewReminderRows, syncInterviewReminders };
