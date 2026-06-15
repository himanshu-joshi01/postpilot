"use client";

import { useActionState } from "react";
import Link from "next/link";
import { AlertTriangle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { login, signup, type AuthState } from "@/app/(auth)/actions";

const FIELD =
  "h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm outline-none placeholder:text-subtle focus:border-primary/50";
const LABEL = "mb-1.5 block text-sm font-medium text-foreground";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const action = mode === "login" ? login : signup;
  const [state, formAction, pending] = useActionState<AuthState, FormData>(
    action,
    {},
  );

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">
        {mode === "login" ? "Welcome back" : "Create your workspace"}
      </h1>
      <p className="mt-1.5 text-sm text-muted">
        {mode === "login"
          ? "Sign in to your PostPilot account."
          : "Start scheduling across your channels in minutes."}
      </p>

      {mode === "login" && (
        <div className="mt-4 rounded-lg bg-primary-soft px-3 py-2 text-xs text-primary">
          Demo login — <b>founder@acmestudio.co</b> / <b>demo12345</b>
        </div>
      )}

      <form action={formAction} className="mt-6 space-y-4">
        {mode === "signup" && (
          <>
            <div>
              <label className={LABEL} htmlFor="name">
                Your name
              </label>
              <input id="name" name="name" className={FIELD} placeholder="Jordan Avery" />
            </div>
            <div>
              <label className={LABEL} htmlFor="orgName">
                Workspace name
              </label>
              <input
                id="orgName"
                name="orgName"
                className={FIELD}
                placeholder="Acme Studio"
              />
            </div>
          </>
        )}
        <div>
          <label className={LABEL} htmlFor="email">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            className={FIELD}
            placeholder="you@company.com"
          />
        </div>
        <div>
          <label className={LABEL} htmlFor="password">
            Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            className={FIELD}
            placeholder="••••••••"
          />
        </div>

        {mode === "login" && (
          <div className="-mt-1 text-right">
            <Link
              href="/forgot"
              className="text-xs font-medium text-primary hover:underline"
            >
              Forgot password?
            </Link>
          </div>
        )}

        {state.error && (
          <p className="flex items-center gap-2 rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">
            <AlertTriangle size={15} className="shrink-0" />
            {state.error}
          </p>
        )}

        <Button type="submit" size="lg" disabled={pending} className="w-full">
          {pending && <Loader2 size={16} className="animate-spin" />}
          {mode === "login" ? "Sign in" : "Create workspace"}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        {mode === "login" ? (
          <>
            Don&apos;t have an account?{" "}
            <Link href="/signup" className="font-medium text-primary hover:underline">
              Sign up
            </Link>
          </>
        ) : (
          <>
            Already have an account?{" "}
            <Link href="/login" className="font-medium text-primary hover:underline">
              Sign in
            </Link>
          </>
        )}
      </p>
    </div>
  );
}
