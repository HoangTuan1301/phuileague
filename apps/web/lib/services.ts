/**
 * Gọi các service từ phía server của Next.js (Server Components, Route Handlers).
 * Trình duyệt KHÔNG gọi thẳng service mà đi qua API Gateway: /api/gw/<service>/...
 */
import "server-only";
import type { ServiceName } from "@sanbong/shared";

const DEFAULTS: Record<ServiceName, string> = {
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
  return (process.env[`${name.toUpperCase()}_SERVICE_URL`] || DEFAULTS[name]).replace(/\/$/, "");
}

export class ServiceError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

export async function fetchService<T>(
  name: ServiceName,
  path: string,
  opts: { token?: string; revalidate?: number | false; tags?: string[]; method?: string; body?: unknown } = {},
): Promise<T> {
  const res = await fetch(serviceUrl(name) + path, {
    method: opts.method ?? "GET",
    headers: {
      "content-type": "application/json",
      ...(opts.token ? { authorization: `Bearer ${opts.token}` } : {}),
    },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    ...(opts.revalidate === undefined || opts.token ? { cache: "no-store" } : { next: { revalidate: opts.revalidate, tags: ["venues", ...(opts.tags ?? [])] } }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ServiceError(res.status, data?.error?.code ?? "ERROR", data?.error?.message ?? `Lỗi ${res.status}`);
  return data as T;
}
