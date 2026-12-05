import { Router } from "express";
import authController from "../controllers/authController.js";
import auth from "../middleware/auth.js";

const router = Router()

router.post("/auth/register", authController.register)
router.post("/auth/login", authController.login)

router.get("/profile", auth.authUser , authController.getMe)
router.patch("/profile", auth.authUser , authController.patchMe)

export default router
