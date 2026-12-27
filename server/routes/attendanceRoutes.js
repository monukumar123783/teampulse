import express from "express";
import { checkIn, checkOut, getMyAttendance, getAllAttendance } from "../controllers/attendanceController.js";
import { protect, adminOnly } from "../middleware/auth.js";

const router = express.Router();

router.use(protect);

router.post("/check-in", checkIn);
router.post("/check-out", checkOut);
router.get("/me", getMyAttendance);
router.get("/", adminOnly, getAllAttendance);

export default router;