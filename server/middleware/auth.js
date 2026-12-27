import jwt from "jsonwebtoken";
import User from "../models/User.js";

// Checks the token and sets req.user. Use it on every route that needs a login.
export const protect = async (req, res, next) => {
  try {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;
    if (!token) {
      return res.status(401).json({ success: false, message: "Not logged in" });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    // Load the user again so a deleted or deactivated account stops working immediately
    const user = await User.findById(decoded.id);
    if (!user || !user.isActive) {
      return res.status(401).json({ success: false, message: "Account not found or deactivated" });
    }

    // A temporary password must be changed first. Until then only these two calls work.
    if (user.mustChangePassword) {
      const path = req.originalUrl.split("?")[0];
      if (path !== "/api/auth/password" && path !== "/api/auth/me") {
        return res.status(403).json({
          success: false,
          code: "PASSWORD_CHANGE_REQUIRED",
          message: "Please change your temporary password first",
        });
      }
    }

    req.user = user;
    next();
  } catch (error) {
    // expired, tampered or malformed token
    res.status(401).json({ success: false, message: "Session expired. Please log in again." });
  }
};


export const adminOnly = (req, res, next) => {
  if (req.user?.role !== "ADMIN") {
    return res.status(403).json({ success: false, message: "Admin access required" });
  }
  next();
};