import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { VenueForm } from "@/components/venue-form";
import { getSession } from "@/lib/session";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const tr = await getT();
  return { title: tr("Đăng ký cụm sân") };
}

export default async function RegisterVenuePage() {
  const tr = await getT();
  const session = await getSession();
  if (!session) redirect("/dang-nhap?next=/chu-san/dang-ky");
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight">{tr("Đăng ký cụm sân")}</h1>
      <p className="mt-1 text-ink-600">{tr("Điền thông tin bên dưới. Admin PhuiLeague sẽ xác minh trước khi sân hiển thị cho người chơi.")}</p>
      <VenueForm defaultPhone={""} />
    </div>
  );
}
