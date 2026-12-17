/**
 * Thuật toán xếp lịch — hàm thuần, không phụ thuộc CSDL (dùng chung cho API và seed).
 */
import { addDays, knockoutRoundName } from "@sanbong/shared";

export const weekday = (d: string) => new Date(d + "T00:00:00Z").getUTCDay();

/** Các ngày thi đấu liên tiếp kể từ startDate, rơi vào các thứ trong tuần đã chọn (0 = CN). */
export function* matchDates(startDate: string, matchDays: number[]) {
  let d = startDate;
  for (let i = 0; i < 3650; i++, d = addDays(d, 1)) if (matchDays.includes(weekday(d))) yield d;
}

/** Vòng tròn (phương pháp xoay vòng / circle method). Trả về danh sách vòng, mỗi vòng là các cặp [chủ, khách]. */
export function roundRobin<T>(teams: T[], legs = 1): [T, T][][] {
  const list: (T | null)[] = [...teams];
  if (list.length % 2) list.push(null); // số lẻ: thêm "đội ảo" = vòng đó được nghỉ
  const n = list.length;
  const rounds: [T, T][][] = [];
  const homeCount = new Map<T, number>();
  for (let r = 0; r < n - 1; r++) {
    const pairs: [T, T][] = [];
    for (let i = 0; i < n / 2; i++) {
      const a = list[i], b = list[n - 1 - i];
      if (a === null || b === null) continue;
      // Cân bằng sân nhà/khách: đội nào ít trận sân nhà hơn thì làm chủ nhà
      const swap = (homeCount.get(b) ?? 0) < (homeCount.get(a) ?? 0) || ((homeCount.get(b) ?? 0) === (homeCount.get(a) ?? 0) && r % 2 === 1);
      const [h, w] = swap ? [b, a] : [a, b];
      homeCount.set(h, (homeCount.get(h) ?? 0) + 1);
      pairs.push([h, w]);
    }
    rounds.push(pairs);
    list.splice(1, 0, list.pop()!); // giữ đội đầu, xoay các đội còn lại
  }
  if (legs === 2) return [...rounds, ...rounds.map((ps) => ps.map(([a, b]) => [b, a] as [T, T]))];
  return rounds;
}

/** Thứ tự hạt giống chuẩn trên nhánh đấu: 1 gặp N, 2 gặp N-1… và hạt giống 1, 2 chỉ gặp nhau ở chung kết. */
export function seedOrder(size: number): number[] {
  let order = [1, 2];
  while (order.length < size) {
    const m = order.length * 2 + 1;
    order = order.flatMap((x) => [x, m - x]);
  }
  return order;
}

export interface BracketMatch<T> { round: number; roundName: string; slot: number; home: T | null; away: T | null }

/** Nhánh loại trực tiếp. `seeded` đã xếp theo hạt giống (mạnh nhất trước). Thiếu đội => hạt giống cao được miễn đấu vòng 1. */
export function knockoutBracket<T>(seeded: T[]): BracketMatch<T>[] {
  let size = 2;
  while (size < seeded.length) size *= 2;
  const order = seedOrder(size);
  const out: BracketMatch<T>[] = [];
  for (let r = 1, inRound = size / 2; inRound >= 1; r++, inRound /= 2) {
    const name = knockoutRoundName(inRound * 2);
    for (let s = 0; s < inRound; s++) {
      if (r === 1) {
        const h = seeded[order[s * 2] - 1] ?? null, a = seeded[order[s * 2 + 1] - 1] ?? null;
        out.push({ round: r, roundName: name, slot: s, home: h, away: a });
      } else out.push({ round: r, roundName: name, slot: s, home: null, away: null });
    }
  }
  return out;
}

/**
 * Gán ngày/giờ/sân: mỗi vòng bắt đầu ở một ngày thi đấu mới; trong ngày xếp lần lượt theo khung giờ × số sân.
 * Hết chỗ trong ngày thì sang ngày thi đấu kế tiếp.
 */
export function assignSlots<M>(rounds: M[][], startDate: string, matchDays: number[], hours: number[], pitchCount: number) {
  const dates = matchDates(startDate, matchDays);
  const perDay = hours.length * Math.max(1, pitchCount);
  const out: { match: M; date: string; hour: number; pitchIndex: number }[] = [];
  for (const round of rounds) {
    let date = dates.next().value as string;
    round.forEach((m, k) => {
      const i = k % perDay;
      if (k > 0 && i === 0) date = dates.next().value as string;
      out.push({ match: m, date, hour: hours[Math.floor(i / Math.max(1, pitchCount))], pitchIndex: i % Math.max(1, pitchCount) });
    });
  }
  return out;
}
