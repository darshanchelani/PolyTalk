-- All queue, block and call lifecycle writers must hold this lock first.
-- One row intentionally serializes matching operations for the initial pilot.
CREATE TABLE "MatchLock" ("id" INTEGER PRIMARY KEY CHECK ("id" = 1));
INSERT INTO "MatchLock" ("id") VALUES (1);
-- Backstop against a participant being assigned to more than one live call.
ALTER TABLE "CallParticipant" ADD COLUMN "active" BOOLEAN NOT NULL DEFAULT true;
CREATE UNIQUE INDEX "CallParticipant_one_active_per_user" ON "CallParticipant" ("userId") WHERE "active" = true;
