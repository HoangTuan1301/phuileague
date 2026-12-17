import { DEMO_REVIEWS, DEMO_VENUES } from "@sanbong/shared";
import { db, pitches, reviews, venues } from "./index";

await db.delete(venues); // xóa kèm sân con & đánh giá (ON DELETE CASCADE)
for (const { pitches: ps, ...v } of DEMO_VENUES) {
  const own = DEMO_REVIEWS.filter((r) => r.venueId === v.id);
  const rating = own.length ? Math.round((own.reduce((s, r) => s + r.rating, 0) / own.length) * 10) / 10 : 5;
  await db.insert(venues).values({ ...v, rating, ratingCount: own.length });
  await db.insert(pitches).values(ps.map((p) => ({ ...p, venueId: v.id })));
}
for (let i = 0; i < DEMO_REVIEWS.length; i += 500) {
  await db.insert(reviews).values(
    DEMO_REVIEWS.slice(i, i + 500).map(({ daysAgo, ...r }) => ({ ...r, createdAt: new Date(Date.now() - daysAgo * 86400_000) })),
  );
}
console.log(`✅ venue: đã tạo ${DEMO_VENUES.length} cụm sân, ${DEMO_VENUES.reduce((s, v) => s + v.pitches.length, 0)} sân con, ${DEMO_REVIEWS.length} đánh giá trên 15 tỉnh/thành miền Bắc`);
process.exit(0);
