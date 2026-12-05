import { isClosedStage } from "@/features/board/utils/boardStages";

const CACHE_ROOTS = ["jobs-list", "job-detail", "dashboard", "board", "reminders", "archive-trash"];
const NON_CHIP_ORIGINS = ['auto_deadline'];

const STAGE_ORDER = ["wishlist", "applied", "screening", "interview", "offer", "accepted", "rejected", "withdrawn", "ghosted"];
const PRIORITY_ORDER = ["low", "medium", "high"];


const sameId = (left, right) => String(left) === String(right);
const isRemoved = (change) => ["archive", "trash", "purge"].includes(change.type);
const isActive = (job) => Boolean(job?.id != null && job?.stage && !job.archived && !job.deletedAt);

// Same precision as the server, so jobs changed together sort the same way.
export const nowIso = () => `${new Date().toISOString().slice(0, 19)}Z`;

export function getJobPatch(type, job, at = nowIso()) {
  switch (type) {
    case "archive": return { archived: true, archivedAt: at };
    case "unarchive": return { archived: false, archivedAt: null };
    case "trash": return { deletedAt: at, daysLeft: 30 };
    // The server keeps archived_at on restore.
    case "restore": return { archived: Boolean(job?.archivedAt), deletedAt: null, daysLeft: null };
    default: return {};
  }
}

const tabOf = (job) => (job.deletedAt ? "trash" : job.archived || job.archivedAt ? "archive" : null);

function getListFilters(queryKey) {
  try {
    return JSON.parse(queryKey[2] ?? "{}");
  } catch {
    return {};
  }
}

function getUnfilteredActiveJobTotal(queryClient, userId) {
  const allowedFilters = new Set(["archived", "sort", "dir", "page", "size"]);
  const totals = queryClient.getQueriesData({ queryKey: ["jobs-list", userId] })
    .filter(([queryKey, data]) => {
      const filters = getListFilters(queryKey);
      return filters.archived !== "true" &&
        Object.keys(filters).every((key) => allowedFilters.has(key)) &&
        Number.isFinite(data?.total);
    })
    .map(([, data]) => data.total);
  return totals.length ? Math.max(...totals) : null;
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
  if (!data || !Array.isArray(data.jobs) || change.type !== "replace") return data;
  const index = data.jobs.findIndex((job) => sameId(job.id, change.tempId));
  if (index < 0) return data;
  const jobs = [...data.jobs];
  jobs[index] = change.job;
  return { ...data, jobs };
}

function updateArchiveTrashData(data, queryKey, change) {
  if (!data || !Array.isArray(data.jobs)) return data;
  const [, , view, pageKey, sizeKey] = queryKey;
  const page = Number(pageKey) || 1;
  const size = Number(sizeKey) || 10;
  const id = change.jobId ?? change.job?.id;
  const existing = data.jobs.find((job) => sameId(job.id, id));
  const previous = existing ?? change.job;
  if (!previous) return data;

  const updated = { ...previous, ...change.patch };
  const from = tabOf(previous);
  const to = change.type === "purge" ? null : tabOf(updated);

  let jobs = data.jobs;
  if (to !== view) {
    if (existing) jobs = jobs.filter((job) => !sameId(job.id, id));
  } else if (existing) {
    jobs = jobs.map((job) => (sameId(job.id, id) ? updated : job));
  } else if (from !== to && page === 1 && updated.title) {
    // Same order as the server (date DESC, id DESC), never longer than the page.
    const field = view === "trash" ? "deletedAt" : "archivedAt";
    jobs = [...jobs, updated]
      .sort((a, b) => new Date(b[field]) - new Date(a[field]) || Number(b.id) - Number(a.id))
      .slice(0, size);
  }

  if (from === to) return { ...data, jobs };

  const counts = data.counts ? { ...data.counts } : data.counts;
  if (counts) {
    if (from) counts[from] = Math.max(0, (counts[from] ?? 0) - 1);
    if (to) counts[to] = (counts[to] ?? 0) + 1;
  }
  const total = Math.max(0, data.total + Number(to === view) - Number(from === view));
  return { ...data, jobs, total, counts };
}

// Fills gaps on a page with rows from the next cached page.
export function fillTrashPages(queryClient, userId) {
  const keys = queryClient
    .getQueriesData({ queryKey: ["archive-trash", userId] })
    .map(([key]) => key)
    .sort((a, b) => a[3] - b[3]);

  for (const key of keys) {
    const [root, owner, view, page, size] = key;
    const nextKey = [root, owner, view, page + 1, size];
    const data = queryClient.getQueryData(key);
    const next = queryClient.getQueryData(nextKey);
    if (!data?.jobs || !next?.jobs) continue;

    const need = Math.min(size, data.total - (page - 1) * size) - data.jobs.length;
    if (need <= 0) continue;

    const moved = next.jobs
      .filter((job) => !data.jobs.some((current) => sameId(current.id, job.id)))
      .slice(0, need);

    queryClient.setQueryData(key, { ...data, jobs: [...data.jobs, ...moved] });
    queryClient.setQueryData(nextKey, {
      ...next,
      jobs: next.jobs.filter((job) => !moved.includes(job)),
    });
  }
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
    // Place the new card below every card already in its column.
    const positions = data
      .filter((job) => job.stage === change.job.stage)
      .map((job) => Number(job.position))
      .filter(Number.isFinite);
    const position = positions.length ? Math.max(...positions) + 1000 : 0;
    return [...data, { ...change.job, position }];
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

const FUNNEL_STAGES = ["applied", "screening", "interview", "offer"];
const STAGE_RANK = {
  wishlist: -1,
  applied: 0,
  screening: 1,
  interview: 2,
  offer: 3,
  accepted: 3,
  rejected: 0,
  withdrawn: 0,
  ghosted: 0,
};
const REJECTION_STAGES = new Set(["rejected", "withdrawn", "ghosted"]);
const EMPTY_STATS = { current: { applied: 0, replies: 0, interviews: 0, offers: 0 }, previous: null };
const EMPTY_FUNNEL = { steps: FUNNEL_STAGES.map((stage) => ({ stage, count: 0 })) };
const EMPTY_BREAKDOWN = { sources: [], rejections: { reasons: [], topStage: null } };

function getRangeWindow(range, now) {
  const days = Number(range);
  if (!Number.isFinite(days) || days <= 0) return null;
  const end = now.getTime();
  return { start: end - days * 86_400_000, end };
}

function isInWindow(value, window) {
  if (!window) return true;
  const time = value == null ? NaN : new Date(value).getTime();
  return Number.isFinite(time) && time >= window.start && time < window.end;
}

function getStageRank(job) {
  return REJECTION_STAGES.has(job?.stage)
    ? STAGE_RANK[job.closedStage] ?? 0
    : STAGE_RANK[job?.stage] ?? -1;
}

// These are temporary projections from each job's current stage; the server's history-based aggregates replace them on settle.
function dashboardContribution(job, range, now, rankOverride) {
  if (!job || !isActive(job)) return null;
  const stage = job.stage;
  const rank = rankOverride ?? getStageRank(job);
  if (rank < 0 && !REJECTION_STAGES.has(stage)) return null;
  const appliedAt = job.appliedAt ?? job.stageEnteredAt;
  const stageAt = job.stageEnteredAt ?? appliedAt;
  const currentWindow = getRangeWindow(range, now);
  const previousWindow = currentWindow
    ? { start: currentWindow.start - (currentWindow.end - currentWindow.start), end: currentWindow.start }
    : null;
  const withinCurrent = isInWindow(appliedAt, currentWindow);
  const withinPrevious = isInWindow(appliedAt, previousWindow);
  const replies = rank >= 1 || stage === "rejected";
  const interviews = rank >= 2;
  const offers = rank >= 3;
  const inFunnel = rank >= 0;
  const source = job.source?.trim() || "Other";
  const closedReason = REJECTION_STAGES.has(stage) ? job.closedReason ?? "other" : null;

  return {
    rank,
    current: withinCurrent
      ? { applied: 1, replies: Number(replies), interviews: Number(interviews), offers: Number(offers) }
      : { applied: 0, replies: 0, interviews: 0, offers: 0 },
    previous: withinPrevious
      ? { applied: 1, replies: Number(replies), interviews: Number(interviews), offers: Number(offers) }
      : { applied: 0, replies: 0, interviews: 0, offers: 0 },
    source: inFunnel && withinCurrent ? { name: source, total: 1, replies: Number(replies) } : null,
    rejection: closedReason && isInWindow(job.closedDate ?? stageAt, currentWindow) ? closedReason : null,
    weeklyAt: inFunnel ? appliedAt : null,
  };
}

function applyDelta(value, previous, next, fields) {
  const result = { ...value };
  for (const field of fields) {
    result[field] = Math.max(0, (result[field] ?? 0) + (next?.[field] ?? 0) - (previous?.[field] ?? 0));
  }
  return result;
}

function updateDashboardAggregates(queryClient, userId, previousJob, nextJob) {
  const now = new Date();
  const contributions = (range) => {
    const previous = dashboardContribution(previousJob, range, now);
    const nextRank = nextJob ? Math.max(previous?.rank ?? -1, getStageRank(nextJob)) : -1;
    return [previous, dashboardContribution(nextJob, range, now, nextRank)];
  };

  const updateQuery = (key, updater, seed) => {
    const queries = queryClient.getQueriesData({ queryKey: key });
    if (queries.length === 0 && seed) {
      if (["stats", "funnel", "breakdown"].includes(key[2])) {
        for (const range of ["all", "30", "90"]) {
          const queryKey = [...key, range];
          queryClient.setQueryData(queryKey, updater(seed, queryKey));
        }
      } else {
        queryClient.setQueryData(key, updater(seed, key));
      }
      return;
    }
    for (const [queryKey, data] of queries) {
      queryClient.setQueryData(queryKey, updater(data, queryKey));
    }
  };

  updateQuery(
    ["dashboard", userId, "funnel"],
    (data, queryKey) => {
      if (!data || !Array.isArray(data.steps)) return data;
      const [previousContribution, nextContribution] = contributions(queryKey[3]);
      const oldRank = previousContribution?.rank ?? -1;
      const newRank = nextContribution ? Math.max(oldRank, nextContribution.rank) : -1;
      return {
        ...data,
        steps: data.steps.map((step, index) => {
          const threshold = index;
          const previousCount = oldRank >= threshold ? 1 : 0;
          const nextCount = newRank >= threshold ? 1 : 0;
          return { ...step, count: Math.max(0, step.count + nextCount - previousCount) };
        }),
      };
    },
    EMPTY_FUNNEL,
  );

  updateQuery(
    ["dashboard", userId, "stats"],
    (data, queryKey) => {
      if (!data?.current) return data;
      const [previous, next] = contributions(queryKey[3]);
      return {
        ...data,
        current: applyDelta(data.current, previous?.current, next?.current, ["applied", "replies", "interviews", "offers"]),
        ...(data.previous
          ? { previous: applyDelta(data.previous, previous?.previous, next?.previous, ["applied", "replies", "interviews", "offers"]) }
          : {}),
      };
    },
    EMPTY_STATS,
  );

  updateQuery(
    ["dashboard", userId, "breakdown"],
    (data, queryKey) => {
      if (!data?.sources || !data?.rejections) return data;
      const [previous, next] = contributions(queryKey[3]);
      const sources = new Map(data.sources.map((row) => [row.name, { ...row }]));
      for (const [contribution, direction] of [[previous?.source, -1], [next?.source, 1]]) {
        if (!contribution) continue;
        const row = sources.get(contribution.name) ?? { name: contribution.name, total: 0, replies: 0 };
        row.total = Math.max(0, row.total + direction * contribution.total);
        row.replies = Math.max(0, row.replies + direction * contribution.replies);
        if (row.total === 0) sources.delete(contribution.name);
        else sources.set(contribution.name, row);
      }
      const reasons = new Map(data.rejections.reasons.map((row) => [row.key, { ...row }]));
      for (const [reason, direction] of [[previous?.rejection, -1], [next?.rejection, 1]]) {
        if (!reason) continue;
        const row = reasons.get(reason) ?? { key: reason, count: 0 };
        row.count = Math.max(0, row.count + direction);
        if (row.count === 0) reasons.delete(reason);
        else reasons.set(reason, row);
      }
      const reasonRows = [...reasons.values()].sort((a, b) => b.count - a.count);
      return {
        ...data,
        sources: [...sources.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name)).slice(0, 6),
        rejections: {
          reasons: reasonRows,
          topStage: reasonRows.length ? data.rejections.topStage : null,
        },
      };
    },
    EMPTY_BREAKDOWN,
  );

  updateQuery(
    ["dashboard", userId, "weekly"],
    (data) => {
      if (!data || !Array.isArray(data.counts)) return data;
      if (previousJob && nextJob) return data;
      const counts = [...data.counts];
      const weekIndex = (value) => {
        if (!value) return -1;
        const timestamp = new Date(value).getTime();
        if (!Number.isFinite(timestamp)) return -1;
        const startOfWeek = (date) => {
          const start = new Date(date);
          start.setUTCHours(0, 0, 0, 0);
          start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7));
          return start.getTime();
        };
        const weeksAgo = Math.round((startOfWeek(now) - startOfWeek(new Date(timestamp))) / (7 * 86_400_000));
        const index = counts.length - 1 - weeksAgo;
        return index >= 0 && index < counts.length ? index : -1;
      };
      const oldIndex = weekIndex(previousJob && dashboardContribution(previousJob, "all", now)?.weeklyAt);
      const newIndex = weekIndex(nextJob && dashboardContribution(nextJob, "all", now)?.weeklyAt);
      if (oldIndex >= 0) counts[oldIndex] = Math.max(0, counts[oldIndex] - 1);
      if (newIndex >= 0) counts[newIndex] += 1;
      return { ...data, counts };
    },
    { goal: 5, counts: Array(8).fill(0) },
  );
}

const toUserQueryKey = (userId, root) => (Array.isArray(root) ? root : [root, userId]);

export async function beginJobCacheMutation(queryClient, userId, roots = CACHE_ROOTS) {
  if (userId == null) return { snapshots: [], roots: [] };
  const queryKeys = roots.map((root) => toUserQueryKey(userId, root));
  await Promise.all(queryKeys.map((queryKey) => queryClient.cancelQueries({ queryKey })));
  const snapshots = queryKeys.flatMap((queryKey) => queryClient.getQueriesData({ queryKey }));
  return { snapshots, roots: queryKeys };
}

const orderRank = (order, value) => {
  const index = order.indexOf(value);
  return index < 0 ? order.length : index;
};
const timeValue = (value) => {
  const time = value == null ? NaN : new Date(value).getTime();
  return Number.isFinite(time) ? time : -Infinity; // NULL sorts first in MySQL ASC
};
const textValue = (value) => String(value ?? "").toLowerCase();

function sortValue(job, sort) {
  switch (sort) {
    case "title": return textValue(job.title);
    case "company": return textValue(job.company);
    case "stage": return orderRank(STAGE_ORDER, job.stage);
    case "priority": return orderRank(PRIORITY_ORDER, job.priority);
    case "days": return timeValue(job.stageEnteredAt);
    case "added": return job.createdAt ? timeValue(job.createdAt) : Infinity;
    default: return timeValue(job.appliedAt);
  }
}

// Mirrors the server's ORDER BY: the sort column ("days" is flipped), then id DESC.
function compareJobs(a, b, sort, dir) {
  const x = sortValue(a, sort);
  const y = sortValue(b, sort);
  const primary = x < y ? -1 : x > y ? 1 : 0;
  if (primary !== 0) {
    const descending = sort === "days" ? dir === "asc" : dir === "desc";
    return descending ? -primary : primary;
  }
  const byId = Number(b.id) - Number(a.id);
  return Number.isFinite(byId) ? Math.sign(byId) : 0;
}

// `rows` is a Map of page number -> jobs, ascending, for one list (same filters/sort/size).
function removeFromPages(rows, page, id) {
  rows.set(page, rows.get(page).filter((job) => !sameId(job.id, id)));
  // The page is one short: pull the first row of each following cached page up.
  let k = page;
  while (rows.has(k + 1) && rows.get(k + 1).length > 0) {
    const [first, ...rest] = rows.get(k + 1);
    rows.set(k, [...rows.get(k), first]);
    rows.set(k + 1, rest);
    k += 1;
  }
}

function insertIntoPages(rows, job, sort, dir, size) {
  for (const page of rows.keys()) {
    const list = rows.get(page);
    if (list.length === 0) continue;
    const beforeLast = compareJobs(job, list[list.length - 1], sort, dir) < 0;
    const afterFirst = compareJobs(job, list[0], sort, dir) > 0;
    const previousKnown = page === 1 || rows.has(page - 1);
    // Insert only where we are sure the job belongs; otherwise let the refetch place it.
    const belongsHere = beforeLast ? previousKnown || afterFirst : list.length < size;
    if (!belongsHere) continue;

    const index = list.findIndex((item) => compareJobs(job, item, sort, dir) < 0);
    rows.set(page, index === -1 ? [...list, job] : [...list.slice(0, index), job, ...list.slice(index)]);

    // Keep every page at `size`: the overflow moves to the front of the next cached page.
    let k = page;
    while (rows.get(k).length > size) {
      const current = rows.get(k);
      const overflow = current[current.length - 1];
      rows.set(k, current.slice(0, -1));
      if (!rows.has(k + 1)) break;
      rows.set(k + 1, [overflow, ...rows.get(k + 1)]);
      k += 1;
    }
    return;
  }
}

function applyToListGroup(queryClient, pages, change) {
  const filters = getListFilters(pages[0].queryKey);
  const sort = filters.sort ?? "added";
  const dir = filters.dir ?? "desc";
  const size = Number(filters.size) || 10;
  const id = change.jobId ?? change.job?.id;

  const rows = new Map(pages.map(({ page, data }) => [page, [...data.jobs]]));
  let existing = null;
  let existingPage = null;
  for (const page of rows.keys()) {
    existing = rows.get(page).find((job) => sameId(job.id, id));
    if (existing) { existingPage = page; break; }
  }

  const updated = { ...(existing ?? change.job ?? {}), ...change.patch };
  const belongs = !isRemoved(change) && isActive(updated) && matchesListFilters(updated, filters);

  let totalDelta = 0;
  if (existing && !belongs) totalDelta = -1;
  else if (!existing && belongs) totalDelta = 1;
  else if (!existing) return;

  if (existing && belongs && compareJobs(existing, updated, sort, dir) === 0) {
    rows.set(existingPage, rows.get(existingPage).map((job) => (sameId(job.id, id) ? updated : job)));
  } else {
    if (existing) removeFromPages(rows, existingPage, id);
    if (belongs) insertIntoPages(rows, updated, sort, dir, size);
  }

  for (const { queryKey, data, page } of pages) {
    const jobs = rows.get(page);
    const same = jobs.length === data.jobs.length && jobs.every((job, i) => job === data.jobs[i]);
    if (same && totalDelta === 0) continue;
    queryClient.setQueryData(queryKey, { ...data, jobs, total: Math.max(0, data.total + totalDelta) });
  }
}

function updateJobsListCaches(queryClient, userId, change) {
  const groups = new Map();
  for (const [queryKey, data] of queryClient.getQueriesData({ queryKey: ["jobs-list", userId] })) {
    if (!data || !Array.isArray(data.jobs)) continue;
    const { page, ...rest } = getListFilters(queryKey);
    const key = JSON.stringify(rest);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ queryKey, data, page: Number(page) || 1 });
  }
  for (const pages of groups.values()) {
    pages.sort((a, b) => a.page - b.page);
    applyToListGroup(queryClient, pages, change);
  }
}

export function applyJobCacheChange(queryClient, userId, change) {
  if (userId == null) return;
  const sourceJob = change.job ?? queryClient.getQueryData(["job-detail", userId, String(change.jobId ?? change.job?.id)]);
  const stageChanged = change.type === "update" && change.patch?.stage != null &&
    sourceJob?.stage !== change.patch.stage;
  const stageEnteredAt = stageChanged ? change.patch.stageEnteredAt ?? new Date().toISOString() : change.job?.stageEnteredAt;
  const stageEnteredAtTime = stageEnteredAt == null ? NaN : new Date(stageEnteredAt).getTime();
  const normalizedChange =
    (change.type === "add" || stageChanged) && (change.job || sourceJob) && !Number.isFinite(stageEnteredAtTime)
      ? { ...change, job: { ...(change.job ?? sourceJob), stageEnteredAt: new Date().toISOString() } }
      : stageChanged
        ? { ...change, job: { ...(change.job ?? sourceJob), stageEnteredAt } }
      : change;
  const jobId = normalizedChange.jobId ?? normalizedChange.job?.id;
  const detailKey = ["job-detail", userId, String(jobId)];
  const currentJob = normalizedChange.job ?? sourceJob ?? queryClient.getQueryData(detailKey);
  const patch = {
    ...getJobPatch(normalizedChange.type, currentJob, change.at),
    ...(stageChanged ? { stageEnteredAt } : {}),
    ...normalizedChange.patch,
  };
  const normalized = { ...normalizedChange, job: currentJob, patch };
  const updateRoot = (root, updater) => {
    const queries = queryClient.getQueriesData({ queryKey: [root, userId] });
    for (const [queryKey, data] of queries) {
      queryClient.setQueryData(queryKey, updater(data, queryKey));
    }
  };

  if (normalized.type === "replace") {
    updateRoot("jobs-list", (data, queryKey) => updateListData(data, queryKey, normalized));
  } else {
    updateJobsListCaches(queryClient, userId, normalized);
  }
  updateRoot("board", (data) => updateBoardData(data, normalized));
  updateRoot("reminders", (data) => updateReminderData(data, normalized));
  updateRoot("archive-trash", (data, queryKey) => updateArchiveTrashData(data, queryKey, normalized));
  updateRoot("dashboard", (data) => updateDashboardData(data, normalized));
  const previousJob = change.type === "add" ? null : sourceJob;
  const nextJob = isRemoved(normalized)
    ? null
    : change.type === "add"
    ? normalized.job
    : previousJob
      ? { ...previousJob, ...normalized.patch, ...(stageChanged ? { stageEnteredAt } : {}) }
    : null;
  if (previousJob || nextJob) updateDashboardAggregates(queryClient, userId, previousJob, nextJob);

  const hasJobsKey = ["dashboard", userId, "has-jobs"];
  if (queryClient.getQueryData(hasJobsKey) !== undefined) {
    if (["add", "restore", "unarchive"].includes(normalized.type)) {
      queryClient.setQueryData(hasJobsKey, { hasJobs: true });
    } else if (isRemoved(normalized)) {
      const total = getUnfilteredActiveJobTotal(queryClient, userId);
      if (total !== null) queryClient.setQueryData(hasJobsKey, { hasJobs: total > 0 });
    }
  }

  const detail = queryClient.getQueryData(detailKey);
  if (detail !== undefined) {
    if (isRemoved(normalized)) queryClient.removeQueries({ queryKey: detailKey, exact: true });
    else queryClient.setQueryData(detailKey, { ...detail, ...normalized.patch });
  }
}

export function updateReminderSummaryCaches(queryClient, userId, jobId, reminders) {
  if (userId == null) return;
  const pending = reminders
    .filter((reminder) =>
    String(reminder.applicationId) === String(jobId) &&
    reminder.status === "pending" &&
    reminder.interviewId == null &&
    !NON_CHIP_ORIGINS.includes(reminder.origin))
    .sort((a, b) => new Date(a.snoozedUntil ?? a.dueAt) - new Date(b.snoozedUntil ?? b.dueAt));
  const first = pending[0];
  const summary = first
    ? {
        label: first.title.replace(/ (?:tomorrow|in 1 hour|soon)$/, ""),
        origin: first.origin,
        dueAt: first.snoozedUntil ?? first.dueAt,
        more: pending.length - 1,
      }
    : null;
  const updateJobs = (jobs) =>
    jobs.map((job) =>
      String(job.id) === String(jobId)
        ? { ...job, reminder: isClosedStage(job.stage) ? null : summary }
        : job,
    );

  for (const root of ["jobs-list", "board", "archive-trash"]) {
    queryClient.setQueriesData({ queryKey: [root, userId] }, (data) => {
      if (Array.isArray(data)) return updateJobs(data);
      return data && Array.isArray(data.jobs) ? { ...data, jobs: updateJobs(data.jobs) } : data;
    });
  }
}

export function rollbackJobCacheMutation(queryClient, context) {
  const snapshotKeys = new Set((context?.snapshots ?? []).map(([queryKey]) => JSON.stringify(queryKey)));
  for (const [queryKey, data] of context?.snapshots ?? []) {
    queryClient.setQueryData(queryKey, data);
  }
  for (const root of context?.roots ?? []) {
    for (const [queryKey] of queryClient.getQueriesData({ queryKey: root })) {
      if (!snapshotKeys.has(JSON.stringify(queryKey))) {
        queryClient.removeQueries({ queryKey, exact: true });
      }
    }
  }
}

export async function settleJobCacheMutation(queryClient, userId, roots = CACHE_ROOTS) {
  if (userId == null) return;
  const queryKeys = roots.map((root) => toUserQueryKey(userId, root));
  await Promise.all(
    queryKeys.map((queryKey) => queryClient.invalidateQueries({ queryKey })),
  );
}

