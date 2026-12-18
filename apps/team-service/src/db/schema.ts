import { reportsTable } from "@sanbong/shared/server";
import { index, integer, pgSchema, primaryKey, real, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const team = pgSchema("team");

export const teams = team.table(
  "teams",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    logoUrl: text("logo_url"),
    province: text("province").notNull(),
    ward: text("ward"),
    level: text("level", { enum: ["CASUAL", "AVERAGE", "GOOD", "SEMI_PRO"] }).notNull(),
    description: text("description").notNull().default(""),
    homeDays: text("home_days").notNull().default(""),
    captainId: uuid("captain_id").notNull(),
    inviteCode: text("invite_code").notNull().unique(),
    // Uy tín (trung bình sao đối thủ chấm) & thành tích — Match Service cập nhật qua API nội bộ
    reputation: real("reputation").notNull().default(5),
    reputationCount: integer("reputation_count").notNull().default(0),
    wins: integer("wins").notNull().default(0),
    draws: integer("draws").notNull().default(0),
    losses: integer("losses").notNull().default(0),
    /** Quản trị viên ẩn vì vi phạm (tên / giới thiệu phản cảm, lừa đảo…) */
    hiddenAt: timestamp("hidden_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("teams_province_idx").on(t.province, t.level)],
);

export const members = team.table(
  "members",
  {
    teamId: uuid("team_id").notNull().references(() => teams.id, { onDelete: "cascade" }),
    userId: uuid("user_id").notNull(),
    role: text("role", { enum: ["CAPTAIN", "VICE", "MEMBER"] }).notNull().default("MEMBER"),
    joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.teamId, t.userId] }), index("members_user_idx").on(t.userId)],
);

/** Báo cáo vi phạm đội bóng. */
export const reports = reportsTable(team);
