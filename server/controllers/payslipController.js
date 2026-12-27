import mongoose from "mongoose";
import Payslip from "../models/Payslip.js";
import Employee from "../models/Employee.js";

const TZ = process.env.TIMEZONE || "Asia/Kolkata";

const EMPLOYEE_FIELDS = "firstName lastName email department position joinDate image";

const myEmployee = (req) => Employee.findOne({ userId: req.user._id, isDeleted: false });

// Current year and month in the company time zone
const currentYearMonth = () => {
  const [year, month] = new Date().toLocaleDateString("en-CA", { timeZone: TZ }).split("-").map(Number);
  return { year, month };
};

// generate a payslip (admin)
// POST /api/payslips   body: { employeeId, month, year }
export const generatePayslip = async (req, res) => {
  try {
    const { employeeId } = req.body;
    const month = Number(req.body.month);
    const year = Number(req.body.year);

    if (!mongoose.isValidObjectId(employeeId)) {
      return res.status(400).json({ success: false, message: "Choose an employee" });
    }
    if (!Number.isInteger(month) || month < 1 || month > 12 || !Number.isInteger(year) || year < 2000 || year > 2100) {
      return res.status(400).json({ success: false, message: "Choose a valid month and year" });
    }

   
    const now = currentYearMonth();
    if (year * 12 + month > now.year * 12 + now.month) {
      return res.status(400).json({ success: false, message: "You cannot generate a payslip for a future month" });
    }

    const employee = await Employee.findOne({ _id: employeeId, isDeleted: false });
    if (!employee) {
      return res.status(404).json({ success: false, message: "Employee not found" });
    }

    const netSalary = employee.basicSalary + employee.allowances - employee.deductions;
    if (netSalary < 0) {
      return res.status(400).json({ success: false, message: "Deductions are more than the salary. Check the employee's pay details." });
    }

    const payslip = await Payslip.create({
      employeeId: employee._id,
      month,
      year,
      basicSalary: employee.basicSalary,
      allowances: employee.allowances,
      deductions: employee.deductions,
      netSalary,
      createdBy: req.user._id,
    });
    await payslip.populate("employeeId", EMPLOYEE_FIELDS);

    res.status(201).json({ success: true, message: "Payslip generated", payslip });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ success: false, message: "A payslip already exists for this employee and month" });
    }
    console.error("generatePayslip:", error.message);
    res.status(500).json({ success: false, message: "Failed to generate payslip" });
  }
};

// all payslips (admin)
// GET /api/payslips      
export const getPayslips = async (req, res) => {
  try {
    const filter = {};
    if (req.query.month) filter.month = Number(req.query.month);
    if (req.query.year) filter.year = Number(req.query.year);
    if (req.query.employeeId) filter.employeeId = req.query.employeeId;

    const payslips = await Payslip.find(filter)
      .populate("employeeId", EMPLOYEE_FIELDS)
      .sort({ year: -1, month: -1, createdAt: -1 })
      .limit(300);

    res.json({ success: true, payslips });
  } catch (error) {
    console.error("getPayslips:", error.message);
    res.status(500).json({ success: false, message: "Failed to load payslips" });
  }
};

// my payslips
// GET /api/payslips/me
export const getMyPayslips = async (req, res) => {
  try {
    const employee = await myEmployee(req);
    if (!employee) return res.json({ success: true, payslips: [] });

    const payslips = await Payslip.find({ employeeId: employee._id }).sort({ year: -1, month: -1 });
    res.json({ success: true, payslips });
  } catch (error) {
    console.error("getMyPayslips:", error.message);
    res.status(500).json({ success: false, message: "Failed to load payslips" });
  }
};

// one payslip, for the print page. An admin can open any, an employee only their own.
// GET /api/payslips/:id
export const getPayslipById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: "Invalid payslip id" });
    }

    const payslip = await Payslip.findById(id).populate("employeeId", EMPLOYEE_FIELDS);
    if (!payslip) {
      return res.status(404).json({ success: false, message: "Payslip not found" });
    }

    if (req.user.role !== "ADMIN") {
      const employee = await myEmployee(req);
      // 404, not 403, so nobody can find out which ids exist
      if (!employee || String(payslip.employeeId._id) !== String(employee._id)) {
        return res.status(404).json({ success: false, message: "Payslip not found" });
      }
    }

    res.json({ success: true, payslip });
  } catch (error) {
    console.error("getPayslipById:", error.message);
    res.status(500).json({ success: false, message: "Failed to load payslip" });
  }
};

// delete a payslip made by mistake (admin)
// DELETE /api/payslips/:id
export const deletePayslip = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: "Invalid payslip id" });
    }

    const payslip = await Payslip.findByIdAndDelete(id);
    if (!payslip) {
      return res.status(404).json({ success: false, message: "Payslip not found" });
    }

    res.json({ success: true, message: "Payslip deleted" });
  } catch (error) {
    console.error("deletePayslip:", error.message);
    res.status(500).json({ success: false, message: "Failed to delete payslip" });
  }
};