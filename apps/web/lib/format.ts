import { weekdayLabel } from "@sanbong/shared";
import type { Translator } from "./i18n/core";

/** "T6 18/12 · 19:00–20:00" — dùng được ở cả Server và Client Component. */
export const slotText = (date: string, hour: number, duration = 1, tr: Translator = (k) => k) =>
  `${tr(weekdayLabel(date))} ${date.slice(8)}/${date.slice(5, 7)} · ${hour}:00–${hour + duration}:00`;
