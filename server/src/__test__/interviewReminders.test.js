const {
  buildInterviewReminderRows,
  syncInterviewReminders,
} = require('../utils/interviewReminders');

describe('interview reminders', () => {
  test('creates an immediate reminder when all lead-time reminders have passed', () => {
    const rows = buildInterviewReminderRows(
      7,
      12,
      31,
      'technical',
      '2026-12-01 10:30:00',
      new Date('2026-12-01T10:00:05Z'),
    );

    expect(rows).toEqual([
      {
        user_id: 7,
        application_id: 12,
        interview_id: 31,
        title: 'Technical interview reminder',
        due_at: '2026-12-01 10:00:05',
        origin: 'auto_interview',
      },
    ]);
  });

  test('creates only the next reminder for an interview more than a day away', () => {
    const rows = buildInterviewReminderRows(
      7,
      12,
      31,
      'technical',
      '2026-12-03 10:00:00',
      new Date('2026-12-01T09:00:00Z'),
    );

    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      title: 'Technical interview reminder',
      due_at: '2026-12-02 10:00:00',
    });
  });

  test('does not create reminders for interviews that have already started', () => {
    const rows = buildInterviewReminderRows(
      7,
      12,
      31,
      'technical',
      '2026-12-01 09:00:00',
      new Date('2026-12-01T10:00:00Z'),
    );

    expect(rows).toEqual([]);
  });

  test('deletes reminders from the old schedule before inserting replacements', async () => {
    const operations = [];
    const trx = (table) => {
      const filters = [];
      const query = {
        where: (...args) => {
          filters.push(['where', ...args]);
          return query;
        },
        whereNot: (...args) => {
          filters.push(['whereNot', ...args]);
          return query;
        },
        update: async (values) => operations.push({ type: 'update', table, filters, values }),
        del: async () => operations.push({ type: 'delete', table, filters }),
        insert: async (rows) => operations.push({ type: 'insert', table, rows }),
      };
      return query;
    };

    await syncInterviewReminders(
      trx,
      7,
      12,
      31,
      'technical',
      '2026-12-02 10:00:00',
      { replaceExisting: true, now: new Date('2026-12-01T09:00:00Z') },
    );

    expect(operations[0]).toMatchObject({
      type: 'delete',
      table: 'reminders',
    });
    expect(operations[0].filters).toEqual([
      ['where', { interview_id: 31, origin: 'auto_interview' }],
    ]);
    expect(operations[1]).toMatchObject({
      type: 'insert',
      table: 'reminders',
      rows: [
        expect.objectContaining({ title: 'Technical interview reminder' }),
      ],
    });
    expect(operations[1].rows).toHaveLength(1);
  });
});
