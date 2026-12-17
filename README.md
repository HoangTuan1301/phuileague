# ⚽ PhuiLeague — Nền tảng bóng đá phong trào miền Bắc

**Đặt sân · Cáp kèo · Giải đấu** — xây dựng theo **kiến trúc hướng dịch vụ (SOA)**.
Đồ án môn **Phát triển phần mềm hướng dịch vụ** — Nhóm 14.

> 🔗 Demo: `https://<ten-project>.vercel.app` · Mật khẩu mọi tài khoản demo: `123456`
>
> | Tài khoản | Vai trò |
> |---|---|
> | `khach@demo.vn` | Người chơi |
> | `chusan@demo.vn` | Chủ sân (5 cụm sân ở Hà Nội, có nhiều số liệu doanh thu) |
> | `admin@demo.vn` | Quản trị viên (duyệt cụm sân) |
> | `chusanmoi@demo.vn` | Người chơi vừa đăng ký 1 cụm sân đang **chờ duyệt** |
> | `chusan.haiphong@demo.vn`, `chusan.dongbac@demo.vn`, `chusan.taybac@demo.vn`, `chusan.hanoi@demo.vn` | Các chủ sân khác |

## Lộ trình
| Giai đoạn | Nội dung | Trạng thái |
|---|---|---|
| 1 | Sàn đặt sân toàn miền Bắc: 15 tỉnh/thành, tìm theo khu vực / gần tôi / giờ trống, bản đồ, chủ sân tự đăng ký, admin duyệt | ✅ Hoàn thành |
| 1.5 | Logo, Google Maps, hồ sơ cá nhân & cầu thủ, ảnh sân (Media Service), đánh giá sân | ✅ Hoàn thành |
| 2 | Đội bóng (Team Service), cáp kèo, tuyển người, gợi ý đội phù hợp, thông báo trong web, uy tín sau trận (Match Service) | ✅ Hoàn thành |
| 3 | Giải đấu (Tournament Service): vòng tròn / loại trực tiếp có hạt giống, tự xếp lịch & giữ sân qua Booking Service, nhập tỷ số & người ghi bàn, BXH, nhánh đấu, vua phá lưới | ✅ Hoàn thành |
| 3.5 | Song ngữ Việt / Anh (nút cờ cạnh chuông), 81 sân bóng có thật ở Hà Nội (link Google Maps), tần suất chơi trong hồ sơ cầu thủ | ✅ Hoàn thành |

**3 vai trò hệ thống:** Người chơi (mặc định) · Chủ sân (được cấp khi admin duyệt cụm sân đầu tiên) · Admin.
Đội trưởng / thành viên / ban tổ chức là *vai trò theo ngữ cảnh* bên trong đội hoặc giải (giai đoạn 2–3), không phải loại tài khoản riêng.

**Dữ liệu địa lý:** theo địa giới hành chính mới từ 01/07/2025 (Tỉnh/Thành phố → Phường/Xã). 15 tỉnh/thành miền Bắc:
Hà Nội, Hải Phòng, Quảng Ninh, Bắc Ninh, Hưng Yên, Ninh Bình (Đồng bằng sông Hồng) và Phú Thọ, Thái Nguyên, Lào Cai, Tuyên Quang, Lạng Sơn, Cao Bằng, Điện Biên, Sơn La, Lai Châu (Trung du & miền núi phía Bắc).
Tên cụm sân, địa chỉ, tọa độ trong dữ liệu mẫu là **giả định**; danh sách phường/xã chỉ là một phần, dùng cho dữ liệu mẫu.

## 1. Kiến trúc

```
                 Trình duyệt
                     │
     ┌───────────────▼────────────────┐
     │  apps/web — Next.js (Vercel)   │
     │  API Gateway: /api/gw/*        │  ← định tuyến, gắn JWT, chặn /internal
     └───┬──────┬───────┬──────┬──────┘
         │      │       │      │
     ┌───▼─┐ ┌──▼──┐ ┌──▼───┐ ┌▼──────┐  ┌──────────────┐
     │Auth │ │Venue│ │Booking│ │Payment│─▶│ VNPay sandbox│
     └──┬──┘ └──┬──┘ └┬──┬──┘ └──┬────┘  └──────────────┘
        │       │  ◀──┘  │  ◀────┘  (gọi API nội bộ)
        │       │        ▼
        │       │   ┌────────────┐
        │       │   │Notification│──▶ Email (Resend)
        │       │   └────────────┘
     ───▼───────▼────────▼──────────────────────────────
       PostgreSQL (Neon) — mỗi service MỘT schema riêng:
       auth · venue · booking · payment · notification
```

| Service | Port local | Trách nhiệm |
|---|---|---|
| `auth-service` | 4001 | Đăng ký, đăng nhập, phát JWT, làm mới token, phân quyền, nâng quyền chủ sân |
| `venue-service` | 4002 | Cụm sân & sân con, 15 tỉnh/thành, tìm theo khu vực/khoảng cách/từ khóa, đăng ký chủ sân, admin duyệt |
| `booking-service` | 4003 | Lịch trống, kiểm tra trống hàng loạt, đặt sân (giữ chỗ 10 phút), hủy, thống kê doanh thu |
| `payment-service` | 4004 | Tạo giao dịch, VNPay (return + IPN, ký HMAC-SHA512), cổng DEMO |
| `notification-service` | 4005 | Gửi email xác nhận, nhật ký thông báo |
| `web` | 3000 | Giao diện + API Gateway |

**Mỗi service có Swagger riêng** tại `/swagger` (OpenAPI 3.1 JSON tại `/doc`) — dùng chụp hình cho Chương 3 của báo cáo.

### Các điểm kỹ thuật chính
- **Tìm sân trống theo giờ (API composition):** web lấy danh sách cụm sân từ Venue Service, rồi hỏi Booking Service (`POST /availability/check`) sân con nào còn trống đúng giờ đó.
- **Duyệt chủ sân (service phối hợp):** admin duyệt ở Venue Service → Venue gọi API nội bộ của Auth để nâng tài khoản thành OWNER → người dùng lấy JWT mới qua `POST /refresh`.
- **Sân gần tôi:** định vị trình duyệt (Geolocation API) + khoảng cách Haversine; bản đồ Leaflet + OpenStreetMap/CARTO (miễn phí, không cần API key).
- **Chống đặt trùng:** bảng `booking.booking_slots` có ràng buộc `UNIQUE(pitch_id, date, hour)`; tạo đơn trong transaction → hai người đặt cùng khung giờ cùng lúc thì chỉ một người thành công (409 `SLOT_TAKEN`).
- **Giữ chỗ 10 phút:** đơn `PENDING` có `expires_at`; hết hạn được giải phóng "lười" khi có người đặt khung giờ đó (không cần cron job).
- **Xác thực stateless:** Auth ký JWT, các service khác tự xác minh bằng `JWT_SECRET` chung. Ở trình duyệt, JWT nằm trong cookie `httpOnly`.
- **API nội bộ** (`/internal/*`) chỉ nhận request có header `x-internal-key`; Gateway chặn mọi truy cập từ bên ngoài.
- **Idempotent:** xác nhận thanh toán gọi lặp lại (VNPay return + IPN) vẫn an toàn.
- **Zod schema dùng chung** (`packages/shared`) để validate ở cả giao diện lẫn service và sinh tài liệu OpenAPI.

## 2. Công nghệ
TypeScript · Next.js 16 (App Router) · Tailwind CSS 4 · Leaflet · Hono + @hono/zod-openapi · Drizzle ORM · PostgreSQL (Neon) · Turborepo + pnpm · Vercel.
Font tự host: Chakra Petch (tiêu đề, hợp logo) + Be Vietnam Pro (nội dung). Logo SVG: `apps/web/components/logo.tsx`, bản đầy đủ: `apps/web/public/logo-full.svg`.

## 3. Cấu trúc thư mục
```
apps/
  web/                    Next.js: giao diện + API Gateway (app/api/gw)
  auth-service/           src/app.ts (routes) · src/db/schema.ts · api/index.js (Vercel)
  venue-service/
  booking-service/
  payment-service/        + src/vnpay.ts
  notification-service/   + src/templates.ts
packages/
  shared/                 hằng số, tính giá, zod schema, dữ liệu demo
    src/locations.ts      15 tỉnh/thành miền Bắc + phường/xã mẫu + tính khoảng cách
    src/server/           khung service, JWT, middleware, gọi service-to-service
```

## 4. Chạy ở máy local
Yêu cầu: Node.js ≥ 20, pnpm (`npm i -g pnpm`), PostgreSQL (hoặc Docker).

```bash
pnpm install
docker compose up -d            # hoặc dùng PostgreSQL có sẵn
cp .env.example .env            # sửa JWT_SECRET, INTERNAL_API_KEY
pnpm db:push                    # tạo bảng cho cả 9 service
pnpm db:seed                    # 8 tài khoản + 12 cầu thủ, 61 cụm sân, lượt đặt, 12 đội, kèo, tin tuyển, 4 giải đấu, thông báo mẫu
pnpm dev:lite                   # chạy 9 service trong 1 tiến trình Node (~170 MB RAM) + web
```
Máy yếu nên dùng `pnpm dev:lite`. Tài khoản demo (mật khẩu `123456`): `khach@demo.vn` (đội trưởng FC Cầu Giấy United, BTC 2 giải đấu, có sẵn kèo/đơn/thông báo), `cauthu1..12@demo.vn`.
Mở http://localhost:3000 · Swagger: http://localhost:4003/swagger (đổi port cho service khác).

## 5. Deploy lên Vercel
1. **Tạo CSDL** tại [neon.tech](https://neon.tech) (region *Singapore*), copy *Pooled connection string*.
2. Ở máy local, đặt `DATABASE_URL` trong `.env` bằng chuỗi Neon rồi chạy `pnpm db:push && pnpm db:seed`.
3. Đẩy code lên GitHub.
4. Trên Vercel tạo **6 project** từ cùng một repo, mỗi project chọn **Root Directory** khác nhau:
   `apps/auth-service`, `apps/venue-service`, `apps/booking-service`, `apps/payment-service`, `apps/notification-service`, `apps/web`.
   (Deploy 5 service trước để có URL, rồi mới deploy web.)
5. **Biến môi trường** (Settings → Environment Variables):

| Biến | auth | venue | booking | payment | notification | web |
|---|:-:|:-:|:-:|:-:|:-:|:-:|
| `DATABASE_URL` | ✔ | ✔ | ✔ | ✔ | ✔ | |
| `JWT_SECRET` (giống nhau) | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |
| `INTERNAL_API_KEY` (giống nhau) | ✔ | ✔ | ✔ | ✔ | ✔ | |
| `AUTH_SERVICE_URL` | | ✔ | | | | ✔ |
| `VENUE_SERVICE_URL` | | | ✔ | | | ✔ |
| `BOOKING_SERVICE_URL` | | | | ✔ | | ✔ |
| `PAYMENT_SERVICE_URL` (URL của chính nó) | | | | ✔ | | ✔ |
| `NOTIFICATION_SERVICE_URL` | | | ✔ | | | ✔ |
| `APP_URL` (URL của web) | | | | ✔ | | |
| `VNPAY_TMN_CODE`, `VNPAY_HASH_SECRET` (tùy chọn) | | | | ✔ | | |
| `RESEND_API_KEY`, `RESEND_FROM` (tùy chọn) | | | | | ✔ | |

6. Kiểm tra trang **/kien-truc**: cả 5 service phải hiện đèn xanh `UP`.

> Mọi project đã cấu hình region `sin1` (Singapore) trong `vercel.json` để độ trễ thấp nhất từ Việt Nam.
> Không cấu hình VNPay thì hệ thống tự dùng **cổng thanh toán DEMO**, demo vẫn chạy trọn vẹn.

## 6. Danh sách API chính

| Service | Method | Endpoint | Quyền |
|---|---|---|---|
| auth | POST | `/register`, `/login` | Công khai |
| auth | GET | `/me` | Đăng nhập |
| auth | GET / PATCH | `/users`, `/users/{id}/role` | ADMIN |
| auth | POST | `/refresh` | Đăng nhập |
| auth | POST | `/internal/users/{id}/promote-owner` | Nội bộ (Venue gọi) |
| venue | GET | `/provinces`, `/stats/overview` | Công khai |
| venue | GET | `/venues?province=&ward=&type=&q=&lat=&lng=&sort=` | Công khai |
| venue | GET | `/venues/{id}`, `/pitches/{id}` | Công khai |
| venue | GET | `/me/venues` | Đăng nhập |
| venue | POST / PUT | `/owner/venues`, `/owner/venues/{id}` | Đăng nhập (chủ cụm sân) |
| venue | POST / PUT | `/owner/venues/{id}/pitches`, `/owner/pitches/{id}` | Chủ cụm sân |
| venue | GET / POST | `/admin/venues?status=`, `/admin/venues/{id}/review` | ADMIN |
| booking | GET | `/availability?pitchId=&date=` | Công khai |
| booking | POST | `/availability/check` | Công khai |
| booking | POST | `/bookings` | Đăng nhập |
| booking | GET | `/bookings/me` | Đăng nhập |
| booking | POST | `/bookings/{id}/cancel` | Chủ đơn / OWNER / ADMIN |
| booking | GET | `/bookings`, `/stats` | OWNER, ADMIN |
| booking | GET / POST | `/internal/bookings/{id}`, `/internal/bookings/{id}/confirm` | Nội bộ |
| payment | POST / GET | `/payments`, `/payments/{id}` | Đăng nhập |
| payment | POST | `/payments/{id}/demo-complete` | Đăng nhập |
| payment | GET | `/vnpay/return`, `/vnpay/ipn` | VNPay gọi |
| notification | POST | `/internal/notify` | Nội bộ |
| notification | GET | `/logs` | OWNER, ADMIN |
| notification | GET / POST | `/inbox`, `/inbox/read` | Đăng nhập |
| notification | POST | `/internal/inbox` | Nội bộ (Match gọi) |
| media | POST | `/upload` | Đăng nhập |
| auth | GET | `/players`, `/players/{id}` | Công khai |
| team | GET | `/teams`, `/teams/{id}`, `/invite/{code}` | Công khai |
| team | GET / POST / PUT | `/me/teams`, `/teams`, `/teams/{id}`, `/teams/join` | Đăng nhập |
| team | PATCH / DELETE | `/teams/{id}/members/{userId}` | Đội trưởng / đội phó |
| team | GET / POST | `/internal/teams…`, `/internal/teams/{id}/match-result` | Nội bộ (Match gọi) |
| match | GET | `/posts`, `/posts/{id}`, `/teams/{teamId}/matches` | Công khai |
| match | POST | `/posts`, `/posts/{id}/requests`, `/posts/{id}/requests/{rid}/{accept\|reject\|withdraw}` | Đăng nhập |
| match | POST | `/posts/{id}/cancel`, `/posts/{id}/review` | Đội trưởng / đội phó |
| match | GET / POST | `/recruits`, `/recruits/{id}`, `/recruits/{id}/apply`, `/recruits/{id}/applications/{aid}/{action}` | Công khai / Đăng nhập |
| match | GET | `/me/posts`, `/me/applications` | Đăng nhập |
| booking | POST | `/internal/bookings/reserve` | Nội bộ (Tournament gọi khi xếp lịch) |
| tournament | GET | `/tournaments`, `/tournaments/{id}`, `/tournaments/{id}/matches`, `/standings`, `/scorers`, `/teams/{teamId}/tournaments` | Công khai |
| tournament | POST | `/tournaments`, `/tournaments/{id}/register` | Đăng nhập (BTC / đội trưởng) |
| tournament | POST | `/tournaments/{id}/entries/{teamId}/{approve\|reject\|withdraw}` | BTC / đội trưởng |
| tournament | POST | `/tournaments/{id}/schedule`, `/tournaments/{id}/matches/{mid}/result`, `/tournaments/{id}/cancel` | BTC |
| tournament | GET | `/me/tournaments` | Đăng nhập |

## 7. Hướng phát triển tiếp
- [ ] **Giai đoạn 2:** `team-service` (đội bóng, hồ sơ cầu thủ), `matchmaking-service` (kèo đấu, tuyển người, ghép tự động, uy tín)
- [ ] **Giai đoạn 3:** `tournament-service` (giải đấu, lịch thi đấu, tỷ số, bảng xếp hạng)
- [ ] `review-service`: đánh giá sân và đánh giá đội sau trận
- [ ] Bán dịch vụ kèm theo (nước, thuê áo, bóng), đặt sân cố định hằng tuần
- [ ] Tải ảnh thật cho cụm sân (Vercel Blob), thông báo trong web
