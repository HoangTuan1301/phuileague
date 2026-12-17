"use client";

import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/lib/i18n/client";

/** Ô tìm nhanh người dùng (Ctrl K để nhảy tới ô tìm). */
export function AdminSearch() {
  const tr = useT();
  const router = useRouter();
  const [q, setQ] = useState("");
  return (
    <form
      role="search"
      onSubmit={(e) => { e.preventDefault(); router.push(`/quan-ly/nguoi-dung${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""}`); }}
      className="flex h-11 w-full min-w-0 items-center gap-2.5 rounded-xl border border-ink-200 bg-white px-3 text-ink-500 focus-within:border-admin focus-within:ring-2 focus-within:ring-admin/15 sm:w-[360px]"
    >
      <Search className="size-[17px] shrink-0" />
      <input
        value={q} onChange={(e) => setQ(e.target.value)} aria-label={tr("Tìm người dùng")}
        placeholder={tr("Tìm người dùng theo tên, email, SĐT…")}
        className="min-w-0 flex-1 bg-transparent text-sm text-ink-900 outline-none placeholder:text-ink-400"
      />
    </form>
  );
}
