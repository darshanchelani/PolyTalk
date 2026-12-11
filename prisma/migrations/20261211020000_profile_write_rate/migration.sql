-- Local profile-write throttling; not a general sign-in, matching, or API rate limiter.
CREATE TABLE "ProfileWriteRate" (
  "userId" TEXT PRIMARY KEY,
  "windowStart" TIMESTAMP(3) NOT NULL,
  "count" INTEGER NOT NULL DEFAULT 0
);
