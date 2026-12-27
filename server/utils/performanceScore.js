// Pure scoring logic (no database), so it is easy to test.


export const WEIGHTS = { attendance: 40, tasks: 40, leave: 20 };
const FREE_LEAVE_DAYS = 2; // approved leave days per period with no penalty
const LATE_PENALTY = 0.5; // a late day counts as half a present day
const SHORT_NOTICE_PENALTY = 15; // points lost per leave applied on or after its first day
const EXTRA_LEAVE_PENALTY = 5; // points lost per leave day above the free days

const clamp = (n) => Math.max(0, Math.min(100, n));
const round1 = (n) => Math.round(n * 10) / 10;

// "YYYY-MM-DD" helpers (calendar math done in UTC so the day never shifts)
const toDate = (key) => new Date(`${key}T00:00:00.000Z`);
export const addDays = (key, n) => {
  const d = toDate(key);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const isWeekday = (key) => {
  const day = toDate(key).getUTCDay();
  return day !== 0 && day !== 6;
};
const keysBetween = (from, to) => {
  const out = [];
  for (let k = from; k <= to; k = addDays(k, 1)) out.push(k);
  return out;
};

export const ratingFor = (score) => {
  if (score === null) return "Not enough data";
  if (score >= 85) return "Excellent";
  if (score >= 70) return "Good";
  if (score >= 50) return "Needs improvement";
  return "At risk";
};

/**
 * @param {object} p
 * @param {string} p.startKey   first day of the period, "YYYY-MM-DD"
 * @param {string} p.todayKey   last day of the period (today)
 * @param {string} p.joinKey    day the employee joined
 * @param {Array}  p.attendance records: { date, isLate }
 * @param {Array}  p.leaves     APPROVED leaves: { startKey, endKey, createdKey }
 * @param {Array}  p.tasks      tasks due in the period: { status, isOnTime, dueKey }
 */
export const computeScore = ({ startKey, todayKey, joinKey, attendance, leaves, tasks }) => {
  const from = joinKey > startKey ? joinKey : startKey;

  // ---- attendance ----
  const records = new Map(attendance.map((a) => [a.date, a]));
  const leaveDayKeys = new Set();
  for (const l of leaves) {
    for (const k of keysBetween(l.startKey < from ? from : l.startKey, l.endKey > todayKey ? todayKey : l.endKey)) {
      if (isWeekday(k)) leaveDayKeys.add(k);
    }
  }

  let expectedDays = 0;
  let presentDays = 0;
  let lateDays = 0;
  let absentDays = 0;
  let leaveExcused = 0;

  if (from <= todayKey) {
    for (const k of keysBetween(from, todayKey)) {
      if (!isWeekday(k)) continue;
      const rec = records.get(k);
      if (k === todayKey && !rec) continue; // the day is not over, do not count it as absent
      if (!rec && leaveDayKeys.has(k)) {
        leaveExcused += 1; // approved leave, not expected at work
        continue;
      }
      expectedDays += 1;
      if (rec) {
        presentDays += 1;
        if (rec.isLate) lateDays += 1;
      } else {
        absentDays += 1;
      }
    }
  }

  const attendanceScore =
    expectedDays > 0 ? clamp(((presentDays - LATE_PENALTY * lateDays) / expectedDays) * 100) : null;

  // ---- tasks (only tasks whose due date has arrived) ----
  const dueTasks = tasks.filter((t) => t.dueKey <= todayKey);
  const onTime = dueTasks.filter((t) => t.status === "DONE" && t.isOnTime === true).length;
  const doneLate = dueTasks.filter((t) => t.status === "DONE" && t.isOnTime !== true).length;
  const notDone = dueTasks.filter((t) => t.status !== "DONE").length;
  const taskScore = dueTasks.length > 0 ? clamp((onTime / dueTasks.length) * 100) : null;

  // ---- leave discipline ----
  const approvedLeaveDays = leaveDayKeys.size;
  const shortNotice = leaves.filter((l) => l.createdKey >= l.startKey).length;
  const leaveScore =
    leaves.length === 0
      ? 100
      : clamp(
          100 -
            EXTRA_LEAVE_PENALTY * Math.max(0, approvedLeaveDays - FREE_LEAVE_DAYS) -
            SHORT_NOTICE_PENALTY * shortNotice
        );

  // ---- total (weights scaled over the parts that have data) ----
  const parts = [
    ["attendance", attendanceScore],
    ["tasks", taskScore],
    ["leave", leaveScore],
  ].filter(([, v]) => v !== null);

  // Leave discipline alone says nothing about performance. With no attendance and no tasks there is no score.
  if (attendanceScore === null && taskScore === null) parts.length = 0;

  const weightSum = parts.reduce((s, [k]) => s + WEIGHTS[k], 0);
  const overall = weightSum > 0 ? parts.reduce((s, [k, v]) => s + v * WEIGHTS[k], 0) / weightSum : null;

  const effectiveWeights = {};
  for (const [k] of parts) effectiveWeights[k] = round1((WEIGHTS[k] / weightSum) * 100);

  return {
    score: overall === null ? null : round1(overall),
    rating: ratingFor(overall),
    breakdown: {
      attendance: attendanceScore === null ? null : round1(attendanceScore),
      tasks: taskScore === null ? null : round1(taskScore),
      leave: round1(leaveScore),
    },
    weights: effectiveWeights,
    facts: {
      periodStart: startKey,
      periodEnd: todayKey,
      workingDays: expectedDays,
      presentDays,
      lateDays,
      absentDays,
      leaveExcusedDays: leaveExcused,
      approvedLeaveDays,
      shortNoticeLeaves: shortNotice,
      tasksDue: dueTasks.length,
      tasksOnTime: onTime,
      tasksDoneLate: doneLate,
      tasksNotDone: notDone,
    },
  };
};