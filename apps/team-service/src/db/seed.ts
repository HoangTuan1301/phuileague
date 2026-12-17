import { DEMO_TEAMS } from "@sanbong/shared";
import { db, members, teams } from "./index";

await db.delete(teams); // xóa kèm thành viên (ON DELETE CASCADE)
for (const { members: ms, ...t } of DEMO_TEAMS) {
  await db.insert(teams).values(t);
  await db.insert(members).values(ms.map((m) => ({ ...m, teamId: t.id })));
}
console.log(`✅ team: đã tạo ${DEMO_TEAMS.length} đội bóng, ${DEMO_TEAMS.reduce((s, t) => s + t.members.length, 0)} lượt thành viên`);
process.exit(0);
