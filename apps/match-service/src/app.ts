import { createServiceApp } from "@sanbong/shared/server";
import { registerPosts } from "./posts";
import { registerRecruits } from "./recruits";

const app = createServiceApp("match", "Cáp kèo (đăng kèo tìm đối, nhận kèo, chốt kèo, kết quả & uy tín) và Tuyển người (đăng tin, ứng tuyển, duyệt).");
registerPosts(app);
registerRecruits(app);

export default app;
