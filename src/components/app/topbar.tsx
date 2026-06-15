import { Search, Bell } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { UserMenu } from "@/components/app/user-menu";
import { getSession } from "@/lib/session";

export async function Topbar() {
  const session = await getSession();

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-4 border-b border-border bg-surface/80 px-5 backdrop-blur-md lg:px-8">
      <div className="relative hidden flex-1 max-w-md md:block">
        <Search
          size={16}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-subtle"
        />
        <input
          type="text"
          placeholder="Search posts, accounts…"
          className="h-9 w-full rounded-lg border border-border bg-surface-muted pl-9 pr-3 text-sm outline-none placeholder:text-subtle focus:border-primary/50 focus:bg-surface"
        />
      </div>

      <div className="flex flex-1 items-center justify-end gap-3 md:flex-none">
        <Button asChild size="sm">
          <Link href="/composer">Create post</Link>
        </Button>
        <button className="relative flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-surface-muted">
          <Bell size={18} />
          <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-danger ring-2 ring-surface" />
        </button>
        <UserMenu
          name={session.name}
          orgName={session.orgName}
          email={session.email}
        />
      </div>
    </header>
  );
}
