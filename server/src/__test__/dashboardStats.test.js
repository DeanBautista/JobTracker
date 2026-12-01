const { countWindow } = require('../utils/dashboardStats');

describe('dashboard stats windows', () => {
  test('counts all-time application, response, interview and offer data without a current-time cutoff', () => {
    const stats = countWindow(
      [{
        status: 'offer',
        furthest: 4,
        appliedAt: '2026-12-02T00:30:00Z',
        interviewAt: '2026-12-02T00:30:00Z',
        offerAt: '2026-12-02T00:30:00Z',
      }],
      new Date('1970-01-01T00:00:00Z'),
    );

    expect(stats).toEqual({ applied: 1, replies: 1, interviews: 1, offers: 1 });
  });

  test('keeps bounded date ranges exclusive of their end', () => {
    const stats = countWindow(
      [{
        status: 'offer',
        furthest: 4,
        appliedAt: '2026-12-02T00:30:00Z',
        interviewAt: '2026-12-02T00:30:00Z',
        offerAt: '2026-12-02T00:30:00Z',
      }],
      new Date('2026-12-01T00:00:00Z'),
      new Date('2026-12-02T00:30:00Z'),
    );

    expect(stats).toEqual({ applied: 0, replies: 0, interviews: 0, offers: 0 });
  });
});
