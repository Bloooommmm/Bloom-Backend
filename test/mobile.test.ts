import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { prisma } from "../src/config/index.js";
import { parseProfile, userService } from "../src/modules/user/user.service.js";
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
    } finally {
      await prisma.msUser.deleteMany({ where: { firebaseUid: { in: [uid, uid + "2"] } } });
      await prisma.$disconnect();
    }
  });
