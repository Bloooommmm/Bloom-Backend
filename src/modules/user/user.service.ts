import { AppError } from "../../utils/index.js";
import { userRepository } from "./user.repository.js";
import { loggedDate } from "../tracking/tracking.service.js";

export function parseProfile(body: unknown) {
  if (!body || typeof body !== "object") throw new AppError("Profile is required", 400);
  const { nickname, hasStartedPeriod, usualPeriodLength, lastPeriodStart } = body as Record<string, unknown>;
  if (typeof nickname !== "string" || !nickname.trim() || nickname.trim().length > 60) {
    throw new AppError("Enter a nickname of up to 60 characters", 400);
  }
  if (hasStartedPeriod !== null && typeof hasStartedPeriod !== "boolean") {
    throw new AppError("Invalid period history", 400);
  }
  if (usualPeriodLength !== null && (typeof usualPeriodLength !== "number" ||
    !Number.isInteger(usualPeriodLength) || usualPeriodLength < 1 || usualPeriodLength > 14)) {
    throw new AppError("Period length must be between 1 and 14 days", 400);
  }
  return {
    nickname: nickname.trim(), hasStartedPeriod, usualPeriodLength,
    lastPeriodStart: lastPeriodStart === null ? null : loggedDate(lastPeriodStart),
  };
}

function requireEmail(value: unknown): string {
  if (typeof value !== "string" || !value.includes("@")) throw new AppError("A valid email is required", 400);
  return value.trim().toLowerCase();
}

export const userService = {
  updateMe(firebaseUid: string, body: unknown) {
    return userRepository.updateMe(firebaseUid, parseProfile(body));
  },
  upsertFirebase(data: { firebaseUid: string; email?: string; name?: string }) {
    if (!data.email) throw new AppError("Firebase account email is required", 400);

    const email = requireEmail(data.email);
    const name = typeof data.name === "string" ? data.name.trim() : undefined;

    return userRepository.upsertFirebase({ firebaseUid: data.firebaseUid, email, name: data.name });
  },

  create(data: { email?: unknown; name?: unknown; password?: unknown }) {
    const email = requireEmail(data.email);

    return userRepository.create(
      { 
        email, name: typeof data.name === "string" ? data.name.trim() : undefined, password: typeof data.password === "string" ? data.password : undefined 
      });
  },

  list() {
    return userRepository.findAll();
  },

  async get(id: string) {
    const user = await userRepository.findById(id);
    if (!user) throw new AppError("User is not found", 404);
    return user;
  },

  update(id: string, data: { email?: unknown; name?: unknown; password?: unknown }) {
    return userRepository.update(id, {
      ...(data.email !== undefined ? { email: requireEmail(data.email) } : {}),
      ...(data.name !== undefined ? { name: typeof data.name === "string" ? data.name.trim() : undefined } : {}),
      ...(data.password !== undefined ? { password: typeof data.password === "string" ? data.password : undefined } : {}),
    });
  },

  delete(id: string) {
    return userRepository.delete(id);
  },

};
