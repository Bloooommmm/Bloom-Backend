import { LessonCategory } from "../../generated/prisma/enums.js";
import { AppError } from "../../utils/index.js";
import { lessonRepository } from "./lesson.repository.js";

function calculateReadTime(text: string) {
  return Math.max(1, Math.ceil(text.trim().split(/\s+/).length / 200));
}

function generateSlug(title: string) {
  return `${title.toLowerCase().replace(/[^a-z0-9\s-]/g, "").trim().replace(/\s+/g, "-")}-${Date.now().toString(36)}`;
}

type LessonInput = Record<string, unknown>;

export function metadata(data: LessonInput) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new AppError("A lesson is required", 400);
  }
  if (data.isPublished !== undefined && typeof data.isPublished !== "boolean") {
    throw new AppError("Invalid publication status", 400);
  }
  const { category, description, sourceUrl, imageUrl } = data;
  if (category != null && !Object.values(LessonCategory).includes(category as LessonCategory)) {
    throw new AppError("Invalid lesson category", 400);
  }
  if (description != null && (typeof description !== "string" || !description.trim() || description.trim().length > 500)) {
    throw new AppError("Enter a lesson description of up to 500 characters", 400);
  }
  for (const link of [sourceUrl, imageUrl]) {
    if (link == null) continue;
    if (typeof link !== "string" || link.length > 2048 ||
        !/^https:\/\//i.test(link) || !URL.canParse(link)) {
      throw new AppError("A valid HTTPS URL is required", 400);
    }
    const url = new URL(link);
    if (url.username || url.password) throw new AppError("Invalid lesson URL", 400);
  }
  return {
    ...(category !== undefined && { category: category as LessonCategory | null }),
    ...(description !== undefined && { description: description?.trim() ?? null }),
    ...(sourceUrl !== undefined && { sourceUrl: sourceUrl === null ? null : String(sourceUrl).trim() }),
    ...(imageUrl !== undefined && { imageUrl: imageUrl === null ? null : String(imageUrl).trim() }),
  };
}

export const lessonService = {
  create(data: LessonInput) {
    const fields = metadata(data);
    if (typeof data.title !== "string" || !data.title.trim()) throw new AppError("A lesson title is required", 400);
    if (typeof data.content !== "string" || !data.content.trim()) throw new AppError("Lesson content is required", 400);
    return lessonRepository.create({ ...fields, title: data.title.trim(), slug: generateSlug(data.title), content: data.content, estimatedReadTime: calculateReadTime(data.content), isPublished: data.isPublished !== false });
  },
  list(showAll: boolean) {
    return lessonRepository.findAll(!showAll);
  },
  async getBySlug(slug: string) {
    const lesson = await lessonRepository.findBySlug(slug);
    if (!lesson?.isPublished) throw new AppError("Lesson is not found", 404);
    return lesson;
  },
  update(id: string, data: LessonInput) {
    const fields = metadata(data);
    if (data.title !== undefined && (typeof data.title !== "string" || !data.title.trim())) throw new AppError("A lesson title is required", 400);
    if (data.content !== undefined && (typeof data.content !== "string" || !data.content.trim())) throw new AppError("Lesson content is required", 400);
    if (!Object.keys(fields).length && data.title === undefined && data.content === undefined && data.isPublished === undefined) {
      throw new AppError("Provide at least one lesson field", 400);
    }
    return lessonRepository.update(id, {
      ...fields,
      ...(data.title !== undefined ? { title: data.title as string } : {}),
      ...(data.content !== undefined ? { content: data.content as string, estimatedReadTime: calculateReadTime(data.content as string) } : {}),
      ...(data.isPublished !== undefined ? { isPublished: data.isPublished === true } : {}),
    });
  },
  delete(id: string) {
    return lessonRepository.delete(id);
  },
};
