-- Track whether we've emailed the owner about a post's publish failure.
ALTER TABLE "Post" ADD COLUMN "failureNotifiedAt" TIMESTAMP(3);
