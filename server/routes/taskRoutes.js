import express from "express";
import {
  createTask,
  getTasks,
  getMyTasks,
  updateTask,
  updateTaskStatus,
  deleteTask,
} from "../controllers/taskControllers.js";
import { protect, adminOnly } from "../middleware/auth.js";

const router = express.Router();

router.use(protect);

router.get("/me", getMyTasks);
router.patch("/:id/status", updateTaskStatus); // admin, or the employee the task is assigned to

// admin only
router.get("/", adminOnly, getTasks);
router.post("/", adminOnly, createTask);
router.put("/:id", adminOnly, updateTask);
router.delete("/:id", adminOnly, deleteTask);

export default router;