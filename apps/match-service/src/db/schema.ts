import { reportsTable } from "@sanbong/shared/server";
import { boolean, index, integer, jsonb, pgSchema, primaryKey, smallint, text, timestamp, unique, uuid, date } from "drizzle-orm/pg-core";
import type { TeamBrief } from "@sanbong/shared";

export const match = pgSchema("match");

/** Kèo tìm đối. Lưu "ảnh chụp" thông tin đội (team) tại thời điểm đăng để hiển thị nhanh, không phải gọi Team Service mỗi lần. */
export const posts = match.table(
  "posts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    teamId: uuid("team_id").notNull(),
    team: jsonb("team").$type<TeamBrief>().notNull(),
    captainId: uuid("captain_id").notNull(),
    province: text("province").notNull(),
    area: text("area").notNull().default(""),
    date: date("date", { mode: "string" }).notNull(),
    startHour: smallint("start_hour").notNull(),
    duration: smallint("duration").notNull().default(1),
    pitchType: text("pitch_type", { enum: ["SAN_7", "SAN_11"] }).notNull(),
    deal: text("deal", { enum: ["SPLIT", "LOSER_PAYS", "HOST_PAYS", "GUEST_PAYS"] }).notNull(),
    hasVenue: boolean("has_venue").notNull().default(false),
    venueName: text("venue_name").notNull().default(""),
    note: text("note").notNull().default(""),
    status: text("status", { enum: ["OPEN", "MATCHED", "COMPLETED", "CANCELLED", "EXPIRED"] }).notNull().default("OPEN"),
    opponentTeamId: uuid("opponent_team_id"),
    opponent: jsonb("opponent").$type<TeamBrief>(),
    opponentCaptainId: uuid("opponent_captain_id"),
    /** Quản trị viên ẩn vì vi phạm */
    hiddenAt: timestamp("hidden_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("posts_search_idx").on(t.province, t.date, t.status), index("posts_team_idx").on(t.teamId)],
);

export const requests = match.table(
  "requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    postId: uuid("post_id").notNull().references(() => posts.id, { onDelete: "cascade" }),
    teamId: uuid("team_id").notNull(),
    team: jsonb("team").$type<TeamBrief>().notNull(),
    captainId: uuid("captain_id").notNull(),
    message: text("message").notNull().default(""),
    status: text("status", { enum: ["PENDING", "ACCEPTED", "REJECTED", "WITHDRAWN"] }).notNull().default("PENDING"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("requests_post_team_uq").on(t.postId, t.teamId), index("requests_team_idx").on(t.teamId)],
);

/** Kết quả & đánh giá sau trận: mỗi đội gửi 1 bản. */
export const matchReviews = match.table(
  "match_reviews",
  {
    postId: uuid("post_id").notNull().references(() => posts.id, { onDelete: "cascade" }),
    teamId: uuid("team_id").notNull(),
    goalsFor: smallint("goals_for").notNull(),
    goalsAgainst: smallint("goals_against").notNull(),
    opponentShowedUp: boolean("opponent_showed_up").notNull().default(true),
    rating: smallint("rating").notNull(),
    comment: text("comment").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.postId, t.teamId] })],
);

/** Tuyển người (đội thiếu người cho 1 trận / tuyển thành viên). */
export const recruits = match.table(
  "recruits",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    teamId: uuid("team_id").notNull(),
    team: jsonb("team").$type<TeamBrief>().notNull(),
    captainId: uuid("captain_id").notNull(),
    province: text("province").notNull(),
    area: text("area").notNull().default(""),
    date: date("date", { mode: "string" }).notNull(),
    startHour: smallint("start_hour").notNull(),
    positions: jsonb("positions").$type<string[]>().notNull(),
    slots: smallint("slots").notNull(),
    fee: integer("fee").notNull().default(0),
    level: text("level", { enum: ["CASUAL", "AVERAGE", "GOOD", "SEMI_PRO"] }).notNull(),
    venueName: text("venue_name").notNull().default(""),
    note: text("note").notNull().default(""),
    status: text("status", { enum: ["OPEN", "FULL", "CLOSED"] }).notNull().default("OPEN"),
    hiddenAt: timestamp("hidden_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("recruits_search_idx").on(t.province, t.date, t.status)],
);

export const applications = match.table(
  "applications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    postId: uuid("post_id").notNull().references(() => recruits.id, { onDelete: "cascade" }),
    userId: uuid("user_id").notNull(),
    fullName: text("full_name").notNull(),
    avatarUrl: text("avatar_url"),
    position: text("position", { enum: ["GK", "DF", "MF", "FW", "ANY"] }).notNull(),
    level: text("level", { enum: ["CASUAL", "AVERAGE", "GOOD", "SEMI_PRO"] }),
    message: text("message").notNull().default(""),
    status: text("status", { enum: ["PENDING", "ACCEPTED", "REJECTED", "WITHDRAWN"] }).notNull().default("PENDING"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("applications_post_user_uq").on(t.postId, t.userId), index("applications_user_idx").on(t.userId)],
);

/** Báo cáo vi phạm kèo & tin tuyển người. */
export const reports = reportsTable(match);
