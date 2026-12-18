<div align="center">

<img src="apps/web/public/brand/logo-full.webp" alt="PhuiLeague" width="360" />

### Nền tảng bóng đá phong trào miền Bắc

**Đặt sân · Cáp kèo · Đội bóng · Giải đấu** — xây dựng theo kiến trúc hướng dịch vụ (SOA)

[![Next.js](https://img.shields.io/badge/Next.js_16-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Hono](https://img.shields.io/badge/Hono-E36002?style=for-the-badge&logo=hono&logoColor=white)](https://hono.dev)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL_·_Neon-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](https://neon.tech)
[![Vercel](https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://vercel.com)

[**🌐 Xem demo**](https://phuileague.vercel.app) &nbsp;·&nbsp;
[**🧩 Trang kiến trúc**](https://phuileague.vercel.app/kien-truc) &nbsp;·&nbsp;
[**📘 Swagger (ví dụ)**](https://phuileague-venue.vercel.app/swagger)

<sub>Đồ án môn <b>Phát triển phần mềm hướng dịch vụ</b> — Nhóm 14</sub>

<br/>

<img src="docs/screenshots/trang-chu.webp" alt="Trang chủ PhuiLeague" width="900" />

</div>

---

## Mục lục

- [Giới thiệu](#giới-thiệu)
- [Tính năng](#tính-năng)
- [Hình ảnh](#hình-ảnh)
- [Tài khoản demo](#tài-khoản-demo)
- [Kiến trúc](#kiến-trúc)
- [Điểm kỹ thuật nổi bật](#điểm-kỹ-thuật-nổi-bật)
- [Công nghệ](#công-nghệ)
- [Cấu trúc thư mục](#cấu-trúc-thư-mục)
- [Chạy ở máy local](#chạy-ở-máy-local)
- [Triển khai lên Vercel](#triển-khai-lên-vercel)
- [Danh sách API](#danh-sách-api)
- [Dữ liệu mẫu](#dữ-liệu-mẫu)
- [Lộ trình](#lộ-trình)

## Giới thiệu

**PhuiLeague** gom mọi việc của dân đá bóng phong trào vào một chỗ: tìm sân còn trống đúng giờ mình muốn, đặt và thanh toán trong vài bước, tìm đối cáp kèo, tuyển thêm người, lập đội và tổ chức giải đấu.

Hệ thống gồm **9 service độc lập** (mỗi service một schema CSDL riêng, có tài liệu OpenAPI riêng) và một **web Next.js đóng vai trò API Gateway**. Toàn bộ chạy trên Vercel + Neon PostgreSQL.

<table>
<tr>
<td align="center"><b>155</b><br/><sub>cụm sân</sub></td>
<td align="center"><b>788</b><br/><sub>sân con</sub></td>
<td align="center"><b>15</b><br/><sub>tỉnh/thành miền Bắc</sub></td>
<td align="center"><b>9</b><br/><sub>service</sub></td>
<td align="center"><b>2</b><br/><sub>ngôn ngữ (Việt / Anh)</sub></td>
</tr>
</table>

## Tính năng

### 👟 Người chơi
- Tìm sân theo **tỉnh/thành → phường/xã**, loại sân (5/7/11 người), **giờ còn trống**, hoặc **sân gần tôi** (định vị + bản đồ).
- **Bảng lịch đặt sân** dạng lưới theo ngày: chọn nhiều khung 30 phút liền nhau, giá giờ vàng tự tính, **giữ chỗ 10 phút** khi thanh toán.
- Thanh toán **VNPay sandbox** (hoặc cổng DEMO khi chưa cấu hình), xem / hủy đơn của mình.
- **Đội bóng:** tạo đội, mời bằng mã, phân đội trưởng / đội phó, lịch sử trận và uy tín.
- **Cáp kèo & tuyển người:** đăng kèo, gợi ý đội phù hợp trình độ, chấp nhận / từ chối lời mời, chấm uy tín sau trận.
- **Giải đấu:** vòng tròn hoặc loại trực tiếp có hạt giống, tự xếp lịch và giữ sân, bảng xếp hạng, nhánh đấu, vua phá lưới.
- Hồ sơ cầu thủ, đánh giá sân, thông báo trong web, **báo cáo nội dung vi phạm**.

### 🏟️ Chủ sân — Kênh chủ sân
- **Tổng quan** doanh thu, lượt đặt, tỷ lệ lấp đầy, tỷ lệ hủy theo kỳ (7 ngày / 30 ngày / tháng / năm), so với kỳ trước.
- Quản lý **lịch đặt sân**, **cụm sân & sân con**, bảng giá, ảnh sân; xem và trả lời **đánh giá**.
- Tự đăng ký cụm sân mới → chờ admin duyệt → tài khoản được nâng thành Chủ sân.

### 🛡️ Quản trị — phân quyền chi tiết (RBAC)
- **Người dùng:** lọc, tìm kiếm, xuất CSV, xem hồ sơ chi tiết, khóa tạm thời / vĩnh viễn, khóa hàng loạt, đăng xuất mọi thiết bị, gửi link đặt lại mật khẩu.
- **Vai trò & quyền:** 4 vai trò có sẵn (Super Admin, Kiểm duyệt, Hỗ trợ, Kế toán) và vai trò tự tạo, ma trận quyền theo nhóm. Đổi quyền có hiệu lực ngay, không cần đăng nhập lại.
- **Nhật ký hoạt động** (audit log) cho mọi thao tác quản trị và lần đăng nhập thất bại.
- **Duyệt cụm sân**, theo dõi lịch đặt sân, **doanh thu nền tảng**.
- **Kiểm duyệt nội dung:** xử lý báo cáo về đánh giá, bài cáp kèo, tin tuyển người, đội bóng (ẩn / khôi phục / bỏ qua) và tự thông báo cho các bên.
- **Thông báo hàng loạt** theo nhóm người nhận (vai trò, tỉnh/thành), xem trước số người nhận.

## Hình ảnh

<table>
<tr>
<td width="50%"><img src="docs/screenshots/tim-san.webp" alt="Tìm sân" /><p align="center"><sub>Tìm sân toàn miền Bắc</sub></p></td>
<td width="50%"><img src="docs/screenshots/chi-tiet-san.webp" alt="Chi tiết cụm sân" /><p align="center"><sub>Chi tiết cụm sân</sub></p></td>
</tr>
<tr>
<td><img src="docs/screenshots/dat-san.webp" alt="Bảng đặt sân" /><p align="center"><sub>Bảng lịch đặt sân theo khung 30 phút</sub></p></td>
<td><img src="docs/screenshots/kenh-chu-san.webp" alt="Kênh chủ sân" /><p align="center"><sub>Kênh chủ sân — tổng quan doanh thu</sub></p></td>
</tr>
<tr>
<td><img src="docs/screenshots/quan-tri.webp" alt="Bảng điều khiển quản trị" /><p align="center"><sub>Bảng điều khiển quản trị</sub></p></td>
<td><img src="docs/screenshots/phan-quyen.webp" alt="Vai trò và quyền" /><p align="center"><sub>Vai trò & ma trận quyền</sub></p></td>
</tr>
<tr>
<td colspan="2"><img src="docs/screenshots/kien-truc.webp" alt="Trang kiến trúc" /><p align="center"><sub>Trang <code>/kien-truc</code> — trạng thái trực tiếp của 9 service</sub></p></td>
</tr>
</table>

## Tài khoản demo

Mật khẩu chung: **`123456`** — ở trang đăng nhập có sẵn nút đăng nhập nhanh.

| Tài khoản | Vai trò | Ghi chú |
|---|---|---|
| `khach@demo.vn` | Người chơi | Đội trưởng FC Cầu Giấy United, ban tổ chức 2 giải, có sẵn đơn / kèo / thông báo |
| `chusan@demo.vn` | Chủ sân | 5 cụm sân ở Hà Nội, nhiều số liệu doanh thu |
| `chusanmoi@demo.vn` | Người chơi | Vừa đăng ký 1 cụm sân đang **chờ duyệt** |
| `admin@demo.vn` | Quản trị — **Super Admin** | Toàn quyền |
| `kiemduyet@demo.vn` | Quản trị — Kiểm duyệt | Duyệt sân, kiểm duyệt nội dung |
| `hotro@demo.vn` | Quản trị — Hỗ trợ | Người dùng, lịch đặt sân |
| `ketoan@demo.vn` | Quản trị — Kế toán | Doanh thu |
| `cauthu1..12@demo.vn` | Người chơi | Thành viên các đội (cauthu5, cauthu12 đang bị khóa để demo) |

## Kiến trúc

```mermaid
flowchart TB
    U([Trình duyệt]) --> W

    subgraph W["apps/web — Next.js · API Gateway /api/gw/*"]
        direction LR
        UI[Giao diện SSR] --- GW[Định tuyến · gắn JWT · chặn /internal · làm mới token]
    end

    GW --> AUTH[Auth<br/><sub>tài khoản · JWT · RBAC · audit</sub>]
    GW --> VENUE[Venue<br/><sub>cụm sân · đánh giá</sub>]
    GW --> BOOK[Booking<br/><sub>lịch trống · đặt sân</sub>]
    GW --> PAY[Payment<br/><sub>VNPay · DEMO</sub>]
    GW --> NOTI[Notification<br/><sub>email · hộp thư · gửi hàng loạt</sub>]
    GW --> MEDIA[Media<br/><sub>ảnh · Vercel Blob</sub>]
    GW --> TEAM[Team<br/><sub>đội bóng · thành viên</sub>]
    GW --> MATCH[Match<br/><sub>cáp kèo · tuyển người</sub>]
    GW --> TOUR[Tournament<br/><sub>giải đấu · lịch · BXH</sub>]

    VENUE -. nâng quyền chủ sân .-> AUTH
    PAY -. xác nhận đơn .-> BOOK
    BOOK -. email xác nhận .-> NOTI
    MATCH -. kết quả trận .-> TEAM
    TOUR -. giữ sân .-> BOOK
    MATCH -. thông báo .-> NOTI

    AUTH & VENUE & BOOK & PAY & NOTI & MEDIA & TEAM & MATCH & TOUR --> DB[(Neon PostgreSQL<br/>mỗi service một schema)]
```

<sub>Mũi tên liền: request từ Gateway. Mũi tên đứt: API nội bộ <code>/internal/*</code> giữa các service (kèm header <code>x-internal-key</code>).</sub>

| Service | Port local | Trách nhiệm | Production |
|---|:-:|---|---|
| `auth-service` | 4001 | Đăng ký, đăng nhập, JWT, vai trò & quyền, khóa tài khoản, nhật ký hoạt động | [phuileague-auth](https://phuileague-auth.vercel.app/swagger) |
| `venue-service` | 4002 | Cụm sân, sân con, tìm kiếm, đăng ký chủ sân, duyệt, đánh giá | [phuileague-venue](https://phuileague-venue.vercel.app/swagger) |
| `booking-service` | 4003 | Lịch trống, đặt sân, giữ chỗ, hủy, thống kê doanh thu | [phuileague-booking](https://phuileague-booking.vercel.app/swagger) |
| `payment-service` | 4004 | Giao dịch, VNPay (return + IPN, HMAC-SHA512), cổng DEMO | [phuileague-payment](https://phuileague-payment.vercel.app/swagger) |
| `notification-service` | 4005 | Email (Resend), hộp thư trong web, thông báo hàng loạt | [phuileague-notification](https://phuileague-notification.vercel.app/swagger) |
| `media-service` | 4006 | Tải ảnh lên (Vercel Blob khi deploy, ổ đĩa khi chạy local) | [phuileague-media](https://phuileague-media.vercel.app/swagger) |
| `team-service` | 4007 | Đội bóng, thành viên, mã mời, uy tín | [phuileague-team](https://phuileague-team.vercel.app/swagger) |
| `match-service` | 4008 | Cáp kèo, tuyển người, gợi ý đội phù hợp | [phuileague-match](https://phuileague-match.vercel.app/swagger) |
| `tournament-service` | 4009 | Giải đấu, xếp lịch, tỷ số, bảng xếp hạng, nhánh đấu | [phuileague-tournament](https://phuileague-tournament.vercel.app/swagger) |
| `web` | 3000 | Giao diện + API Gateway | [phuileague](https://phuileague.vercel.app) |

Mỗi service có **Swagger UI** tại `/swagger` và tài liệu **OpenAPI 3.1** tại `/doc`.

## Điểm kỹ thuật nổi bật

| Chủ đề | Cách làm |
|---|---|
| **Database per service** | Một Postgres, mỗi service một schema riêng (`auth`, `venue`, `booking`…). Service không đọc bảng của nhau, chỉ gọi qua API. |
| **API composition** | Tìm sân trống theo giờ: web lấy cụm sân từ Venue, rồi hỏi Booking (`POST /availability/check`) sân con nào còn trống. |
| **Giao tiếp nội bộ** | `/internal/*` chỉ nhận request có `x-internal-key`; Gateway chặn mọi truy cập từ ngoài vào các đường dẫn này. |
| **Xác thực stateless** | Auth ký JWT, các service tự xác minh bằng `JWT_SECRET` chung; ở trình duyệt JWT nằm trong cookie `httpOnly`. |
| **RBAC có hiệu lực tức thì** | Danh sách quyền và `tokenVersion` được ký vào JWT. Mỗi request, web đối chiếu phiên với Auth: tài khoản bị khóa hoặc bị "đăng xuất mọi thiết bị" thì mất phiên ngay; quyền thay đổi thì token được cấp lại tự động. |
| **Chống đặt trùng** | Bảng `booking_slots` có `UNIQUE(pitch_id, date, slot)`, tạo đơn trong transaction → hai người cùng đặt một khung giờ thì chỉ một người thành công (409 `SLOT_TAKEN`). |
| **Giữ chỗ 10 phút** | Đơn `PENDING` có `expires_at`, được giải phóng "lười" khi có người khác đặt khung đó — không cần cron job. |
| **Kiểm duyệt phân tán** | Báo cáo vi phạm được lưu ở chính service sở hữu nội dung (Venue, Match, Team) qua một module dùng chung; ẩn nội dung ghi nhật ký về Auth và gửi thông báo qua Notification. |
| **An toàn đăng nhập** | Sai mật khẩu 5 lần trong 15 phút → tạm chặn (429), mọi lần thất bại được ghi nhật ký. |
| **Idempotent** | Xác nhận thanh toán gọi lặp (VNPay return + IPN) vẫn an toàn. |
| **Schema dùng chung** | Zod schema trong `packages/shared` dùng để validate ở cả web lẫn service và sinh tài liệu OpenAPI. |

## Công nghệ

| Lớp | Công nghệ |
|---|---|
| Giao diện | Next.js 16 (App Router), React 19, Tailwind CSS 4, lucide-react, Leaflet + OpenStreetMap |
| Service | Hono + `@hono/zod-openapi`, Zod 4, Swagger UI |
| Dữ liệu | PostgreSQL (Neon), Drizzle ORM, postgres.js |
| Hạ tầng | Vercel (10 project, region Singapore `sin1`), Vercel Blob |
| Công cụ | TypeScript, pnpm workspace, Turborepo, tsup |
| Tích hợp | VNPay sandbox, Resend (email) — đều tùy chọn |

## Cấu trúc thư mục

```
phuileague/
├── apps/
│   ├── web/                    Next.js: giao diện + API Gateway (app/api/gw)
│   ├── auth-service/           src/app.ts · src/admin.ts · src/db/schema.ts · api/index.js
│   ├── venue-service/
│   ├── booking-service/
│   ├── payment-service/        + src/vnpay.ts
│   ├── notification-service/   + src/templates.ts
│   ├── media-service/
│   ├── team-service/
│   ├── match-service/
│   └── tournament-service/
├── packages/
│   └── shared/                 hằng số, Zod schema, quyền quản trị, dữ liệu địa lý
│       └── src/server/         khung service, JWT, middleware, gọi service-to-service, kiểm duyệt
├── scripts/
│   ├── dev-all.mts             chạy cả 9 service trong 1 tiến trình
│   └── vercel-env.mjs          sinh danh sách biến môi trường cho Vercel
└── docs/screenshots/
```

## Chạy ở máy local

**Yêu cầu:** Node.js ≥ 20, pnpm (`npm i -g pnpm`), PostgreSQL (cài sẵn, Docker, hoặc Neon).

```bash
pnpm install
docker compose up -d        # bỏ qua nếu đã có PostgreSQL / dùng Neon
cp .env.example .env        # điền DATABASE_URL, JWT_SECRET, INTERNAL_API_KEY
pnpm db:push                # tạo bảng cho cả 9 service
pnpm db:seed                # nạp dữ liệu mẫu
pnpm dev:lite               # 9 service trong 1 tiến trình (~170 MB RAM) + web
```

Mở <http://localhost:3000>. Swagger của từng service: `http://localhost:400x/swagger` (4001 → 4009).

> `pnpm dev` chạy mỗi service một tiến trình riêng qua Turborepo — dùng khi máy đủ mạnh.

## Triển khai lên Vercel

1. **Tạo CSDL** trên [Neon](https://neon.tech) (region Singapore), dùng **Pooled connection string**.
2. Ở máy local đặt `DATABASE_URL` bằng chuỗi Neon rồi chạy `pnpm db:push && pnpm db:seed`.
3. Đẩy code lên GitHub, rồi trên Vercel tạo **10 project** từ cùng repo, mỗi project một **Root Directory**: `apps/web` và 9 thư mục `apps/*-service`.
4. Chạy `node scripts/vercel-env.mjs` để sinh `vercel-env.txt` (đã nằm trong `.gitignore`) chứa đủ biến cần dán vào Vercel:

| Biến | Dùng ở |
|---|---|
| `DATABASE_URL`, `INTERNAL_API_KEY` | 9 service (nên đặt là *Shared Environment Variable* của team) |
| `JWT_SECRET` | 9 service + web — phải giống nhau |
| `*_SERVICE_URL` (9 biến), `APP_URL` | Mọi project |
| `BLOB_READ_WRITE_TOKEN` | media-service — tự có khi kết nối Vercel Blob |
| `VNPAY_TMN_CODE`, `VNPAY_HASH_SECRET` | payment-service — tùy chọn, bỏ trống thì dùng cổng DEMO |
| `RESEND_API_KEY`, `RESEND_FROM` | notification-service — tùy chọn |

5. Mở **`/kien-truc`** — cả 9 service phải hiện đèn xanh **UP**.

Sau đó mỗi lần `git push` lên nhánh chính, Vercel tự build và deploy lại cả 10 project.

> ⚠️ Không bao giờ commit file `.env` hay `vercel-env.txt` — cả hai chứa khóa bí mật.

## Danh sách API

Chi tiết đầy đủ xem Swagger của từng service. Dưới đây là các nhóm endpoint chính.

<details>
<summary><b>Auth · Venue · Booking · Payment</b></summary>

| Service | Method | Endpoint | Quyền |
|---|---|---|---|
| auth | POST | `/register`, `/login`, `/refresh` | Công khai / Đăng nhập |
| auth | GET | `/me`, `/players`, `/players/{id}` | Đăng nhập / Công khai |
| auth | GET / POST | `/admin/users`, `/admin/users/{id}/{lock\|unlock\|role\|logout-all\|reset-link}`, `/admin/users/bulk-lock` | `users.*` |
| auth | GET / POST / PATCH | `/admin/roles`, `/admin/admins` | `roles.manage` |
| auth | GET | `/admin/audit`, `/admin/audit.csv` | `audit.view` |
| auth | GET | `/admin/stats` | Quản trị |
| auth | POST | `/internal/audit`, `/internal/users/{id}/promote-owner` | Nội bộ |
| venue | GET | `/provinces`, `/venues?province=&ward=&type=&q=&lat=&lng=&sort=`, `/venues/{id}` | Công khai |
| venue | POST / PUT | `/owner/venues`, `/owner/venues/{id}/pitches` | Chủ cụm sân |
| venue | GET / POST | `/admin/venues?status=`, `/admin/venues/{id}/review` | `venues.approve` |
| booking | GET / POST | `/availability`, `/availability/check` | Công khai |
| booking | POST / GET | `/bookings`, `/bookings/me`, `/bookings/{id}/cancel` | Đăng nhập |
| booking | GET | `/bookings`, `/stats` | Chủ sân / `bookings.view` |
| booking | POST | `/internal/bookings/reserve`, `/internal/bookings/{id}/confirm` | Nội bộ |
| payment | POST / GET | `/payments`, `/payments/{id}`, `/payments/{id}/demo-complete` | Đăng nhập |
| payment | GET | `/vnpay/return`, `/vnpay/ipn` | VNPay gọi |

</details>

<details>
<summary><b>Notification · Media · Team · Match · Tournament</b></summary>

| Service | Method | Endpoint | Quyền |
|---|---|---|---|
| notification | GET / POST | `/inbox`, `/inbox/read` | Đăng nhập |
| notification | GET / POST | `/admin/broadcasts`, `/admin/broadcasts/preview` | `notify.broadcast` |
| notification | POST | `/internal/notify`, `/internal/inbox` | Nội bộ |
| media | POST | `/upload` | Đăng nhập |
| team | GET | `/teams`, `/teams/{id}`, `/invite/{code}` | Công khai |
| team | POST / PUT / PATCH | `/teams`, `/teams/join`, `/teams/{id}/members/{userId}` | Đăng nhập / Đội trưởng |
| match | GET / POST | `/posts`, `/posts/{id}/requests`, `/posts/{id}/review` | Công khai / Đăng nhập |
| match | GET / POST | `/recruits`, `/recruits/{id}/apply` | Công khai / Đăng nhập |
| tournament | GET | `/tournaments`, `/tournaments/{id}/{matches\|standings\|scorers}` | Công khai |
| tournament | POST | `/tournaments`, `/tournaments/{id}/{register\|schedule\|cancel}` | Đăng nhập / BTC |
| venue · team · match | POST | `/reports` | Đăng nhập |
| venue · team · match | GET / POST | `/admin/reports`, `/admin/reports/resolve` | `content.moderate` |

</details>

## Dữ liệu mẫu

- **Địa giới hành chính mới từ 01/07/2025** (Tỉnh/Thành → Phường/Xã), 15 tỉnh/thành: Hà Nội, Hải Phòng, Quảng Ninh, Bắc Ninh, Hưng Yên, Ninh Bình, Phú Thọ, Thái Nguyên, Lào Cai, Tuyên Quang, Lạng Sơn, Cao Bằng, Điện Biên, Sơn La, Lai Châu.
- **81 sân bóng có thật ở Hà Nội** (tên, địa chỉ, link Google Maps lấy từ danh bạ công khai); các cụm sân ở tỉnh khác là dữ liệu giả định.
- Giá, lượt đặt, doanh thu, đội bóng, giải đấu là dữ liệu sinh ngẫu nhiên phục vụ demo. Ảnh sân lấy từ Unsplash, chỉ mang tính minh họa.

## Lộ trình

| Giai đoạn | Nội dung | |
|---|---|:-:|
| 1 | Sàn đặt sân 15 tỉnh/thành: tìm theo khu vực / gần tôi / giờ trống, bản đồ, chủ sân đăng ký, admin duyệt | ✅ |
| 2 | Đội bóng, cáp kèo, tuyển người, gợi ý đội, thông báo, uy tín sau trận | ✅ |
| 3 | Giải đấu: vòng tròn / loại trực tiếp, tự xếp lịch & giữ sân, tỷ số, BXH, nhánh đấu | ✅ |
| 3.5 | Song ngữ Việt / Anh, 81 sân thật ở Hà Nội, lịch đặt khung 30 phút | ✅ |
| 4 | Kênh chủ sân mới, quản trị RBAC, nhật ký, kiểm duyệt nội dung, thông báo hàng loạt, deploy Vercel | ✅ |
| 5 | Hoàn tiền & đối soát chi trả cho chủ sân, cấu hình hệ thống | ⏳ |
| 6 | Đặt sân định kỳ hằng tuần, dịch vụ đi kèm (nước, áo bib, trọng tài), ứng dụng di động | 💡 |

---

<div align="center">
<sub>© 2026 Nhóm 14 · Phát triển phần mềm hướng dịch vụ · <a href="https://github.com/HoangTuan1301">HoangTuan1301</a></sub>
</div>
