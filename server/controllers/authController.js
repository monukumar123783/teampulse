import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import Employee from "../models/Employee.js";

const signToken = (user) =>
  jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: "7d" });

// login for employee and admin
// POST /api/auth/login   body: { email, password, role }  (role = "admin" or "employee", from the login page)
export const login = async (req, res) => {
  try {
    const { email, password, role } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, message: "Email and password are required" });
    }

    // select("+password") because the password field is hidden by default
    const user = await User.findOne({ email: String(email).toLowerCase().trim() }).select("+password");

    // Same message for "no such user" and "wrong password" so nobody can find out which emails exist
    const passwordOk = user ? await bcrypt.compare(password, user.password) : false;
    if (!user || !passwordOk) {
      return res.status(401).json({ success: false, message: "Invalid credentials" });
    }

    if (!user.isActive) {
      return res.status(403).json({ success: false, message: "This account is deactivated. Contact your admin." });
    }

    // The login page decides which portal the person is using. It must match the account.
    const portal = String(role || "").toLowerCase();
    if (portal === "admin" && user.role !== "ADMIN") {
      return res.status(403).json({ success: false, message: "This is not an admin account" });
    }
    if (portal === "employee" && user.role === "ADMIN") {
      return res.status(403).json({ success: false, message: "This is an admin account. Use the Admin login." });
    }

    const employee = await Employee.findOne({ userId: user._id, isDeleted: false });

    res.json({
      success: true,
      token: signToken(user),
      role: user.role.toLowerCase(), // "admin" or "employee", saved in localStorage by LoginForm
      mustChangePassword: user.mustChangePassword,
      user: {
        id: user._id,
        email: user.email,
        firstName: employee?.firstName || "",
        lastName: employee?.lastName || "",
        image: employee?.image || null,
      },
    });
  } catch (error) {
    console.error("login:", error.message);
    res.status(500).json({ success: false, message: "Login failed. Please try again." });
  }
};

// who am I (used when the page reloads, to check the saved token)
// GET /api/auth/me   (needs a token)
export const getMe = async (req, res) => {
  try {
    const employee = await Employee.findOne({ userId: req.user._id, isDeleted: false });
    res.json({
      success: true,
      role: req.user.role.toLowerCase(),
      mustChangePassword: req.user.mustChangePassword,
      user: { id: req.user._id, email: req.user.email },
      employee,
    });
  } catch (error) {
    console.error("getMe:", error.message);
    res.status(500).json({ success: false, message: "Failed to load profile" });
  }
};

// change own password (Settings page, and the first-login "change temporary password" step)
// PUT /api/auth/password   body: { currentPassword, newPassword }   (needs a token)
export const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ success: false, message: "Current and new password are required" });
    }
    if (newPassword.length < 8) {
      return res.status(400).json({ success: false, message: "New password must be at least 8 characters" });
    }
    if (newPassword === currentPassword) {
      return res.status(400).json({ success: false, message: "New password must be different from the current one" });
    }

    const user = await User.findById(req.user._id).select("+password");
    if (!(await bcrypt.compare(currentPassword, user.password))) {
      return res.status(401).json({ success: false, message: "Current password is wrong" });
    }

    user.password = await bcrypt.hash(newPassword, 10);
    user.mustChangePassword = false;
    await user.save();

    res.json({ success: true, message: "Password changed" });
  } catch (error) {
    console.error("changePassword:", error.message);
    res.status(500).json({ success: false, message: "Failed to change password" });
  }
};

// A photo URL must come from our own Cloudinary account (the browser uploads there, we only store the link)
const isValidImageUrl = (url) => {
  if (!url) return true; // empty = no photo
  const cloud = process.env.CLOUDINARY_CLOUD_NAME;
  return Boolean(cloud) && typeof url === "string" && url.startsWith(`https://res.cloudinary.com/${cloud}/`);
};

// update my own profile (Settings page)
// PUT /api/auth/profile   body: { firstName, lastName, phone, bio, image }   (needs a token)
export const updateProfile = async (req, res) => {
  try {
    const employee = await Employee.findOne({ userId: req.user._id, isDeleted: false });
    if (!employee) {
      return res.status(404).json({ success: false, message: "No employee profile found for this account" });
    }

    const { firstName, lastName, phone, bio, image } = req.body;

    if (firstName !== undefined) {
      if (!String(firstName).trim()) {
        return res.status(400).json({ success: false, message: "First name cannot be empty" });
      }
      employee.firstName = String(firstName).trim();
    }
    if (lastName !== undefined) {
      if (!String(lastName).trim()) {
        return res.status(400).json({ success: false, message: "Last name cannot be empty" });
      }
      employee.lastName = String(lastName).trim();
    }
    if (phone !== undefined) employee.phone = String(phone).trim();
    if (bio !== undefined) employee.bio = String(bio).trim();
    if (image !== undefined) {
      if (!isValidImageUrl(image)) {
        return res.status(400).json({ success: false, message: "Invalid photo URL" });
      }
      employee.image = image || null;
    }

    await employee.save();
    res.json({ success: true, message: "Profile updated", employee });
  } catch (error) {
    console.error("updateProfile:", error.message);
    const status = error.name === "ValidationError" ? 400 : 500;
    res.status(status).json({ success: false, message: error.message || "Failed to update profile" });
  }
};

// An admin created by the seed script has no employee profile. This lets the admin make their own,
// so they get a name and photo, and can check in and be assigned tasks.
// POST /api/auth/profile   body: { firstName, lastName }   (admin only, needs a token)
export const createMyProfile = async (req, res) => {
  try {
    if (req.user.role !== "ADMIN") {
      return res.status(403).json({ success: false, message: "Only an admin can create their own profile" });
    }
    if (await Employee.findOne({ userId: req.user._id, isDeleted: false })) {
      return res.status(409).json({ success: false, message: "You already have a profile" });
    }

    const firstName = String(req.body.firstName || "").trim();
    const lastName = String(req.body.lastName || "").trim();
    if (!firstName || !lastName) {
      return res.status(400).json({ success: false, message: "First name and last name are required" });
    }

    const employee = await Employee.create({
      userId: req.user._id,
      firstName,
      lastName,
      email: req.user.email,
      department: "Management",
      position: "Administrator",
    });

    res.status(201).json({ success: true, message: "Profile created", employee });
  } catch (error) {
    console.error("createMyProfile:", error.message);
    const status = error.name === "ValidationError" ? 400 : 500;
    res.status(status).json({ success: false, message: error.message || "Failed to create profile" });
  }
};