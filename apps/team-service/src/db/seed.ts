import { DEMO_PLAYERS, DEMO_TEAMS } from "@sanbong/shared";
import { db, members, reports, teams } from "./index";

await db.delete(reports);
await db.delete(teams); // xóa kèm thành viên (ON DELETE CASCADE)
for (const { members: ms, ...t } of DEMO_TEAMS) {
  await db.insert(teams).values(t);
  await db.insert(members).values(ms.map((m) => ({ ...m, teamId: t.id })));
}
// Một báo cáo vi phạm mẫu
const target = DEMO_TEAMS[DEMO_TEAMS.length - 1];
const by = DEMO_PLAYERS.find((u) => u.id !== target.captainId && !target.members.some((m) => m.userId === u.id))!;
await db.insert(reports).values({
  targetType: "TEAM", targetId: target.id, reason: "ABUSE", note: "Phần giới thiệu đội có câu chê bai, xúc phạm đội khác",
  reporterId: by.id, reporterName: by.fullName, createdAt: new Date(Date.now() - 26 * 3600_000),
});
console.log(`✅ team: đã tạo ${DEMO_TEAMS.length} đội bóng, ${DEMO_TEAMS.reduce((s, t) => s + t.members.length, 0)} lượt thành viên`);
process.exit(0);
