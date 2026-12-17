import type { Venue } from "@sanbong/shared";
import type { Metadata } from "next";
import { ReviewInbox } from "@/components/review-inbox";
import { getT } from "@/lib/i18n/server";
import { fetchService } from "@/lib/services";
import { getSession } from "@/lib/session";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Đánh giá") };
}

export default async function ReviewsPage() {
  const [tr, session] = await Promise.all([getT(), getSession()]);
  const venues = await fetchService<Venue[]>("venue", "/me/venues", { token: session!.token });
  return (
    <div className="max-w-4xl space-y-5">
      <div>
        <h1 className="font-display text-[28px] font-bold">{tr("Đánh giá")}</h1>
        <p className="text-ink-500">{tr("Đọc nhận xét của khách và trả lời công khai — câu trả lời hiện ngay dưới đánh giá trên trang sân.")}</p>
      </div>
      <ReviewInbox venues={venues.map((v) => ({ id: v.id, name: v.name }))} />
    </div>
  );
}
