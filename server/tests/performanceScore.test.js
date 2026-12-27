import { test } from "node:test";
import assert from "node:assert/strict";
import { computeScore, addDays, ratingFor } from "../utils/performanceScore.js";

// Friday 25 Dec 2026. The 30-day window starts on 26 Nov.
const todayKey = "2026-12-25";
const startKey = addDays(todayKey, -29);
const joinKey = "2025-01-01";

const weekdays = () => {
  const out = [];
  for (let k = startKey; k <= todayKey; k = addDays(k, 1)) {
    const day = new Date(`${k}T00:00:00Z`).getUTCDay();
    if (day !== 0 && day !== 6) out.push(k);
  }
  return out;
};
const presentEveryDay = () => weekdays().map((date) => ({ date, isLate: false }));

const base = { startKey, todayKey, joinKey, attendance: [], leaves: [], tasks: [] };

test("perfect attendance and no tasks: weights move to the parts that have data", () => {
  const r = computeScore({ ...base, attendance: presentEveryDay() });
  assert.equal(r.breakdown.attendance, 100);
  assert.equal(r.breakdown.tasks, null);
  assert.equal(r.score, 100);
  assert.deepEqual(r.weights, { attendance: 66.7, leave: 33.3 });
});

test("late days count as half a present day", () => {
  const att = presentEveryDay().map((a, i) => ({ ...a, isLate: i < 4 }));
  const r = computeScore({ ...base, attendance: att });
  // (22 - 0.5 * 4) / 22 = 90.9
  assert.equal(r.breakdown.attendance, 90.9);
  assert.equal(r.facts.lateDays, 4);
});

test("full formula: 40% attendance, 40% tasks, 20% leave", () => {
  const att = presentEveryDay().slice(2).map((a, i) => ({ ...a, isLate: i < 4 }));
  const tasks = [
    { status: "DONE", isOnTime: true, dueKey: "2026-12-10" },
    { status: "DONE", isOnTime: true, dueKey: "2026-12-12" },
    { status: "TODO", isOnTime: null, dueKey: "2026-12-15" },
    { status: "TODO", isOnTime: null, dueKey: "2027-01-05" }, // not due yet, ignored
  ];
  const r = computeScore({ ...base, attendance: att, tasks });
  assert.equal(r.breakdown.attendance, 81.8);
  assert.equal(r.breakdown.tasks, 66.7);
  assert.equal(r.breakdown.leave, 100);
  assert.equal(r.score, 79.4);
  assert.equal(r.rating, "Good");
  assert.equal(r.facts.tasksDue, 3);
  assert.equal(r.facts.absentDays, 2);
});

test("a task finished late does not count as on time", () => {
  const tasks = [{ status: "DONE", isOnTime: false, dueKey: "2026-12-10" }];
  const r = computeScore({ ...base, attendance: presentEveryDay(), tasks });
  assert.equal(r.breakdown.tasks, 0);
  assert.equal(r.facts.tasksDoneLate, 1);
});

test("approved leave days are not counted as absent, but short notice costs points", () => {
  const leaveDays = ["2026-12-14", "2026-12-15", "2026-12-16"];
  const att = presentEveryDay().filter((a) => !leaveDays.includes(a.date));
  const leaves = [{ startKey: "2026-12-14", endKey: "2026-12-16", createdKey: "2026-12-14" }];
  const r = computeScore({ ...base, attendance: att, leaves });
  assert.equal(r.breakdown.attendance, 100);
  assert.equal(r.facts.leaveExcusedDays, 3);
  assert.equal(r.facts.absentDays, 0);
  // 100 - 5 (one day above the 2 free days) - 15 (applied on the first day of leave)
  assert.equal(r.breakdown.leave, 80);
});

test("today is not counted as absent before the person checks in", () => {
  const att = presentEveryDay().filter((a) => a.date !== todayKey);
  const r = computeScore({ ...base, attendance: att });
  assert.equal(r.facts.absentDays, 0);
  assert.equal(r.breakdown.attendance, 100);
});

test("a new joiner is only judged from the joining day", () => {
  const r = computeScore({ ...base, joinKey: "2026-12-22", attendance: [{ date: "2026-12-22", isLate: false }] });
  // 22, 23, 24 are expected (25 is today with no record yet): 1 present of 3
  assert.equal(r.facts.workingDays, 3);
  assert.equal(r.breakdown.attendance, 33.3);
});

test("no attendance and no tasks gives no score", () => {
  const r = computeScore({ ...base, joinKey: todayKey });
  assert.equal(r.score, null);
  assert.equal(r.rating, "Not enough data");
});

test("rating bands", () => {
  assert.equal(ratingFor(90), "Excellent");
  assert.equal(ratingFor(85), "Excellent");
  assert.equal(ratingFor(70), "Good");
  assert.equal(ratingFor(50), "Needs improvement");
  assert.equal(ratingFor(49.9), "At risk");
  assert.equal(ratingFor(null), "Not enough data");
});