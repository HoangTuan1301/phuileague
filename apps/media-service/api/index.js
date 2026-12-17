// Điểm vào trên Vercel Functions (Node.js runtime, chuẩn Web: đối tượng có hàm fetch).
// Toàn bộ request được rewrite về đây (xem vercel.json) và Hono tự định tuyến.
import app from "../dist/app.js";

export default app;
