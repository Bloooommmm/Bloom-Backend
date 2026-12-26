import { AppError } from "../../utils/index.js";
import { prisma } from "../../config/index.js";
import { trackingRepository } from "./tracking.repository.js";
import { Flow, Mood, Symptom } from "../../generated/prisma/enums.js";

export function parseDate(value: unknown) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new AppError("A valid date is required (YYYY-MM-DD)", 400);
  }
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.valueOf()) || parsed.toISOString().slice(0, 10) !== value) {
    throw new AppError("A valid date is required", 400);
  }
  return parsed;
}

export function loggedDate(value: unknown) {
  const date = parseDate(value);
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  if (date > parseDate(today)) {
    throw new AppError("A logged date cannot be in the future", 400);
  }
  return date;
}

function input(body: unknown): Record<string, unknown> {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new AppError("A JSON object is required", 400);
  }
  return body as Record<string, unknown>;
}

function parseEnumArray<T extends string>(value: unknown, enumObj: Record<string, T>, fieldName: string): T[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw new AppError(`${fieldName} must be an array`, 400);
  const validValues = Object.values(enumObj);
  return value.map(item => {
    if (typeof item !== "string") throw new AppError(`Invalid ${fieldName} item`, 400);
    const normalized = item.trim().toUpperCase() as T;
    if (!validValues.includes(normalized)) throw new AppError(`Invalid ${fieldName}: ${item}`, 400);
    return normalized;
  });
}

export const trackingService = {
  async resolveUser(firebaseUid: string) {
    const user = await prisma.msUser.findUnique({ where: { firebaseUid }, select: { id: true } });
    if (!user) throw new AppError("User profile is not synced", 409);
    return user.id;
  },

  periods(userId: string) {
    return trackingRepository.listPeriods(userId);
  },

  createPeriod(userId: string, raw: unknown) {
    const body = input(raw);
    const startDate = loggedDate(body.startDate);
    const endDate = body.endDate == null
      ? null
      : loggedDate(body.endDate);
    return trackingRepository.createPeriod(userId, { startDate, endDate });
  },

  finishPeriod(userId: string, id: string, raw: unknown) {
    const body = input(raw);
    if (body.startDate === undefined && body.endDate === undefined) {
      throw new AppError("Provide a start or end date to update", 400);
    }
    return trackingRepository.updatePeriod(userId, id, {
      ...(body.startDate === undefined ? {} : { startDate: loggedDate(body.startDate) }),
      ...(body.endDate === undefined ? {} : { endDate: body.endDate === null ? null : loggedDate(body.endDate) }),
    });
  },

  startPeriod(userId: string, raw: unknown) {
    const body = input(raw);
    const startDate = loggedDate(body.startDate);
    return trackingRepository.startPeriod(userId, startDate);
  },

  endPeriod(userId: string, raw: unknown) {
    const body = input(raw);
    const endDate = loggedDate(body.endDate);
    return trackingRepository.endPeriod(userId, endDate);
  },

  updatePeriod(userId: string, id: string, raw: unknown) {
    const body = input(raw);
    if (body.startDate === undefined && body.endDate === undefined) {
      throw new AppError("Provide a start or end date to update", 400);
    }
    return trackingRepository.updatePeriod(userId, id, {
      ...(body.startDate === undefined ? {} : { startDate: loggedDate(body.startDate) }),
      ...(body.endDate === undefined ? {} : { endDate: body.endDate === null ? null : loggedDate(body.endDate) }),
    });
  },

  deletePeriod(userId: string, id: string) {
    return trackingRepository.deletePeriod(userId, id);
  },

  dailyLogs(userId: string) {
    return trackingRepository.listDailyLogs(userId);
  },

  async dailyLog(userId: string, rawDate: unknown) {
    const dailyLog = await trackingRepository.findDailyLog(userId, parseDate(rawDate));
    if (!dailyLog) throw new AppError("Daily log is not found", 404);
    return dailyLog;
  },

  deleteDailyLog(userId: string, rawDate: unknown) {
    return trackingRepository.deleteDailyLog(userId, parseDate(rawDate));
  },

  saveDailyLog(userId: string, raw: unknown) {
    const body = input(raw);
    const date = loggedDate(body.date);

    let flow: Flow | null | undefined = undefined;
    if (body.flow === null) {
      flow = null;
    } else if (body.flow !== undefined) {
      if (typeof body.flow !== "string") throw new AppError("Invalid flow", 400);
      const normalized = body.flow.trim().toUpperCase() as Flow;
      if (!Object.values(Flow).includes(normalized)) throw new AppError("Invalid flow", 400);
      flow = normalized;
    }

    const moods = parseEnumArray(body.moods, Mood, "moods");
    const symptoms = parseEnumArray(body.symptoms, Symptom, "symptoms");
    if (body.note !== undefined && typeof body.note !== "string") {
      throw new AppError("Invalid note", 400);
    }
    const note = body.note?.trim();

    return trackingRepository.saveDailyLog(userId, { date, flow, moods, symptoms, note });
  },
};
