/** Hàm dùng chung: gọi Team / Auth / Notification Service. */
import { LEVELS, type Level, type PlayerPublic, slotStart, type Team, type TeamBrief } from "@sanbong/shared";
import { callService, forbidden } from "@sanbong/shared/server";

export type InternalTeam = Team & { memberIds: string[]; managerIds: string[] };
export type UserBrief = PlayerPublic & { phone: string; email: string };

export const getTeam = (id: string) => callService<InternalTeam>("team", `/internal/teams/${id}`);

export const brief = (t: Team): TeamBrief => ({
  id: t.id, name: t.name, logoUrl: t.logoUrl, level: t.level, reputation: t.reputation, reputationCount: t.reputationCount, played: t.played,
});

/** Người gọi phải là đội trưởng hoặc đội phó của đội. */
export async function requireTeamManager(teamId: string, userId: string) {
  const t = await getTeam(teamId);
  if (!t.managerIds.includes(userId)) throw forbidden("Chỉ đội trưởng hoặc đội phó của đội mới làm được việc này");
  return t;
}

export async function getUsers(ids: string[]) {
  const list = [...new Set(ids.filter(Boolean))];
  if (!list.length) return [] as UserBrief[];
  return callService<UserBrief[]>("auth", `/internal/users?ids=${list.join(",")}`).catch(() => [] as UserBrief[]);
}

/** Gửi thông báo trong web; lỗi gửi thông báo không làm hỏng thao tác chính. */
export async function notify(userIds: string[], type: string, title: string, body: string, link: string) {
  const ids = [...new Set(userIds.filter(Boolean))];
  if (!ids.length) return;
  await callService("notification", "/internal/inbox", { method: "POST", body: { userIds: ids, type, title, body, link }, timeoutMs: 5000 })
    .catch((e) => console.warn("[match] gửi thông báo thất bại:", e.message));
}

/** Các trình độ "gần nhau" (±1 bậc) để gợi ý kèo cân sức. */
export function nearbyLevels(level: Level) {
  const i = LEVELS.indexOf(level);
  return LEVELS.filter((_, j) => Math.abs(i - j) <= 1);
}

export const isPast = (date: string, hour: number) => slotStart(date, hour) <= new Date();
export const hhmm = (h: number) => `${h}:00`;
export const fmtDate = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`;
