const ONE_HOUR = 60 * 60 * 1000;
const ONE_DAY = 24 * ONE_HOUR;

export function getInterviewUrgency(interviewAt, now = new Date()) {
  if (!interviewAt) return null;

  const timeUntilInterview = Date.parse(interviewAt) - now.getTime();
  if (!Number.isFinite(timeUntilInterview)) return null;
  if (timeUntilInterview <= ONE_HOUR) return "urgent";
  if (timeUntilInterview <= ONE_DAY) return "warning";
  return "positive";
}
