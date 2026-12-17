"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useMemo, useTransition } from "react";
import { type Lang, LANG_COOKIE, makeT } from "./core";

const LangContext = createContext<Lang>("vi");

export function LangProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return <LangContext.Provider value={lang}>{children}</LangContext.Provider>;
}

export const useLang = () => useContext(LangContext);

/** Hàm dịch cho Client Component: `const tr = useT();` */
export function useT() {
  const lang = useContext(LangContext);
  return useMemo(() => makeT(lang), [lang]);
}

/** Đổi ngôn ngữ: lưu cookie 1 năm rồi render lại trang (server đọc cookie mới). */
export function useSetLang() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const set = (lang: Lang) => {
    document.cookie = `${LANG_COOKIE}=${lang}; path=/; max-age=31536000; samesite=lax`;
    document.documentElement.lang = lang;
    start(() => router.refresh());
  };
  return { set, pending };
}
