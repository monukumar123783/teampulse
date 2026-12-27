import express from "express";
import { applyLeave, getMyLeaves, getAllLeaves, updateLeaveStatus, cancelLeave } from "../controllers/leaveController.js";
import { protect, adminOnly } from "../middleware/auth.js";

const router = express.Router();

router.use(protect);

router.post("/", applyLeave);
router.get("/me", getMyLeaves);
router.delete("/:id", cancelLeave);

// admin only
router.get("/", adminOnly, getAllLeaves);
router.patch("/:id/status", adminOnly, updateLeaveStatus);

export default router;