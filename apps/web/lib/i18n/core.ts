/**
 * Song ngữ Việt / Anh.
 * Khóa dịch chính là câu tiếng Việt gốc → tiếng Việt không cần từ điển, tiếng Anh tra trong `en.ts`.
 * Tham số dạng {0}, {1}… được thay bằng các đối số sau khóa.
 */
import { EN } from "./en";

export const LANGS = ["vi", "en"] as const;
export type Lang = (typeof LANGS)[number];
export const LANG_COOKIE = "lang";
export const isLang = (v: unknown): v is Lang => v === "vi" || v === "en";

export type Translator = (key: string, ...args: (string | number | null | undefined)[]) => string;

export function makeT(lang: Lang): Translator {
  return (rawKey, ...args) => {
    // Không bao giờ làm sập trang vì thiếu chuỗi (VD dữ liệu cũ có giá trị không còn trong danh sách)
    const key = rawKey == null ? "" : String(rawKey);
    // Khóa có thể kèm ngữ cảnh sau dấu "|" (VD "Sân|stat") để có bản dịch khác; tiếng Việt chỉ hiện phần trước "|"
    const vi = key.split("|")[0];
    let s = lang === "en" ? EN[key] ?? EN[key.trim()] ?? vi : vi;
    args.forEach((a, i) => { s = s.split(`{${i}}`).join(String(a ?? "")); });
    return s;
  };
}

/** Tên vòng lưu trong CSDL ("Vòng 3", "Tứ kết"…) → dịch khi hiển thị. */
export const roundLabel = (name: string, tr: Translator) => {
  const m = name.match(/^Vòng (\d+)$/);
  return m ? tr("Vòng {0}", m[1]) : tr(name);
};

/** Tên sân con mặc định "Sân 3" → "Pitch 3"; tên do chủ sân tự đặt giữ nguyên. */
export const pitchLabel = (name: string, tr: Translator) => {
  const m = name.match(/^Sân (\d+)$/);
  return m ? tr("Sân {0}", m[1]) : name;
};
