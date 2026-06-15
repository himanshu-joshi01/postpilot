"use client";

import { useActionState } from "react";
import { AlertTriangle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { resetPassword, type AuthState } from "@/app/(auth)/actions";

export function ResetForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(
    resetPassword,
    {},
  );

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">
        Choose a new password
      </h1>
      <p className="mt-1.5 text-sm text-muted">
        Enter a new password for your account.
      </p>

      <form action={action} className="mt-6 space-y-4">
        <input type="hidden" name="token" value={token} />
        <input
          name="password"
          type="password"
          autoComplete="new-password"
          placeholder="New password (min 8 characters)"
          className="h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm outline-none focus:border-primary/50"
        />
        {state.error && (
          <p className="flex items-center gap-2 rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">
            <AlertTriangle size={15} /> {state.error}
          </p>
        )}
        <Button type="submit" size="lg" disabled={pending} className="w-full">
          {pending && <Loader2 size={16} className="animate-spin" />}
          Update password
        </Button>
      </form>
    </div>
  );
}
