import mongoose from "mongoose";
import Employee from "../models/Employee.js";
import Attendance from "../models/Attendance.js";
import Leave from "../models/Leave.js";
import Task from "../models/Task.js";
import { computeScore, addDays } from "../utils/performanceScore.js";

const TZ = process.env.TIMEZONE || "Asia/Kolkata";
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
const dayKeyInTz = (d = new Date()) => d.toLocaleDateString("en-CA", { timeZone: TZ });
const utcKey = (d) => new Date(d).toISOString().slice(0, 10);

// ?days=30 (allowed 7 to 90)
const readPeriod = (req) => {
  const days = Math.min(90, Math.max(7, Number(req.query.days) || 30));
  const todayKey = dayKeyInTz();
  return { days, todayKey, startKey: addDays(todayKey, -(days - 1)) };
};


const scoreEmployees = async (employees, { todayKey, startKey }) => {
  const ids = employees.map((e) => e._id);
  const startDate = new Date(`${startKey}T00:00:00.000Z`);
  const endDate = new Date(`${todayKey}T00:00:00.000Z`);

  const [attendance, leaves, tasks] = await Promise.all([
    Attendance.find({ employeeId: { $in: ids }, date: { $gte: startKey, $lte: todayKey } }).lean(),
    Leave.find({
      employeeId: { $in: ids },
      status: "APPROVED",
      startDate: { $lte: endDate },
      endDate: { $gte: startDate },
    }).lean(),
    Task.find({ assignedTo: { $in: ids }, dueDate: { $gte: startDate, $lte: endDate } }).lean(),
  ]);

  const group = (list, field) => {
    const m = new Map();
    for (const item of list) {
      const k = String(item[field]);
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(item);
    }
    return m;
  };
  const attBy = group(attendance, "employeeId");
  const leaveBy = group(leaves, "employeeId");
  const taskBy = group(tasks, "assignedTo");

  return employees.map((emp) => {
    const id = String(emp._id);
    const result = computeScore({
      startKey,
      todayKey,
      joinKey: emp.joinDate ? dayKeyInTz(new Date(emp.joinDate)) : startKey,
      attendance: (attBy.get(id) || []).map((a) => ({ date: a.date, isLate: a.isLate })),
      leaves: (leaveBy.get(id) || []).map((l) => ({
        startKey: utcKey(l.startDate),
        endKey: utcKey(l.endDate),
        createdKey: dayKeyInTz(new Date(l.createdAt)),
      })),
      tasks: (taskBy.get(id) || []).map((t) => ({
        status: t.status,
        isOnTime: t.isOnTime,
        dueKey: utcKey(t.dueDate),
      })),
    });
    return {
      employee: {
        _id: emp._id,
        firstName: emp.firstName,
        lastName: emp.lastName,
        department: emp.department,
        position: emp.position,
        image: emp.image,
      },
      ...result,
    };
  });
};

// ---------- AI explanation ----------

// Used when there is no Gemini key, or Gemini fails. The page always has something to show.
const ruleBasedInsight = (r) => {
  const f = r.facts;
  const strengths = [];
  const improvements = [];

  if (r.breakdown.attendance !== null) {
    if (r.breakdown.attendance >= 90) strengths.push(`Attended ${f.presentDays} of ${f.workingDays} working days.`);
    else improvements.push(`Attended ${f.presentDays} of ${f.workingDays} working days (${f.absentDays} absent).`);
  }
  if (f.lateDays > 0) improvements.push(`Checked in late on ${f.lateDays} day(s). Arriving on time will raise the score.`);
  if (r.breakdown.tasks !== null) {
    if (r.breakdown.tasks >= 80) strengths.push(`Finished ${f.tasksOnTime} of ${f.tasksDue} tasks on time.`);
    else improvements.push(`Only ${f.tasksOnTime} of ${f.tasksDue} due tasks were finished on time.`);
  }
  if (f.shortNoticeLeaves > 0) improvements.push("Apply for leave before the first day of leave.");
  if (r.breakdown.leave >= 90 && f.approvedLeaveDays <= 2) strengths.push("Leave was used responsibly.");

  const summary =
    r.score === null
      ? "There is not enough attendance or task data in this period to calculate a score yet."
      : `Overall score is ${r.score}/100 (${r.rating}) for ${f.periodStart} to ${f.periodEnd}.`;
  return { summary, strengths, improvements, source: "rules" };
};

const cache = new Map(); // key -> { at, insight }
const CACHE_MS = 60 * 60 * 1000;

const aiInsight = async (employeeId, firstName, r, days) => {
  if (r.score === null) return ruleBasedInsight(r);

  const key = `${employeeId}:${days}:${r.facts.periodEnd}:${r.score}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.insight;

  if (!process.env.GEMINI_API_KEY) return ruleBasedInsight(r);

  try {
    // Imported here so the server still starts if the package is not installed yet
    const { GoogleGenAI } = await import("@google/genai");
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

    // Only numbers and a first name are sent. No email, salary or other personal data.
    const prompt = `You are an HR assistant. Explain an employee's performance score to a manager in simple, fair, encouraging language.
Use ONLY the numbers below. Do not invent facts. Do not mention the score formula.

Employee first name: ${firstName}
Period: ${r.facts.periodStart} to ${r.facts.periodEnd}
Overall score: ${r.score}/100 (${r.rating})
Attendance score: ${r.breakdown.attendance ?? "no data"}
Task score: ${r.breakdown.tasks ?? "no data"}
Leave discipline score: ${r.breakdown.leave}
Facts: ${JSON.stringify(r.facts)}

Reply with JSON only, in this shape:
{"summary": "2-3 sentences", "strengths": ["..."], "improvements": ["..."]}
Give at most 3 items in strengths and at most 3 in improvements. Each item is one short sentence. Use an empty list if there is nothing to say.`;

    const resp = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: { responseMimeType: "application/json", temperature: 0.4 },
    });

    const parsed = JSON.parse(resp.text);
    const list = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, 3) : []);
    if (typeof parsed.summary !== "string") throw new Error("Unexpected AI response");

    const insight = {
      summary: parsed.summary,
      strengths: list(parsed.strengths),
      improvements: list(parsed.improvements),
      source: "ai",
    };
    cache.set(key, { at: Date.now(), insight });
    return insight;
  } catch (error) {
    console.error("Gemini insight failed:", error.message);
    return ruleBasedInsight(r);
  }
};

// ---------- handlers ----------

// scores of every active employee, best first (no AI call, so it is fast and free)
// GET /api/performance?days=30   (admin)
export const getAllPerformance = async (req, res) => {
  try {
    const period = readPeriod(req);
    const employees = await Employee.find({ isDeleted: false, employmentStatus: "ACTIVE" }).lean();
    const results = await scoreEmployees(employees, period);

    // employees without a score go to the bottom
    results.sort((a, b) => (b.score ?? -1) - (a.score ?? -1));

    res.json({ success: true, days: period.days, results });
  } catch (error) {
    console.error("getAllPerformance:", error.message);
    res.status(500).json({ success: false, message: "Failed to calculate performance" });
  }
};

const detailFor = async (employee, period) => {
  const [result] = await scoreEmployees([employee], period);
  const insight = await aiInsight(String(employee._id), employee.firstName, result, period.days);
  return { days: period.days, ...result, insight };
};

// one employee with the AI explanation
// GET /api/performance/:employeeId?days=30   (admin)
export const getEmployeePerformance = async (req, res) => {
  try {
    const { employeeId } = req.params;
    if (!mongoose.isValidObjectId(employeeId)) {
      return res.status(400).json({ success: false, message: "Invalid employee id" });
    }
    const employee = await Employee.findOne({ _id: employeeId, isDeleted: false }).lean();
    if (!employee) {
      return res.status(404).json({ success: false, message: "Employee not found" });
    }
    res.json({ success: true, ...(await detailFor(employee, readPeriod(req))) });
  } catch (error) {
    console.error("getEmployeePerformance:", error.message);
    res.status(500).json({ success: false, message: "Failed to calculate performance" });
  }
};

// my own performance
// GET /api/performance/me?days=30
export const getMyPerformance = async (req, res) => {
  try {
    const employee = await Employee.findOne({ userId: req.user._id, isDeleted: false }).lean();
    if (!employee) {
      return res.status(404).json({ success: false, message: "No employee profile found for this account" });
    }
    res.json({ success: true, ...(await detailFor(employee, readPeriod(req))) });
  } catch (error) {
    console.error("getMyPerformance:", error.message);
    res.status(500).json({ success: false, message: "Failed to calculate performance" });
  }
};