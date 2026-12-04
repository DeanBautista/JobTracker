import { useState } from "react";
import { useAuth } from "@/features/auth/context/useAuth";
import useAddJob from "@/features/jobs/hooks/useAddJob";
import { useJobsVersion } from "@/features/jobs/utils/jobsSync";
import DashboardContent from "../components/DashboardContent";
import DashboardError from "../components/DashboardError";
import DashboardHeader from "../components/DashboardHeader";
import DashboardSkeleton from "../components/DashboardSkeleton";
import EmptyDashboard from "../components/EmptyDashboard";
import useHasJobs from "../hooks/useHasJobs";

export default function DashboardPage() {
  const { user } = useAuth();
  const { openAddJob } = useAddJob();
  const jobsSyncVersion = useJobsVersion();
  const [range, setRange] = useState("all");
  const hasJobs = useHasJobs(user?.id);

  const firstName = user?.name?.split(" ")[0] ?? "there";
  const ready = hasJobs.status === "success";

  if (hasJobs.status === "loading") {
    return (
      <div role="status" aria-label="Loading dashboard">
        <DashboardSkeleton />
      </div>
    );
  }

  return (
    <>
      <DashboardHeader
        firstName={firstName}
        range={range}
        onRangeChange={setRange}
        onAddJob={openAddJob}
        showControls={ready && hasJobs.value}
      />

      {hasJobs.status === "error" && <DashboardError onRetry={hasJobs.retry} />}

      {ready && !hasJobs.value && <EmptyDashboard onAddJob={openAddJob} />}

      {/* Remount cards when the filter or job data changes to replay entrance animations. */}
      {ready && hasJobs.value && (
        <DashboardContent key={`${jobsSyncVersion}-${range}`} range={range} />
      )}
    </>
  );
}