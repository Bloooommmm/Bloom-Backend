CREATE TYPE "LessonCategory" AS ENUM ('PERIOD_BASICS', 'MY_CYCLE', 'SELF_CARE', 'BODY_FEELINGS');

ALTER TABLE "MsLesson"
  ADD COLUMN "category" "LessonCategory",
  ADD COLUMN "description" VARCHAR(500),
  ADD COLUMN "sourceUrl" VARCHAR(2048);
