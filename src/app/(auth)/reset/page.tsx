import Link from "next/link";
import { ResetForm } from "@/components/auth/reset-form";

export default async function ResetPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  if (!token) {
    return (
      <div className="text-center">
        <h1 className="text-2xl font-semibold tracking-tight">
          Invalid reset link
        </h1>
        <p className="mt-2 text-sm text-muted">
          This link is missing its token.{" "}
          <Link href="/forgot" className="text-primary hover:underline">
            Request a new one
          </Link>
          .
        </p>
      </div>
    );
  }
  return <ResetForm token={token} />;
}
