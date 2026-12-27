import express from "express";
import {
  generatePayslip,
  getPayslips,
  getMyPayslips,
  getPayslipById,
  deletePayslip,
} from "../controllers/payslipController.js";
import { protect, adminOnly } from "../middleware/auth.js";

const router = express.Router();

router.use(protect);


router.get("/me", getMyPayslips);
router.get("/:id", getPayslipById);

// admin only
router.get("/", adminOnly, getPayslips);
router.post("/", adminOnly, generatePayslip);
router.delete("/:id", adminOnly, deletePayslip);

export default router;