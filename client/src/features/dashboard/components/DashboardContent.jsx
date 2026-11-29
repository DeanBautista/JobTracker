import { useOutletContext } from "react-router-dom";
import useBreakdown from "../hooks/useBreakdown";
import useFunnel from "../hooks/useFunnel";
import useStats from "../hooks/useStats";
import useUpcomingInterviews from "../hooks/useUpcomingInterviews";
import useWeekly from "../hooks/useWeekly";
import { mockDashboard as data } from "../data/mockDashboard";
import { effectiveDue } from "@/features/reminders/utils/reminderDates";
import AttentionPanel from "./AttentionPanel";
import FunnelCard from "./FunnelCard";
import RejectionsCard from "./RejectionsCard";
import ResultsCard from "./ResultsCard";
import StatTiles from "./StatTiles";
import UpcomingCard from "./UpcomingCard";
import WeeklyChart from "./WeeklyChart";

const WIDE = "col-span-12 md:col-span-6 xl:col-span-7";
const NARROW = "col-span-12 md:col-span-6 xl:col-span-5";
const THIRD = "col-span-12 md:col-span-6 xl:col-span-4";

export default function DashboardContent({ range }) {
  const { status: remindersStatus, now, jobs, groups, retry, markDone, snooze } = useOutletContext();
  const funnel = useFunnel(range);
  const weekly = useWeekly();
  const breakdown = useBreakdown(range);
  const stats = useStats(range);
  const upcomingInterviews = useUpcomingInterviews();
  const reminders = [
    ...(groups?.overdue ?? []),
    ...(groups?.today ?? []),
    ...(groups?.upcoming ?? []),
  ]
    .sort((a, b) => effectiveDue(a) - effectiveDue(b))
    .slice(0, 4);

  return (
    <>
      <AttentionPanel
        items={reminders}
        jobs={jobs}
        now={now}
        status={remindersStatus}
        onRetry={retry}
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
          className={THIRD}
        />
        <RejectionsCard
          reasons={breakdown.rejections.reasons}
          topStage={breakdown.rejections.topStage}
          status={breakdown.status}
          onRetry={breakdown.retry}
          className={THIRD}
        />
        <ResultsCard
          title="Resume results"
          subtitle="Which resume gets replies."
          headings={["Resume", "Sent", "Replies", "Rate"]}
          rows={data.resumes}
          className={THIRD}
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