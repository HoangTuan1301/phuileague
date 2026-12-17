/** Gọi API từ trình duyệt — luôn đi qua API Gateway của web (/api/gw). */
export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

export async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(`/api/gw${path}`, {
    method: init.method ?? "GET",
    headers: { "content-type": "application/json" },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data?.error?.code ?? "ERROR", data?.error?.message ?? "Có lỗi xảy ra");
  return data as T;
}

/** Tải 1 ảnh lên Media Service (qua API Gateway). Ảnh được nén trên trình duyệt trước khi gửi. */
export async function uploadImage(file: File, folder: "venues" | "avatars" | "teams" | "tournaments" = "venues"): Promise<string> {
  const { compressImage } = await import("./image");
  const small = await compressImage(file, folder === "avatars" || folder === "teams" ? 512 : 1600);
  const form = new FormData();
  form.append("file", small);
  form.append("folder", folder);
  const res = await fetch("/api/gw/media/upload", { method: "POST", body: form });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data?.error?.code ?? "UPLOAD_FAILED", data?.error?.message ?? "Tải ảnh thất bại");
  return data.url as string;
}
