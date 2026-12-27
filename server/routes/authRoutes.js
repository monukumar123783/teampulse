import express from "express";
import { login, getMe, changePassword, updateProfile, createMyProfile } from "../controllers/authController.js";
import { protect } from "../middleware/auth.js";

const router = express.Router();

router.post("/login", login);
router.get("/me", protect, getMe);
router.put("/password", protect, changePassword);
router.put("/profile", protect, updateProfile);
router.post("/profile", protect, createMyProfile);

export default router;