-- Initial data model only. No services use these tables in M1.
CREATE TABLE "User" ("id" TEXT PRIMARY KEY, "email" TEXT NOT NULL UNIQUE, "role" TEXT NOT NULL DEFAULT 'USER', "status" TEXT NOT NULL DEFAULT 'ACTIVE', "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "deletedAt" TIMESTAMP(3));
CREATE TABLE "Profile" ("userId" TEXT PRIMARY KEY REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE, "displayName" TEXT NOT NULL, "birthDate" DATE NOT NULL, "country" TEXT, "nativeLanguage" TEXT NOT NULL, "partnerLanguage" TEXT NOT NULL, "topics" TEXT[] NOT NULL, "updatedAt" TIMESTAMP(3) NOT NULL);
CREATE TABLE "Consent" ("id" TEXT PRIMARY KEY, "userId" TEXT NOT NULL, "policyVersion" TEXT NOT NULL, "purpose" TEXT NOT NULL, "granted" BOOLEAN NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX "Consent_userId_purpose_idx" ON "Consent"("userId", "purpose");
CREATE TABLE "QueueEntry" ("id" TEXT PRIMARY KEY, "userId" TEXT NOT NULL UNIQUE, "status" TEXT NOT NULL DEFAULT 'WAITING', "expiresAt" TIMESTAMP(3) NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX "QueueEntry_status_expiresAt_idx" ON "QueueEntry"("status", "expiresAt");
CREATE TABLE "CallSession" ("id" TEXT PRIMARY KEY, "status" TEXT NOT NULL DEFAULT 'PENDING', "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "endedAt" TIMESTAMP(3));
CREATE TABLE "CallParticipant" ("id" TEXT PRIMARY KEY, "callId" TEXT NOT NULL REFERENCES "CallSession"("id") ON DELETE CASCADE ON UPDATE CASCADE, "userId" TEXT NOT NULL, UNIQUE("callId", "userId"));
CREATE INDEX "CallParticipant_userId_idx" ON "CallParticipant"("userId");
CREATE TABLE "UsageLedger" ("id" TEXT PRIMARY KEY, "userId" TEXT NOT NULL, "callId" TEXT NOT NULL, "seconds" INTEGER NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX "UsageLedger_userId_createdAt_idx" ON "UsageLedger"("userId", "createdAt");
CREATE TABLE "Rating" ("id" TEXT PRIMARY KEY, "userId" TEXT NOT NULL, "callId" TEXT NOT NULL, "value" INTEGER NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE("userId", "callId"));
CREATE TABLE "Block" ("id" TEXT PRIMARY KEY, "blockerId" TEXT NOT NULL, "blockedId" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE("blockerId", "blockedId"));
CREATE INDEX "Block_blockedId_blockerId_idx" ON "Block"("blockedId", "blockerId");
CREATE TABLE "Report" ("id" TEXT PRIMARY KEY, "reporterId" TEXT NOT NULL, "subjectId" TEXT NOT NULL, "callId" TEXT, "category" TEXT NOT NULL, "detail" TEXT, "status" TEXT NOT NULL DEFAULT 'OPEN', "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX "Report_status_createdAt_idx" ON "Report"("status", "createdAt");
CREATE TABLE "AdminAction" ("id" TEXT PRIMARY KEY, "adminId" TEXT NOT NULL, "subjectId" TEXT NOT NULL, "reportId" TEXT, "action" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX "AdminAction_subjectId_createdAt_idx" ON "AdminAction"("subjectId", "createdAt");
