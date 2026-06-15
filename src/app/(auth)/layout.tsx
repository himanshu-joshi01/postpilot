import Link from "next/link";
import { Sparkles } from "lucide-react";

export const dynamic = "force-dynamic";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Form side */}
      <div className="flex flex-col px-6 py-8">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-white">
            <Sparkles size={18} />
          </span>
          <span className="text-lg font-semibold tracking-tight">
            PostPilot
          </span>
        </Link>
        <div className="flex flex-1 items-center justify-center">
          <div className="w-full max-w-sm">{children}</div>
        </div>
      </div>

      {/* Brand side */}
      <div className="relative hidden overflow-hidden bg-nav lg:block">
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(70% 60% at 70% 20%, rgba(79,70,229,0.35), transparent 60%)",
          }}
        />
        <div className="relative flex h-full flex-col justify-center px-14 text-white">
          <h2 className="text-3xl font-semibold leading-tight">
            Schedule once.
            <br />
            Publish everywhere.
          </h2>
          <p className="mt-4 max-w-md text-nav-muted">
            The social media command center for teams who want to stay
            consistent without the daily busywork.
          </p>
          <ul className="mt-8 space-y-3 text-sm text-nav-foreground">
            {[
              "Plan a week of content in minutes",
              "Tailor each post per network with live preview",
              "Auto-publish with reliable delivery",
            ].map((t) => (
              <li key={t} className="flex items-center gap-2.5">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[11px]">
                  ✓
                </span>
                {t}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
