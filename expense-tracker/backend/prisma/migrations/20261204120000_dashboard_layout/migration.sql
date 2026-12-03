-- Each account's Overview layout (null = default).
ALTER TABLE "User" ADD COLUMN "dashboardLayout" JSONB;
