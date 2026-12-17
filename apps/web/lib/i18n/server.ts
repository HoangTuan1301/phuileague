import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { isLang, type Lang, LANG_COOKIE, makeT } from "./core";

/** Ngôn ngữ của request hiện tại (đọc cookie `lang`, mặc định tiếng Việt). */
export const getLang = cache(async (): Promise<Lang> => {
  const v = (await cookies()).get(LANG_COOKIE)?.value;
  return isLang(v) ? v : "vi";
});

/** Hàm dịch cho Server Component: `const tr = await getT();` */
export const getT = cache(async () => makeT(await getLang()));
