import { createRoute, z } from "@hono/zod-openapi";
import {
  addDays, PROVINCE_CODES, ResultInput, slotStart, StandingRow, todayVN, TopScorer, Tournament, TournamentEntry, TournamentInput,
  TournamentMatch, TOURNAMENT_STATUSES, type TeamBrief,
} from "@sanbong/shared";
import {
  badRequest, bearer, callService, conflict, createServiceApp, errors, forbidden, json, notFound, optionalAuth, requireAuth,
} from "@sanbong/shared/server";
import { and, asc, desc, eq, ilike, inArray, ne, sql, type SQL } from "drizzle-orm";
import { db, entries, goals, matches, tournaments } from "./db";
import { brief, fmtDate, getTeam, getUsers, getVenue, managersOf, notify, requireTeamManager } from "./lib";
import { assignSlots, knockoutBracket, roundRobin } from "./schedule";

const app = createServiceApp(
  "tournament",
  "Giải đấu phong trào: tạo giải, đăng ký & duyệt đội, tự xếp lịch (vòng tròn / loại trực tiếp) và giữ sân qua Booking Service, nhập kết quả, bảng xếp hạng, vua phá lưới.",
);

type TRow = typeof tournaments.$inferSelect;
type ERow = typeof entries.$inferSelect;
type MRow = typeof matches.$inferSelect;
type GRow = typeof goals.$inferSelect;

/* ------------------------------------------------------------------ */
/* Chuyển đổi & tính toán                                              */
/* ------------------------------------------------------------------ */
const counts = {
  teamCount: sql<number>`(select count(*)::int from "tournament"."entries" e where e.tournament_id = "tournament"."tournaments"."id" and e.status = 'APPROVED')`,
  pendingCount: sql<number>`(select count(*)::int from "tournament"."entries" e where e.tournament_id = "tournament"."tournaments"."id" and e.status = 'PENDING')`,
  endDate: sql<string | null>`(select max(m.date)::text from "tournament"."matches" m where m.tournament_id = "tournament"."tournaments"."id")`,
};
type Loaded = { t: TRow; teamCount: number; pendingCount: number; endDate: string | null };

async function championMap(rows: Loaded[]) {
  const ids = rows.filter((r) => r.t.championId).map((r) => r.t.id);
  if (!ids.length) return new Map<string, TeamBrief>();
  const es = await db.select().from(entries).where(inArray(entries.tournamentId, ids));
  return new Map(rows.filter((r) => r.t.championId).map((r) => [r.t.id, es.find((e) => e.tournamentId === r.t.id && e.teamId === r.t.championId)?.team as TeamBrief]));
}

const toTournament = (x: Loaded, champion: TeamBrief | null = null): Tournament => ({
  id: x.t.id, name: x.t.name, coverUrl: x.t.coverUrl, province: x.t.province, format: x.t.format, pitchType: x.t.pitchType, level: x.t.level,
  maxTeams: x.t.maxTeams, legs: x.t.legs, venueId: x.t.venueId, venueName: x.t.venueName, regDeadline: x.t.regDeadline, startDate: x.t.startDate,
  matchDays: x.t.matchDays, hours: x.t.hours, entryFee: x.t.entryFee, prize: x.t.prize, description: x.t.description,
  organizerId: x.t.organizerId, organizerName: x.t.organizerName, status: x.t.status, teamCount: x.teamCount, pendingCount: x.pendingCount,
  championId: x.t.championId, champion, endDate: x.endDate, createdAt: x.t.createdAt.toISOString(),
});

async function load(id: string): Promise<Loaded> {
  const [x] = await db.select({ t: tournaments, ...counts }).from(tournaments).where(eq(tournaments.id, id));
  if (!x) throw notFound("Không tìm thấy giải đấu");
  return x;
}
async function loadFull(id: string) {
  const x = await load(id);
  return toTournament(x, (await championMap([x])).get(id) ?? null);
}
function requireOrganizer(t: TRow, userId: string) {
  if (t.organizerId !== userId) throw forbidden("Chỉ ban tổ chức giải mới làm được việc này");
}

const toEntry = (e: ERow): TournamentEntry => ({ teamId: e.teamId, team: e.team, status: e.status, seed: e.seed, note: e.note, createdAt: e.createdAt.toISOString() });

function toMatch(m: MRow, teams: Map<string, TeamBrief>, gs: GRow[]): TournamentMatch {
  return {
    id: m.id, round: m.round, roundName: m.roundName, slot: m.slot,
    home: m.homeTeamId ? teams.get(m.homeTeamId) ?? null : null, away: m.awayTeamId ? teams.get(m.awayTeamId) ?? null : null,
    date: m.date, startHour: m.startHour, pitchName: m.pitchName, bookingCode: m.bookingCode,
    homeScore: m.homeScore, awayScore: m.awayScore, homePens: m.homePens, awayPens: m.awayPens, status: m.status, winnerId: m.winnerId,
    scorers: gs.filter((g) => g.matchId === m.id).map((g) => ({ teamId: g.teamId, playerId: g.playerId, playerName: g.playerName, goals: g.goals })),
  };
}

/** Bảng xếp hạng: thắng 3, hòa 1; xếp theo điểm → hiệu số → bàn thắng → tên. */
export function computeStandings(es: ERow[], ms: MRow[]): StandingRow[] {
  const rows = new Map<string, StandingRow>(
    es.filter((e) => e.status === "APPROVED").map((e) => [e.teamId, { team: e.team, played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0, goalDiff: 0, points: 0, form: [] }]),
  );
  const done = ms.filter((m) => m.status === "FINISHED" && m.homeScore !== null && m.awayScore !== null && m.homeTeamId && m.awayTeamId)
    .sort((a, b) => a.date.localeCompare(b.date) || a.startHour - b.startHour);
  for (const m of done) {
    const sides: [string, number, number][] = [[m.homeTeamId!, m.homeScore!, m.awayScore!], [m.awayTeamId!, m.awayScore!, m.homeScore!]];
    for (const [id, gf, ga] of sides) {
      const r = rows.get(id);
      if (!r) continue;
      r.played++; r.goalsFor += gf; r.goalsAgainst += ga;
      const res = gf > ga ? "W" : gf < ga ? "L" : "D";
      if (res === "W") { r.won++; r.points += 3; } else if (res === "D") { r.drawn++; r.points += 1; } else r.lost++;
      r.form = [...r.form, res].slice(-5) as StandingRow["form"];
    }
  }
  return [...rows.values()]
    .map((r) => ({ ...r, goalDiff: r.goalsFor - r.goalsAgainst }))
    .sort((a, b) => b.points - a.points || b.goalDiff - a.goalDiff || b.goalsFor - a.goalsFor || a.team.name.localeCompare(b.team.name, "vi"));
}

function computeScorers(es: ERow[], gs: GRow[]): TopScorer[] {
  const teams = new Map(es.map((e) => [e.teamId, e.team]));
  const agg = new Map<string, TopScorer>();
  for (const g of gs) {
    const key = `${g.teamId}:${g.playerId ?? g.playerName.toLowerCase()}`;
    const cur = agg.get(key);
    if (cur) cur.goals += g.goals;
    else if (teams.get(g.teamId)) agg.set(key, { playerId: g.playerId, playerName: g.playerName, team: teams.get(g.teamId)!, goals: g.goals });
  }
  return [...agg.values()].sort((a, b) => b.goals - a.goals || a.playerName.localeCompare(b.playerName, "vi")).slice(0, 30);
}

/** Loại trực tiếp: đội thắng trận (round, slot) vào trận (round+1, slot/2), chẵn = đội nhà, lẻ = đội khách. */
async function advanceWinner(t: TRow, m: MRow) {
  if (t.format !== "KNOCKOUT" || !m.winnerId) return;
  const next = await db.query.matches.findFirst({
    where: and(eq(matches.tournamentId, t.id), eq(matches.round, m.round + 1), eq(matches.slot, Math.floor(m.slot / 2))),
  });
  if (next) await db.update(matches).set(m.slot % 2 === 0 ? { homeTeamId: m.winnerId } : { awayTeamId: m.winnerId }).where(eq(matches.id, next.id));
}

/** Hết trận => kết thúc giải, xác định nhà vô địch. */
async function maybeFinish(t: TRow) {
  const ms = await db.select().from(matches).where(eq(matches.tournamentId, t.id));
  if (!ms.length || ms.some((m) => m.status === "SCHEDULED")) return null;
  let championId: string | null;
  if (t.format === "KNOCKOUT") championId = ms.reduce((a, b) => (b.round > a.round ? b : a)).winnerId;
  else championId = computeStandings(await db.select().from(entries).where(eq(entries.tournamentId, t.id)), ms)[0]?.team.id ?? null;
  await db.update(tournaments).set({ status: "FINISHED", championId }).where(eq(tournaments.id, t.id));
  return championId;
}

const approvedIds = async (tid: string) =>
  (await db.select({ id: entries.teamId }).from(entries).where(and(eq(entries.tournamentId, tid), eq(entries.status, "APPROVED")))).map((e) => e.id);

/* ------------------------------------------------------------------ */
/* Công khai                                                           */
/* ------------------------------------------------------------------ */
app.openapi(
  createRoute({
    method: "get", path: "/tournaments", tags: ["Giải đấu"], summary: "Danh sách giải (lọc trạng thái, khu vực, tên)",
    request: {
      query: z.object({
        status: z.enum(TOURNAMENT_STATUSES).optional(), province: z.enum(PROVINCE_CODES).optional(), q: z.string().optional(),
        limit: z.coerce.number().int().min(1).max(100).default(40),
      }),
    },
    responses: { 200: json(z.array(Tournament)) },
  }),
  async (c) => {
    const q = c.req.valid("query");
    const where: SQL[] = [];
    if (q.status) where.push(eq(tournaments.status, q.status));
    else where.push(ne(tournaments.status, "CANCELLED"));
    if (q.province) where.push(eq(tournaments.province, q.province));
    if (q.q) where.push(ilike(tournaments.name, `%${q.q}%`));
    const rows = await db.select({ t: tournaments, ...counts }).from(tournaments).where(and(...where))
      .orderBy(sql`case ${tournaments.status} when 'ONGOING' then 0 when 'REGISTERING' then 1 else 2 end`, asc(tournaments.startDate))
      .limit(q.limit);
    const champs = await championMap(rows);
    return c.json(rows.map((r) => toTournament(r, champs.get(r.t.id) ?? null)), 200);
  },
);

app.use("/tournaments/:id", optionalAuth);
app.openapi(
  createRoute({
    method: "get", path: "/tournaments/{id}", tags: ["Giải đấu"], summary: "Chi tiết giải + danh sách đội đăng ký",
    request: { params: z.object({ id: z.uuid() }) },
    responses: { 200: json(Tournament.extend({ entries: z.array(TournamentEntry), isOrganizer: z.boolean() })), 404: errors[404] },
  }),
  async (c) => {
    const t = await loadFull(c.req.valid("param").id);
    const es = await db.select().from(entries).where(and(eq(entries.tournamentId, t.id), ne(entries.status, "WITHDRAWN")))
      .orderBy(asc(entries.seed), asc(entries.createdAt));
    return c.json({ ...t, entries: es.map(toEntry), isOrganizer: c.get("viewer")?.id === t.organizerId }, 200);
  },
);

app.openapi(
  createRoute({
    method: "get", path: "/tournaments/{id}/matches", tags: ["Giải đấu"], summary: "Lịch thi đấu & kết quả",
    request: { params: z.object({ id: z.uuid() }) },
    responses: { 200: json(z.array(TournamentMatch)) },
  }),
  async (c) => {
    const id = c.req.valid("param").id;
    const [ms, es, gs] = await Promise.all([
      db.select().from(matches).where(eq(matches.tournamentId, id)).orderBy(asc(matches.round), asc(matches.date), asc(matches.startHour), asc(matches.slot)),
      db.select().from(entries).where(eq(entries.tournamentId, id)),
      db.select().from(goals).where(eq(goals.tournamentId, id)),
    ]);
    const teams = new Map(es.map((e) => [e.teamId, e.team]));
    return c.json(ms.map((m) => toMatch(m, teams, gs)), 200);
  },
);

app.openapi(
  createRoute({
    method: "get", path: "/tournaments/{id}/standings", tags: ["Giải đấu"], summary: "Bảng xếp hạng (thắng 3 – hòa 1 – thua 0)",
    request: { params: z.object({ id: z.uuid() }) },
    responses: { 200: json(z.array(StandingRow)) },
  }),
  async (c) => {
    const id = c.req.valid("param").id;
    const [es, ms] = await Promise.all([
      db.select().from(entries).where(eq(entries.tournamentId, id)),
      db.select().from(matches).where(eq(matches.tournamentId, id)),
    ]);
    return c.json(computeStandings(es, ms), 200);
  },
);

app.openapi(
  createRoute({
    method: "get", path: "/tournaments/{id}/scorers", tags: ["Giải đấu"], summary: "Vua phá lưới",
    request: { params: z.object({ id: z.uuid() }) },
    responses: { 200: json(z.array(TopScorer)) },
  }),
  async (c) => {
    const id = c.req.valid("param").id;
    const [es, gs] = await Promise.all([db.select().from(entries).where(eq(entries.tournamentId, id)), db.select().from(goals).where(eq(goals.tournamentId, id))]);
    return c.json(computeScorers(es, gs), 200);
  },
);

app.openapi(
  createRoute({
    method: "get", path: "/teams/{teamId}/tournaments", tags: ["Giải đấu"], summary: "Các giải một đội đã / đang tham gia",
    request: { params: z.object({ teamId: z.uuid() }) },
    responses: { 200: json(z.array(Tournament)) },
  }),
  async (c) => {
    const rows = await db.select({ t: tournaments, ...counts }).from(tournaments)
      .innerJoin(entries, eq(entries.tournamentId, tournaments.id))
      .where(and(eq(entries.teamId, c.req.valid("param").teamId), eq(entries.status, "APPROVED"), ne(tournaments.status, "CANCELLED")))
      .orderBy(desc(tournaments.startDate));
    const champs = await championMap(rows);
    return c.json(rows.map((r) => toTournament(r, champs.get(r.t.id) ?? null)), 200);
  },
);

/* ------------------------------------------------------------------ */
/* Ban tổ chức & đội bóng (cần đăng nhập)                              */
/* ------------------------------------------------------------------ */
app.use("/tournaments", async (c, next) => (c.req.method === "GET" ? next() : requireAuth()(c, next)));
app.use("/tournaments/*", async (c, next) => (c.req.method === "GET" ? next() : requireAuth()(c, next)));
app.use("/me/*", requireAuth());

app.openapi(
  createRoute({
    method: "post", path: "/tournaments", tags: ["Ban tổ chức"], summary: "Tạo giải — người tạo là ban tổ chức", security: bearer,
    request: { body: { content: { "application/json": { schema: TournamentInput } } } },
    responses: { 201: json(Tournament), 400: errors[400], 401: errors[401] },
  }),
  async (c) => {
    const input = c.req.valid("json");
    const user = c.get("user");
    if (input.regDeadline < todayVN()) throw badRequest("Hạn đăng ký phải từ hôm nay trở đi");
    let venueName = input.venueName;
    if (input.venueId) {
      // Kiểm tra cụm sân ở Venue Service: đã duyệt và có sân con đúng loại
      const v = await getVenue(input.venueId).catch(() => null);
      if (!v || v.status !== "APPROVED") throw badRequest("Cụm sân không tồn tại hoặc chưa được duyệt");
      if (!v.pitches.some((p) => p.type === input.pitchType && p.isActive)) throw badRequest("Cụm sân này không có sân con đúng loại đã chọn");
      venueName = v.name;
    }
    const [t] = await db.insert(tournaments).values({
      ...input, venueName, matchDays: [...new Set(input.matchDays)].sort(), hours: [...new Set(input.hours)].sort((a, b) => a - b),
      organizerId: user.id, organizerName: user.fullName,
    }).returning();
    return c.json(await loadFull(t.id), 201);
  },
);

app.openapi(
  createRoute({
    method: "post", path: "/tournaments/{id}/register", tags: ["Đội bóng"], summary: "Đăng ký đội tham gia (đội trưởng / đội phó)", security: bearer,
    request: {
      params: z.object({ id: z.uuid() }),
      body: { content: { "application/json": { schema: z.object({ teamId: z.uuid(), note: z.string().max(300).default("") }) } } },
    },
    responses: { 201: json(TournamentEntry), 400: errors[400], 401: errors[401], 403: errors[403], 409: errors[409] },
  }),
  async (c) => {
    const { id } = c.req.valid("param");
    const { teamId, note } = c.req.valid("json");
    const { t, teamCount } = await load(id);
    if (t.status !== "REGISTERING") throw badRequest("Giải đã đóng đăng ký");
    if (todayVN() > t.regDeadline) throw badRequest("Đã quá hạn đăng ký");
    if (teamCount >= t.maxTeams) throw conflict("Giải đã đủ đội", "FULL");
    const team = await requireTeamManager(teamId, c.get("user").id);
    const old = await db.query.entries.findFirst({ where: and(eq(entries.tournamentId, id), eq(entries.teamId, teamId)) });
    if (old && (old.status === "PENDING" || old.status === "APPROVED")) throw conflict("Đội đã đăng ký giải này rồi");
    const values = { tournamentId: id, teamId, team: brief(team), note, status: "PENDING" as const };
    const [e] = old
      ? await db.update(entries).set({ ...values, createdAt: new Date() }).where(and(eq(entries.tournamentId, id), eq(entries.teamId, teamId))).returning()
      : await db.insert(entries).values(values).returning();
    await notify([t.organizerId], "TOURNAMENT_REGISTER", `${team.name} đăng ký giải ${t.name}`,
      `Uy tín ${team.reputationCount ? team.reputation.toFixed(1) + "★" : "mới"} · ${team.played} trận${note ? ` · “${note}”` : ""}`, `/giai-dau/${id}?tab=doi`);
    return c.json(toEntry(e), 201);
  },
);

app.openapi(
  createRoute({
    method: "post", path: "/tournaments/{id}/entries/{teamId}/{action}", tags: ["Ban tổ chức"], security: bearer,
    summary: "BTC duyệt / từ chối đội; đội tự rút (withdraw)",
    request: { params: z.object({ id: z.uuid(), teamId: z.uuid(), action: z.enum(["approve", "reject", "withdraw"]) }) },
    responses: { 200: json(TournamentEntry), 400: errors[400], 401: errors[401], 403: errors[403], 404: errors[404], 409: errors[409] },
  }),
  async (c) => {
    const { id, teamId, action } = c.req.valid("param");
    const user = c.get("user");
    const { t, teamCount } = await load(id);
    if (t.status !== "REGISTERING") throw badRequest("Giải đã xếp lịch, không thể thay đổi danh sách đội");
    const e = await db.query.entries.findFirst({ where: and(eq(entries.tournamentId, id), eq(entries.teamId, teamId)) });
    if (!e) throw notFound("Đội chưa đăng ký giải này");
    if (action === "withdraw") await requireTeamManager(teamId, user.id);
    else requireOrganizer(t, user.id);
    if (action === "approve" && e.status !== "APPROVED" && teamCount >= t.maxTeams) throw conflict("Giải đã đủ số đội tối đa", "FULL");
    const status = ({ approve: "APPROVED", reject: "REJECTED", withdraw: "WITHDRAWN" } as const)[action];
    const [u] = await db.update(entries).set({ status }).where(and(eq(entries.tournamentId, id), eq(entries.teamId, teamId))).returning();
    if (action !== "withdraw") {
      await notify(await managersOf([teamId]), action === "approve" ? "TOURNAMENT_APPROVED" : "TOURNAMENT_REJECTED",
        action === "approve" ? `🎉 ${e.team.name} đã được duyệt tham gia ${t.name}` : `${e.team.name} chưa được duyệt vào ${t.name}`,
        action === "approve" ? `Khai mạc ${fmtDate(t.startDate)}. Lịch thi đấu sẽ được thông báo khi BTC xếp lịch.` : "Ban tổ chức đã chọn đủ đội cho giải này.",
        `/giai-dau/${id}`);
    }
    return c.json(toEntry(u), 200);
  },
);

app.openapi(
  createRoute({
    method: "post", path: "/tournaments/{id}/schedule", tags: ["Ban tổ chức"], security: bearer,
    summary: "Chốt danh sách & tự xếp lịch. Nếu giải có cụm sân: tự giữ sân cho từng trận qua Booking Service",
    request: {
      params: z.object({ id: z.uuid() }),
      body: { content: { "application/json": { schema: z.object({ reserveVenue: z.boolean().default(true) }) } }, required: false },
    },
    responses: {
      200: json(z.object({ matchCount: z.number(), reserved: z.number(), failed: z.number(), venueUsed: z.boolean() })),
      400: errors[400], 401: errors[401], 403: errors[403],
    },
  }),
  async (c) => {
    const { id } = c.req.valid("param");
    const body = await c.req.json().catch(() => ({}));
    const reserveVenue = body?.reserveVenue !== false;
    const { t } = await load(id);
    requireOrganizer(t, c.get("user").id);
    if (t.status !== "REGISTERING") throw badRequest("Giải đã được xếp lịch");
    const es = (await db.select().from(entries).where(and(eq(entries.tournamentId, id), eq(entries.status, "APPROVED"))))
      // Hạt giống theo uy tín, rồi số trận đã đá
      .sort((a, b) => b.team.reputation - a.team.reputation || b.team.played - a.team.played);
    if (es.length < 3) throw badRequest("Cần ít nhất 3 đội đã được duyệt để xếp lịch");
    await Promise.all(es.map((e, i) => db.update(entries).set({ seed: i + 1 }).where(and(eq(entries.tournamentId, id), eq(entries.teamId, e.teamId)))));
    // Lịch không thể bắt đầu trong quá khứ
    const start = t.startDate > todayVN() ? t.startDate : addDays(todayVN(), 1);

    // 1. Lấy danh sách sân con từ Venue Service (nếu giải có cụm sân)
    const pitches = reserveVenue && t.venueId
      ? ((await getVenue(t.venueId).catch(() => null))?.pitches ?? []).filter((p) => p.type === t.pitchType && p.isActive)
      : [];
    const venueUsed = pitches.length > 0;

    // 2. Sinh cặp đấu
    type Plan = { round: number; roundName: string; slot: number; home: string | null; away: string | null };
    let plans: Plan[];
    if (t.format === "LEAGUE") {
      plans = roundRobin(es.map((e) => e.teamId), t.legs).flatMap((pairs, r) =>
        pairs.map(([home, away], s) => ({ round: r + 1, roundName: `Vòng ${r + 1}`, slot: s, home, away })));
    } else {
      plans = knockoutBracket(es.map((e) => e.teamId));
    }
    const byRound = new Map<number, Plan[]>();
    for (const p of plans) byRound.set(p.round, [...(byRound.get(p.round) ?? []), p]);
    const isBye = (p: Plan) => p.round === 1 && t.format === "KNOCKOUT" && (!p.home || !p.away);

    // 3. Gán ngày / giờ / sân
    const slots = assignSlots([...byRound.values()].map((ps) => ps.filter((p) => !isBye(p))), start, t.matchDays, t.hours, pitches.length || 1);
    const slotOf = new Map(slots.map((s) => [s.match, s]));
    const organizer = (await getUsers([t.organizerId]))[0];

    let reserved = 0, failed = 0;
    const rows: (typeof matches.$inferInsert)[] = [];
    for (const p of plans) {
      const s = slotOf.get(p);
      const roundDate = s?.date ?? slots.find((x) => x.match.round === p.round)?.date ?? start;
      const row: typeof matches.$inferInsert = {
        tournamentId: id, round: p.round, roundName: p.roundName, slot: p.slot, homeTeamId: p.home, awayTeamId: p.away,
        date: roundDate, startHour: s?.hour ?? t.hours[0], pitchName: t.venueName, status: isBye(p) ? "BYE" : "SCHEDULED",
        winnerId: isBye(p) ? (p.home ?? p.away) : null,
      };
      // 4. Giữ sân: thử sân được gán trước, trùng giờ thì thử các sân con khác cùng loại
      if (s && venueUsed && organizer) {
        let ok = false;
        for (let k = 0; k < pitches.length && !ok; k++) {
          const pitch = pitches[(s.pitchIndex + k) % pitches.length];
          try {
            const b = await callService<{ code: string }>("booking", "/internal/bookings/reserve", {
              method: "POST",
              body: { pitchId: pitch.id, date: s.date, slots: [s.hour * 2, s.hour * 2 + 1], userId: organizer.id, userName: organizer.fullName, userEmail: organizer.email, note: `Giải ${t.name} · ${p.roundName}` },
            });
            row.pitchName = `${pitch.name} · ${t.venueName}`;
            row.bookingCode = b.code;
            ok = true;
          } catch { /* thử sân khác */ }
        }
        if (ok) reserved++; else failed++;
      }
      rows.push(row);
    }
    const inserted = await db.insert(matches).values(rows).returning();
    for (const m of inserted.filter((m) => m.status === "BYE")) await advanceWinner(t, m);
    await db.update(tournaments).set({ status: "ONGOING" }).where(eq(tournaments.id, id));

    const first = inserted.filter((m) => m.status !== "BYE").sort((a, b) => a.date.localeCompare(b.date))[0];
    await notify(await managersOf(es.map((e) => e.teamId)), "TOURNAMENT_SCHEDULED", `📅 Đã có lịch thi đấu ${t.name}`,
      `${inserted.filter((m) => m.status !== "BYE").length} trận, khai mạc ${first ? fmtDate(first.date) : ""}. Xem lịch của đội bạn.`, `/giai-dau/${id}?tab=lich`);
    return c.json({ matchCount: inserted.length, reserved, failed, venueUsed }, 200);
  },
);

app.openapi(
  createRoute({
    method: "post", path: "/tournaments/{id}/matches/{matchId}/result", tags: ["Ban tổ chức"], security: bearer,
    summary: "Nhập / sửa kết quả trận (tỷ số, luân lưu, cầu thủ ghi bàn)",
    request: { params: z.object({ id: z.uuid(), matchId: z.uuid() }), body: { content: { "application/json": { schema: ResultInput } } } },
    responses: { 200: json(TournamentMatch), 400: errors[400], 401: errors[401], 403: errors[403], 404: errors[404], 409: errors[409] },
  }),
  async (c) => {
    const { id, matchId } = c.req.valid("param");
    const input = c.req.valid("json");
    const { t } = await load(id);
    requireOrganizer(t, c.get("user").id);
    if (t.status !== "ONGOING" && t.status !== "FINISHED") throw badRequest("Giải chưa xếp lịch hoặc đã hủy");
    const m = await db.query.matches.findFirst({ where: and(eq(matches.id, matchId), eq(matches.tournamentId, id)) });
    if (!m) throw notFound("Không tìm thấy trận");
    if (m.status === "BYE" || !m.homeTeamId || !m.awayTeamId) throw badRequest("Trận chưa xác định đủ 2 đội");
    if (slotStart(m.date, m.startHour) > new Date()) throw badRequest("Trận chưa diễn ra, chưa thể nhập kết quả", "NOT_PLAYED");

    let winnerId: string | null = null;
    let homePens: number | null = null, awayPens: number | null = null;
    if (input.homeScore !== input.awayScore) winnerId = input.homeScore > input.awayScore ? m.homeTeamId : m.awayTeamId;
    else if (t.format === "KNOCKOUT") {
      if (input.homePens == null || input.awayPens == null || input.homePens === input.awayPens) throw badRequest("Hòa ở loại trực tiếp: nhập tỷ số luân lưu (không được hòa)");
      homePens = input.homePens; awayPens = input.awayPens;
      winnerId = homePens > awayPens ? m.homeTeamId : m.awayTeamId;
    }
    for (const side of [[m.homeTeamId, input.homeScore], [m.awayTeamId, input.awayScore]] as const) {
      const sum = input.scorers.filter((s) => s.teamId === side[0]).reduce((n, s) => n + s.goals, 0);
      if (sum > side[1]) throw badRequest("Tổng bàn của cầu thủ ghi bàn nhiều hơn tỷ số của đội");
    }
    if (input.scorers.some((s) => s.teamId !== m.homeTeamId && s.teamId !== m.awayTeamId)) throw badRequest("Cầu thủ ghi bàn không thuộc 2 đội của trận");
    if (t.format === "KNOCKOUT" && m.winnerId && m.winnerId !== winnerId) {
      const next = await db.query.matches.findFirst({ where: and(eq(matches.tournamentId, id), eq(matches.round, m.round + 1), eq(matches.slot, Math.floor(m.slot / 2))) });
      if (next?.status === "FINISHED") throw conflict("Vòng sau đã có kết quả, không thể đổi đội thắng trận này");
    }

    const [u] = await db.update(matches).set({ homeScore: input.homeScore, awayScore: input.awayScore, homePens, awayPens, status: "FINISHED", winnerId, statsApplied: true })
      .where(eq(matches.id, matchId)).returning();
    await db.delete(goals).where(eq(goals.matchId, matchId));
    if (input.scorers.length) await db.insert(goals).values(input.scorers.map((s) => ({ ...s, matchId, tournamentId: id })));

    // Lần đầu có kết quả: cập nhật thành tích Thắng/Hòa/Bại của 2 đội ở Team Service
    if (!m.statsApplied) {
      const res = (gf: number, ga: number) => (gf > ga ? "W" : gf < ga ? "L" : "D");
      await Promise.all([
        callService("team", `/internal/teams/${m.homeTeamId}/match-result`, { method: "POST", body: { result: res(input.homeScore, input.awayScore), rating: null } }),
        callService("team", `/internal/teams/${m.awayTeamId}/match-result`, { method: "POST", body: { result: res(input.awayScore, input.homeScore), rating: null } }),
      ].map((p) => p.catch((e) => console.warn("[tournament] cập nhật thành tích thất bại:", e.message))));
    }
    await advanceWinner(t, u);

    const es = await db.select().from(entries).where(eq(entries.tournamentId, id));
    const teams = new Map(es.map((e) => [e.teamId, e.team]));
    const h = teams.get(m.homeTeamId)!, a = teams.get(m.awayTeamId)!;
    const pens = homePens !== null ? ` (pen ${homePens}–${awayPens})` : "";
    await notify(await managersOf([m.homeTeamId, m.awayTeamId]), "TOURNAMENT_RESULT", `${t.name} · ${m.roundName}: ${h.name} ${input.homeScore}–${input.awayScore} ${a.name}${pens}`,
      "Xem bảng xếp hạng & vua phá lưới mới nhất.", `/giai-dau/${id}?tab=lich`);

    const championId = await maybeFinish(t);
    if (championId) {
      await notify(await managersOf(es.filter((e) => e.status === "APPROVED").map((e) => e.teamId)), "TOURNAMENT_FINISHED",
        `🏆 ${teams.get(championId)?.name} vô địch ${t.name}!`, "Giải đấu đã khép lại. Cảm ơn các đội đã tham gia.", `/giai-dau/${id}`);
    }
    return c.json(toMatch(u, teams, await db.select().from(goals).where(eq(goals.matchId, matchId))), 200);
  },
);

app.openapi(
  createRoute({
    method: "post", path: "/tournaments/{id}/cancel", tags: ["Ban tổ chức"], summary: "Hủy giải", security: bearer,
    request: { params: z.object({ id: z.uuid() }) },
    responses: { 200: json(Tournament), 400: errors[400], 401: errors[401], 403: errors[403] },
  }),
  async (c) => {
    const { id } = c.req.valid("param");
    const { t } = await load(id);
    requireOrganizer(t, c.get("user").id);
    if (t.status === "FINISHED" || t.status === "CANCELLED") throw badRequest("Giải đã kết thúc hoặc đã hủy");
    await db.update(tournaments).set({ status: "CANCELLED" }).where(eq(tournaments.id, id));
    await notify(await managersOf(await approvedIds(id)), "TOURNAMENT_CANCELLED", `Giải ${t.name} đã bị hủy`, "Ban tổ chức đã hủy giải.", `/giai-dau/${id}`);
    return c.json(await loadFull(id), 200);
  },
);

app.openapi(
  createRoute({
    method: "get", path: "/me/tournaments", tags: ["Ban tổ chức"], summary: "Giải tôi tổ chức + giải các đội của tôi tham gia", security: bearer,
    request: { query: z.object({ teamIds: z.string().default("") }) },
    responses: { 200: json(z.object({ organizing: z.array(Tournament), playing: z.array(Tournament.extend({ myTeamId: z.string(), entryStatus: z.string() })) })), 401: errors[401] },
  }),
  async (c) => {
    const ids = c.req.valid("query").teamIds.split(",").filter((x) => /^[0-9a-f-]{36}$/.test(x));
    const [org, play] = await Promise.all([
      db.select({ t: tournaments, ...counts }).from(tournaments).where(eq(tournaments.organizerId, c.get("user").id)).orderBy(desc(tournaments.startDate)),
      ids.length
        ? db.select({ t: tournaments, ...counts, e: entries }).from(tournaments).innerJoin(entries, eq(entries.tournamentId, tournaments.id))
          .where(and(inArray(entries.teamId, ids), ne(entries.status, "WITHDRAWN"))).orderBy(desc(tournaments.startDate))
        : Promise.resolve([]),
    ]);
    const champs = await championMap([...org, ...play]);
    return c.json({
      organizing: org.map((r) => toTournament(r, champs.get(r.t.id) ?? null)),
      playing: play.map((r) => ({ ...toTournament(r, champs.get(r.t.id) ?? null), myTeamId: r.e.teamId, entryStatus: r.e.status })),
    }, 200);
  },
);

export default app;
