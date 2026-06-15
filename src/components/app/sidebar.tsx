"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  PenSquare,
  CalendarDays,
  Share2,
  BarChart3,
  Settings,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/composer", label: "Composer", icon: PenSquare },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/accounts", label: "Accounts", icon: Share2 },
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function Sidebar({
  plan,
  usedAccounts,
  maxAccounts,
}: {
  plan: string;
  usedAccounts: number;
  maxAccounts: number;
}) {
  const pathname = usePathname();
  const pct = Math.min(100, Math.round((usedAccounts / maxAccounts) * 100));

  return (
    <aside className="hidden w-64 shrink-0 flex-col bg-nav text-nav-foreground lg:flex">
      <div className="flex h-16 items-center gap-2.5 border-b border-nav-border px-5">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-white">
          <Sparkles size={18} />
        </span>
        <span className="text-[1.05rem] font-semibold tracking-tight text-white">
          PostPilot
        </span>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-4">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active =
            pathname === href || pathname.startsWith(href + "/");
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-primary text-white shadow-sm"
                  : "text-nav-muted hover:bg-nav-surface hover:text-nav-foreground",
              )}
            >
              <Icon size={18} />
              {label}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-nav-border p-3">
        <div className="rounded-lg bg-nav-surface p-3">
          <p className="text-xs font-medium text-nav-foreground">{plan} plan</p>
          <p className="mt-0.5 text-xs text-nav-muted">
            {usedAccounts} of {maxAccounts} accounts connected
          </p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-nav-border">
            <div
              className="h-full rounded-full bg-primary"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      </div>
    </aside>
  );
}
