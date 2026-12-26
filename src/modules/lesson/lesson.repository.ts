import { prisma } from "../../config/index.js";

import type { MsLesson } from "../../generated/prisma/client.js";

type LessonFields = Pick<MsLesson, "title" | "content" | "estimatedReadTime" | "isPublished"> &
  Partial<Pick<MsLesson, "category" | "description" | "sourceUrl" | "imageUrl">>;

export const lessonRepository = {
  create(data: LessonFields & { slug: string }) {
    return prisma.msLesson.create({ data });
  },
  findAll(onlyPublished: boolean) {
    return prisma.msLesson.findMany({ where: onlyPublished ? { isPublished: true } : undefined, orderBy: { createdAt: "desc" } });
  },
  findBySlug(slug: string) {
    return prisma.msLesson.findUnique({ where: { slug } });
  },
  update(id: string, data: Partial<LessonFields>) {
    return prisma.msLesson.update({ where: { id }, data });
  },
  delete(id: string) {
    return prisma.msLesson.delete({ where: { id } });
  },
};
