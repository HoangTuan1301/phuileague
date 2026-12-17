/** Schema cho Giai đoạn 3: giải đấu phong trào. */
import { z } from "zod";
import { FIELD_TYPES, LEVELS } from "./constants";
import { TeamBrief } from "./community";
import { PROVINCE_CODES } from "./locations";

const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Ngày không hợp lệ");

export const TOURNAMENT_FORMATS = ["LEAGUE", "KNOCKOUT"] as const;
export type TournamentFormat = (typeof TOURNAMENT_FORMATS)[number];
export const TOURNAMENT_FORMAT_LABEL: Record<TournamentFormat, string> = { LEAGUE: "Vòng tròn tính điểm", KNOCKOUT: "Loại trực tiếp" };

export const TOURNAMENT_STATUSES = ["REGISTERING", "ONGOING", "FINISHED", "CANCELLED"] as const;
export type TournamentStatus = (typeof TOURNAMENT_STATUSES)[number];
export const TOURNAMENT_STATUS_LABEL: Record<TournamentStatus, string> = {
  REGISTERING: "Đang nhận đăng ký", ONGOING: "Đang diễn ra", FINISHED: "Đã kết thúc", CANCELLED: "Đã hủy",
};
export const ENTRY_STATUSES = ["PENDING", "APPROVED", "REJECTED", "WITHDRAWN"] as const;
export type EntryStatus = (typeof ENTRY_STATUSES)[number];

/** Tên vòng đấu loại trực tiếp theo số đội còn lại. */
export function knockoutRoundName(teamsLeft: number) {
  if (teamsLeft <= 2) return "Chung kết";
  if (teamsLeft <= 4) return "Bán kết";
  if (teamsLeft <= 8) return "Tứ kết";
  return `Vòng 1/${teamsLeft / 2}`;
}

export const TournamentInput = z
  .object({
    name: z.string().trim().min(5, "Tên giải tối thiểu 5 ký tự").max(80),
    coverUrl: z.string().url().nullable().default(null),
    province: z.enum(PROVINCE_CODES, "Chọn khu vực"),
    format: z.enum(TOURNAMENT_FORMATS),
    pitchType: z.enum(FIELD_TYPES),
    level: z.enum(LEVELS).nullable().default(null),
    maxTeams: z.number().int().min(3, "Tối thiểu 3 đội").max(16, "Tối đa 16 đội"),
    legs: z.number().int().min(1).max(2).default(1), // vòng tròn 1 lượt / 2 lượt
    venueId: z.string().uuid().nullable().default(null),
    venueName: z.string().max(120).default(""),
    regDeadline: dateStr,
    startDate: dateStr,
    matchDays: z.array(z.number().int().min(0).max(6)).min(1, "Chọn ít nhất 1 ngày thi đấu trong tuần"),
    hours: z.array(z.number().int().min(5).max(23)).min(1, "Chọn ít nhất 1 khung giờ"),
    entryFee: z.number().int().min(0).max(50_000_000).default(0),
    prize: z.string().max(200).default(""),
    description: z.string().max(2000).default(""),
  })
  .refine((v) => v.startDate >= v.regDeadline, { message: "Ngày khai mạc phải sau hạn đăng ký", path: ["startDate"] });
export type TournamentInput = z.infer<typeof TournamentInput>;

export const Tournament = z.object({
  id: z.string(), name: z.string(), coverUrl: z.string().nullable(), province: z.string(),
  format: z.enum(TOURNAMENT_FORMATS), pitchType: z.enum(FIELD_TYPES), level: z.enum(LEVELS).nullable(),
  maxTeams: z.number(), legs: z.number(), venueId: z.string().nullable(), venueName: z.string(),
  regDeadline: z.string(), startDate: z.string(), matchDays: z.array(z.number()), hours: z.array(z.number()),
  entryFee: z.number(), prize: z.string(), description: z.string(),
  organizerId: z.string(), organizerName: z.string(), status: z.enum(TOURNAMENT_STATUSES),
  teamCount: z.number(), pendingCount: z.number(), championId: z.string().nullable(), champion: TeamBrief.nullable(),
  endDate: z.string().nullable(), createdAt: z.string(),
});
export type Tournament = z.infer<typeof Tournament>;

export const TournamentEntry = z.object({
  teamId: z.string(), team: TeamBrief, status: z.enum(ENTRY_STATUSES), seed: z.number().nullable(), note: z.string(), createdAt: z.string(),
});
export type TournamentEntry = z.infer<typeof TournamentEntry>;

export const Scorer = z.object({ teamId: z.string(), playerId: z.string().nullable(), playerName: z.string(), goals: z.number().int().min(1).max(20) });
export type Scorer = z.infer<typeof Scorer>;

export const TournamentMatch = z.object({
  id: z.string(), round: z.number(), roundName: z.string(), slot: z.number(),
  home: TeamBrief.nullable(), away: TeamBrief.nullable(),
  date: z.string(), startHour: z.number(), pitchName: z.string(), bookingCode: z.string().nullable(),
  homeScore: z.number().nullable(), awayScore: z.number().nullable(), homePens: z.number().nullable(), awayPens: z.number().nullable(),
  status: z.enum(["SCHEDULED", "FINISHED", "BYE"]), winnerId: z.string().nullable(), scorers: z.array(Scorer),
});
export type TournamentMatch = z.infer<typeof TournamentMatch>;

export const ResultInput = z.object({
  homeScore: z.number().int().min(0).max(50),
  awayScore: z.number().int().min(0).max(50),
  homePens: z.number().int().min(0).max(30).nullable().default(null),
  awayPens: z.number().int().min(0).max(30).nullable().default(null),
  scorers: z.array(Scorer).max(60).default([]),
});
export type ResultInput = z.infer<typeof ResultInput>;

export const StandingRow = z.object({
  team: TeamBrief, played: z.number(), won: z.number(), drawn: z.number(), lost: z.number(),
  goalsFor: z.number(), goalsAgainst: z.number(), goalDiff: z.number(), points: z.number(), form: z.array(z.enum(["W", "D", "L"])),
});
export type StandingRow = z.infer<typeof StandingRow>;

export const TopScorer = z.object({ playerId: z.string().nullable(), playerName: z.string(), team: TeamBrief, goals: z.number() });
export type TopScorer = z.infer<typeof TopScorer>;
