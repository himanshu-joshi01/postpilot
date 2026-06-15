import { PrismaClient } from "@prisma/client";
import { config } from "dotenv";
import bcrypt from "bcryptjs";
import { encrypt } from "../src/lib/crypto";

config();

const db = new PrismaClient();

// Demo login: founder@acmestudio.co / demo12345
const DEMO_PASSWORD = "demo12345";

// Seeds a demo org, user, two connected accounts, and a spread of posts
// (published, scheduled, draft, failed) so every screen has realistic data.
async function main() {
  console.log("Seeding PostPilot demo data...");

  await db.postTarget.deleteMany();
  await db.post.deleteMany();
  await db.socialAccount.deleteMany();
  await db.user.deleteMany();
  await db.organization.deleteMany();

  const org = await db.organization.create({
    data: { name: "Acme Studio", plan: "pro" },
  });

  const user = await db.user.create({
    data: {
      orgId: org.id,
      email: "founder@acmestudio.co",
      name: "Jordan Avery",
      passwordHash: await bcrypt.hash(DEMO_PASSWORD, 10),
      role: "owner",
    },
  });

  const linkedin = await db.socialAccount.create({
    data: {
      orgId: org.id,
      platform: "linkedin",
      externalId: "li-demo-12345",
      displayName: "Jordan Avery",
      avatarUrl: null,
      accessToken: encrypt("demo-linkedin-token"),
      scopes: "openid profile w_member_social",
      status: "connected",
    },
  });

  const instagram = await db.socialAccount.create({
    data: {
      orgId: org.id,
      platform: "instagram",
      externalId: "ig-demo-67890",
      displayName: "@acmestudio",
      avatarUrl: null,
      accessToken: encrypt("demo-instagram-token"),
      scopes: "instagram_basic instagram_content_publish",
      status: "connected",
    },
  });

  const now = Date.now();
  const hours = (h: number) => new Date(now + h * 3600_000);
  const days = (d: number) => new Date(now + d * 86_400_000);

  // Published posts (with engagement metrics).
  const published = [
    {
      content:
        "We shipped a major redesign this week. Three lessons from rebuilding our onboarding flow that cut time-to-value by 40%. 🧵",
      scheduledAt: days(-2),
      likes: 312,
      comments: 28,
      shares: 14,
      impressions: 8420,
    },
    {
      content:
        "Hiring is a product. Treat your job description like a landing page and your candidate experience like a funnel.",
      scheduledAt: days(-4),
      likes: 196,
      comments: 11,
      shares: 9,
      impressions: 5130,
    },
  ];

  for (const p of published) {
    const post = await db.post.create({
      data: {
        orgId: org.id,
        authorId: user.id,
        content: p.content,
        status: "published",
        scheduledAt: p.scheduledAt,
      },
    });
    await db.postTarget.create({
      data: {
        postId: post.id,
        socialAccountId: linkedin.id,
        platform: "linkedin",
        status: "published",
        externalPostId: `urn:li:share:${post.id}`,
        permalink: "https://www.linkedin.com/feed/",
        publishedAt: p.scheduledAt,
        likes: p.likes,
        comments: p.comments,
        shares: p.shares,
        impressions: p.impressions,
        metricsAt: new Date(),
      },
    });
  }

  // Scheduled posts (upcoming).
  const scheduled = [
    { content: "Friday reflection: the best product decisions we made by saying no.", at: hours(20) },
    { content: "Behind the scenes of our latest launch — swipe through. ✨", at: days(1), media: true },
    { content: "3 metrics every early-stage SaaS should watch (and 2 vanity ones to ignore).", at: days(2) },
    { content: "Customer story: how Northwind cut reporting time from 6 hours to 6 minutes.", at: days(3) },
  ];

  for (const s of scheduled) {
    const post = await db.post.create({
      data: {
        orgId: org.id,
        authorId: user.id,
        content: s.content,
        mediaUrls: s.media
          ? JSON.stringify(["https://picsum.photos/seed/postpilot/1080"])
          : "[]",
        status: "scheduled",
        scheduledAt: s.at,
      },
    });
    // Fan out to LinkedIn always; Instagram only when there's media.
    await db.postTarget.create({
      data: {
        postId: post.id,
        socialAccountId: linkedin.id,
        platform: "linkedin",
        status: "pending",
      },
    });
    if (s.media) {
      await db.postTarget.create({
        data: {
          postId: post.id,
          socialAccountId: instagram.id,
          platform: "instagram",
          status: "pending",
        },
      });
    }
  }

  // A draft and a failed post.
  await db.post.create({
    data: {
      orgId: org.id,
      authorId: user.id,
      content: "Draft: thread idea about pricing psychology — needs a stronger hook.",
      status: "draft",
    },
  });

  const failedPost = await db.post.create({
    data: {
      orgId: org.id,
      authorId: user.id,
      content: "This one failed to publish because the token expired.",
      status: "failed",
      scheduledAt: days(-1),
    },
  });
  await db.postTarget.create({
    data: {
      postId: failedPost.id,
      socialAccountId: instagram.id,
      platform: "instagram",
      status: "failed",
      attempts: 3,
      error: "Account access token expired. Reconnect the account.",
    },
  });

  console.log("Seed complete: 1 org, 1 user, 2 accounts, 8 posts.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
