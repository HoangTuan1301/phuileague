import { createServiceApp, mountModeration } from "@sanbong/shared/server";
import { eq } from "drizzle-orm";
import { db, posts, recruits, reports } from "./db";
import { registerPosts } from "./posts";
import { registerRecruits } from "./recruits";

const app = createServiceApp("match", "Cáp kèo (đăng kèo tìm đối, nhận kèo, chốt kèo, kết quả & uy tín) và Tuyển người (đăng tin, ứng tuyển, duyệt).");
registerPosts(app);
registerRecruits(app);

/* Báo cáo vi phạm: kèo & tin tuyển người */
const when = (date: string, h: number) => `${date.split("-").reverse().slice(0, 2).join("/")} ${String(h).padStart(2, "0")}:00`;
mountModeration(app, db, reports, {
  POST: {
    find: async (id) => {
      const p = await db.query.posts.findFirst({ where: eq(posts.id, id) });
      return p && {
        label: `Kèo của ${p.team.name} · ${when(p.date, p.startHour)}`, excerpt: p.note || `${p.area || p.province} · ${p.venueName || "chưa có sân"}`,
        link: `/cap-keo/${p.id}`, ownerId: p.captainId, ownerName: p.team.name, hidden: !!p.hiddenAt,
      };
    },
    setHidden: async (id, hidden) => { await db.update(posts).set({ hiddenAt: hidden ? new Date() : null }).where(eq(posts.id, id)); },
  },
  RECRUIT: {
    find: async (id) => {
      const r = await db.query.recruits.findFirst({ where: eq(recruits.id, id) });
      return r && {
        label: `Tin tuyển của ${r.team.name} · ${when(r.date, r.startHour)}`, excerpt: r.note || `Cần ${r.slots} người · ${r.area || r.province}`,
        link: `/cap-keo/tuyen/${r.id}`, ownerId: r.captainId, ownerName: r.team.name, hidden: !!r.hiddenAt,
      };
    },
    setHidden: async (id, hidden) => { await db.update(recruits).set({ hiddenAt: hidden ? new Date() : null }).where(eq(recruits.id, id)); },
  },
});

export default app;
