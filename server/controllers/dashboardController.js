import Employee from "../models/Employee.js";
import Attendance from "../models/Attendance.js";
import Leave from "../models/Leave.js";
import Payslip from "../models/Payslip.js";

const TZ = process.env.TIMEZONE || "Asia/Kolkata";

// "2026-12-25" in the company time zone
const todayKey = () => new Date().toLocaleDateString("en-CA", { timeZone: TZ });

// dashboard numbers for the logged-in person. Admin and employee get different data.
// GET /api/dashboard
export const getDashboard = async (req, res) => {
  try {
    const today = todayKey();

    if (req.user.role === "ADMIN") {
      const activeFilter = { isDeleted: false, employmentStatus: "ACTIVE" };

      const [totalEmployees, departments, todayAttendance, pendingLeaves] = await Promise.all([
        Employee.countDocuments(activeFilter),
        Employee.distinct("department", activeFilter),
        Attendance.countDocuments({ date: today }),
        Leave.countDocuments({ status: "PENDING" }),
      ]);

      return res.json({
        success: true,
        role: "admin",
        totalEmployees,
        totalDepartments: departments.length,
        todayAttendance,
        pendingLeaves,
      });
    }

    // employee
    const employee = await Employee.findOne({ userId: req.user._id, isDeleted: false });
    if (!employee) {
      return res.json({
        success: true,
        role: "employee",
        currentMonthAttendance: 0,
        pendingLeaves: 0,
        latestPayslip: null,
        employee: null,
      });
    }

    const monthKey = today.slice(0, 7); // "2026-12"
    const [currentMonthAttendance, pendingLeaves, latestPayslip] = await Promise.all([
      Attendance.countDocuments({ employeeId: employee._id, date: { $regex: `^${monthKey}-` } }),
      Leave.countDocuments({ employeeId: employee._id, status: "PENDING" }),
      Payslip.findOne({ employeeId: employee._id }).sort({ year: -1, month: -1 }),
    ]);

    res.json({
      success: true,
      role: "employee",
      currentMonthAttendance,
      pendingLeaves,
      latestPayslip: latestPayslip
        ? { netSalary: latestPayslip.netSalary, month: latestPayslip.month, year: latestPayslip.year }
        : null,
      employee: {
        firstName: employee.firstName,
        lastName: employee.lastName,
        position: employee.position,
        department: employee.department,
      },
    });
  } catch (error) {
    console.error("getDashboard:", error.message);
    res.status(500).json({ success: false, message: "Failed to load dashboard" });
  }
};