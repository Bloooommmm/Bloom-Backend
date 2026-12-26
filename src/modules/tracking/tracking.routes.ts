import { Router } from "express";
import { asyncHandler } from "../../utils/index.js";
import { firebaseAuth } from "../../middleware/index.js";
import { trackingController } from "./tracking.controller.js";

const router = Router();
router.use(firebaseAuth);

router.get("/periods", asyncHandler(trackingController.periods));
router.post("/periods", asyncHandler(trackingController.createPeriod));
router.patch("/periods/:id", asyncHandler(trackingController.finishPeriod));
router.delete("/periods/:id", asyncHandler(trackingController.deletePeriod));

router.post("/periods/start", asyncHandler(trackingController.startPeriod));
router.post("/periods/end", asyncHandler(trackingController.endPeriod));

router.get("/daily-logs", asyncHandler(trackingController.dailyLogs));
router.delete("/daily-logs/:date", asyncHandler(trackingController.deleteDailyLog));
router.put("/daily-logs", asyncHandler(trackingController.saveDailyLog));

export default router;
