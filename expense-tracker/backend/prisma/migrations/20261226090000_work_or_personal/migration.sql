-- Business vs personal (F16). A transaction without a side of its own follows its category.
-- AlterTable
ALTER TABLE "Category" ADD COLUMN "business" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Transaction" ADD COLUMN "business" BOOLEAN;

-- What was earned from work so far.
UPDATE "Category" SET "business" = true WHERE "kind" = 'INCOME' AND "name" IN ('Consulting', 'Other income');

-- The work categories, for accounts that see the freelancer features (no roles picked, or freelancer).
INSERT INTO "Category" ("id", "userId", "name", "kind", "icon", "rules", "business")
SELECT gen_random_uuid()::text, u."id", c."name", 'EXPENSE', c."icon", '{}', true
FROM "User" u
CROSS JOIN (VALUES ('Software & hosting', 'server'), ('Equipment', 'laptop'), ('Client travel', 'map')) AS c("name", "icon")
WHERE cardinality(u."roles") = 0 OR 'FREELANCER' = ANY (u."roles")
ON CONFLICT ("userId", "name") DO NOTHING;
