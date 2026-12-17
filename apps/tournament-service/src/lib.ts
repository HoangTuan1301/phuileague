/** Hàm dùng chung: gọi Team / Auth / Venue / Booking / Notification Service. */
import type { PlayerPublic, Team, TeamBrief, Venue } from "@sanbong/shared";
import { callService, forbidden } from "@sanbong/shared/server";

export type InternalTeam = Team & { memberIds: string[]; managerIds: string[] };
export type UserBrief = PlayerPublic & { phone: string; email: string };

export const getTeam = (id: string) => callService<InternalTeam>("team", `/internal/teams/${id}`);
export const getVenue = (id: string) => callService<Venue>("venue", `/venues/${id}`);

export const brief = (t: Team): TeamBrief => ({
  id: t.id, name: t.name, logoUrl: t.logoUrl, level: t.level, reputation: t.reputation, reputationCount: t.reputationCount, played: t.played,
});

export async function requireTeamManager(teamId: string, userId: string) {
  const t = await getTeam(teamId);
  if (!t.managerIds.includes(userId)) throw forbidden("Chỉ đội trưởng hoặc đội phó mới đăng ký / rút đội khỏi giải");
  return t;
}

export async function getUsers(ids: string[]) {
  const list = [...new Set(ids.filter(Boolean))];
  if (!list.length) return [] as UserBrief[];
  return callService<UserBrief[]>("auth", `/internal/users?ids=${list.join(",")}`).catch(() => [] as UserBrief[]);
}

/** Ban cán sự (đội trưởng + đội phó) của nhiều đội — để gửi thông báo. */
export async function managersOf(teamIds: string[]) {
  const teams = await Promise.all([...new Set(teamIds)].map((id) => getTeam(id).catch(() => null)));
  return teams.flatMap((t) => t?.managerIds ?? []);
}

export async function notify(userIds: string[], type: string, title: string, body: string, link: string) {
  const ids = [...new Set(userIds.filter(Boolean))];
  if (!ids.length) return;
  await callService("notification", "/internal/inbox", { method: "POST", body: { userIds: ids, type, title, body, link }, timeoutMs: 5000 })
    .catch((e) => console.warn("[tournament] gửi thông báo thất bại:", e.message));
}

export const fmtDate = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`;
