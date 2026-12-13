"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import Button from "@/components/ui/button";
import { createAdventure } from "@/lib/endpoints/wiki";
import { useDict } from "@/lib/i18n/client";

/** A name, and the new adventure opens in its editor */
const NewAdventure: React.FC = () => {
  const t = useDict().adventures;
  const router = useRouter();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    try {
      const a = await createAdventure(name.trim());
      router.push(`/adventures/${a.id}`);
    } catch (err) {
      toast.error((err as Error).message);
      setBusy(false);
    }
  };
  return (
    <form onSubmit={create} className="flex max-w-lg gap-2">
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder={t.newPlaceholder}
        aria-label={t.newPlaceholder}
        maxLength={120}
        className="min-w-0 flex-1"
      />
      <Button type="submit" variant="light" disabled={busy || !name.trim()}>
        {t.create}
      </Button>
    </form>
  );
};

export default NewAdventure;
