import { prisma } from "../../config/index.js";

const publicUser = {
  id: true, email: true, name: true, firebaseUid: true, createdAt: true, updatedAt: true,
  nickname: true, hasStartedPeriod: true, usualPeriodLength: true, lastPeriodStart: true,
  onboardingCompleted: true,
} as const;

export const userRepository = {
  updateMe(firebaseUid: string, data: {
    nickname: string;
    hasStartedPeriod: boolean | null;
    usualPeriodLength: number | null;
    lastPeriodStart: Date | null;
  }) {
    return prisma.msUser.update({
      where: { firebaseUid },
      data: { ...data, onboardingCompleted: true },
      select: publicUser,
    });
  },
  create(data: { email: string; name?: string; password?: string }) {
    return prisma.msUser.create({ data, select: publicUser });
  },

  findAll() {
    return prisma.msUser.findMany({ select: publicUser, orderBy: { createdAt: "desc" } });
  },

  findById(id: string) {
    return prisma.msUser.findUnique({ where: { id }, select: publicUser });
  },

  update(id: string, data: { email?: string; name?: string; password?: string }) {
    return prisma.msUser.update({ where: { id }, data, select: publicUser });
  },

  delete(id: string) {
    return prisma.msUser.delete({ where: { id } });
  },

  upsertFirebase(data: { firebaseUid: string; email: string; name?: string }) {
    return prisma.msUser.upsert({ 
      where: { firebaseUid: data.firebaseUid }, 
      create: data, 
      update: { email: data.email, name: data.name }, 
      select: publicUser });
  },

  findByEmail(email: string) {
     return prisma.msUser.findUnique({ where: { email }, select: publicUser }); 
  },


};
