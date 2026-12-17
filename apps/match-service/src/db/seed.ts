import { buildCommunity, DEMO_TEAMS, teamBrief, todayVN } from "@sanbong/shared";
import { applications, db, matchReviews, posts, recruits, requests } from "./index";

const team = (id: string) => DEMO_TEAMS.find((t) => t.id === id)!;
const c = buildCommunity(todayVN());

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
console.log(`✅ match: đã tạo ${c.posts.length} kèo, ${c.requests.length} lời nhận kèo, ${c.recruits.length} tin tuyển người`);
process.exit(0);
