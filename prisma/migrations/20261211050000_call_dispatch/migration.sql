CREATE TABLE "CallDispatchJob" (
  "id" TEXT PRIMARY KEY,
  "callId" TEXT NOT NULL UNIQUE REFERENCES "CallSession"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "claimId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "heartbeatAt" TIMESTAMP(3),
  "finishedAt" TIMESTAMP(3)
);
CREATE INDEX "CallDispatchJob_status_createdAt_idx" ON "CallDispatchJob"("status", "createdAt");
CREATE TABLE "CallTokenRate" (
  "userId" TEXT PRIMARY KEY,
  "windowStart" TIMESTAMP(3) NOT NULL,
  "count" INTEGER NOT NULL DEFAULT 0
);
