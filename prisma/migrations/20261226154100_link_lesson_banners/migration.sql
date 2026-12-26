UPDATE "MsLesson" AS l
SET "imageUrl" = 'https://bloom-be.yanzz.dev/assets/lessons/' || v.filename
FROM (VALUES
  ('your-first-period-what-should-you-prepare', 'article_first_period_banner.png'),
  ('period-cramps-101-what-is-actually-going-on', 'article_cramps_banner.png'),
  ('why-do-mood-swings-happen-during-your-period', 'article_mood_banner.png'),
  ('period-fatigue-why-you-feel-so-tired-even-after-sleeping', 'article_fatigue_banner.png'),
  ('why-you-crave-chocolate-and-carbs-before-your-period', 'article_cravings_banner.png')
) AS v(slug, filename)
WHERE l.slug = v.slug AND l."imageUrl" IS NULL;
