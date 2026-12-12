-- Per-participant notice acceptance only. No audio is stored.
CREATE TABLE "CallProcessingConsent" (
  "id" TEXT PRIMARY KEY,
  "callId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "policyVersion" TEXT NOT NULL,
  "grantedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "revokedAt" TIMESTAMP(3),
  CONSTRAINT "CallProcessingConsent_callId_userId_key" UNIQUE ("callId", "userId"),
  CONSTRAINT "CallProcessingConsent_participant_fkey" FOREIGN KEY ("callId", "userId") REFERENCES "CallParticipant"("callId", "userId") ON DELETE CASCADE ON UPDATE CASCADE
);
