import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { getT } from "@/lib/i18n/server";

export default async function NotFound() {
  const tr = await getT();
  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center">
      <p className="text-6xl">🥅</p>
      <h1 className="mt-4 text-2xl font-bold">{tr("Không tìm thấy cụm sân")}</h1>
      <p className="mt-2 text-ink-600">{tr("Cụm sân này không tồn tại hoặc chưa được duyệt.")}</p>
      <Link href="/san" className={buttonVariants({ className: "mt-6" })}>{tr("Tìm sân khác")}</Link>
    </div>
  );
}
