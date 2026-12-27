import express from "express";
import { getEmployees, createEmployee, updateEmployee, deleteEmployee } from "../controllers/employeeController.js";
import { protect, adminOnly } from "../middleware/auth.js";

const router = express.Router();


router.use(protect, adminOnly);

router.get("/", getEmployees);
router.post("/", createEmployee);
router.put("/:id", updateEmployee);
router.delete("/:id", deleteEmployee);


export default router;