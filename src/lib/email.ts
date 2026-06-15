import nodemailer from "nodemailer";

// Transactional email. Uses SMTP when configured; otherwise logs the message to
// the console (a "dev outbox") so flows are testable without a mail provider.
// Swap nodemailer for Resend/SES/Postmark in production if preferred — the
// send helpers below are the only call sites.

function appUrl(): string {
  return process.env.APP_URL ?? "http://localhost:3000";
}

const isConfigured = () => !!process.env.SMTP_HOST;

const transporter = isConfigured()
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT ?? 587),
      secure: Number(process.env.SMTP_PORT ?? 587) === 465,
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
        : undefined,
    })
  : null;

const FROM = process.env.EMAIL_FROM ?? "PostPilot <noreply@postpilot.app>";

interface Mail {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export async function sendMail(mail: Mail): Promise<void> {
  if (!transporter) {
    console.log(
      `\n[email:dev-outbox] To: ${mail.to}\n  Subject: ${mail.subject}\n  ${mail.text}\n`,
    );
    return;
  }
  await transporter.sendMail({ from: FROM, ...mail });
}

// Minimal branded wrapper so the dev console and real inbox look consistent.
function layout(heading: string, body: string, cta?: { label: string; url: string }) {
  const button = cta
    ? `<a href="${cta.url}" style="display:inline-block;background:#4f46e5;color:#fff;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:600">${cta.label}</a>`
    : "";
  return `<div style="font-family:system-ui,sans-serif;max-width:480px;margin:auto;color:#0f172a">
    <h2 style="color:#4f46e5">PostPilot</h2>
    <h3>${heading}</h3>
    <p style="color:#475569;line-height:1.6">${body}</p>
    ${button}
  </div>`;
}

export async function sendVerificationEmail(to: string, token: string) {
  const url = `${appUrl()}/api/auth/verify?token=${token}`;
  await sendMail({
    to,
    subject: "Verify your PostPilot email",
    text: `Verify your email: ${url}`,
    html: layout(
      "Confirm your email",
      "Welcome to PostPilot! Confirm your email address to secure your account.",
      { label: "Verify email", url },
    ),
  });
}

export async function sendPasswordResetEmail(to: string, token: string) {
  const url = `${appUrl()}/reset?token=${token}`;
  await sendMail({
    to,
    subject: "Reset your PostPilot password",
    text: `Reset your password: ${url} (expires in 1 hour)`,
    html: layout(
      "Reset your password",
      "We received a request to reset your password. This link expires in 1 hour. If you didn't request it, you can ignore this email.",
      { label: "Reset password", url },
    ),
  });
}

export async function sendPublishFailureEmail(
  to: string,
  postExcerpt: string,
  errors: string[],
) {
  await sendMail({
    to,
    subject: "A scheduled post failed to publish",
    text: `Your post "${postExcerpt}" failed:\n${errors.join("\n")}`,
    html: layout(
      "A post failed to publish",
      `Your post "<em>${postExcerpt}</em>" couldn't be published:<br><br>${errors
        .map((e) => `• ${e}`)
        .join("<br>")}`,
      { label: "Review in PostPilot", url: `${appUrl()}/calendar` },
    ),
  });
}

export async function sendAccountExpiredEmail(to: string, accountName: string) {
  await sendMail({
    to,
    subject: `Reconnect ${accountName} on PostPilot`,
    text: `${accountName} needs to be reconnected — its access token expired.`,
    html: layout(
      "An account needs reconnecting",
      `<strong>${accountName}</strong>'s access expired and couldn't be refreshed automatically. Reconnect it so your scheduled posts keep going out.`,
      { label: "Reconnect account", url: `${appUrl()}/accounts` },
    ),
  });
}
