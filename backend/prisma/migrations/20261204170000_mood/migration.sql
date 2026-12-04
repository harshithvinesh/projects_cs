-- Mood themes (docs/superpowers/specs/2026-12-04-mood-themes-design.md): each account's mood,
-- whether weather effects play, and when the mood was chosen (null = not asked yet).
CREATE TYPE "Mood" AS ENUM ('RAINY', 'SUNNY', 'SPRING', 'AUTUMN', 'WINTER', 'NIGHT', 'CLASSIC');

ALTER TABLE "User"
  ADD COLUMN "mood" "Mood" NOT NULL DEFAULT 'CLASSIC',
  ADD COLUMN "effects" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "moodChosenAt" TIMESTAMPTZ(3);
