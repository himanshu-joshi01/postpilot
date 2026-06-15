"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { LogOut, Settings, ChevronDown } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { logout } from "@/app/(auth)/actions";

export function UserMenu({
  name,
  orgName,
  email,
}: {
  name: string;
  orgName: string;
  email: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  return (
    <div ref={ref} className="relative border-l border-border pl-3">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2.5 rounded-lg p-1 hover:bg-surface-muted"
      >
        <Avatar name={name} size={34} />
        <div className="hidden leading-tight sm:block">
          <p className="text-sm font-medium text-foreground">{name}</p>
          <p className="text-xs text-muted">{orgName}</p>
        </div>
        <ChevronDown size={15} className="hidden text-subtle sm:block" />
      </button>

      {open && (
        <div className="absolute right-0 top-12 w-60 overflow-hidden rounded-xl border border-border bg-surface shadow-lg">
          <div className="border-b border-border px-4 py-3">
            <p className="text-sm font-medium text-foreground">{name}</p>
            <p className="truncate text-xs text-muted">{email}</p>
          </div>
          <div className="p-1.5">
            <Link
              href="/settings"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-foreground hover:bg-surface-muted"
            >
              <Settings size={16} className="text-muted" /> Settings
            </Link>
            <form action={logout}>
              <button
                type="submit"
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-danger hover:bg-danger-soft"
              >
                <LogOut size={16} /> Sign out
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
