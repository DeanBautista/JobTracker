jest.unmock('../models/jobDetailModel');

describe('job detail model reminders page', () => {
  test('excludes reminders linked to deleted or archived jobs', async () => {
    const queries = [];
    const rowsByTable = {
      'reminders as r': [],
      'applications as a': [],
      user_settings: undefined,
    };
    const fakeKnex = (table) => {
      const query = { table, whereNull: [] };
      queries.push(query);

      const builder = {
        leftJoin: () => builder,
        join: () => builder,
        where: () => builder,
        whereNot: () => builder,
        whereNull: (column) => {
          query.whereNull.push(column);
          return builder;
        },
        select: () => builder,
        orderBy: () => builder,
        orderByRaw: () => builder,
        first: () => builder,
        then: (resolve, reject) => Promise.resolve(rowsByTable[table]).then(resolve, reject),
      };

      return builder;
    };
    fakeKnex.raw = jest.fn();
    jest.doMock('../db/knex', () => fakeKnex);

    let model;
    jest.isolateModules(() => {
      model = require('../models/jobDetailModel');
    });

    const result = await model.getReminderPageData(147);
    const reminderQuery = queries.find(({ table }) => table === 'reminders as r');

    expect(result).toEqual({ reminders: [], jobs: [] });
    expect(reminderQuery.whereNull).toEqual(expect.arrayContaining(['a.deleted_at', 'a.archived_at']));
  });
});
