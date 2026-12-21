-- Cuisines get a named icon instead of an emoji.
ALTER TABLE "Cuisine" RENAME COLUMN "emoji" TO "icon";
ALTER TABLE "Cuisine" ALTER COLUMN "icon" SET DEFAULT 'utensils';
UPDATE "Cuisine" SET "icon" = CASE "icon"
  WHEN '🍛' THEN 'cooking-pot'
  WHEN '🍚' THEN 'wheat'
  WHEN '🥟' THEN 'cookie'
  WHEN '🥗' THEN 'salad'
  WHEN '🍜' THEN 'soup'
  WHEN '🍮' THEN 'cake'
  WHEN '🍢' THEN 'flame'
  WHEN '🍳' THEN 'egg'
  ELSE 'utensils'
END;
