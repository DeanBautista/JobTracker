const knex = require('../db/knex');
const { filterRemindersByPreferences } = require('../utils/reminderPreferences');

const z = (col, as) => knex.raw(`DATE_FORMAT(${col}, '%Y-%m-%dT%H:%i:%sZ') AS ${as}`); // UTC timestamp
const d = (col, as) => knex.raw(`DATE_FORMAT(${col}, '%Y-%m-%d') AS ${as}`);           // DATE column
const dash = (v) => (v ? v.replace(/_/g, '-') : v);
const num = (v) => (v == null ? null : Number(v));

const CLOSED = ['accepted', 'rejected', 'withdrawn', 'ghosted'];
const OFFER = ['offer', 'accepted'];

const NOTE_COLS = [
  'id', 'body as text', 'is_pinned as pinned', z('created_at', 'createdAt'),
  knex.raw('updated_at > created_at AS edited'),
];

const STAGE_LABEL = {
  wishlist: 'Wishlist', applied: 'Applied', screening: 'Screening', interview: 'Interview', offer: 'Offer',
  accepted: 'Accepted', rejected: 'Rejected', withdrawn: 'Withdrawn', ghosted: 'Ghosted',
};
const ROUND_LABEL = {
  phone_screen: 'Phone screen', technical: 'Technical interview', behavioral: 'Behavioral interview',
  panel: 'Panel interview', take_home: 'Take-home', onsite: 'Onsite interview', final: 'Final interview',
};
const RESULT_LABEL = {
  passed: 'Interview result: Passed',
  waiting: 'Interview result: Pending',
  not_passed: 'Interview result: Not selected',
  cancelled: 'Interview cancelled',
  rescheduled: 'Interview rescheduled',
};

const OUTCOME_OUT = {
  scheduled: 'scheduled', passed: 'passed', waiting: 'pending',
  not_passed: 'failed', cancelled: 'cancelled', rescheduled: 'cancelled',
};

const ROUND_COLS = [
  'id', 'round_type as type', 'duration_min as durationMin', 'mode', 'timezone',
  'link_or_address as location', 'prep_notes as prepNotes', 'outcome as status',
  'feedback', 'rating', z('scheduled_at', 'startsAt'),
];

const REMINDER_COLS = [
  'id', 'title', 'note', 'origin', 'status',
  z('due_at', 'dueAt'), z('created_at', 'createdAt'), z('completed_at', 'doneAt'),
];
const toReminder = (r) => ({ ...r, id: String(r.id), note: r.note ?? '', hasTime: true });

const toNote = (r) => ({ ...r, id: String(r.id), pinned: Boolean(r.pinned), edited: Boolean(r.edited) });

// Ownership check for tab endpoints. Includes archived and trashed jobs.
const owns = async (userId, id) =>
  Boolean(await knex('applications').where({ id, user_id: userId }).first('id'));

async function getOverview(userId, id) {
  const a = await knex('applications as a')
    .join('companies as c', 'c.id', 'a.company_id')
    .where({ 'a.id': id, 'a.user_id': userId })
    .first(
      'a.id', 'a.title', 'c.name as company', 'c.website as companyUrl', 'a.job_url as link',
      'a.source', 'a.referred_by as referredBy', 'a.location', 'a.work_mode as workMode',
      'a.employment_type as employmentType', 'a.status as stage', 'a.priority',
      'a.salary_min as salaryMin', 'a.salary_max as salaryMax', 'a.salary_currency as currency',
      'a.salary_period as salaryPeriod', 'a.description', 'a.offer_salary', 'a.offer_currency',
      'a.offer_period', 'a.offer_notes', 'a.closed_reason', 'a.closed_stage', 'a.closing_note',
      z('a.created_at', 'createdAt'), z('a.stage_changed_at', 'stageChangedAt'),
      d('a.date_posted', 'datePosted'), d('a.date_applied', 'dateApplied'), d('a.deadline', 'deadline'),
      d('a.offer_respond_by', 'offerReplyBy'), z('a.closed_at', 'closedDate'),
      z('a.deleted_at', 'deletedAt'), knex.raw('a.archived_at IS NOT NULL AS archived'),
    );
    if (!a) return null;

    const count = async (q) => Number((await q.count({ c: '*' }).first()).c);
    const [notes, documents, interviews, reminders] = await Promise.all([
    count(knex('application_notes').where('application_id', id)),
    count(knex('application_documents').where('application_id', id)),
    count(knex('interviews').where('application_id', id)),
    count(knex('reminders').where({ user_id: userId, application_id: id }).whereNot('status', 'dismissed')),
    ]);

  const hasOffer = a.offer_salary != null || a.offerReplyBy || a.offer_notes;
  return {
    id: String(a.id),
    title: a.title, company: a.company, companyUrl: a.companyUrl, link: a.link,
    source: a.source, referredBy: a.referredBy, location: a.location,
    workMode: a.workMode, employmentType: dash(a.employmentType),
    stage: a.stage, priority: a.priority,
    createdAt: a.createdAt, stageChangedAt: a.stageChangedAt,
    salaryMin: num(a.salaryMin), salaryMax: num(a.salaryMax),
    currency: a.currency, salaryPeriod: a.salaryPeriod,
    datePosted: a.datePosted, dateApplied: a.dateApplied, deadline: a.deadline,
    description: a.description ?? '',
    counts: { notes, documents, interviews, reminders },
    offer: hasOffer
      ? { salary: num(a.offer_salary), currency: a.offer_currency, period: a.offer_period,
          replyBy: a.offerReplyBy, notes: a.offer_notes }
      : null,
    closure: a.closedDate
      ? { reason: a.closed_reason, previousStage: a.closed_stage, closedDate: a.closedDate, note: a.closing_note }
      : null,
    archived: Boolean(a.archived),
    deletedAt: a.deletedAt,
  };
}

async function getNotes(id) {
  const rows = await knex('application_notes')
    .where('application_id', id)
    .select(NOTE_COLS)
    .orderBy([{ column: 'is_pinned', order: 'desc' }, { column: 'created_at', order: 'desc' }]);
  return rows.map(toNote);
}

async function getDocuments(userId, id) {
  const [docs, library] = await Promise.all([
    knex('application_documents as ad')
      .join('documents as doc', 'doc.id', 'ad.document_id')
      .where({ 'ad.application_id': id, 'doc.user_id': userId })
      .select('doc.id', 'doc.original_name as name', 'doc.label', 'doc.type as kind',
        'doc.mime_type as mimeType', 'doc.size_bytes as sizeBytes', 'ad.doc_usage as usedAs',
        z('ad.attached_at', 'addedAt'))
      .orderBy('ad.attached_at', 'desc'),
    knex('documents as doc')
      .where('doc.user_id', userId)
      .whereNotIn('doc.id', knex('application_documents').where('application_id', id).select('document_id'))
      .select('doc.id', 'doc.original_name as name', 'doc.type as kind', 'doc.size_bytes as sizeBytes')
      .orderBy('doc.created_at', 'desc'),
  ]);
  const fix = (r) => ({ ...r, id: String(r.id) });
  return { documents: docs.map(fix), library: library.map(fix) };
}

const toRound = ({ feedback, rating, ...r }) => {
  const status = OUTCOME_OUT[r.status] ?? 'scheduled';
  return {
    ...r,
    id: String(r.id),
    status,
    location: r.location ?? '',
    prepNotes: r.prepNotes ?? '',
    result: feedback != null || rating != null ? { outcome: status, feedback: feedback ?? '', rating } : null,
  };
};

async function getInterviews(id) {
  const rows = await knex('interviews').where('application_id', id).select(ROUND_COLS).orderBy('scheduled_at', 'desc');
  return rows.map(toRound);
}

const fetchRound = async (trx, interviewId) =>
  toRound(await trx('interviews').where('id', interviewId).select(ROUND_COLS).first());

const lockJob = (trx, userId, id) =>
  trx('applications')
    .where({ id, user_id: userId }).whereNull('deleted_at').whereNull('archived_at')
    .forUpdate().first('id');

const lockRound = (trx, id, interviewId) =>
  trx('interviews')
    .where({ id: interviewId, application_id: id })
    .forUpdate()
    .first('id', 'outcome', 'round_type', knex.raw("DATE_FORMAT(scheduled_at, '%Y-%m-%d %H:%i:%s') AS scheduled_at"));

const countReminders = async (trx, userId, id) =>
  Number(
    (await trx('reminders').where({ user_id: userId, application_id: id })
      .whereNot('status', 'dismissed').count({ c: '*' }).first()).c,
  );

const sqlUtc = (date) => date.toISOString().slice(0, 19).replace('T', ' ');
const AUTO_REMINDERS = [
  { ms: 24 * 3_600_000, text: 'tomorrow' },
  { ms: 3_600_000, text: 'in 1 hour' },
];

// Replaces the pending 1-day and 1-hour reminders. Pass scheduledAt = null to just remove them.
async function syncInterviewReminders(trx, userId, appId, interviewId, roundType, scheduledAt) {
  await trx('reminders').where({ interview_id: interviewId, origin: 'auto_interview', status: 'pending' }).del();
  if (!scheduledAt) return;

  const start = new Date(`${scheduledAt.replace(' ', 'T')}Z`);
  const now = new Date();
  const label = ROUND_LABEL[roundType] ?? roundType;
  const rows = AUTO_REMINDERS
    .map(({ ms, text }) => ({ at: new Date(start.getTime() - ms), text }))
    .filter(({ at }) => at > now)
    .map(({ at, text }) => ({
      user_id: userId, application_id: appId, interview_id: interviewId,
      title: `${label} ${text}`, due_at: sqlUtc(at), origin: 'auto_interview',
    }));
  if (rows.length) await trx('reminders').insert(rows);
}

const touch = (trx, id) => trx('applications').where({ id }).update({ last_activity_at: knex.fn.now() });

async function createInterview(userId, id, v) {
  return knex.transaction(async (trx) => {
    if (!(await lockJob(trx, userId, id))) return null;
    const [interviewId] = await trx('interviews').insert({ application_id: id, ...v });
    await syncInterviewReminders(trx, userId, id, interviewId, v.round_type, v.scheduled_at);
    await touch(trx, id);
    return { round: await fetchRound(trx, interviewId), remindersCount: await countReminders(trx, userId, id) };
  });
}

// Edit and reschedule are the same in-place update.
async function updateInterview(userId, id, interviewId, v) {
  return knex.transaction(async (trx) => {
    if (!(await lockJob(trx, userId, id))) return null;
    const row = await lockRound(trx, id, interviewId);
    if (!row) return null;

    await trx('interviews').where('id', interviewId).update(v);
    if (row.outcome === 'scheduled') {
      await syncInterviewReminders(trx, userId, id, interviewId, v.round_type, v.scheduled_at);
    }
    await touch(trx, id);
    return { round: await fetchRound(trx, interviewId), remindersCount: await countReminders(trx, userId, id) };
  });
}

async function saveInterviewResult(userId, id, interviewId, v) {
  return knex.transaction(async (trx) => {
    if (!(await lockJob(trx, userId, id))) return null;
    if (!(await lockRound(trx, id, interviewId))) return null;

    await trx('interviews').where('id', interviewId).update(v); // outcome, feedback, rating
    await syncInterviewReminders(trx, userId, id, interviewId, null, null); // round is over
    await touch(trx, id);
    return { round: await fetchRound(trx, interviewId), remindersCount: await countReminders(trx, userId, id) };
  });
}

async function cancelInterview(userId, id, interviewId) {
  return knex.transaction(async (trx) => {
    if (!(await lockJob(trx, userId, id))) return null;
    if (!(await lockRound(trx, id, interviewId))) return null;

    await trx('interviews').where({ id: interviewId, outcome: 'scheduled' }).update({ outcome: 'cancelled' });
    await syncInterviewReminders(trx, userId, id, interviewId, null, null);
    await touch(trx, id);
    return { round: await fetchRound(trx, interviewId), remindersCount: await countReminders(trx, userId, id) };
  });
}

async function reopenInterview(userId, id, interviewId) {
  return knex.transaction(async (trx) => {
    if (!(await lockJob(trx, userId, id))) return null;
    const row = await lockRound(trx, id, interviewId);
    if (!row || row.outcome !== 'cancelled') return null;

    await trx('interviews').where({ id: interviewId, application_id: id }).update({ outcome: 'scheduled' });
    await syncInterviewReminders(trx, userId, id, interviewId, row.round_type, row.scheduled_at);
    await touch(trx, id);
    return { round: await fetchRound(trx, interviewId), remindersCount: await countReminders(trx, userId, id) };
  });
}

async function getReminders(userId, id) {
  const [rows, preferences] = await Promise.all([
    knex('reminders')
      .where({ user_id: userId, application_id: id })
      .whereNot('status', 'dismissed')
      .select(REMINDER_COLS)
      .orderByRaw("status = 'pending' DESC, due_at ASC"),
    knex('user_settings')
      .where({ user_id: userId })
      .first('notification_prefs'),
  ]);
  return filterRemindersByPreferences(rows.map(toReminder), preferences?.notification_prefs);
}

const fetchReminder = async (trx, reminderId) =>
  toReminder(await trx('reminders').where('id', reminderId).select(REMINDER_COLS).first());

// Dismissed reminders count as gone.
const lockReminder = (trx, userId, id, reminderId) =>
  trx('reminders')
    .where({ id: reminderId, user_id: userId, application_id: id }).whereNot('status', 'dismissed')
    .forUpdate().first('id', 'origin', 'status');

const reminderResult = async (trx, userId, id, reminderId) => ({
  reminder: await fetchReminder(trx, reminderId),
  remindersCount: await countReminders(trx, userId, id),
});

// origin is always 'manual' here. The auto_* origins are created by the app.
async function createReminder(userId, id, v) {
  return knex.transaction(async (trx) => {
    if (!(await lockJob(trx, userId, id))) return null;
    const [reminderId] = await trx('reminders').insert({
      user_id: userId, application_id: id, origin: 'manual', ...v,
    });
    await touch(trx, id);
    return reminderResult(trx, userId, id, reminderId);
  });
}

// Origin is never editable. A new due date clears any snooze.
async function updateReminder(userId, id, reminderId, v) {
  return knex.transaction(async (trx) => {
    if (!(await lockJob(trx, userId, id))) return null;
    if (!(await lockReminder(trx, userId, id, reminderId))) return null;

    const patch = { ...v };
    if ('due_at' in v) patch.snoozed_until = null;
    await trx('reminders').where('id', reminderId).update(patch);
    await touch(trx, id);
    return reminderResult(trx, userId, id, reminderId);
  });
}

// status: 'done' or 'pending' (reopen)
async function setReminderStatus(userId, id, reminderId, status) {
  return knex.transaction(async (trx) => {
    if (!(await lockJob(trx, userId, id))) return null;
    if (!(await lockReminder(trx, userId, id, reminderId))) return null;

    await trx('reminders').where('id', reminderId).update(
      status === 'done'
        ? { status, completed_at: knex.fn.now(), snoozed_until: null }
        : { status, completed_at: null },
    );
    await touch(trx, id);
    return reminderResult(trx, userId, id, reminderId);
  });
}

// Moves the due date one day past the later of (current due date, now), so an overdue reminder lands in the future.
async function snoozeReminder(userId, id, reminderId) {
  return knex.transaction(async (trx) => {
    if (!(await lockJob(trx, userId, id))) return null;
    const row = await lockReminder(trx, userId, id, reminderId);
    if (!row || row.status !== 'pending') return null;

    await trx('reminders').where('id', reminderId).update({
      due_at: knex.raw('DATE_ADD(GREATEST(due_at, UTC_TIMESTAMP()), INTERVAL 1 DAY)'),
      snoozed_until: null,
    });
    await touch(trx, id);
    return reminderResult(trx, userId, id, reminderId);
  });
}

// Manual reminders are deleted. Auto ones are dismissed so they stay as a record.
async function deleteReminder(userId, id, reminderId) {
  return knex.transaction(async (trx) => {
    if (!(await lockJob(trx, userId, id))) return null;
    const row = await lockReminder(trx, userId, id, reminderId);
    if (!row) return null;

    if (row.origin === 'manual') await trx('reminders').where('id', reminderId).del();
    else await trx('reminders').where('id', reminderId).update({ status: 'dismissed' });
    await touch(trx, id);
    return { id: String(reminderId), remindersCount: await countReminders(trx, userId, id) };
  });
}

const PAGE_REMINDER_COLS = [
  'r.id',
  'r.application_id as applicationId',
  'r.title',
  'r.note',
  'r.origin',
  'r.status',
  z('r.due_at', 'dueAt'),
  z('r.snoozed_until', 'snoozedUntil'),
  z('r.completed_at', 'completedAt'),
  z('r.created_at', 'createdAt'),
];

const toPageReminder = (reminder) => ({
  ...reminder,
  id: String(reminder.id),
  applicationId: num(reminder.applicationId),
  note: reminder.note ?? '',
  hasTime: true,
});

async function getReminderPageData(userId) {
  const [reminderRows, jobs, preferences] = await Promise.all([
    knex('reminders as r')
      .leftJoin('applications as a', 'a.id', 'r.application_id')
      .leftJoin('companies as c', 'c.id', 'a.company_id')
      .where('r.user_id', userId)
      .whereNot('r.status', 'dismissed')
      .select(PAGE_REMINDER_COLS)
      .orderByRaw("r.status = 'pending' DESC, r.due_at ASC"),
    knex('applications as a')
      .join('companies as c', 'c.id', 'a.company_id')
      .where('a.user_id', userId)
      .whereNull('a.deleted_at')
      .select('a.id', 'a.title', 'c.name as company')
      .orderBy('c.name')
      .orderBy('a.title'),
    knex('user_settings')
      .where({ user_id: userId })
      .first('notification_prefs'),
  ]);
  return {
    reminders: filterRemindersByPreferences(reminderRows.map(toPageReminder), preferences?.notification_prefs),
    jobs: jobs.map((job) => ({ ...job, id: Number(job.id) })),
  };
}

const lockPageReminder = (trx, userId, reminderId) =>
  trx('reminders')
    .where({ id: reminderId, user_id: userId })
    .whereNot('status', 'dismissed')
    .forUpdate()
    .first('id', 'application_id', 'origin', 'status');

const fetchPageReminder = async (trx, reminderId) => {
  const reminder = await trx('reminders as r')
    .where('r.id', reminderId)
    .select(PAGE_REMINDER_COLS)
    .first();
  return reminder ? toPageReminder(reminder) : null;
};

const pageReminderResult = async (trx, reminderId) => ({
  reminder: await fetchPageReminder(trx, reminderId),
});

async function createPageReminder(userId, applicationId, values) {
  return knex.transaction(async (trx) => {
    if (applicationId != null) {
      const job = await trx('applications')
        .where({ id: applicationId, user_id: userId })
        .whereNull('deleted_at')
        .first('id');
      if (!job) return null;
    }
    const [reminderId] = await trx('reminders').insert({
      user_id: userId,
      application_id: applicationId,
      origin: 'manual',
      ...values,
    });
    if (applicationId != null) await touch(trx, applicationId);
    return pageReminderResult(trx, reminderId);
  });
}

async function updatePageReminder(userId, reminderId, values) {
  return knex.transaction(async (trx) => {
    const row = await lockPageReminder(trx, userId, reminderId);
    if (!row) return null;
    if (values.application_id != null) {
      const job = await trx('applications')
        .where({ id: values.application_id, user_id: userId })
        .whereNull('deleted_at')
        .first('id');
      if (!job) return { invalidJob: true };
    }

    const patch = { ...values };
    if ('due_at' in patch) patch.snoozed_until = null;
    await trx('reminders').where({ id: reminderId, user_id: userId }).update(patch);
    if (row.application_id != null) await touch(trx, row.application_id);
    if ('application_id' in patch && patch.application_id != null && patch.application_id !== row.application_id) {
      await touch(trx, patch.application_id);
    }
    return pageReminderResult(trx, reminderId);
  });
}

async function setPageReminderStatus(userId, reminderId, status) {
  return knex.transaction(async (trx) => {
    const row = await lockPageReminder(trx, userId, reminderId);
    if (!row) return null;
    const changes = status === 'done'
      ? { status, completed_at: knex.fn.now(), snoozed_until: null }
      : { status, completed_at: null, ...(status === 'dismissed' ? { snoozed_until: null } : {}) };
    await trx('reminders').where({ id: reminderId, user_id: userId }).update(changes);
    if (row.application_id != null) await touch(trx, row.application_id);
    return pageReminderResult(trx, reminderId);
  });
}

async function snoozePageReminder(userId, reminderId, snoozedUntil) {
  return knex.transaction(async (trx) => {
    const row = await lockPageReminder(trx, userId, reminderId);
    if (!row || row.status !== 'pending') return null;
    await trx('reminders').where({ id: reminderId, user_id: userId }).update({ snoozed_until: snoozedUntil });
    if (row.application_id != null) await touch(trx, row.application_id);
    return pageReminderResult(trx, reminderId);
  });
}

async function deletePageReminder(userId, reminderId) {
  return knex.transaction(async (trx) => {
    const row = await lockPageReminder(trx, userId, reminderId);
    if (!row) return null;
    if (row.origin === 'manual') {
      await trx('reminders').where({ id: reminderId, user_id: userId }).del();
    } else {
      await trx('reminders').where({ id: reminderId, user_id: userId }).update({
        status: 'dismissed',
        completed_at: null,
        snoozed_until: null,
      });
    }
    if (row.application_id != null) await touch(trx, row.application_id);
    return { id: String(reminderId) };
  });
}

async function restorePageReminder(userId, reminderId, status) {
  return knex.transaction(async (trx) => {
    const row = await trx('reminders')
      .where({ id: reminderId, user_id: userId })
      .whereNot('origin', 'manual')
      .where('status', 'dismissed')
      .forUpdate()
      .first('id', 'application_id');
    if (!row) return null;

    await trx('reminders').where({ id: reminderId, user_id: userId }).update({
      status,
      completed_at: status === 'done' ? knex.fn.now() : null,
      snoozed_until: null,
    });
    if (row.application_id != null) await touch(trx, row.application_id);
    return pageReminderResult(trx, reminderId);
  });
}

async function getNextUp(userId, id) {
  const [interview, reminder] = await Promise.all([
    knex('interviews')
      .where({ application_id: id, outcome: 'scheduled' })
      .where('scheduled_at', '>=', knex.fn.now())
      .orderBy('scheduled_at')
      .first('id', 'round_type as type', 'timezone', z('scheduled_at', 'startsAt')),
    knex('reminders')
      .where({ user_id: userId, application_id: id, status: 'pending' })
      .orderBy('due_at')
      .first('id', 'title', z('due_at', 'dueAt')),
  ]);
  return {
    interview: interview ? { ...interview, id: String(interview.id) } : null,
    reminder: reminder ? { ...reminder, id: String(reminder.id), hasTime: true } : null,
  };
}

// No timeline table: built from history, notes, interviews, done reminders and files.
async function getTimeline(userId, id) {
  const [hist, notes, ints, rems, files] = await Promise.all([
    knex('status_history').where('application_id', id)
      .select('id', 'from_status', 'to_status', z('changed_at', 'at')),
    knex('application_notes').where('application_id', id)
      .select('id', 'body', z('created_at', 'at')),
    knex('interviews').where('application_id', id)
      .select('id', 'round_type', 'outcome', z('created_at', 'at'), z('updated_at', 'updatedAt')),
    knex('reminders').where({ user_id: userId, application_id: id, status: 'done' })
      .select('id', 'title', z('completed_at', 'at')),
    knex('application_documents as ad').join('documents as doc', 'doc.id', 'ad.document_id')
      .where('ad.application_id', id)
      .select('doc.id', 'doc.original_name as name', z('ad.attached_at', 'at')),
  ]);

  const items = [
    ...hist.map((h) => ({
      id: `s${h.id}`, type: 'stage', at: h.at,
      title: h.from_status
        ? `Moved from ${STAGE_LABEL[h.from_status]} to ${STAGE_LABEL[h.to_status]}`
        : `Added as ${STAGE_LABEL[h.to_status]}`,
    })),
    ...notes.map((n) => ({
      id: `n${n.id}`, type: 'note', at: n.at, title: 'Note added',
      detail: n.body.length > 140 ? `${n.body.slice(0, 140)}…` : n.body,
    })),
    ...ints.flatMap((i) => {
      const round = ROUND_LABEL[i.round_type] ?? i.round_type;
      const out = [{ id: `i${i.id}`, type: 'interview', at: i.at, title: 'Interview scheduled', detail: round }];
      // No result timestamp exists, so updated_at is the closest time.
      if (i.outcome !== 'scheduled') {
        out.push({ id: `io${i.id}`, type: 'interview', at: i.updatedAt, title: RESULT_LABEL[i.outcome], detail: round });
      }
      return out;
    }),
    ...rems.map((r) => ({ id: `r${r.id}`, type: 'reminder', at: r.at, title: 'Reminder done', detail: r.title })),
    ...files.map((f) => ({ id: `f${f.id}`, type: 'file', at: f.at, title: `Attached ${f.name}` })),
  ].filter((i) => i.at);

  return items.sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 100);
}

// Archived and trashed jobs are read-only, so they come back as not found.
async function update(userId, id, v) {
  const { company, offer, closure, status, ...cols } = v;

  const result = await knex.transaction(async (trx) => {
    const job = await trx('applications')
      .where({ id, user_id: userId }).whereNull('deleted_at').whereNull('archived_at')
      .forUpdate()
      .first('status', 'salary_min', 'salary_max');
    if (!job) return { notFound: true };

    const min = 'salary_min' in cols ? cols.salary_min : job.salary_min;
    const max = 'salary_max' in cols ? cols.salary_max : job.salary_max;
    if (min != null && max != null && Number(max) < Number(min)) {
      return { errors: { salaryMax: 'Maximum salary must be at least the minimum.' } };
    }

    const patch = { ...cols, last_activity_at: knex.fn.now() };

    if (company) {
      await trx('companies').insert({ user_id: userId, name: company }).onConflict().ignore();
      patch.company_id = (await trx('companies').where({ user_id: userId, name: company }).first('id')).id;
    }

    const next = status ?? job.status;
    const changed = status !== undefined && status !== job.status;
    const wasClosed = CLOSED.includes(job.status);
    const nowClosed = CLOSED.includes(next);

    if (changed) {
      const { minPos } = await trx('applications')
        .where({ user_id: userId, status }).whereNull('deleted_at').whereNull('archived_at')
        .min({ minPos: 'board_position' }).first();
      Object.assign(patch, { status, board_position: (minPos ?? 1) - 1, stage_changed_at: knex.fn.now() });

      if (nowClosed && !wasClosed) Object.assign(patch, { closed_stage: job.status, closed_at: knex.fn.now() });
      if (!nowClosed) Object.assign(patch, { closed_stage: null, closed_at: null, closed_reason: null, closing_note: null });
    }

    if (closure && nowClosed) {
      const { closedDate, closed_stage: prev, ...rest } = closure;
      Object.assign(patch, rest); // reason, note
      if (wasClosed) { // already closed: stage and date are editable
        if (prev) patch.closed_stage = prev;
        if (closedDate) patch.closed_at = `${closedDate} 00:00:00`;
      }
    }

    if (offer && OFFER.includes(next)) Object.assign(patch, offer);

    await trx('applications').where({ id, user_id: userId }).update(patch);
    if (changed) await trx('status_history').insert({ application_id: id, from_status: job.status, to_status: status });
    return { ok: true };
  });

  if (!result.ok) return result;
  return { job: await getOverview(userId, id) };
}

async function createNote(userId, id, text) {
  return knex.transaction(async (trx) => {
    const job = await trx('applications')
      .where({ id, user_id: userId }).whereNull('deleted_at').whereNull('archived_at')
      .forUpdate().first('id');
    if (!job) return null;

    const [noteId] = await trx('application_notes').insert({ application_id: id, body: text });
    await trx('applications').where({ id }).update({ last_activity_at: knex.fn.now() });
    return toNote(await trx('application_notes').where('id', noteId).select(NOTE_COLS).first());
  });
}

// Edit text and/or pin. Archived and trashed jobs are read-only, so they return null.
async function updateNote(userId, id, noteId, { text, pinned }) {
  return knex.transaction(async (trx) => {
    const job = await trx('applications')
      .where({ id, user_id: userId }).whereNull('deleted_at').whereNull('archived_at')
      .forUpdate().first('id');
    if (!job) return null;

    const note = await trx('application_notes').where({ id: noteId, application_id: id }).forUpdate().first('id');
    if (!note) return null;

    const patch = {};
    if (text !== undefined) patch.body = text;
    if (pinned !== undefined) patch.is_pinned = pinned;
    // Pinning alone must not count as "edited", so keep updated_at as it is.
    if (text === undefined) patch.updated_at = knex.raw('updated_at');

    await trx('application_notes').where('id', noteId).update(patch);
    if (text !== undefined) await trx('applications').where({ id }).update({ last_activity_at: knex.fn.now() });
    return toNote(await trx('application_notes').where('id', noteId).select(NOTE_COLS).first());
  });
}

async function deleteNote(userId, id, noteId) {
  return knex.transaction(async (trx) => {
    const job = await trx('applications')
      .where({ id, user_id: userId }).whereNull('deleted_at').whereNull('archived_at')
      .forUpdate().first('id');
    if (!job) return false;
    return (await trx('application_notes').where({ id: noteId, application_id: id }).del()) > 0;
  });
}

async function deleteInterview(userId, id, interviewId) {
  return knex.transaction(async (trx) => {
    if (!(await lockJob(trx, userId, id))) return null;
    if (!(await lockRound(trx, id, interviewId))) return null;

    await trx('interviews').where({ id: interviewId, application_id: id }).del();
    await touch(trx, id);
    return { id: String(interviewId), remindersCount: await countReminders(trx, userId, id) };
  });
}

module.exports = {
    owns, 
    getOverview, 
    update, 
    createNote, 
    getNotes, 
    getDocuments, 
    getInterviews, 
    getReminders, 
    createReminder, 
    updateReminder, 
    setReminderStatus, 
    deleteReminder,
    snoozeReminder,
    getTimeline, 
    updateNote, 
    deleteNote ,
    createInterview, 
    updateInterview, 
    saveInterviewResult, 
    cancelInterview,
    reopenInterview,
    deleteInterview,
    getNextUp,
    getReminderPageData,
    createPageReminder,
    updatePageReminder,
    setPageReminderStatus,
    snoozePageReminder,
    deletePageReminder,
    restorePageReminder,
};