-- Roles (F31): "Who are you?" sets up what each account sees first. Nothing is locked.
CREATE TYPE "Role" AS ENUM ('STUDENT', 'FREELANCER', 'SALARIED');

ALTER TABLE "User"
  ADD COLUMN "roles" "Role"[] NOT NULL DEFAULT ARRAY[]::"Role"[],
  ADD COLUMN "rolesChosenAt" TIMESTAMPTZ(3),
  ADD COLUMN "clientsOn" BOOLEAN;

-- Accounts from before roles count as freelancers, so nothing changes for them and they aren't asked.
UPDATE "User" SET "roles" = ARRAY['FREELANCER']::"Role"[], "rolesChosenAt" = CURRENT_TIMESTAMP;
