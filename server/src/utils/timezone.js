const knex = require('../db/knex');

const pad = (value) => String(value).padStart(2, '0');

function isValidTimezone(timezone) {
  if (typeof timezone !== 'string' || !timezone.trim()) return false;
  try {
    new Intl.DateTimeFormat('en', { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}

async function getUserTimezone(userId) {
  const settings = await knex('user_settings').where('user_id', userId).first('timezone');
  return isValidTimezone(settings?.timezone) ? settings.timezone : 'UTC';
}

function dateTimeParts(value, timezone) {
  const date = value instanceof Date ? value : new Date(value);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  return Object.fromEntries(parts.filter((part) => part.type !== 'literal').map(({ type, value: part }) => [type, part]));
}

function localDate(value, timezone) {
  const parts = dateTimeParts(value, timezone);
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function addCalendarDays(date, days) {
  const [year, month, day] = date.split('-').map(Number);
  const result = new Date(Date.UTC(year, month - 1, day + days));
  return `${result.getUTCFullYear()}-${pad(result.getUTCMonth() + 1)}-${pad(result.getUTCDate())}`;
}

function localDateTimeToUtc(date, time, timezone) {
  const [year, month, day] = date.split('-').map(Number);
  const [hour, minute] = time.split(':').map(Number);
  const target = Date.UTC(year, month - 1, day, hour, minute);
  const representedAsUtc = (parts) => Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour),
    Number(parts.minute),
  );
  const offsets = new Set(
    [-36, 0, 36].map((hours) => {
      const sample = target + hours * 3_600_000;
      return representedAsUtc(dateTimeParts(new Date(sample), timezone)) - sample;
    }),
  );
  const candidates = [...offsets].map((offset) => target - offset);
  const exact = candidates.filter((candidate) =>
    representedAsUtc(dateTimeParts(new Date(candidate), timezone)) === target,
  );
  if (exact.length) return new Date(Math.min(...exact));

  const after = candidates
    .map((candidate) => ({
      candidate,
      difference: representedAsUtc(dateTimeParts(new Date(candidate), timezone)) - target,
    }))
    .filter(({ difference }) => difference > 0)
    .sort((a, b) => a.difference - b.difference || a.candidate - b.candidate);
  if (after.length) return new Date(after[0].candidate);
  return new Date(Math.max(...candidates));
}

const sqlUtc = (value) => value.toISOString().slice(0, 19).replace('T', ' ');

function midnightUtc(date, timezone) {
  return sqlUtc(localDateTimeToUtc(date, '00:00', timezone));
}

function dayRange(now, timezone) {
  const today = localDate(now, timezone);
  return {
    start: midnightUtc(today, timezone),
    end: midnightUtc(addCalendarDays(today, 1), timezone),
  };
}

function periodRange(now, timezone, days) {
  const today = localDate(now, timezone);
  const end = addCalendarDays(today, 1);
  const currentStart = addCalendarDays(today, 1 - days);
  return {
    currentStart: midnightUtc(currentStart, timezone),
    currentEnd: midnightUtc(end, timezone),
    previousStart: midnightUtc(addCalendarDays(currentStart, -days), timezone),
  };
}

function weekStartDate(date, weekStart = 'mon') {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  const startDay = weekStart === 'sun' ? 0 : 1;
  return addCalendarDays(date, -((weekday - startDay + 7) % 7));
}

function calendarDaysBetween(start, end = new Date(), timezone = 'UTC') {
  const startDate = localDate(start, timezone);
  const endDate = localDate(end, timezone);
  const toUtcDay = (date) => {
    const [year, month, day] = date.split('-').map(Number);
    return Date.UTC(year, month - 1, day);
  };
  return Math.round((toUtcDay(endDate) - toUtcDay(startDate)) / 86_400_000);
}

module.exports = {
  isValidTimezone,
  getUserTimezone,
  localDate,
  addCalendarDays,
  localDateTimeToUtc,
  sqlUtc,
  dayRange,
  periodRange,
  weekStartDate,
  calendarDaysBetween,
};
