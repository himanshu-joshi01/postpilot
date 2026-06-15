"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export function DisconnectButton({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function disconnect() {
    if (!confirm("Disconnect this account? Scheduled posts to it will fail.")) {
      return;
    }
    setBusy(true);
    await fetch(`/api/accounts/${id}`, { method: "DELETE" });
    router.refresh();
  }

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={disconnect}
      disabled={busy}
      title="Disconnect"
    >
      <Trash2 size={16} />
    </Button>
  );
}
