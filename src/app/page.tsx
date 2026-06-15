import Link from "next/link";
import {
  Sparkles,
  CalendarClock,
  BarChart3,
  ShieldCheck,
  Users,
  Zap,
  ArrowRight,
  Check,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { PlatformIcon } from "@/components/ui/platform-icon";
import { PLATFORM_LIST } from "@/lib/platforms";

const FEATURES = [
  {
    icon: CalendarClock,
    title: "Schedule once, publish everywhere",
    body: "Plan a week of content in minutes. Tailor each post per network and let PostPilot publish at the perfect time.",
  },
  {
    icon: Sparkles,
    title: "AI-assisted drafting",
    body: "Turn a rough idea or a blog post into platform-ready posts with on-brand hooks and formatting.",
  },
  {
    icon: BarChart3,
    title: "Unified analytics",
    body: "Impressions, engagement and top posts across every channel in one dashboard — no more tab juggling.",
  },
  {
    icon: ShieldCheck,
    title: "Secure by design",
    body: "OAuth tokens encrypted at rest, scoped access, and audit-friendly publishing logs.",
  },
  {
    icon: Users,
    title: "Built for teams",
    body: "Roles, approval workflows and multiple workspaces so agencies can manage every client in one place.",
  },
  {
    icon: Zap,
    title: "Reliable delivery",
    body: "A resilient job queue with retries and failure alerts means your posts go out — on time, every time.",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-full bg-surface">
      {/* Nav */}
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-white">
            <Sparkles size={18} />
          </span>
          <span className="text-lg font-semibold tracking-tight">
            PostPilot
          </span>
        </div>
        <nav className="hidden items-center gap-8 text-sm text-muted md:flex">
          <a href="#features" className="hover:text-foreground">
            Features
          </a>
          <a href="#platforms" className="hover:text-foreground">
            Platforms
          </a>
          <a href="#pricing" className="hover:text-foreground">
            Pricing
          </a>
        </nav>
        <Button asChild size="sm">
          <Link href="/dashboard">Open app</Link>
        </Button>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div
          className="pointer-events-none absolute inset-0 -z-10"
          style={{
            background:
              "radial-gradient(60% 50% at 50% 0%, rgba(79,70,229,0.10), transparent 70%)",
          }}
        />
        <div className="mx-auto max-w-3xl px-6 py-20 text-center sm:py-28">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-muted">
            <span className="h-1.5 w-1.5 rounded-full bg-success" />
            Now publishing to LinkedIn &amp; Instagram
          </span>
          <h1 className="mt-6 text-4xl font-semibold tracking-tight text-foreground sm:text-6xl">
            Your social media,
            <br />
            <span className="text-primary">on autopilot.</span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-lg text-muted">
            Plan, schedule and auto-publish daily content across every network
            from one calm, professional command center.
          </p>
          <div className="mt-8 flex items-center justify-center gap-3">
            <Button asChild size="lg">
              <Link href="/dashboard">
                Start scheduling <ArrowRight size={18} />
              </Link>
            </Button>
            <Button asChild size="lg" variant="secondary">
              <Link href="/composer">See the composer</Link>
            </Button>
          </div>
          <p className="mt-4 text-xs text-subtle">
            No credit card required · Demo workspace included
          </p>
        </div>
      </section>

      {/* Platforms */}
      <section
        id="platforms"
        className="border-y border-border bg-background py-12"
      >
        <div className="mx-auto max-w-5xl px-6">
          <p className="text-center text-sm font-medium text-muted">
            Publish to the networks your audience lives on
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-4">
            {PLATFORM_LIST.map((p) => (
              <div
                key={p.id}
                className="flex items-center gap-2.5 rounded-xl border border-border bg-surface px-4 py-2.5"
              >
                <PlatformIcon platform={p.id} size={28} />
                <span className="text-sm font-medium">{p.name}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-6xl px-6 py-20">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-semibold tracking-tight">
            Everything you need to stay consistent
          </h2>
          <p className="mt-3 text-muted">
            The workflow that keeps founders, marketers and agencies posting
            every single day without the busywork.
          </p>
        </div>
        <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <div
              key={f.title}
              className="rounded-[var(--radius-card)] border border-border bg-surface p-6"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-soft text-primary">
                <f.icon size={22} />
              </span>
              <h3 className="mt-4 font-semibold text-foreground">{f.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                {f.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section id="pricing" className="mx-auto max-w-5xl px-6 pb-24">
        <div className="overflow-hidden rounded-3xl bg-nav px-8 py-16 text-center">
          <h2 className="text-3xl font-semibold tracking-tight text-white">
            Ready to put your content on autopilot?
          </h2>
          <p className="mx-auto mt-3 max-w-lg text-nav-muted">
            Start free, then upgrade as you grow. Pro is $29/mo for 5 accounts
            and unlimited scheduling.
          </p>
          <div className="mt-8 flex justify-center">
            <Button asChild size="lg">
              <Link href="/dashboard">
                Open your dashboard <ArrowRight size={18} />
              </Link>
            </Button>
          </div>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-nav-muted">
            {["Free plan available", "Cancel anytime", "Encrypted tokens"].map(
              (t) => (
                <span key={t} className="inline-flex items-center gap-1.5">
                  <Check size={15} className="text-success" />
                  {t}
                </span>
              ),
            )}
          </div>
        </div>
      </section>

      <footer className="border-t border-border py-8 text-center text-sm text-muted">
        PostPilot — a demo SaaS scaffold. Built with Next.js, Prisma &amp;
        Tailwind.
      </footer>
    </div>
  );
}
