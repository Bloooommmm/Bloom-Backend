BEGIN;
ALTER TABLE "MsUser"
  ADD COLUMN "nickname" VARCHAR(60),
  ADD COLUMN "hasStartedPeriod" BOOLEAN,
  ADD COLUMN "usualPeriodLength" INTEGER CHECK ("usualPeriodLength" BETWEEN 1 AND 14),
  ADD COLUMN "lastPeriodStart" DATE,
  ADD COLUMN "onboardingCompleted" BOOLEAN NOT NULL DEFAULT false;

CREATE TYPE "Flow" AS ENUM ('LIGHT', 'MEDIUM', 'HEAVY');
CREATE TYPE "Mood" AS ENUM ('HAPPY', 'CALM', 'SAD', 'ANGRY', 'WORRIED');
CREATE TYPE "Symptom" AS ENUM ('CRAMPS', 'HEADACHE', 'FATIGUE', 'BLOATING', 'ACNE');
CREATE TABLE "daily_logs" (
  "user_id" VARCHAR(128) NOT NULL REFERENCES "MsUser"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "date" DATE NOT NULL,
  "flow" "Flow",
  "moods" "Mood"[] NOT NULL,
  "symptoms" "Symptom"[] NOT NULL,
  "note" TEXT NOT NULL DEFAULT '',
  "updated_at" TIMESTAMP(3) NOT NULL,
  PRIMARY KEY ("user_id", "date")
);

-- Keep the original records, including labels outside the new mood set.
INSERT INTO "daily_logs" (user_id, date, moods, symptoms, note, updated_at)
SELECT "userId", "loggedAt",
  CASE WHEN upper(mood) IN ('HAPPY','CALM','SAD','ANGRY','WORRIED')
    THEN ARRAY[upper(mood)::"Mood"] ELSE ARRAY[]::"Mood"[] END,
  ARRAY[]::"Symptom"[], coalesce(note, ''), "updatedAt"
FROM "TrMood";
COMMIT;
