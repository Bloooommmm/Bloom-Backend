import type { Request, Response } from "express";
import { listResponse, singleResponse } from "../../utils/index.js";
import { trackingService } from "./tracking.service.js";
import { RemoteConfigUser } from "firebase-admin/remote-config";

async function userId(req: Request) {
  if (!req.firebaseUser?.uid) throw new Error("Authenticated user is missing");
  return trackingService.resolveUser(req.firebaseUser.uid);
}

export const trackingController = {
  async periods(req: Request, res: Response) {
    res.json(listResponse(await trackingService.periods(await userId(req))));
  },

  async createPeriod(req: Request, res: Response) {
    res
      .status(201)
      .json(singleResponse(await trackingService.createPeriod(await userId(req), req.body)));
  },

  async finishPeriod(req: Request, res: Response) {
    res.json(
      singleResponse(
        await trackingService.finishPeriod(await userId(req), String(req.params.id), req.body)
      )
    );
  },

  async deletePeriod(req: Request, res: Response) {
    res.json(
      singleResponse(
        await trackingService.deletePeriod(await userId(req), String(req.params.id))
      )
    );
  },

  async dailyLogs(req: Request, res: Response) {
    const date = typeof req.query.date === "string" ? req.query.date : undefined;
    if (date) {
      res.json(singleResponse(await trackingService.dailyLog(await userId(req), date)));
      return;
    }
    res.json(listResponse(await trackingService.dailyLogs(await userId(req))));
  },

  async deleteDailyLog(req: Request, res: Response) {
    res.json(singleResponse(await trackingService.deleteDailyLog(await userId(req), req.params.date)));
  },

  async saveDailyLog(req: Request, res: Response) {
    res.json(
      singleResponse(await trackingService.saveDailyLog(await userId(req), req.body))
    );
  },  

  
  // startPeriod(userId: string, raw: unknown) {
  //   const body = input(raw);
  //   const startDate = loggedDate(body.startDate);
  //   return trackingRepository.startPeriod(userId, startDate);
  // },

  // endPeriod(userId: string, raw: unknown) {
  //   const body = input(raw);
  //   const endDate = loggedDate(body.endDate);
  //   return trackingRepository.endPeriod(userId, endDate);
  // },

  async startPeriod(req: Request, res: Response){
    res.json(
      singleResponse(await trackingService.startPeriod(await userId(req), req.body))
    );
  },

  async endPeriod(req: Request, res: Response){
    res.json(
      singleResponse(await trackingService.endPeriod(await userId(req), req.body))
    );
  },
};
