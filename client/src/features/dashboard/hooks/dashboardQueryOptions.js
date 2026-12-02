export const dashboardQueryKeys = {
  all: (userId) => ["dashboard", userId],
  hasJobs: (userId) => ["dashboard", userId, "has-jobs"],
  stats: (userId, range) => ["dashboard", userId, "stats", range],
  funnel: (userId, range) => ["dashboard", userId, "funnel", range],
  breakdown: (userId, range) => ["dashboard", userId, "breakdown", range],
  weekly: (userId) => ["dashboard", userId, "weekly"],
  upcomingInterviews: (userId) => ["dashboard", userId, "upcoming-interviews"],
};

export const dashboardQueryOptions = {
  staleTime: 5 * 60 * 1000,
  gcTime: 30 * 60 * 1000,
  retry: false,
};
