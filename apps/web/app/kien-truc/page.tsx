import { SERVICE_NAMES } from "@sanbong/shared";
import type { Metadata } from "next";
import { ArchitectureDiagram } from "@/components/architecture-diagram";
import { Card } from "@/components/ui/card";
import { serviceUrl } from "@/lib/services";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const tr = await getT();
  return { title: tr("Kiến trúc hệ thống") };
}

const FLOW = [
  ["Web", "Venue", "GET /venues?province=&lat=&lng= — tìm cụm sân theo khu vực / khoảng cách"],
  ["Web", "Booking", "POST /availability/check — lọc sân còn trống đúng giờ (API composition)"],
  ["Client", "Booking", "POST /bookings — giữ chỗ 10 phút (UNIQUE chống trùng lịch)"],
  ["Booking", "Venue", "GET /pitches/:id — lấy bảng giá & giờ mở cửa để tính tiền"],
  ["Client", "Payment", "POST /payments — tạo giao dịch, nhận link thanh toán"],
  ["Payment", "Booking", "GET /internal/bookings/:id — kiểm tra số tiền, chủ đơn"],
  ["VNPay", "Payment", "Trả kết quả (return URL / IPN), xác minh chữ ký HMAC-SHA512"],
  ["Payment", "Booking", "POST /internal/bookings/:id/confirm — xác nhận đơn"],
  ["Booking", "Notification", "POST /internal/notify — gửi email xác nhận"],
];

const OWNER_FLOW = [
  ["Người dùng", "Venue", "POST /owner/venues — đăng ký cụm sân (PENDING)"],
  ["Admin", "Venue", "POST /admin/venues/:id/review — duyệt cụm sân"],
  ["Venue", "Auth", "POST /internal/users/:id/promote-owner — cấp vai trò OWNER"],
  ["Người dùng", "Auth", "POST /refresh — nhận JWT mới mang vai trò OWNER"],
];

const REVIEW_FLOW = [
  ["Trình duyệt", "Media", "POST /upload — tải ảnh sân (đã nén WebP trên trình duyệt)"],
  ["Người chơi", "Venue", "POST /reviews — gửi đánh giá sau khi đá"],
  ["Venue", "Booking", "GET /internal/bookings/:id — xác minh đúng người đặt & trận đã kết thúc"],
  ["Venue", "Venue", "Cập nhật điểm trung bình của cụm sân"],
];

const MATCH_FLOW = [
  ["Đội trưởng", "Match", "POST /posts — đăng kèo tìm đối"],
  ["Match", "Team", "GET /internal/teams/:id — xác minh quyền đội trưởng / đội phó"],
  ["Match", "Team", "GET /internal/teams?province=&levels= — tìm đội cùng khu vực, trình độ gần nhau"],
  ["Match", "Notification", "POST /internal/inbox — báo cho đội trưởng các đội phù hợp"],
  ["Đội khác", "Match", "POST /posts/:id/requests — nhận kèo; đội chủ chọn 1 đội (accept)"],
  ["Match", "Auth", "GET /internal/users?ids= — lấy SĐT hai đội trưởng (chỉ hiện sau khi chốt)"],
  ["Hai đội", "Match", "POST /posts/:id/review — báo tỷ số, chấm uy tín đội bạn"],
  ["Match", "Team", "POST /internal/teams/:id/match-result — cập nhật T-H-B & điểm uy tín"],
];

const TOURNAMENT_FLOW = [
  ["Đội trưởng", "Tournament", "POST /tournaments/:id/register — đăng ký đội (Team Service xác minh quyền)"],
  ["BTC", "Tournament", "POST /tournaments/:id/schedule — chốt danh sách, sinh lịch vòng tròn / nhánh loại trực tiếp"],
  ["Tournament", "Venue", "GET /venues/:id — lấy các sân con đúng loại của cụm sân"],
  ["Tournament", "Booking", "POST /internal/bookings/reserve — giữ sân từng trận (trùng giờ → thử sân khác)"],
  ["Tournament", "Notification", "POST /internal/inbox — báo lịch thi đấu cho các đội"],
  ["BTC", "Tournament", "POST /tournaments/:id/matches/:mid/result — tỷ số, luân lưu, cầu thủ ghi bàn"],
  ["Tournament", "Team", "POST /internal/teams/:id/match-result — cộng thành tích T-H-B cho 2 đội"],
];

const PRINCIPLES = [
  ["Loose coupling", "Các service chỉ giao tiếp qua REST API, không truy cập CSDL của nhau."],
  ["Autonomy", "Mỗi service có schema CSDL riêng, deploy độc lập trên Vercel với URL riêng."],
  ["Statelessness", "Xác thực bằng JWT: service tự xác minh token, không lưu session."],
  ["Discoverability", "Mỗi service tự mô tả bằng OpenAPI 3.1 (/doc) và Swagger UI (/swagger)."],
  ["Reusability", "Zod schema dùng chung để validate ở cả giao diện và service."],
  ["Composability", "Tìm sân theo giờ ghép dữ liệu Venue + Booking; đặt sân phối hợp 4 service; cáp kèo phối hợp Match + Team + Auth + Notification; xếp lịch giải phối hợp Tournament + Venue + Booking + Team + Notification."],
];

export default async function ArchitecturePage() {
  const tr = await getT();
  const urls = Object.fromEntries(SERVICE_NAMES.map((n) => [n, serviceUrl(n)]));
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <p className="text-sm font-bold uppercase tracking-wider text-brand-600">Service-Oriented Architecture</p>
      <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">{tr("Kiến trúc hệ thống")}</h1>
      <p className="mt-2 max-w-2xl text-ink-600">
        {tr("Hệ thống gồm")} {SERVICE_NAMES.length} {tr("dịch vụ độc lập phía sau một API Gateway. Trạng thái bên dưới được kiểm tra trực tiếp mỗi 10 giây.")}
      </p>

      <div className="mt-10" id="api"><ArchitectureDiagram urls={urls} /></div>

      <div className="mt-14 grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <h2 className="text-lg font-bold">{tr("Luồng đặt sân & thanh toán")}</h2>
          <ol className="mt-5 space-y-3">
            {FLOW.map(([from, to, text], i) => (
              <li key={i} className="flex gap-3">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-ink-900 text-xs font-bold text-volt">{i + 1}</span>
                <div className="text-sm">
                  <p className="font-semibold">{tr(from)} → {tr(to)}</p>
                  <p className="text-ink-600">{tr(text)}</p>
                </div>
              </li>
            ))}
          </ol>
          <h2 className="mt-8 text-lg font-bold">{tr("Luồng đăng ký chủ sân")}</h2>
          <ol className="mt-5 space-y-3">
            {OWNER_FLOW.map(([from, to, text], i) => (
              <li key={i} className="flex gap-3">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-volt text-xs font-bold text-ink-950">{i + 1}</span>
                <div className="text-sm">
                  <p className="font-semibold">{tr(from)} → {tr(to)}</p>
                  <p className="text-ink-600">{tr(text)}</p>
                </div>
              </li>
            ))}
          </ol>
          <h2 className="mt-8 text-lg font-bold">{tr("Luồng ảnh & đánh giá sân")}</h2>
          <ol className="mt-5 space-y-3">
            {REVIEW_FLOW.map(([from, to, text], i) => (
              <li key={i} className="flex gap-3">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-amber-400 text-xs font-bold text-ink-950">{i + 1}</span>
                <div className="text-sm">
                  <p className="font-semibold">{tr(from)} → {tr(to)}</p>
                  <p className="text-ink-600">{tr(text)}</p>
                </div>
              </li>
            ))}
          </ol>
          <h2 className="mt-8 text-lg font-bold">{tr("Luồng cáp kèo & uy tín")}</h2>
          <ol className="mt-5 space-y-3">
            {MATCH_FLOW.map(([from, to, text], i) => (
              <li key={i} className="flex gap-3">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-sky-500 text-xs font-bold text-white">{i + 1}</span>
                <div className="text-sm">
                  <p className="font-semibold">{tr(from)} → {tr(to)}</p>
                  <p className="text-ink-600">{tr(text)}</p>
                </div>
              </li>
            ))}
          </ol>
          <h2 className="mt-8 text-lg font-bold">{tr("Luồng giải đấu: xếp lịch & giữ sân")}</h2>
          <ol className="mt-5 space-y-3">
            {TOURNAMENT_FLOW.map(([from, to, text], i) => (
              <li key={i} className="flex gap-3">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-amber-500 text-xs font-bold text-white">{i + 1}</span>
                <div className="text-sm">
                  <p className="font-semibold">{tr(from)} → {tr(to)}</p>
                  <p className="text-ink-600">{tr(text)}</p>
                </div>
              </li>
            ))}
          </ol>
        </Card>
        <Card className="p-6 lg:row-span-2 lg:self-start">
          <h2 className="text-lg font-bold">{tr("Nguyên tắc SOA được áp dụng")}</h2>
          <ul className="mt-5 space-y-4">
            {PRINCIPLES.map(([t, d]) => (
              <li key={t} className="text-sm">
                <p className="font-semibold text-brand-800">{tr(t)}</p>
                <p className="text-ink-600">{tr(d)}</p>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
