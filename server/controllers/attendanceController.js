import Attendance from "../models/Attendance.js";
import Employee from "../models/Employee.js";
import { getCompanySettings } from "../utils/companySettings.js";

// Office start, late grace and full-day hours come from the company settings (Settings page).
const TZ = process.env.TIMEZONE || "Asia/Kolkata";

// "YYYY-MM-DD" for a moment in time, in the company time zone
const dayKey = (d = new Date()) => d.toLocaleDateString("en-CA", { timeZone: TZ });

// Minutes since midnight in the company time zone
const minutesIntoDay = (d) => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(d);
  const hour = Number(parts.find((p) => p.type === "hour").value);
  const minute = Number(parts.find((p) => p.type === "minute").value);
  return hour * 60 + minute;
};

const officeStartMinutes = (officeStart) => {
  const [h, m] = officeStart.split(":").map(Number);
  return h * 60 + (m || 0);
};

const dayTypeFor = (hours, FULL_DAY_HOURS) => {
  if (hours >= FULL_DAY_HOURS) return "Full Day";
  if (hours >= FULL_DAY_HOURS * 0.75) return "Three Quarter Day";
  if (hours >= FULL_DAY_HOURS * 0.5) return "Half Day";
  return "Short Day";
};

// The Employee record of the logged-in user. An admin without an employee profile has none.
const myEmployee = (req) => Employee.findOne({ userId: req.user._id, isDeleted: false });

// check in
// POST /api/attendance/check-in
export const checkIn = async (req, res) => {
  try {
    const employee = await myEmployee(req);
    if (!employee) {
      return res.status(400).json({ success: false, message: "No employee profile found for this account" });
    }

    const settings = await getCompanySettings();
    const now = new Date();
    const record = await Attendance.create({
      employeeId: employee._id,
      date: dayKey(now),
      checkIn: now,
      isLate: minutesIntoDay(now) > officeStartMinutes(settings.officeStart) + settings.lateGraceMin,
    });

    res.status(201).json({ success: true, message: "Checked in", record });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ success: false, message: "You have already checked in today" });
    }
    console.error("checkIn:", error.message);
    res.status(500).json({ success: false, message: "Failed to check in" });
  }
};

// check out
// POST /api/attendance/check-out
export const checkOut = async (req, res) => {
  try {
    const employee = await myEmployee(req);
    if (!employee) {
      return res.status(400).json({ success: false, message: "No employee profile found for this account" });
    }

    const record = await Attendance.findOne({ employeeId: employee._id, date: dayKey() });
    if (!record) {
      return res.status(400).json({ success: false, message: "You have not checked in today" });
    }
    if (record.checkOut) {
      return res.status(409).json({ success: false, message: "You have already checked out today" });
    }

    const now = new Date();
    record.checkOut = now;
    record.workingHours = Number(((now - record.checkIn) / 36e5).toFixed(2));
    record.dayType = dayTypeFor(record.workingHours, (await getCompanySettings()).fullDayHours);
    await record.save();

    res.json({ success: true, message: "Checked out", record });
  } catch (error) {
    console.error("checkOut:", error.message);
    res.status(500).json({ success: false, message: "Failed to check out" });
  }
};

// my attendance history and today's record
// GET /api/attendance/me
export const getMyAttendance = async (req, res) => {
  try {
    const employee = await myEmployee(req);
    if (!employee) {
      return res.json({ success: true, records: [], today: null });
    }

    const records = await Attendance.find({ employeeId: employee._id }).sort({ date: -1 }).limit(60);
    const today = records.find((r) => r.date === dayKey()) || null;

    res.json({ success: true, records, today });
  } catch (error) {
    console.error("getMyAttendance:", error.message);
    res.status(500).json({ success: false, message: "Failed to load attendance" });
  }
};

// everyone's attendance (admin)
// GET /api/attendance            optional: ?date=2026-12-25  ?employeeId=...
export const getAllAttendance = async (req, res) => {
  try {
    const filter = {};
    if (req.query.date) filter.date = req.query.date;
    if (req.query.employeeId) filter.employeeId = req.query.employeeId;

    const records = await Attendance.find(filter)
      .populate("employeeId", "firstName lastName department image")
      .sort({ date: -1, checkIn: -1 })
      .limit(300);

    res.json({ success: true, records });
  } catch (error) {
    console.error("getAllAttendance:", error.message);
    res.status(500).json({ success: false, message: "Failed to load attendance" });
  }
};