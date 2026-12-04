import { Link, useOutletContext } from "react-router-dom";
import { useAuth } from "@/features/auth/context/useAuth";
import useBreakdown from "../hooks/useBreakdown";
import useFunnel from "../hooks/useFunnel";
import useStats from "../hooks/useStats";
import useUpcomingInterviews from "../hooks/useUpcomingInterviews";
import useWeekly from "../hooks/useWeekly";
import { effectiveDue } from "@/features/reminders/utils/reminderDates";
import AttentionPanel from "./AttentionPanel";
import DashboardError from "./DashboardError";
import DashboardSkeleton from "./DashboardSkeleton";
import FunnelCard from "./FunnelCard";
import RejectionsCard from "./RejectionsCard";
import ResultsCard from "./ResultsCard";
import StatTiles from "./StatTiles";
import UpcomingCard from "./UpcomingCard";
import WeeklyChart from "./WeeklyChart";

const WIDE = "col-span-12 md:col-span-6 xl:col-span-7";
const NARROW = "col-span-12 md:col-span-6 xl:col-span-5";
const HALF = "col-span-12 md:col-span-6";

export default function DashboardContent({ range }) {
  const { user } = useAuth();
  const { status: remindersStatus, now, jobs, groups, retry: retryReminders, markDone, snooze } = useOutletContext();
  const funnel = useFunnel(user?.id, range);
  const weekly = useWeekly(user?.id);
  const breakdown = useBreakdown(user?.id, range);
  const stats = useStats(user?.id, range);
  const upcomingInterviews = useUpcomingInterviews(user?.id);
  const reminders = [
    ...(groups?.overdue ?? []),
    ...(groups?.today ?? []),
    ...(groups?.upcoming ?? []),
  ]
    .sort((a, b) => effectiveDue(a) - effectiveDue(b))
    .slice(0, 4);
  const dashboardDataReady =
    stats.status === "success" &&
    funnel.status === "success" &&
    weekly.status === "success" &&
    breakdown.status === "success" &&
    upcomingInterviews.status === "success" &&
    remindersStatus === "ready";
  const dashboardDataLoading =
    stats.status === "loading" ||
    funnel.status === "loading" ||
    weekly.status === "loading" ||
    breakdown.status === "loading" ||
    upcomingInterviews.status === "loading" ||
    remindersStatus === "loading";
  const dashboardQueries = [stats, funnel, weekly, breakdown, upcomingInterviews];
  const failedQueries = dashboardQueries.filter((query) => query.status === "error");
  const dashboardDataError = failedQueries.length > 0 || remindersStatus === "error";
  const retryDashboard = () => {
    failedQueries.forEach(({ retry }) => {
      void retry();
    });
    if (remindersStatus === "error") retryReminders();
  };
  const statsHaveData = [stats.data?.current, stats.data?.previous].some(
    (period) => period && Object.values(period).some((value) => value > 0),
  );
  const dashboardHasData =
    statsHaveData ||
    funnel.steps.some((step) => step.count > 0) ||
    weekly.counts.some((count) => count > 0) ||
    breakdown.sources.length > 0 ||
    breakdown.rejections.reasons.length > 0 ||
    upcomingInterviews.interviews.length > 0 ||
    reminders.length > 0;

  if (dashboardDataError) {
    return <DashboardError onRetry={retryDashboard} />;
  }

  if (dashboardDataLoading) {
    return (
      <div role="status" aria-label="Loading dashboard">
        <DashboardSkeleton includeHeader={false} />
      </div>
    );
  }

  if (dashboardDataReady && !dashboardHasData) {
    const isAllTime = range === "all";
    const rangeLabel = range === "30" ? "30 days" : "90 days";

    return (
      <section
        aria-labelledby="dashboard-empty-title"
        className="animate-rise rounded-lg border border-dashed border-muted bg-surface px-6 py-14 text-center"
      >
        <div>
          <h2
            id="dashboard-empty-title"
            className="font-serif text-[1.8rem] leading-[1.15] font-normal tracking-[-0.015em]"
          >
            {isAllTime ? "No application data yet" : `No applications in the last ${rangeLabel}`}
          </h2>
          <p className="mx-auto mt-3 mb-6 max-w-[46ch] text-muted">
            {isAllTime
              ? "Dashboard insights start when a job reaches Applied. Update a job's stage to Applied or later to see activity here."
              : "No jobs reached Applied during this period. Choose All time to include older applications, or update a job's stage to start tracking new activity."}
          </p>
          <Link to="/board" className="btn btn-primary">
            Review job stages
          </Link>
        </div>
      </section>
    );
  }

  return (
    <>
      <AttentionPanel
        items={reminders}
        jobs={jobs}
        now={now}
        status={remindersStatus}
        onRetry={retryReminders}
        onDone={markDone}
        onSnooze={snooze}
      />
      <StatTiles stats={stats.data} status={stats.status} range={range} onRetry={stats.retry} />

      <div className="grid grid-cols-12 gap-4">
        <FunnelCard
          steps={funnel.steps}
          status={funnel.status}
          onRetry={funnel.retry}
          className={WIDE}
        />
        <WeeklyChart
          counts={weekly.counts}
          goal={weekly.goal}
          status={weekly.status}
          onRetry={weekly.retry}
          className={NARROW}
        />

        <ResultsCard
          title="By source"
          subtitle="Which sites bring replies."
          headings={["Source", "Applied", "Replies", "Rate"]}
          rows={breakdown.sources}
          status={breakdown.status}
          onRetry={breakdown.retry}
          className={HALF}
        />
        <RejectionsCard
          reasons={breakdown.rejections.reasons}
          topStage={breakdown.rejections.topStage}
          status={breakdown.status}
          onRetry={breakdown.retry}
          className={HALF}
        />
        <UpcomingCard
          interviews={upcomingInterviews.interviews}
          status={upcomingInterviews.status}
          onRetry={upcomingInterviews.retry}
          className="col-span-12"
        />
      </div>
    </>
  );
}