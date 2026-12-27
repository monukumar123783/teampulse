import express from "express";
import { getAllPerformance, getEmployeePerformance, getMyPerformance } from "../controllers/performanceController.js";
import { protect, adminOnly } from "../middleware/auth.js";

const router = express.Router();

router.use(protect);

router.get("/me", getMyPerformance); 
router.get("/", adminOnly, getAllPerformance);
router.get("/:employeeId", adminOnly, getEmployeePerformance);

export default router;