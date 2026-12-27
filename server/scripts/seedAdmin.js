// Creates the first admin, or resets the admin password. Run:  node scripts/seedAdmin.js
// Needs ADMIN_EMAIL and ADMIN_PASSWORD in server/.env  (format: KEY=value, no quotes, no spaces, no semicolon)
import "dotenv/config";
import dns from "node:dns";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import User from "../models/User.js";

dns.setServers(["8.8.8.8", "8.8.4.4"]); // same DNS fix as server.js

const { ADMIN_EMAIL, ADMIN_PASSWORD, MONGODB_URI } = process.env;
const emailOk = (v) => /^[^\s@"';]+@[^\s@"';]+\.[^\s@"';]+$/.test(v || "");

if (!emailOk(ADMIN_EMAIL)) {
  console.error(`ADMIN_EMAIL is not a valid email: [${ADMIN_EMAIL}]`);
  console.error("Write it like  ADMIN_EMAIL=monu@example.com  (no quotes, no spaces, no semicolon)");
  process.exit(1);
}
if (!ADMIN_PASSWORD || ADMIN_PASSWORD.length < 8 || /^["'].*["'];?$/.test(ADMIN_PASSWORD)) {
  console.error("ADMIN_PASSWORD must be at least 8 characters, with no quotes or semicolon around it.");
  console.error(`Value read from .env: [${ADMIN_PASSWORD}]`);
  process.exit(1);
}

try {
  await mongoose.connect(MONGODB_URI);
  const email = ADMIN_EMAIL.toLowerCase().trim();

  // Remove broken admins created earlier from a badly written .env (email with quotes or a semicolon)
  const broken = await User.deleteMany({ role: "ADMIN", email: { $regex: /["';\s]/ } });
  if (broken.deletedCount) console.log(`Removed ${broken.deletedCount} broken admin account(s)`);

  const hashed = await bcrypt.hash(ADMIN_PASSWORD, 10);
  const existing = await User.findOne({ email });

  if (existing) {
    existing.password = hashed;
    existing.role = "ADMIN";
    existing.isActive = true;
    existing.mustChangePassword = false;
    await existing.save();
    console.log("Admin password updated:", email);
  } else {
    await User.create({ email, password: hashed, role: "ADMIN", mustChangePassword: false });
    console.log("Admin created:", email);
  }
  console.log("Now log in with this email and the ADMIN_PASSWORD from .env");
} catch (error) {
  console.error("Seed failed:", error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}