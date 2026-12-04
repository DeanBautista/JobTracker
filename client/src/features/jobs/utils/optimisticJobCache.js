const CACHE_ROOTS = ["jobs-list", "job-detail", "dashboard", "board", "reminders", "archive-trash"];

const sameId = (left, right) => String(left) === String(right);
const isRemoved = (change) => ["archive", "trash", "purge"].includes(change.type);
const isActive = (job) => !job?.archived && !job?.deletedAt;

function getListFilters(queryKey) {
  try {
    return JSON.parse(queryKey[2] ?? "{}");
  } catch {
    return {};
  }
}

function matchesListFilters(job, filters) {
  if (filters.stage && filters.stage !== "closed" && job.stage !== filters.stage) return false;
  if (filters.stage === "closed" && !["accepted", "rejected", "withdrawn", "ghosted"].includes(job.stage)) return false;
  if (filters.mode && job.mode !== filters.mode) return false;
  if (filters.priority && job.priority !== filters.priority) return false;
  if (filters.source && job.source !== filters.source) return false;
  if (filters.q) {
    const text = `${job.title ?? ""} ${job.company ?? ""}`.toLowerCase();
    if (!text.includes(filters.q.toLowerCase())) return false;
  }
  if (filters.archived === "true" && !job.archived) return false;
  if (filters.archived === "false" && job.archived) return false;
  return true;
}

function updateListData(data, queryKey, change) {
  if (!data || !Array.isArray(data.jobs)) return data;
  const filters = getListFilters(queryKey);
  const page = Number(filters.page ?? 1);
  if (change.type === "replace") {
    const index = data.jobs.findIndex((job) => sameId(job.id, change.tempId));
    if (index < 0) return data;
    const jobs = [...data.jobs];
    jobs[index] = change.job;
    return { ...data, jobs };
  }
  const id = change.jobId ?? change.job?.id;
  const existing = data.jobs.find((job) => sameId(job.id, id));
  const previous = existing ?? change.job ?? {};
  const updated = { ...previous, ...change.patch };
  if (change.type === "add") {
    const matches = isActive(updated) && matchesListFilters(updated, filters);
    if (!matches) return data;
    const jobs = data.jobs.some((job) => sameId(job.id, id)) || page !== 1
      ? data.jobs
      : [updated, ...data.jobs];
    return { ...data, jobs, total: data.total + (existing ? 0 : 1) };
  }

  if (change.type === "archive" || change.type === "trash" || change.type === "purge") {
    if (!existing) return data;
    return { ...data, jobs: data.jobs.filter((job) => !sameId(job.id, id)), total: Math.max(0, data.total - 1) };
  }

  if (change.type === "unarchive" || change.type === "restore") {
    if (!isActive(updated) || !matchesListFilters(updated, filters)) {
      if (!existing) return data;
      return { ...data, jobs: data.jobs.filter((job) => !sameId(job.id, id)), total: Math.max(0, data.total - 1) };
    }
    const jobs = existing
      ? data.jobs.map((job) => (sameId(job.id, id) ? updated : job))
      : page === 1 ? [updated, ...data.jobs] : data.jobs;
    return { ...data, jobs, total: data.total + (existing ? 0 : 1) };
  }

  if (!existing) {
    if (!isActive(updated) || !matchesListFilters(updated, filters)) return data;
    return {
      ...data,
      jobs: page === 1 ? [updated, ...data.jobs] : data.jobs,
      total: data.total + 1,
    };
  }
  if (!isActive(updated) || !matchesListFilters(updated, filters)) {
    return { ...data, jobs: data.jobs.filter((job) => !sameId(job.id, id)), total: Math.max(0, data.total - 1) };
  }
  return { ...data, jobs: data.jobs.map((job) => (sameId(job.id, id) ? updated : job)) };
}

function updateArchiveTrashData(data, queryKey, change) {
  if (!data || !Array.isArray(data.jobs)) return data;
  const view = queryKey[2];
  const page = Number(queryKey[3] ?? 1);
  const id = change.jobId ?? change.job?.id;
  const existing = data.jobs.find((job) => sameId(job.id, id));
  const previous = existing ?? change.job ?? {};
  const updated = { ...previous, ...change.patch };
  const nextView = change.type === "purge"
    ? null
    : updated.deletedAt ? "trash" : updated.archived ? "archive" : null;
  const shouldBeInView = (view === "archive" && nextView === "archive") || (view === "trash" && nextView === "trash");
  const wasInView = Boolean(existing);
  let jobs = data.jobs;
  if (shouldBeInView) {
    if (existing) jobs = data.jobs.map((job) => (sameId(job.id, id) ? updated : job));
    else if (page === 1) jobs = [updated, ...data.jobs];
  } else if (existing) {
    jobs = data.jobs.filter((job) => !sameId(job.id, id));
  }

  const total = data.total + Number(shouldBeInView && !wasInView) - Number(!shouldBeInView && wasInView);
  const counts = data.counts ? { ...data.counts } : data.counts;
  if (counts) {
    const previousView = previous.deletedAt ? "trash" : previous.archived ? "archive" : null;
    if (previousView !== nextView) {
      if (previousView) counts[previousView] = Math.max(0, (counts[previousView] ?? 0) - 1);
      if (nextView) counts[nextView] = (counts[nextView] ?? 0) + 1;
    }
  }
  return { ...data, jobs, total: Math.max(0, total), counts };
}

function updateReminderData(data, change) {
  if (!data) return data;
  if (change.type === "replace") {
    return {
      ...data,
      jobs: Array.isArray(data.jobs)
        ? data.jobs.map((job) => (sameId(job.id, change.tempId) ? change.job : job))
        : data.jobs,
      reminders: Array.isArray(data.reminders)
        ? data.reminders.map((item) => item.applicationId != null && sameId(item.applicationId, change.tempId)
          ? { ...item, applicationId: change.job.id }
          : item)
        : data.reminders,
    };
  }
  const id = change.jobId ?? change.job?.id;
  const patch = change.patch ?? {};
  const shouldRemove = change.type === "trash" || change.type === "purge";
  let jobs = Array.isArray(data.jobs)
    ? data.jobs.flatMap((job) => {
        if (!sameId(job.id, id)) return [job];
        return shouldRemove ? [] : [{ ...job, ...patch }];
      })
    : data.jobs;
  if (change.type === "add" && Array.isArray(jobs) && !jobs.some((job) => sameId(job.id, id))) {
    jobs = [change.job, ...jobs];
  }
  const reminders = Array.isArray(data.reminders)
    ? data.reminders.filter((reminder) => !shouldRemove || !sameId(reminder.applicationId, id))
    : data.reminders;
  return { ...data, jobs, reminders };
}

function updateBoardData(data, change) {
  if (!Array.isArray(data)) return data;
  if (change.type === "replace") {
    return data.map((job) => (sameId(job.id, change.tempId) ? change.job : job));
  }
  const id = change.jobId ?? change.job?.id;
  const existing = data.find((job) => sameId(job.id, id));
  if (change.type === "add") {
    if (!isActive(change.job) || existing) return data;
    return [change.job, ...data];
  }
  if (isRemoved(change)) return data.filter((job) => !sameId(job.id, id));
  if (!existing && (change.type === "restore" || change.type === "unarchive")) {
    return isActive(change.job) ? [change.job, ...data] : data;
  }
  return data.map((job) => (sameId(job.id, id) ? { ...job, ...change.patch } : job));
}

function updateDashboardData(data, change) {
  if (!data || typeof data !== "object") return data;
  if (change.type === "replace") {
    const replace = (value) => {
      if (Array.isArray(value)) {
        return value.map((item) => replace(item));
      }
      if (!value || typeof value !== "object") return value;
      if (sameId(value.id, change.tempId)) return { ...value, ...change.job };
      return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, replace(child)]));
    };
    return replace(data);
  }
  const id = change.jobId ?? change.job?.id;
  const updated = { ...change.job, ...change.patch };
  if ("hasJobs" in data && (change.type === "add" || change.type === "restore" || change.type === "unarchive")) {
    return { ...data, hasJobs: true };
  }
  if (Array.isArray(data.interviews)) {
    return {
      ...data,
      interviews: data.interviews.flatMap((interview) => {
        if (!sameId(interview.jobId, id)) return [interview];
        if (isRemoved(change)) return [];
        return [{
          ...interview,
          ...(updated.title ? { jobTitle: updated.title } : {}),
          ...(updated.company ? { company: updated.company } : {}),
        }];
      }),
    };
  }
  const visit = (value) => {
    if (Array.isArray(value)) {
      return value.flatMap((item) => {
        const jobLike = item && typeof item === "object" && sameId(item.id, id) &&
          ("title" in item || "company" in item || "stage" in item);
        if (jobLike && isRemoved(change)) return [];
        return [visit(item)];
      });
    }
    if (!value || typeof value !== "object") return value;
    const jobLike = sameId(value.id, id) && ("title" in value || "company" in value || "stage" in value);
    return Object.fromEntries(
      Object.entries(jobLike ? { ...value, ...change.patch } : value).map(([key, child]) => [key, visit(child)]),
    );
  };
  return visit(data);
}

const toUserQueryKey = (userId, root) => (Array.isArray(root) ? root : [root, userId]);

export async function beginJobCacheMutation(queryClient, userId, roots = CACHE_ROOTS) {
  if (userId == null) return { snapshots: [], roots: [] };
  const queryKeys = roots.map((root) => toUserQueryKey(userId, root));
  await Promise.all(queryKeys.map((queryKey) => queryClient.cancelQueries({ queryKey })));
  const snapshots = queryKeys.flatMap((queryKey) => queryClient.getQueriesData({ queryKey }));
  return { snapshots, roots: queryKeys };
}

export function applyJobCacheChange(queryClient, userId, change) {
  if (userId == null) return;
  const stageEnteredAt = change.job?.stageEnteredAt;
  const stageEnteredAtTime = stageEnteredAt == null ? NaN : new Date(stageEnteredAt).getTime();
  const normalizedChange =
    change.type === "add" && change.job && !Number.isFinite(stageEnteredAtTime)
      ? { ...change, job: { ...change.job, stageEnteredAt: new Date().toISOString() } }
      : change;
  const jobId = normalizedChange.jobId ?? normalizedChange.job?.id;
  const detailKey = ["job-detail", userId, String(jobId)];
  const knownJob = normalizedChange.job ?? queryClient.getQueryData(detailKey);
  const patch = {
    ...(normalizedChange.type === "archive" ? { archived: true } : {}),
    ...(normalizedChange.type === "trash" ? { deletedAt: new Date().toISOString() } : {}),
    ...(normalizedChange.type === "unarchive" ? { archived: false } : {}),
    ...(normalizedChange.type === "restore" ? { archived: false, deletedAt: null } : {}),
    ...normalizedChange.patch,
  };
  const normalized = { ...normalizedChange, job: knownJob, patch };
  const updateRoot = (root, updater) => {
    const queries = queryClient.getQueriesData({ queryKey: [root, userId] });
    for (const [queryKey, data] of queries) {
      queryClient.setQueryData(queryKey, updater(data, queryKey));
    }
  };

  updateRoot("jobs-list", (data, queryKey) => updateListData(data, queryKey, normalized));
  updateRoot("board", (data) => updateBoardData(data, normalized));
  updateRoot("reminders", (data) => updateReminderData(data, normalized));
  updateRoot("archive-trash", (data, queryKey) => updateArchiveTrashData(data, queryKey, normalized));
  updateRoot("dashboard", (data) => updateDashboardData(data, normalized));

  const detail = queryClient.getQueryData(detailKey);
  if (detail !== undefined) {
    if (isRemoved(normalized)) queryClient.removeQueries({ queryKey: detailKey, exact: true });
    else queryClient.setQueryData(detailKey, { ...detail, ...normalized.patch });
  }
}

export function updateReminderSummaryCaches(queryClient, userId, jobId, reminders) {
  if (userId == null) return;
  const pending = reminders
    .filter((reminder) => String(reminder.applicationId) === String(jobId) && reminder.status === "pending")
    .sort((a, b) => new Date(a.snoozedUntil ?? a.dueAt) - new Date(b.snoozedUntil ?? b.dueAt));
  const first = pending[0];
  const summary = first
    ? {
        label: first.title.replace(/ (?:tomorrow|in 1 hour|soon)$/, " reminder"),
        dueAt: first.snoozedUntil ?? first.dueAt,
        more: pending.length - 1,
      ...(first.interviewAt ? { interviewAt: first.interviewAt } : {}),
      }
    : null;
  const updateJobs = (jobs) =>
    jobs.map((job) => String(job.id) === String(jobId) ? { ...job, reminder: summary } : job);

  for (const root of ["jobs-list", "board", "archive-trash"]) {
    queryClient.setQueriesData({ queryKey: [root, userId] }, (data) => {
      if (Array.isArray(data)) return updateJobs(data);
      return data && Array.isArray(data.jobs) ? { ...data, jobs: updateJobs(data.jobs) } : data;
    });
  }
}

export function rollbackJobCacheMutation(queryClient, context) {
  for (const [queryKey, data] of context?.snapshots ?? []) {
    queryClient.setQueryData(queryKey, data);
  }
}

export async function settleJobCacheMutation(queryClient, userId, roots = CACHE_ROOTS) {
  if (userId == null) return;
  const queryKeys = roots.map((root) => toUserQueryKey(userId, root));
  await Promise.all(
    queryKeys.map((queryKey) => queryClient.invalidateQueries({ queryKey })),
  );
}

