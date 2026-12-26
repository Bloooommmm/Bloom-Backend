-- Only identify the original five articles. Preserve editorial changes.
UPDATE "MsLesson" AS l
SET "category" = COALESCE(l."category", v.category::"LessonCategory"),
    "description" = COALESCE(l."description", v.summary),
    "sourceUrl" = COALESCE(l."sourceUrl", 'https://www.nhs.uk/' || v.source)
FROM (VALUES
  ('your-first-period-what-should-you-prepare', 'PERIOD_BASICS', 'What to pack and who to ask for help when your first period arrives.', 'conditions/periods/starting-periods/'),
  ('period-cramps-101-what-is-actually-going-on', 'BODY_FEELINGS', 'Learn what causes cramps and how to find relief.', 'symptoms/period-pain/'),
  ('why-do-mood-swings-happen-during-your-period', 'BODY_FEELINGS', 'Explore how your feelings can change around your period.', 'conditions/pre-menstrual-syndrome/'),
  ('period-fatigue-why-you-feel-so-tired-even-after-sleeping', 'SELF_CARE', 'What to do when you feel tired around your period.', 'conditions/pre-menstrual-syndrome/'),
  ('why-you-crave-chocolate-and-carbs-before-your-period', 'SELF_CARE', 'Get to know your appetite and cravings before your period.', 'conditions/pre-menstrual-syndrome/')
) AS v(slug, category, summary, source)
WHERE l.slug = v.slug;
