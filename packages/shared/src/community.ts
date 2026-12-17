/** Schema cho Giai đoạn 2: đội bóng, cáp kèo, tuyển người, thông báo. */
import { z } from "zod";
import {
  DEAL_TYPES, FIELD_TYPES, LEVELS, MATCH_STATUSES, POSITIONS, RECRUIT_STATUSES, REQUEST_STATUSES, TEAM_ROLES,
} from "./constants";
import { PROVINCE_CODES } from "./locations";

const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Ngày không hợp lệ");

/* ---------- Đội bóng ---------- */
export const TeamInput = z.object({
  name: z.string().trim().min(3, "Tên đội tối thiểu 3 ký tự").max(50),
  logoUrl: z.string().url().nullable().default(null),
  province: z.enum(PROVINCE_CODES, "Chọn khu vực"),
  ward: z.string().max(60).nullable().default(null),
  level: z.enum(LEVELS, "Chọn trình độ"),
  description: z.string().max(500).default(""),
  homeDays: z.string().max(100).default(""), // VD: "Tối thứ 3, thứ 5"
});
export type TeamInput = z.infer<typeof TeamInput>;

export const TeamMember = z.object({
  userId: z.string(),
  fullName: z.string(),
  avatarUrl: z.string().nullable(),
  position: z.enum(POSITIONS).nullable(),
  role: z.enum(TEAM_ROLES),
  joinedAt: z.string(),
});
export type TeamMember = z.infer<typeof TeamMember>;

export const Team = TeamInput.extend({
  id: z.string(),
  captainId: z.string(),
  memberCount: z.number(),
  reputation: z.number(),
  reputationCount: z.number(),
  played: z.number(),
  wins: z.number(),
  draws: z.number(),
  losses: z.number(),
  createdAt: z.string(),
});
export type Team = z.infer<typeof Team>;

export const TeamDetail = Team.extend({ members: z.array(TeamMember), inviteCode: z.string().nullable() });
export type TeamDetail = z.infer<typeof TeamDetail>;

/* ---------- Kèo đấu (tìm đối) ---------- */
export const MatchPostInput = z.object({
  teamId: z.string(),
  province: z.enum(PROVINCE_CODES, "Chọn khu vực"),
  area: z.string().max(100).default(""), // phường/xã hoặc khu vực mong muốn
  date: dateStr,
  startHour: z.number().int().min(5).max(23),
  duration: z.number().int().min(1).max(3).default(1),
  pitchType: z.enum(FIELD_TYPES),
  deal: z.enum(DEAL_TYPES),
  hasVenue: z.boolean().default(false),
  venueName: z.string().max(120).default(""),
  note: z.string().max(500).default(""),
});
export type MatchPostInput = z.infer<typeof MatchPostInput>;

export const TeamBrief = z.object({
  id: z.string(), name: z.string(), logoUrl: z.string().nullable(), level: z.enum(LEVELS),
  reputation: z.number(), reputationCount: z.number(), played: z.number(),
});
export type TeamBrief = z.infer<typeof TeamBrief>;

export const MatchPost = MatchPostInput.omit({ teamId: true }).extend({
  id: z.string(),
  team: TeamBrief,
  captainId: z.string(),
  status: z.enum(MATCH_STATUSES),
  opponent: TeamBrief.nullable(),
  requestCount: z.number(),
  createdAt: z.string(),
});
export type MatchPost = z.infer<typeof MatchPost>;

export const MatchRequestInput = z.object({ teamId: z.string(), message: z.string().max(300).default("") });
export const MatchRequest = z.object({
  id: z.string(), postId: z.string(), team: TeamBrief, captainId: z.string(), message: z.string(),
  status: z.enum(REQUEST_STATUSES), createdAt: z.string(),
});
export type MatchRequest = z.infer<typeof MatchRequest>;

/** Kết quả & đánh giá đối thủ sau trận — mỗi đội gửi 1 lần. */
export const MatchReviewInput = z.object({
  teamId: z.string(),
  goalsFor: z.number().int().min(0).max(50),
  goalsAgainst: z.number().int().min(0).max(50),
  opponentShowedUp: z.boolean().default(true),
  rating: z.number().int().min(1, "Chọn số sao").max(5),
  comment: z.string().max(300).default(""),
});
export type MatchReviewInput = z.infer<typeof MatchReviewInput>;

/* ---------- Tuyển người ---------- */
export const RecruitPostInput = z.object({
  teamId: z.string(),
  province: z.enum(PROVINCE_CODES, "Chọn khu vực"),
  area: z.string().max(100).default(""),
  date: dateStr,
  startHour: z.number().int().min(5).max(23),
  positions: z.array(z.enum(POSITIONS)).min(1, "Chọn ít nhất 1 vị trí"),
  slots: z.number().int().min(1).max(10),
  fee: z.number().int().min(0).max(1_000_000).default(0),
  level: z.enum(LEVELS),
  venueName: z.string().max(120).default(""),
  note: z.string().max(500).default(""),
});
export type RecruitPostInput = z.infer<typeof RecruitPostInput>;

export const RecruitPost = RecruitPostInput.omit({ teamId: true }).extend({
  id: z.string(), team: TeamBrief, captainId: z.string(), status: z.enum(RECRUIT_STATUSES),
  accepted: z.number(), applicantCount: z.number(), createdAt: z.string(),
});
export type RecruitPost = z.infer<typeof RecruitPost>;

export const ApplicationInput = z.object({ position: z.enum(POSITIONS), message: z.string().max(300).default("") });
export const Application = z.object({
  id: z.string(), postId: z.string(), userId: z.string(), fullName: z.string(), avatarUrl: z.string().nullable(),
  position: z.enum(POSITIONS), level: z.enum(LEVELS).nullable(), message: z.string(),
  status: z.enum(REQUEST_STATUSES), createdAt: z.string(),
});
export type Application = z.infer<typeof Application>;

/** Hồ sơ công khai của cầu thủ (không có SĐT/email). */
export const PlayerPublic = z.object({
  id: z.string(), fullName: z.string(), avatarUrl: z.string().nullable(), province: z.string().nullable(),
  position: z.enum(POSITIONS).nullable(), foot: z.string().nullable(), level: z.enum(LEVELS).nullable(),
  bio: z.string().nullable(), lookingForTeam: z.boolean(), birthday: z.string().nullable(), playFrequency: z.string().nullable(),
});
export type PlayerPublic = z.infer<typeof PlayerPublic>;

/* ---------- Thông báo trong web ---------- */
export const InboxItem = z.object({
  id: z.string(), type: z.string(), title: z.string(), body: z.string(), link: z.string().nullable(),
  readAt: z.string().nullable(), createdAt: z.string(),
});
export type InboxItem = z.infer<typeof InboxItem>;
export const InboxPushInput = z.object({
  userIds: z.array(z.string()).min(1).max(500),
  type: z.string(), title: z.string().max(150), body: z.string().max(500).default(""), link: z.string().nullable().default(null),
});
export type InboxPushInput = z.infer<typeof InboxPushInput>;
