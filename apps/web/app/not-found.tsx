import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { getT } from "@/lib/i18n/server";

export default async function NotFound() {
  const tr = await getT();
  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center">
      <p className="text-7xl font-extrabold text-brand-700">404</p>
      <h1 className="mt-3 text-2xl font-extrabold">{tr("Bóng ra ngoài biên rồi!")}</h1>
      <p className="mt-2 text-ink-600">{tr("Trang bạn tìm không tồn tại.")}</p>
      <Link href="/" className={buttonVariants({ className: "mt-6" })}>{tr("Về trang chủ")}</Link>
    </div>
  );
}
