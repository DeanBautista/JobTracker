const knex = require('../db/knex');
const {
  addCalendarDays,
  getUserTimezone,
  localDate,
  localDateTimeToUtc,
  periodRange,
  sqlUtc,
  weekStartDate,
} = require('../utils/timezone');

const FUNNEL_STAGES = ['applied', 'screening', 'interview', 'offer'];
const PIPELINE_STATUSES = ['applied', 'screening', 'interview', 'offer', 'accepted'];
const PIPELINE_SQL = "('applied','screening','interview','offer','accepted')";
const CLOSED_STATUSES = ['rejected', 'withdrawn', 'ghosted'];
const WEEKS = 8;

const FURTHEST = `MAX(CASE h.to_status
  WHEN 'applied' THEN 1 WHEN 'screening' THEN 2 WHEN 'interview' THEN 3
  WHEN 'offer' THEN 4 WHEN 'accepted' THEN 4 ELSE 0 END)`;

const inRange = (query, range) => {
  if (range) {
    query.havingRaw(
      `MIN(CASE WHEN h.to_status IN ${PIPELINE_SQL} THEN h.changed_at END) >= ?
       AND MIN(CASE WHEN h.to_status IN ${PIPELINE_SQL} THEN h.changed_at END) < ?`,
      [range.start, range.end],
    );
  }
  return query;
};

async function funnel(userId, days) {
  const timezone = await getUserTimezone(userId);
  const range = days ? periodRange(new Date(), timezone, days) : null;
  const query = knex('applications as a')
    .join('status_history as h', 'h.application_id', 'a.id')
    .where('a.user_id', userId)
    .whereNull('a.deleted_at')
    .whereNull('a.archived_at')
    .groupBy('a.id')
    .select(knex.raw(`${FURTHEST} AS furthest`));

  const rows = await inRange(query, range && { start: range.currentStart, end: range.currentEnd });
  return FUNNEL_STAGES.map((stage, i) => ({
    stage,
    count: rows.filter((row) => Number(row.furthest) > i).length,
  }));
}

async function weekly(userId) {
  const settings = (await knex('user_settings').where('user_id', userId).first()) ?? {};
  const goal = settings.weekly_goal ?? 5;
  const weekStart = ['sun', 'sunday', 0, '0'].includes(settings.week_start) ? 'sun' : 'mon';
  const timezone = await getUserTimezone(userId);
  const now = new Date();
  const currentWeek = weekStartDate(localDate(now, timezone), weekStart);
  const firstWeek = addCalendarDays(currentWeek, -7 * (WEEKS - 1));
  const rangeStart = sqlUtc(localDateTimeToUtc(firstWeek, '00:00', timezone));
  const rangeEnd = sqlUtc(localDateTimeToUtc(addCalendarDays(currentWeek, 7), '00:00', timezone));

  const firstApplied = knex('applications as a')
    .join('status_history as h', 'h.application_id', 'a.id')
    .where('a.user_id', userId)
    .whereNull('a.deleted_at')
    .whereIn('h.to_status', PIPELINE_STATUSES)
    .groupBy('a.id')
    .havingRaw('MIN(h.changed_at) >= ? AND MIN(h.changed_at) < ?', [rangeStart, rangeEnd])
    .select(knex.raw("DATE_FORMAT(MIN(h.changed_at), '%Y-%m-%dT%H:%i:%sZ') AS firstAt"))
    .as('f');

  const rows = await knex.from(firstApplied);
  const counts = Array(WEEKS).fill(0);
  for (const row of rows) {
    const date = localDate(new Date(row.firstAt), timezone);
    const start = weekStartDate(date, weekStart);
    const daysAgo = Math.round(
      (Date.parse(`${currentWeek}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86_400_000,
    );
    const index = WEEKS - 1 - daysAgo / 7;
    if (Number.isInteger(index) && index >= 0 && index < WEEKS) counts[index] += 1;
  }
  return { goal, counts };
}

async function sources(userId, range) {
  const query = knex('applications as a')
    .join('status_history as h', 'h.application_id', 'a.id')
    .where('a.user_id', userId)
    .whereNull('a.deleted_at')
    .whereNull('a.archived_at')
    .groupBy('a.id')
    .select(
      knex.raw("COALESCE(NULLIF(TRIM(a.source), ''), 'Other') AS source"),
      'a.status',
      knex.raw(`${FURTHEST} AS furthest`),
    );
  const rows = await inRange(query, range && { start: range.currentStart, end: range.currentEnd });

  const bySource = new Map();
  for (const row of rows) {
    const furthest = Number(row.furthest);
    if (furthest < 1) continue;
    const entry = bySource.get(row.source) ?? { name: row.source, total: 0, replies: 0 };
    entry.total += 1;
    if (furthest >= 2 || row.status === 'rejected') entry.replies += 1;
    bySource.set(row.source, entry);
  }
  return [...bySource.values()]
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name))
    .slice(0, 6);
}

async function rejections(userId, range) {
  const query = knex('applications as a')
    .where('a.user_id', userId)
    .whereNull('a.deleted_at')
    .whereNull('a.archived_at')
    .whereIn('a.status', CLOSED_STATUSES)
    .select(knex.raw("COALESCE(a.closed_reason, 'other') AS reason"), 'a.closed_stage');

  if (range) query.where('a.closed_at', '>=', range.currentStart).where('a.closed_at', '<', range.currentEnd);
  const rows = await query;

  const reasonCounts = new Map();
  const stageCounts = new Map();
  for (const row of rows) {
    reasonCounts.set(row.reason, (reasonCounts.get(row.reason) ?? 0) + 1);
    if (row.closed_stage) stageCounts.set(row.closed_stage, (stageCounts.get(row.closed_stage) ?? 0) + 1);
  }
  const reasons = [...reasonCounts]
    .map(([key, count]) => ({ key, count }))
    .sort((a, b) => b.count - a.count);
  const topStage = [...stageCounts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  return { reasons, topStage };
}

async function breakdown(userId, days) {
  const timezone = await getUserTimezone(userId);
  const range = days ? periodRange(new Date(), timezone, days) : null;
  const [bySource, rejected] = await Promise.all([
    sources(userId, range),
    rejections(userId, range),
  ]);
  return { sources: bySource, rejections: rejected };
}

const inWindow = (value, from, to) => {
  if (!value) return false;
  const time = new Date(value).getTime();
  return time >= from.getTime() && time < to.getTime();
};

const countWindow = (rows, start, end) => {
  const applied = rows.filter((row) => inWindow(row.appliedAt, start, end));
  return {
    applied: applied.length,
    replies: applied.filter((row) => Number(row.furthest) >= 2 || row.status === 'rejected').length,
    interviews: rows.filter((row) => inWindow(row.interviewAt, start, end)).length,
    offers: rows.filter((row) => inWindow(row.offerAt, start, end)).length,
  };
};

async function stats(userId, days) {
  const timezone = await getUserTimezone(userId);
  const range = days ? periodRange(new Date(), timezone, days) : null;
  const rows = await knex('applications as a')
    .join('status_history as h', 'h.application_id', 'a.id')
    .where('a.user_id', userId)
    .whereNull('a.deleted_at')
    .whereNull('a.archived_at')
    .groupBy('a.id')
    .select(
      'a.status',
      knex.raw(`${FURTHEST} AS furthest`),
      knex.raw("DATE_FORMAT(MIN(CASE WHEN h.to_status IN ('applied','screening','interview','offer','accepted') THEN h.changed_at END), '%Y-%m-%dT%H:%i:%sZ') AS appliedAt"),
      knex.raw("DATE_FORMAT(MIN(CASE WHEN h.to_status IN ('interview','offer','accepted') THEN h.changed_at END), '%Y-%m-%dT%H:%i:%sZ') AS interviewAt"),
      knex.raw("DATE_FORMAT(MIN(CASE WHEN h.to_status IN ('offer','accepted') THEN h.changed_at END), '%Y-%m-%dT%H:%i:%sZ') AS offerAt"),
    );

  if (!range) return { current: countWindow(rows, new Date(0), new Date()), previous: null };
  return {
    current: countWindow(rows, new Date(`${range.currentStart.replace(' ', 'T')}Z`), new Date(`${range.currentEnd.replace(' ', 'T')}Z`)),
    previous: countWindow(rows, new Date(`${range.previousStart.replace(' ', 'T')}Z`), new Date(`${range.currentStart.replace(' ', 'T')}Z`)),
  };
}

async function hasJobs(userId) {
  const row = await knex('applications')
    .where('user_id', userId)
    .whereNull('deleted_at')
    .whereNull('archived_at')
    .first('id');
  return Boolean(row);
}

async function upcomingInterviews(userId) {
  return knex('interviews as i')
    .join('applications as a', 'a.id', 'i.application_id')
    .join('companies as c', 'c.id', 'a.company_id')
    .where('a.user_id', userId)
    .whereNull('a.deleted_at')
    .whereNull('a.archived_at')
    .where('i.outcome', 'scheduled')
    .where('i.scheduled_at', '>=', knex.fn.now())
    .whereRaw('i.scheduled_at <= DATE_ADD(NOW(), INTERVAL 7 DAY)')
    .orderBy('i.scheduled_at')
    .select(
      'i.id',
      'a.id as jobId',
      'a.title as jobTitle',
      'c.name as company',
      'i.round_type as type',
      'i.mode',
      'i.timezone',
      knex.raw("DATE_FORMAT(i.scheduled_at, '%Y-%m-%dT%H:%i:%sZ') AS startsAt"),
    );
}

module.exports = { funnel, weekly, breakdown, stats, hasJobs, upcomingInterviews };
