const { filterRemindersByPreferences } = require('../utils/reminderPreferences');

const reminders = [
  { id: '1', origin: 'manual' },
  { id: '2', origin: 'auto_interview' },
  { id: '3', origin: 'auto_deadline' },
  { id: '4', origin: 'auto_stale' },
  { id: '5', origin: 'other' },
];

describe('filterRemindersByPreferences', () => {
  test('hides disabled reminder categories while keeping enabled and unknown origins', () => {
    const filtered = filterRemindersByPreferences(reminders, {
      reminder_due: false,
      interview_soon: true,
      deadline_near: false,
      stale_job: true,
    });

    expect(filtered.map(({ id }) => id)).toEqual(['2', '4', '5']);
  });

  test('keeps all reminder types enabled when preferences are missing', () => {
    expect(filterRemindersByPreferences(reminders).map(({ id }) => id)).toEqual([
      '1',
      '2',
      '3',
      '4',
      '5',
    ]);
  });
});
