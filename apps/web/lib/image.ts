/** Tạo URL ảnh theo kích thước cần hiển thị — ảnh Unsplash được cắt/nén ngay trên CDN của Unsplash. */
export function imgUrl(url: string | undefined | null, width: number, height?: number) {
  if (!url) return "";
  if (url.startsWith("https://images.unsplash.com/")) {
    const p = new URLSearchParams({ w: String(width), q: "72", auto: "format", fit: "crop", ...(height && { h: String(height) }) });
    return `${url.split("?")[0]}?${p}`;
  }
  return url;
}

export function srcSet(url: string | undefined | null, widths: number[], ratio?: number) {
  if (!url?.startsWith("https://images.unsplash.com/")) return undefined;
  return widths.map((w) => `${imgUrl(url, w, ratio ? Math.round(w / ratio) : undefined)} ${w}w`).join(", ");
}

/** Nén & thu nhỏ ảnh ngay trên trình duyệt trước khi tải lên (tối đa 1600px, WebP) — nhẹ cho người dùng 4G. */
export async function compressImage(file: File, maxSize = 1600, quality = 0.82): Promise<File> {
  if (!file.type.startsWith("image/")) throw new Error("Vui lòng chọn file ảnh");
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/webp", quality));
  if (!blob) return file;
  return new File([blob], file.name.replace(/\.\w+$/, "") + ".webp", { type: "image/webp" });
}
