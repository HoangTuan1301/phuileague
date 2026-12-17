/**
 * Dữ liệu mẫu giải đấu (sinh theo ngày chạy seed để luôn có trận "đã đá" và "sắp đá"):
 *  1. Cúp Phủi Hà Nội Mùa Đông — vòng tròn 5 đội, BTC = khach@demo.vn, đã xong 3 vòng, vòng 4 (hôm qua) chờ nhập kết quả
 *  2. PhuiLeague Champions Cup — loại trực tiếp 8 đội, đã xong tứ kết, bán kết ngày mai
 *  3. Cúp Phủi Khương Đình 2027 — đang nhận đăng ký, BTC = khach@demo.vn (thử nút "Xếp lịch & giữ sân")
 *  4. Giải Phủi Đất Cảng — loại trực tiếp 4 đội, đã kết thúc
 */
import {
  addDays, DEMO_COVER_IMAGES, DEMO_PLAYERS, DEMO_TEAMS, DEMO_TOURNAMENT_IDS, DEMO_USERS, DEMO_VENUES, teamBrief, todayVN,
} from "@sanbong/shared";
import { eq } from "drizzle-orm";
import { assignSlots, knockoutBracket, roundRobin, weekday } from "../schedule";
import { db, entries, goals, matches, tournaments } from "./index";

const today = todayVN();
const D = (n: number) => addDays(today, n);
const team = (n: number) => DEMO_TEAMS[n - 1];
const userName = (id: string) => [...DEMO_USERS, ...DEMO_PLAYERS].find((u) => u.id === id)?.fullName ?? "Cầu thủ";
const [KHACH, , ADMIN] = DEMO_USERS;
const venue = (n: number) => DEMO_VENUES[n - 1];

// Bộ sinh số giả ngẫu nhiên cố định → mỗi lần seed ra cùng kết quả
let s = 20261217;
const rnd = () => ((s = (s * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
const GUESTS = ["Nguyễn Tiến Linh", "Đỗ Hùng Dũng", "Trần Văn Kiên", "Lê Minh Châu", "Bùi Hoàng Việt", "Phạm Đức Huy"];
function scorersFor(teamNo: number, n: number) {
  const pool = [...team(teamNo).members.map((m) => ({ playerId: m.userId as string | null, playerName: userName(m.userId) })), ...GUESTS.slice(teamNo % 3, teamNo % 3 + 2).map((g) => ({ playerId: null, playerName: g }))];
  const out = new Map<string, { teamId: string; playerId: string | null; playerName: string; goals: number }>();
  for (let i = 0; i < n; i++) {
    const p = pool[Math.floor(rnd() * pool.length)];
    const cur = out.get(p.playerName);
    if (cur) cur.goals++; else out.set(p.playerName, { teamId: team(teamNo).id, ...p, goals: 1 });
  }
  return [...out.values()];
}
const score = () => Math.floor(rnd() * 5);

await db.delete(tournaments);

type Base = Omit<typeof tournaments.$inferInsert, "id">;
async function create(id: string, base: Base, teamNos: number[], pending: number[] = []) {
  await db.insert(tournaments).values({ id, ...base });
  const ordered = [...teamNos].sort((a, b) => team(b).reputation - team(a).reputation);
  await db.insert(entries).values([
    ...ordered.map((n, i) => ({ tournamentId: id, teamId: team(n).id, team: teamBrief(team(n)), status: "APPROVED" as const, seed: base.status === "REGISTERING" ? null : i + 1, createdAt: new Date(Date.now() - (20 - i) * 3600_000) })),
    ...pending.map((n) => ({ tournamentId: id, teamId: team(n).id, team: teamBrief(team(n)), status: "PENDING" as const, note: "Đội mình xin một suất!", createdAt: new Date(Date.now() - 45 * 60_000) })),
  ]);
  return ordered;
}
async function addMatch(row: typeof matches.$inferInsert, home?: number, away?: number) {
  const [m] = await db.insert(matches).values(row).returning();
  if (row.status === "FINISHED" && home && away) {
    const gs = [...scorersFor(home, row.homeScore!), ...scorersFor(away, row.awayScore!)];
    if (gs.length) await db.insert(goals).values(gs.map((g) => ({ ...g, matchId: m.id, tournamentId: row.tournamentId })));
  }
  return m;
}
const common = { matchDays: [0], hours: [18, 19, 20], entryFee: 0, legs: 1 };

/* ---------- 1. Vòng tròn đang diễn ra ---------- */
{
  const id = DEMO_TOURNAMENT_IDS[0];
  const v = venue(3);
  const first = D(-22);
  const t = await create(id, {
    ...common, name: "Cúp Phủi Hà Nội Mùa Đông 2026", coverUrl: DEMO_COVER_IMAGES[2], province: "ha-noi", format: "LEAGUE", pitchType: "SAN_7",
    level: null, maxTeams: 6, venueId: v.id, venueName: v.name, regDeadline: D(-26), startDate: first, matchDays: [weekday(D(-1))], hours: [18, 19],
    entryFee: 1_500_000, prize: "Cúp + 5.000.000đ cho đội vô địch, 2.000.000đ á quân", organizerId: KHACH.id, organizerName: KHACH.fullName, status: "ONGOING",
    description: `Giải vòng tròn 1 lượt cho các đội phủi khu vực Hà Nội. Thi đấu tối thứ 4 hằng tuần tại ${v.name}.\n\nThắng 3 điểm, hòa 1 điểm. Đội nhất bảng vô địch.`,
  }, [1, 2, 3, 4, 5]);
  const rounds = roundRobin(t);
  const slots = assignSlots(rounds, first, [weekday(D(-1))], [18, 19], 1);
  let k = 0;
  for (const [r, pairs] of rounds.entries()) {
    for (const [s, [h, a]] of pairs.entries()) {
      const sl = slots[k++];
      const done = sl.date < D(-1); // vòng của hôm qua: chưa nhập kết quả
      const hs = done ? score() : null, as = done ? score() : null;
      await addMatch({
        tournamentId: id, round: r + 1, roundName: `Vòng ${r + 1}`, slot: s, homeTeamId: team(h).id, awayTeamId: team(a).id, date: sl.date, startHour: sl.hour,
        pitchName: `${v.pitches.find((p) => p.type === "SAN_7")!.name} · ${v.name}`, status: done ? "FINISHED" : "SCHEDULED", homeScore: hs, awayScore: as,
        winnerId: done && hs !== as ? team(hs! > as! ? h : a).id : null, statsApplied: done,
      }, h, a);
    }
  }
}

/* ---------- 2. Loại trực tiếp 8 đội, đã xong tứ kết ---------- */
{
  const id = DEMO_TOURNAMENT_IDS[1];
  const v = venue(4);
  const t = await create(id, {
    ...common, name: "PhuiLeague Champions Cup Miền Bắc 2026", coverUrl: DEMO_COVER_IMAGES[7], province: "ha-noi", format: "KNOCKOUT", pitchType: "SAN_7",
    level: "GOOD", maxTeams: 8, venueId: v.id, venueName: v.name, regDeadline: D(-12), startDate: D(-6), matchDays: [...new Set([weekday(D(-6)), weekday(D(1))])],
    entryFee: 2_000_000, prize: "Cúp vô địch + 10.000.000đ · Giải phụ: Vua phá lưới, Thủ môn xuất sắc", organizerId: ADMIN.id, organizerName: ADMIN.fullName, status: "ONGOING",
    description: "Giải đấu dành cho 8 đội mạnh nhất miền Bắc trên PhuiLeague, xếp hạt giống theo điểm uy tín. Loại trực tiếp 1 trận, hòa đá luân lưu.",
  }, [1, 2, 6, 8, 10, 11, 12, 3]);
  const bracket = knockoutBracket(t);
  const dates = [D(-6), D(1), D(8)];
  const winners = new Map<string, number>();
  for (const b of bracket) {
    const home = b.round === 1 ? b.home : winners.get(`${b.round - 1}:${b.slot * 2}`) ?? null;
    const away = b.round === 1 ? b.away : winners.get(`${b.round - 1}:${b.slot * 2 + 1}`) ?? null;
    const done = b.round === 1;
    let hs = done ? score() : null, as = done ? score() : null, hp = null as number | null, ap = null as number | null;
    if (done && hs === as) { hp = 4; ap = 3 - Math.floor(rnd() * 2); }
    const winner = done ? ((hs! > as! || (hs === as && hp! > ap!)) ? home! : away!) : null;
    if (winner) winners.set(`${b.round}:${b.slot}`, winner);
    await addMatch({
      tournamentId: id, round: b.round, roundName: b.roundName, slot: b.slot, homeTeamId: home ? team(home).id : null, awayTeamId: away ? team(away).id : null,
      date: dates[b.round - 1], startHour: [18, 19, 20, 18][b.slot] ?? 19, pitchName: `Sân 7 số ${(b.slot % 3) + 1} · ${v.name}`,
      status: done ? "FINISHED" : "SCHEDULED", homeScore: hs, awayScore: as, homePens: hp, awayPens: ap, winnerId: winner ? team(winner).id : null, statsApplied: done,
    }, home ?? undefined, away ?? undefined);
  }
}

/* ---------- 3. Đang nhận đăng ký — BTC là khach ---------- */
{
  const v = venue(5);
  await create(DEMO_TOURNAMENT_IDS[2], {
    ...common, name: "Cúp Phủi Khương Đình 2027", coverUrl: DEMO_COVER_IMAGES[11], province: "ha-noi", format: "LEAGUE", pitchType: "SAN_7", level: "AVERAGE",
    maxTeams: 6, venueId: v.id, venueName: v.name, regDeadline: D(5), startDate: D(7), matchDays: [0, 6], hours: [18, 19, 20],
    entryFee: 1_000_000, prize: "Cúp + 3.000.000đ", organizerId: KHACH.id, organizerName: KHACH.fullName, status: "REGISTERING",
    description: `Giải giao hữu đầu năm cho các đội trình độ trung bình. Thi đấu tối thứ 7 & chủ nhật tại ${v.name}.\n\nBan tổ chức sẽ tự động giữ sân cho từng trận khi chốt lịch.`,
  }, [2, 4, 5], [3, 6]);
}

/* ---------- 4. Đã kết thúc ---------- */
{
  const id = DEMO_TOURNAMENT_IDS[3];
  const v = DEMO_VENUES.find((x) => x.province === "hai-phong" && x.pitches.some((p) => p.type === "SAN_7")) ?? venue(4);
  const t = await create(id, {
    ...common, name: "Giải Phủi Đất Cảng Mở Rộng 2026", coverUrl: DEMO_COVER_IMAGES[15], province: "hai-phong", format: "KNOCKOUT", pitchType: "SAN_7", level: null,
    maxTeams: 4, venueId: v.id, venueName: v.name, regDeadline: D(-45), startDate: D(-40), matchDays: [weekday(D(-40))], hours: [17, 19],
    prize: "Cúp + 2.000.000đ", organizerId: DEMO_USERS[3].id, organizerName: DEMO_USERS[3].fullName, status: "FINISHED",
    description: "Giải giao hữu 4 đội vùng duyên hải.",
  }, [6, 7, 9, 11]);
  const bracket = knockoutBracket(t);
  const res: Record<string, [number, number]> = { "1:0": [3, 1], "1:1": [2, 2], "2:0": [2, 1] };
  const winners = new Map<string, number>();
  let champion = 0;
  for (const b of bracket) {
    const home = b.round === 1 ? b.home! : winners.get(`1:0`)!, away = b.round === 1 ? b.away! : winners.get(`1:1`)!;
    const [hs, as] = res[`${b.round}:${b.slot}`];
    const pens = hs === as ? [5, 4] : [null, null];
    const w = hs > as || (hs === as && pens[0]! > pens[1]!) ? home : away;
    winners.set(`${b.round}:${b.slot}`, w);
    if (b.round === 2) champion = w;
    await addMatch({
      tournamentId: id, round: b.round, roundName: b.roundName, slot: b.slot, homeTeamId: team(home).id, awayTeamId: team(away).id,
      date: b.round === 1 ? D(-40) : D(-33), startHour: b.slot ? 19 : 17, pitchName: v.name, status: "FINISHED", homeScore: hs, awayScore: as,
      homePens: pens[0], awayPens: pens[1], winnerId: team(w).id, statsApplied: true,
    }, home, away);
  }
  await db.update(tournaments).set({ championId: team(champion).id }).where(eq(tournaments.id, id));
}

console.log("✅ tournament: đã tạo 4 giải mẫu (vòng tròn đang đá, loại trực tiếp, đang đăng ký, đã kết thúc)");
process.exit(0);
