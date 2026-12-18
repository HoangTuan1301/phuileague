import "server-only";
import { fetchService } from "./services";

/** Tổng số nội dung đang chờ xử lý báo cáo (mỗi service sở hữu nội dung tự đếm). */
export async function openReports(token: string) {
  const counts = await Promise.all((["venue", "match", "team"] as const).map((s) =>
    fetchService<{ open: number }>(s, "/admin/reports?status=OPEN", { token }).then((r) => r.open).catch(() => 0)));
  return counts.reduce((a, n) => a + n, 0);
}
