import mongoose from "mongoose";
import Leave from "../models/Leave.js";
import Employee from "../models/Employee.js";

const TZ = process.env.TIMEZONE || "Asia/Kolkata";
const LEAVE_TYPES = ["CASUAL", "SICK", "ANNUAL"];
const STATUSES = ["PENDING", "APPROVED", "REJECTED"];
const DAY_MS = 24 * 60 * 60 * 1000;

// "2026-12-25" -> Date at midnight UTC. Returns null for anything that is not a real date.
const parseDay = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value))) return null;
  const d = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(d.getTime()) ? null : d;
};

const todayKey = () => new Date().toLocaleDateString("en-CA", { timeZone: TZ });

const myEmployee = (req) => Employee.findOne({ userId: req.user._id, isDeleted: false });

const POPULATE_EMPLOYEE = "firstName lastName department image";

// apply for leave
// POST /api/leaves   body: { type, startDate, endDate, reason }   dates as "YYYY-MM-DD"
export const applyLeave = async (req, res) => {
  try {
    const employee = await myEmployee(req);
    if (!employee) {
      return res.status(400).json({ success: false, message: "No employee profile found for this account" });
    }

    const { type, startDate, endDate } = req.body;
    const reason = String(req.body.reason || "").trim();

    if (!LEAVE_TYPES.includes(type)) {
      return res.status(400).json({ success: false, message: "Choose a valid leave type" });
    }
    if (reason.length < 3) {
      return res.status(400).json({ success: false, message: "Please write a reason" });
    }
    const start = parseDay(startDate);
    const end = parseDay(endDate);
    if (!start || !end) {
      return res.status(400).json({ success: false, message: "Start and end dates are required" });
    }
    if (end < start) {
      return res.status(400).json({ success: false, message: "End date cannot be before start date" });
    }
    if (startDate < todayKey()) {
      return res.status(400).json({ success: false, message: "Start date cannot be in the past" });
    }

    // No second request for days that already have a pending or approved leave
    const overlap = await Leave.findOne({
      employeeId: employee._id,
      status: { $in: ["PENDING", "APPROVED"] },
      startDate: { $lte: end },
      endDate: { $gte: start },
    });
    if (overlap) {
      return res
        .status(409)
        .json({ success: false, message: "You already have a pending or approved leave on these dates" });
    }

    const leave = await Leave.create({
      employeeId: employee._id,
      type,
      startDate: start,
      endDate: end,
      days: Math.round((end - start) / DAY_MS) + 1,
      reason,
    });

    res.status(201).json({ success: true, message: "Leave request sent", leave });
  } catch (error) {
    console.error("applyLeave:", error.message);
    const status = error.name === "ValidationError" ? 400 : 500;
    res.status(status).json({ success: false, message: error.message || "Failed to apply for leave" });
  }
};

// my leaves
// GET /api/leaves/me
export const getMyLeaves = async (req, res) => {
  try {
    const employee = await myEmployee(req);
    if (!employee) return res.json({ success: true, leaves: [] });

    const leaves = await Leave.find({ employeeId: employee._id }).sort({ createdAt: -1 });
    res.json({ success: true, leaves });
  } catch (error) {
    console.error("getMyLeaves:", error.message);
    res.status(500).json({ success: false, message: "Failed to load leaves" });
  }
};

// all leaves (admin)
// GET /api/leaves            optional: ?status=PENDING
export const getAllLeaves = async (req, res) => {
  try {
    const filter = {};
    if (req.query.status) {
      if (!STATUSES.includes(req.query.status)) {
        return res.status(400).json({ success: false, message: "Invalid status" });
      }
      filter.status = req.query.status;
    }

    const leaves = await Leave.find(filter)
      .populate("employeeId", POPULATE_EMPLOYEE)
      .sort({ createdAt: -1 })
      .limit(300);

    res.json({ success: true, leaves });
  } catch (error) {
    console.error("getAllLeaves:", error.message);
    res.status(500).json({ success: false, message: "Failed to load leaves" });
  }
};

// approve or reject (admin)
// PATCH /api/leaves/:id/status   body: { status: "APPROVED" | "REJECTED" }
export const updateLeaveStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: "Invalid leave id" });
    }
    if (!["APPROVED", "REJECTED"].includes(status)) {
      return res.status(400).json({ success: false, message: "Status must be APPROVED or REJECTED" });
    }

    const leave = await Leave.findById(id);
    if (!leave) {
      return res.status(404).json({ success: false, message: "Leave request not found" });
    }
    if (leave.status !== "PENDING") {
      return res.status(409).json({ success: false, message: `This request is already ${leave.status.toLowerCase()}` });
    }

    leave.status = status;
    leave.reviewedBy = req.user._id;
    leave.reviewedAt = new Date();
    await leave.save();
    await leave.populate("employeeId", POPULATE_EMPLOYEE);

    res.json({ success: true, message: `Leave ${status.toLowerCase()}`, leave });
  } catch (error) {
    console.error("updateLeaveStatus:", error.message);
    res.status(500).json({ success: false, message: "Failed to update leave" });
  }
};

// cancel my own pending request
// DELETE /api/leaves/:id
export const cancelLeave = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: "Invalid leave id" });
    }

    const employee = await myEmployee(req);
    const leave = employee && (await Leave.findOne({ _id: id, employeeId: employee._id }));
    if (!leave) {
      return res.status(404).json({ success: false, message: "Leave request not found" });
    }
    if (leave.status !== "PENDING") {
      return res.status(409).json({ success: false, message: "Only a pending request can be cancelled" });
    }

    await leave.deleteOne();
    res.json({ success: true, message: "Leave request cancelled" });
  } catch (error) {
    console.error("cancelLeave:", error.message);
    res.status(500).json({ success: false, message: "Failed to cancel leave" });
  }
};