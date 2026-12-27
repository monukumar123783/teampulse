import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import Employee from "../models/Employee.js";
import User from "../models/User.js";

// Fields an admin is allowed to change on an employee.
// userId, email and isDeleted are NOT here on purpose.
const EDITABLE_FIELDS = [
  "firstName",
  "lastName",
  "phone",
  "department",
  "position",
  "basicSalary",
  "allowances",
  "deductions",
  "employmentStatus",
  "joinDate",
  "bio",
  "image",
];
const NUMBER_FIELDS = ["basicSalary", "allowances", "deductions"];

// A photo URL must come from our own Cloudinary account (the browser uploads there, we only store the link)
const isValidImageUrl = (url) => {
  if (!url) return true; // empty = no photo
  const cloud = process.env.CLOUDINARY_CLOUD_NAME;
  return Boolean(cloud) && typeof url === "string" && url.startsWith(`https://res.cloudinary.com/${cloud}/`);
};

const normalizeRole = (role) => (String(role).toUpperCase() === "ADMIN" ? "ADMIN" : "EMPLOYEE");

// get all employees
// GET /api/employees   (admin only)
export const getEmployees = async (req, res) => {
  try {
    const filter = { isDeleted: false };
    if (req.query.department) filter.department = req.query.department;

    const employees = await Employee.find(filter)
      .populate("userId", "email role isActive")
      .sort({ createdAt: -1 });

    res.json({ success: true, employees });
  } catch (error) {
    console.error("getEmployees:", error.message);
    res.status(500).json({ success: false, message: "Failed to fetch employees" });
  }
};

// create employee (also creates the login account)
// POST /api/employees   (admin only)
export const createEmployee = async (req, res) => {
  let createdUser = null;
  try {
    const {
      firstName,
      lastName,
      email,
      phone,
      department,
      position,
      basicSalary,
      allowances,
      deductions,
      employmentStatus,
      joinDate,
      bio,
      image,
      password, // temporary password
      role,
    } = req.body;

    if (!firstName || !lastName || !email || !department || !position) {
      return res.status(400).json({ success: false, message: "Name, email, department and position are required" });
    }
    if (!password || password.length < 8) {
      return res.status(400).json({ success: false, message: "Temporary password must be at least 8 characters" });
    }
    if (!isValidImageUrl(image)) {
      return res.status(400).json({ success: false, message: "Invalid photo URL" });
    }

    const cleanEmail = String(email).toLowerCase().trim();
    if (await User.findOne({ email: cleanEmail })) {
      return res.status(409).json({ success: false, message: "An account with this email already exists" });
    }

    const hashed = await bcrypt.hash(password, 10);
    createdUser = await User.create({
      email: cleanEmail,
      password: hashed,
      role: normalizeRole(role),
      mustChangePassword: true,
    });

    const employee = await Employee.create({
      userId: createdUser._id,
      firstName,
      lastName,
      email: cleanEmail,
      phone,
      department,
      position,
      basicSalary: Number(basicSalary) || 0,
      allowances: Number(allowances) || 0,
      deductions: Number(deductions) || 0,
      employmentStatus: employmentStatus === "INACTIVE" ? "INACTIVE" : "ACTIVE",
      joinDate: joinDate || Date.now(),
      bio,
      image: image || null,
    });

    await employee.populate("userId", "email role isActive");
    res.status(201).json({ success: true, message: "Employee created", employee });
  } catch (error) {
    // If the employee record failed, remove the user we just created so there is no orphan login
    if (createdUser) await User.findByIdAndDelete(createdUser._id).catch(() => {});
    console.error("createEmployee:", error.message);
    const status = error.name === "ValidationError" ? 400 : 500;
    res.status(status).json({ success: false, message: error.message || "Failed to create employee" });
  }
};

// update employee
// PUT /api/employees/:id   (admin only)
export const updateEmployee = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: "Invalid employee id" });
    }

    const employee = await Employee.findOne({ _id: id, isDeleted: false });
    if (!employee) {
      return res.status(404).json({ success: false, message: "Employee not found" });
    }

    // Only copy fields from the whitelist
    if (req.body.image !== undefined && !isValidImageUrl(req.body.image)) {
      return res.status(400).json({ success: false, message: "Invalid photo URL" });
    }

    for (const field of EDITABLE_FIELDS) {
      if (req.body[field] === undefined) continue;
      employee[field] = NUMBER_FIELDS.includes(field) ? Number(req.body[field]) || 0 : req.body[field];
    }
    await employee.save();

    // Account changes: role and optional new password
    const { password, role } = req.body;
    const user = await User.findById(employee.userId);
    if (user) {
      if (role !== undefined) {
        const newRole = normalizeRole(role);
        const isSelf = req.user && String(req.user._id) === String(user._id);
        if (isSelf && newRole !== "ADMIN") {
          return res.status(400).json({ success: false, message: "You cannot remove your own admin role" });
        }
        user.role = newRole;
      }
      if (password) {
        if (password.length < 8) {
          return res.status(400).json({ success: false, message: "New password must be at least 8 characters" });
        }
        user.password = await bcrypt.hash(password, 10);
        user.mustChangePassword = true; // admin reset: employee sets their own password at next login
      }
      user.isActive = employee.employmentStatus === "ACTIVE";
      await user.save();
    }

    await employee.populate("userId", "email role isActive");
    res.json({ success: true, message: "Employee updated", employee });
  } catch (error) {
    console.error("updateEmployee:", error.message);
    const status = error.name === "ValidationError" ? 400 : 500;
    res.status(status).json({ success: false, message: error.message || "Failed to update employee" });
  }
};

// delete employee (soft delete: the record is kept for payslips and attendance history)
// DELETE /api/employees/:id   (admin only)
export const deleteEmployee = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: "Invalid employee id" });
    }

    const employee = await Employee.findOne({ _id: id, isDeleted: false });
    if (!employee) {
      return res.status(404).json({ success: false, message: "Employee not found" });
    }
    if (req.user && String(req.user._id) === String(employee.userId)) {
      return res.status(400).json({ success: false, message: "You cannot delete your own account" });
    }

    employee.isDeleted = true;
    employee.employmentStatus = "INACTIVE";
    await employee.save();
    await User.findByIdAndUpdate(employee.userId, { isActive: false }); // blocks login

    res.json({ success: true, message: "Employee removed" });
  } catch (error) {
    console.error("deleteEmployee:", error.message);
    res.status(500).json({ success: false, message: "Failed to delete employee" });
  }
};