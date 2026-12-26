import { firebaseAuth } from "../../middleware/index.js";
import { Router, type RequestHandler } from "express";
import { asyncHandler } from "../../utils/index.js";
import { lessonController } from "./lesson.controller.js";

const router = Router();
const admin: RequestHandler = (req, res, next) => {
  if (req.firebaseUser?.admin) return next();
  res.status(403).json({ success: false, message: "Lesson editor access is required" });
};
router.post("/", firebaseAuth, admin, asyncHandler(lessonController.create));
router.get("/", (req, res, next) => req.query.all === "true" ? firebaseAuth(req, res, next) : next(),
  (req, res, next) => req.query.all === "true" ? admin(req, res, next) : next(), asyncHandler(lessonController.list));
router.get("/:slug", asyncHandler(lessonController.getBySlug));
router.patch("/:id", firebaseAuth, admin, asyncHandler(lessonController.update));
router.delete("/:id", firebaseAuth, admin, asyncHandler(lessonController.delete));
export default router;
