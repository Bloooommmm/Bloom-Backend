import { prisma } from "../../config/index.js";
import { AppError } from "../../utils/index.js";
import type { Mood } from "../../generated/prisma/enums.js";

type PeriodDates = { startDate: Date; endDate: Date | null };

export type DailyLogInput = {
  date: Date;
  flow?: "LIGHT" | "MEDIUM" | "HEAVY" | null;
  moods?: Mood[];
  symptoms?: ("CRAMPS" | "HEADACHE" | "FATIGUE" | "BLOATING" | "ACNE")[];
  note?: string;
};

export function assertPeriodRange(data: PeriodDates, others: PeriodDates[]) {
  if (data.endDate && data.endDate < data.startDate) {
    throw new AppError("End date cannot be before start date", 400);
  }
  if (others.some(p => !p.endDate && !data.endDate)) {
    throw new AppError("Finish or edit your ongoing period first", 409);
  }
  if (
    others.some(
      p =>
        data.startDate <= (p.endDate ?? new Date("9999-12-31")) &&
        p.startDate <= (data.endDate ?? new Date("9999-12-31"))
    )
  ) {
    throw new AppError("These dates overlap another period. Edit that period instead.", 409);
  }
}

export const trackingRepository = {
  listPeriods(userId: string) {
    return prisma.trPeriod.findMany({
      where: { userId },
      orderBy: [{ startDate: "desc" }, { updatedAt: "desc" }],
    });
  },

  createPeriod(userId: string, data: PeriodDates) {
    return prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "MsUser" WHERE id = ${userId} FOR UPDATE`;
      const periods = await tx.trPeriod.findMany({ where: { userId } });
      const existing = periods.find(p =>
        p.startDate.getTime() === data.startDate.getTime() &&
        p.endDate?.getTime() === data.endDate?.getTime()
      );
      if (existing) return existing;
      assertPeriodRange(data, periods);
      return tx.trPeriod.create({ data: { userId, ...data } });
    });
  },

  startPeriod(userId: string, startDate: Date) {
    return prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "MsUser" WHERE id = ${userId} FOR UPDATE`;
      const periods = await tx.trPeriod.findMany({ where: { userId } });

      const existing = periods.find(p => p.startDate.getTime() === startDate.getTime());
      if (existing) return existing;

      const data: PeriodDates = { startDate, endDate: null };
      assertPeriodRange(data, periods);

      return tx.trPeriod.create({ data: { userId, ...data } });
    });
  },

  endPeriod(userId: string, endDate: Date) {
    return prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "MsUser" WHERE id = ${userId} FOR UPDATE`;
      const periods = await tx.trPeriod.findMany({
        where: { userId },
        orderBy: { startDate: "desc" },
      });

      const activePeriod = periods.find(
        p => p.endDate === null && endDate >= p.startDate
      );
      if (!activePeriod) {
        throw new AppError("No ongoing period found to end on this date", 404);
      }

      const data: PeriodDates = { startDate: activePeriod.startDate, endDate };
      assertPeriodRange(data, periods.filter(p => p.id !== activePeriod.id));

      return tx.trPeriod.update({
        where: { id: activePeriod.id },
        data: { endDate },
      });
    });
  },

  updatePeriod(userId: string, id: string, changes: Partial<PeriodDates>) {
    return prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "MsUser" WHERE id = ${userId} FOR UPDATE`;
      const periods = await tx.trPeriod.findMany({ where: { userId } });
      const existing = periods.find(p => p.id === id);
      if (!existing) throw new AppError("Period is not found", 404);

      const data: PeriodDates = {
        startDate: changes.startDate ?? existing.startDate,
        endDate: changes.endDate === undefined ? existing.endDate : changes.endDate,
      };
      assertPeriodRange(data, periods.filter(p => p.id !== id));

      return tx.trPeriod.update({ where: { id }, data });
    });
  },

  async deletePeriod(userId: string, id: string) {
    const result = await prisma.trPeriod.deleteMany({ where: { id, userId } });
    if (!result.count) throw new AppError("Period is not found", 404);
    return { id };
  },

  listDailyLogs(userId: string) {
    return prisma.dailyLog.findMany({
      where: { userId },
      orderBy: { date: "desc" },
    });
  },

  findDailyLog(userId: string, date: Date) {
    return prisma.dailyLog.findUnique({
      where: { userId_date: { userId, date } },
    });
  },

  async deleteDailyLog(userId: string, date: Date) {
    const result = await prisma.dailyLog.deleteMany({ where: { userId, date } });
    if (!result.count) throw new AppError("Daily log is not found", 404);
    return { date };
  },

  saveDailyLog(userId: string, data: DailyLogInput) {
    return prisma.dailyLog.upsert({
      where: {
        userId_date: {
          userId,
          date: data.date,
        },
      },
      create: {
        userId,
        date: data.date,
        flow: data.flow ?? null,
        moods: data.moods ?? [],
        symptoms: data.symptoms ?? [],
        note: data.note ?? "",
      },
      update: {
        flow: data.flow,
        moods: data.moods,
        symptoms: data.symptoms,
        note: data.note,
      },
    });
  },

  clearAll(userId: string) {
    return prisma.$transaction([
      prisma.trPeriod.deleteMany({ where: { userId } }),
      prisma.dailyLog.deleteMany({ where: { userId } }),
    ]);
  },
};
