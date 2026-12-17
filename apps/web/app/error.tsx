"use client";

import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n/client";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  const tr = useT();
  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center">
      <p className="text-6xl">🟨</p>
      <h1 className="mt-4 text-2xl font-extrabold">{tr("Có lỗi xảy ra")}</h1>
      <p className="mt-2 text-ink-600">{tr("Một dịch vụ có thể đang tạm thời không phản hồi. Vui lòng thử lại.")}</p>
      <Button className="mt-6" onClick={reset}>{tr("Thử lại")}</Button>
    </div>
  );
}
