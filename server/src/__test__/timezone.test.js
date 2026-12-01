const {
  calendarDaysBetween,
  dayRange,
  localDateTimeToUtc,
  periodRange,
  weekStartDate,
} = require('../utils/timezone');

describe('timezone date calculations', () => {
  test('converts a local wall time to the matching UTC instant', () => {
    expect(localDateTimeToUtc('2026-12-02', '09:00', 'Asia/Manila').toISOString())
      .toBe('2026-12-02T01:00:00.000Z');
  });

  test('resolves daylight-saving gaps forward and repeated times to the earlier instant', () => {
    expect(localDateTimeToUtc('2026-03-08', '02:30', 'America/Los_Angeles').toISOString())
      .toBe('2026-03-08T10:30:00.000Z');
    expect(localDateTimeToUtc('2026-11-01', '01:30', 'America/Los_Angeles').toISOString())
      .toBe('2026-11-01T08:30:00.000Z');
  });

  test('day boundaries follow DST in the selected timezone', () => {
    const range = dayRange(new Date('2026-03-08T16:30:00Z'), 'America/Los_Angeles');
    expect(range).toEqual({ start: '2026-03-08 08:00:00', end: '2026-03-09 07:00:00' });
  });

  test('calendar day differences use local dates rather than elapsed 24-hour periods', () => {
    expect(calendarDaysBetween(
      '2026-12-01T16:00:00Z',
      new Date('2026-12-02T15:00:00Z'),
      'Asia/Manila',
    )).toBe(0);
    expect(calendarDaysBetween(
      '2026-12-01T15:59:00Z',
      new Date('2026-12-02T15:00:00Z'),
      'Asia/Manila',
    )).toBe(1);
  });

  test('period ranges start and end at user-local midnight', () => {
    expect(periodRange(new Date('2026-12-01T16:00:00Z'), 'Asia/Manila', 30)).toEqual({
      currentStart: '2026-11-02 16:00:00',
      currentEnd: '2026-12-02 16:00:00',
      previousStart: '2026-10-03 16:00:00',
    });
  });

  test('week starts respect Sunday and Monday settings', () => {
    expect(weekStartDate('2026-11-29', 'sun')).toBe('2026-11-29');
    expect(weekStartDate('2026-11-29', 'mon')).toBe('2026-11-23');
  });
});
