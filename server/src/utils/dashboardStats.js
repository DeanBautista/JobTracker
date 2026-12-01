const inWindow = (value, from, to) => {
  if (!value) return false;
  const time = new Date(value).getTime();
  return time >= from.getTime() && (!to || time < to.getTime());
};

const countWindow = (rows, start, end = null) => {
  const applied = rows.filter((row) => inWindow(row.appliedAt, start, end));
  return {
    applied: applied.length,
    replies: applied.filter((row) => Number(row.furthest) >= 2 || row.status === 'rejected').length,
    interviews: rows.filter((row) => inWindow(row.interviewAt, start, end)).length,
    offers: rows.filter((row) => inWindow(row.offerAt, start, end)).length,
  };
};

module.exports = { countWindow };
