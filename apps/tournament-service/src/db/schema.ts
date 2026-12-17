import type { TeamBrief } from "@sanbong/shared";
import { boolean, date, index, integer, jsonb, pgSchema, primaryKey, smallint, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const tournament = pgSchema("tournament");

export const tournaments = tournament.table(
  "tournaments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    coverUrl: text("cover_url"),
    province: text("province").notNull(),
    format: text("format", { enum: ["LEAGUE", "KNOCKOUT"] }).notNull(),
    pitchType: text("pitch_type", { enum: ["SAN_7", "SAN_11"] }).notNull(),
    level: text("level", { enum: ["CASUAL", "AVERAGE", "GOOD", "SEMI_PRO"] }),
    maxTeams: smallint("max_teams").notNull(),
    legs: smallint("legs").notNull().default(1),
    venueId: uuid("venue_id"),
    venueName: text("venue_name").notNull().default(""),
    regDeadline: date("reg_deadline", { mode: "string" }).notNull(),
    startDate: date("start_date", { mode: "string" }).notNull(),
    matchDays: integer("match_days").array().notNull(),
    hours: integer("hours").array().notNull(),
    entryFee: integer("entry_fee").notNull().default(0),
    prize: text("prize").notNull().default(""),
    description: text("description").notNull().default(""),
    organizerId: uuid("organizer_id").notNull(),
    organizerName: text("organizer_name").notNull(),
    status: text("status", { enum: ["REGISTERING", "ONGOING", "FINISHED", "CANCELLED"] }).notNull().default("REGISTERING"),
    championId: uuid("champion_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("tournaments_list_idx").on(t.status, t.province), index("tournaments_org_idx").on(t.organizerId)],
);

/** Đội đăng ký tham gia — lưu "ảnh chụp" thông tin đội để hiển thị nhanh. */
export const entries = tournament.table(
  "entries",
  {
    tournamentId: uuid("tournament_id").notNull().references(() => tournaments.id, { onDelete: "cascade" }),
    teamId: uuid("team_id").notNull(),
    team: jsonb("team").$type<TeamBrief>().notNull(),
    status: text("status", { enum: ["PENDING", "APPROVED", "REJECTED", "WITHDRAWN"] }).notNull().default("PENDING"),
    seed: smallint("seed"),
    note: text("note").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.tournamentId, t.teamId] }), index("entries_team_idx").on(t.teamId)],
);

/** Trận đấu. Loại trực tiếp: trận (round, slot) thắng sẽ vào (round+1, slot/2). */
export const matches = tournament.table(
  "matches",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tournamentId: uuid("tournament_id").notNull().references(() => tournaments.id, { onDelete: "cascade" }),
    round: smallint("round").notNull(),
    roundName: text("round_name").notNull(),
    slot: smallint("slot").notNull(),
    homeTeamId: uuid("home_team_id"),
    awayTeamId: uuid("away_team_id"),
    date: date("date", { mode: "string" }).notNull(),
    startHour: smallint("start_hour").notNull(),
    pitchName: text("pitch_name").notNull().default(""),
    bookingCode: text("booking_code"),
    homeScore: smallint("home_score"),
    awayScore: smallint("away_score"),
    homePens: smallint("home_pens"),
    awayPens: smallint("away_pens"),
    status: text("status", { enum: ["SCHEDULED", "FINISHED", "BYE"] }).notNull().default("SCHEDULED"),
    winnerId: uuid("winner_id"),
    statsApplied: boolean("stats_applied").notNull().default(false),
  },
  (t) => [index("matches_tournament_idx").on(t.tournamentId, t.round, t.slot)],
);

/** Bàn thắng (gộp theo cầu thủ trong 1 trận). */
export const goals = tournament.table(
  "goals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    matchId: uuid("match_id").notNull().references(() => matches.id, { onDelete: "cascade" }),
    tournamentId: uuid("tournament_id").notNull(),
    teamId: uuid("team_id").notNull(),
    playerId: uuid("player_id"),
    playerName: text("player_name").notNull(),
    goals: smallint("goals").notNull().default(1),
  },
  (t) => [index("goals_tournament_idx").on(t.tournamentId)],
);
