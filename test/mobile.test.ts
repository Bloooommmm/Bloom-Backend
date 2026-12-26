import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { prisma } from "../src/config/index.js";
import { parseProfile, userService } from "../src/modules/user/user.service.js";
import { lessonService, metadata } from "../src/modules/lesson/lesson.service.js";
import { trackingService } from "../src/modules/tracking/tracking.service.js";

const profile = { nickname: "  Sky  ", usualPeriodLength: 5, hasStartedPeriod: true, lastPeriodStart: "2025-03-01" };

test("personalization whitelists editable fields and validates dates and length", () => {
  assert.deepEqual(parseProfile({ ...profile, firebaseUid: "other", email: "other" }), {
    ...profile, nickname: "Sky", lastPeriodStart: new Date("2025-03-01"),
  });
  for (const value of [0, 15, 1.5, "5"]) {
    assert.throws(() => parseProfile({ ...profile, usualPeriodLength: value }));
  }
  assert.throws(() => parseProfile({ ...profile, lastPeriodStart: "2025-02-29" }));
  assert.throws(() => parseProfile({ ...profile, nickname: "  " }));
});

test("personalization, periods and daily logs survive login and stay private",
  { skip: process.env.BLOOM_TEST_DATABASE !== "true" }, async () => {
    const uid = randomUUID();
    const identity = { firebaseUid: uid, email: uid + "@example.invalid", name: "Test" };
    try {
      const user = await userService.upsertFirebase(identity);
      const other = await userService.upsertFirebase({ firebaseUid: uid + "2", email: uid + "2@example.invalid" });
      assert.equal(user.onboardingCompleted, false);
      await userService.updateMe(uid, profile);
      const again = await userService.upsertFirebase(identity);
      assert.equal(again.nickname, "Sky");
      assert.equal(again.onboardingCompleted, true);
      const period = await trackingService.createPeriod(user.id, { startDate: "2025-03-01" });
      await trackingService.finishPeriod(user.id, period.id, { endDate: "2025-03-04" });
      await assert.rejects(trackingService.finishPeriod(other.id, period.id, { endDate: "2025-03-05" }));
      await trackingService.saveDailyLog(user.id, { date: "2025-03-02", moods: ["CALM"], symptoms: ["CRAMPS"], flow: "LIGHT", note: "test" });
      assert.equal((await trackingService.dailyLogs(user.id))[0].note, "test");
      assert.deepEqual(await trackingService.dailyLogs(other.id), []);
      assert.deepEqual(await trackingService.periods(other.id), []);
      const edited = await trackingService.finishPeriod(user.id, period.id, { startDate: "2025-02-28" });
      assert.equal(edited.id, period.id);
      assert.equal(edited.startDate.toISOString().slice(0, 10), "2025-02-28");
      await assert.rejects(trackingService.deletePeriod(other.id, period.id));
      await trackingService.deletePeriod(user.id, period.id);
      assert.deepEqual(await trackingService.periods(user.id), []);
      await assert.rejects(trackingService.deleteDailyLog(other.id, "2025-03-02"), /not found/);
      assert.equal((await trackingService.dailyLog(user.id, "2025-03-02")).note, "test");
      await trackingService.deleteDailyLog(user.id, "2025-03-02");
      await assert.rejects(trackingService.dailyLog(user.id, "2025-03-02"), /not found/);
      await assert.rejects(trackingService.deleteDailyLog(user.id, "2025-03-02"), /not found/);
    } finally {
      await prisma.msUser.deleteMany({ where: { firebaseUid: { in: [uid, uid + "2"] } } });
      await prisma.$disconnect();
    }
  });

test("invalid dates and malformed lesson metadata are rejected", () => {
  assert.throws(() => trackingService.deleteDailyLog("user", "2025-02-29"));
  assert.throws(() => trackingService.saveDailyLog("user", { date: "2999-01-01" }));
  assert.throws(() => metadata({ sourceUrl: "javascript:alert(1)" }));
  assert.throws(() => metadata({ imageUrl: "http://example.org/x.png" }));
  assert.throws(() => metadata({ category: "OTHER" }));
  assert.throws(() => metadata({ description: "a".repeat(501) }));
  assert.deepEqual(metadata({ sourceUrl: null }), { sourceUrl: null });
});

test("lesson metadata survives editing and supports clearing the source",
  { skip: process.env.BLOOM_TEST_DATABASE !== "true" }, async () => {
    const fields = { category: "MY_CYCLE", description: "Test description", imageUrl: "https://example.org/picture.png", sourceUrl: "https://example.org/" };
    const lesson = await lessonService.create({ title: "Test", content: "Content", ...fields });
    try {
      assert.equal((await lessonService.getBySlug(lesson.slug)).sourceUrl, fields.sourceUrl);
      const edited = await lessonService.update(lesson.id, { category: "SELF_CARE", sourceUrl: null });
      assert.equal(edited.category, "SELF_CARE");
      assert.equal(edited.description, fields.description);
      assert.equal(edited.sourceUrl, null);
      assert.equal(edited.imageUrl, fields.imageUrl);
    } finally {
      await lessonService.delete(lesson.id);
    }
    await assert.rejects(lessonService.getBySlug(lesson.slug), /not found/);
    await prisma.$disconnect();
  });
