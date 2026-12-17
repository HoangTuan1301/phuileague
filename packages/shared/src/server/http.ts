import type { ServiceName } from "../constants";
import { AppError } from "./errors";

const DEFAULT_URLS: Record<ServiceName, string> = {
  auth: "http://localhost:4001",
  venue: "http://localhost:4002",
  booking: "http://localhost:4003",
  payment: "http://localhost:4004",
  notification: "http://localhost:4005",
  media: "http://localhost:4006",
  team: "http://localhost:4007",
  match: "http://localhost:4008",
  tournament: "http://localhost:4009",
};

export function serviceUrl(name: ServiceName) {
  return (process.env[`${name.toUpperCase()}_SERVICE_URL`] || DEFAULT_URLS[name]).replace(/\/$/, "");
}

/**
 * Gọi sang service khác (giao tiếp service-to-service qua REST).
 * Tự gắn x-internal-key, có timeout, và chuyển lỗi về dạng AppError.
 */
export async function callService<T>(
  name: ServiceName,
  path: string,
  init: { method?: string; body?: unknown; timeoutMs?: number } = {},
): Promise<T> {
  const res = await fetch(serviceUrl(name) + path, {
    method: init.method ?? "GET",
    headers: {
      "content-type": "application/json",
      "x-internal-key": process.env.INTERNAL_API_KEY ?? "",
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    signal: AbortSignal.timeout(init.timeoutMs ?? 8000),
  }).catch((e) => {
    throw new AppError(503, "SERVICE_UNAVAILABLE", `Không kết nối được ${name}-service: ${e.message}`);
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = (data as { error?: { code: string; message: string } }).error;
    throw new AppError(res.status as 400, err?.code ?? "UPSTREAM_ERROR", err?.message ?? `${name}-service lỗi ${res.status}`);
  }
  return data as T;
}
