"use client";

import { ArrowDown, Bell, CalendarRange, CreditCard, ExternalLink, Shield, Swords, Trophy, ImageUp, KeyRound, LandPlot, Monitor, Router } from "lucide-react";
import { Card } from "./ui/card";
import { StatusDot, useHealth } from "./service-status";
import { useT } from "@/lib/i18n/client";

const SERVICES = [
  { name: "auth", icon: KeyRound, title: "Auth Service", desc: "Đăng ký, đăng nhập, JWT, hồ sơ cá nhân & cầu thủ, phân quyền", schema: "auth" },
  { name: "venue", icon: LandPlot, title: "Venue Service", desc: "Cụm sân, sân con, ảnh, đánh giá; tìm theo khu vực/khoảng cách; duyệt chủ sân", schema: "venue" },
  { name: "booking", icon: CalendarRange, title: "Booking Service", desc: "Lịch trống, kiểm tra trống hàng loạt, đặt/hủy sân, thống kê", schema: "booking" },
  { name: "payment", icon: CreditCard, title: "Payment Service", desc: "VNPay sandbox / cổng DEMO", schema: "payment" },
  { name: "notification", icon: Bell, title: "Notification Service", desc: "Email xác nhận (Resend) + hộp thông báo trong web (chuông 🔔)", schema: "notification" },
  { name: "media", icon: ImageUp, title: "Media Service", desc: "Tải ảnh sân, ảnh đại diện, logo đội (Vercel Blob / ổ đĩa local)", schema: "media" },
  { name: "team", icon: Shield, title: "Team Service", desc: "Đội bóng, thành viên, vai trò trong đội, link mời, thành tích & uy tín", schema: "team" },
  { name: "match", icon: Swords, title: "Match Service", desc: "Cáp kèo tìm đối, tuyển người, ghép trận, báo kết quả & chấm uy tín", schema: "match" },
  { name: "tournament", icon: Trophy, title: "Tournament Service", desc: "Giải đấu: đăng ký & duyệt đội, tự xếp lịch & giữ sân, kết quả, BXH, nhánh đấu, vua phá lưới", schema: "tournament" },
];

export function ArchitectureDiagram({ urls }: { urls: Record<string, string> }) {
  const tr = useT();
  const health = useHealth();
  return (
    <div className="space-y-3">
      <Card className="mx-auto flex max-w-md items-center gap-4 p-4">
        <span className="grid size-11 place-items-center rounded-xl bg-ink-900 text-white"><Monitor className="size-5" /></span>
        <div><p className="font-bold">PhuiLeague Web — Next.js (Vercel)</p><p className="text-sm text-ink-500">{tr("Giao diện web, render phía server")}</p></div>
      </Card>
      <ArrowDown className="mx-auto size-5 text-ink-400" />
      <Card className="mx-auto flex max-w-xl items-center gap-4 border-brand-200 bg-brand-50 p-4">
        <span className="grid size-11 place-items-center rounded-xl bg-ink-900 text-volt"><Router className="size-5" /></span>
        <div>
          <p className="font-bold">API Gateway <code className="ml-1 rounded bg-white px-1.5 py-0.5 text-xs">/api/gw/*</code></p>
          <p className="text-sm text-ink-600">{tr("Định tuyến · gắn JWT từ cookie · chặn API nội bộ")}</p>
        </div>
      </Card>
      <ArrowDown className="mx-auto size-5 text-ink-400" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {SERVICES.map((s) => (
          <Card key={s.name} className="flex flex-col p-4">
            <div className="flex items-center justify-between">
              <span className="grid size-10 place-items-center rounded-xl bg-ink-100 text-brand-700"><s.icon className="size-5" /></span>
              <StatusDot health={health[s.name]} />
            </div>
            <p className="mt-3 font-bold">{s.title}</p>
            <p className="mt-1 flex-1 text-sm text-ink-500">{tr(s.desc)}</p>
            <div className="mt-3 rounded-lg bg-ink-50 px-2.5 py-1.5 font-mono text-[11px] text-ink-500">DB schema: {s.schema}</div>
            <a href={`${urls[s.name]}/swagger`} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline">
              Swagger <ExternalLink className="size-3.5" />
            </a>
          </Card>
        ))}
      </div>
    </div>
  );
}
