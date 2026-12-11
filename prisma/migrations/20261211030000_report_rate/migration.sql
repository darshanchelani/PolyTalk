CREATE TABLE "ReportRate" (
  "userId" TEXT PRIMARY KEY,
  "windowStart" TIMESTAMP(3) NOT NULL,
  "count" INTEGER NOT NULL DEFAULT 0
);
