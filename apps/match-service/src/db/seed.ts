import { buildCommunity, DEMO_PLAYERS, DEMO_TEAMS, teamBrief, todayVN } from "@sanbong/shared";
import { applications, db, matchReviews, posts, recruits, reports, requests } from "./index";

const team = (id: string) => DEMO_TEAMS.find((t) => t.id === id)!;
const c = buildCommunity(todayVN());

await db.delete(reports);
await db.delete(posts);
await db.delete(recruits);
for (const p of c.posts) {
  const t = team(p.teamId), o = p.opponentTeamId ? team(p.opponentTeamId) : null;
  await db.insert(posts).values({
    ...p, team: teamBrief(t), captainId: t.captainId, opponent: o ? teamBrief(o) : null, opponentCaptainId: o?.captainId ?? null,
    createdAt: new Date(Date.now() - 3 * 3600_000),
  });
}
for (const r of c.requests) {
  const t = team(r.teamId);
  await db.insert(requests).values({ ...r, team: teamBrief(t), captainId: t.captainId });
}
await db.insert(matchReviews).values(c.matchReviews);
for (const r of c.recruits) {
  const t = team(r.teamId);
  await db.insert(recruits).values({ ...r, team: teamBrief(t), captainId: t.captainId });
}
await db.insert(applications).values(c.applications.map(({ user, ...a }) => ({ ...a, userId: user.id, fullName: user.fullName, level: user.level ?? null })));
// Báo cáo vi phạm mẫu (người báo cáo không phải đội trưởng của nội dung đó)
const reporters = (captainId: string) => DEMO_PLAYERS.filter((u) => u.id !== captainId);
const openPosts = c.posts.filter((p) => p.status === "OPEN");
const ago = (h: number) => new Date(Date.now() - h * 3600_000);
const rp: (typeof reports.$inferInsert)[] = [];
if (openPosts[0]) {
  const t = team(openPosts[0].teamId); const [a, b, d] = reporters(t.captainId);
  rp.push(
    { targetType: "POST", targetId: openPosts[0].id, reason: "SCAM", note: "Đòi chuyển khoản trước 500k tiền sân rồi không nghe máy", reporterId: a.id, reporterName: a.fullName, createdAt: ago(5) },
    { targetType: "POST", targetId: openPosts[0].id, reason: "SCAM", note: "Đội mình cũng bị y như vậy tuần trước", reporterId: b.id, reporterName: b.fullName, createdAt: ago(3) },
    { targetType: "POST", targetId: openPosts[0].id, reason: "SPAM", note: "", reporterId: d.id, reporterName: d.fullName, createdAt: ago(1) },
  );
}
if (openPosts[1]) {
  const t = team(openPosts[1].teamId); const [a] = reporters(t.captainId).slice(3);
  rp.push({ targetType: "POST", targetId: openPosts[1].id, reason: "FALSE_INFO", note: "Ghi trình độ trung bình nhưng toàn cầu thủ bán chuyên", reporterId: a.id, reporterName: a.fullName, createdAt: ago(20),
    status: "DISMISSED", resolvedByName: "Lê Minh", resolution: "Không đủ căn cứ, trình độ do đội tự đánh giá", resolvedAt: ago(18) });
}
if (c.recruits[0]) {
  const t = team(c.recruits[0].teamId); const [a, b] = reporters(t.captainId).slice(4);
  rp.push(
    { targetType: "RECRUIT", targetId: c.recruits[0].id, reason: "ABUSE", note: "Đội trưởng nhắn tin chửi bới khi mình xin rút", reporterId: a.id, reporterName: a.fullName, createdAt: ago(8) },
    { targetType: "RECRUIT", targetId: c.recruits[0].id, reason: "OTHER", note: "Thu phí 100k/người nhưng tin ghi miễn phí", reporterId: b.id, reporterName: b.fullName, createdAt: ago(6) },
  );
}
if (rp.length) await db.insert(reports).values(rp);
console.log(`✅ match: đã tạo ${c.posts.length} kèo, ${c.requests.length} lời nhận kèo, ${c.recruits.length} tin tuyển người, ${rp.length} báo cáo vi phạm`);
process.exit(0);
