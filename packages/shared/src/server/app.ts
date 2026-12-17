import { swaggerUI } from "@hono/swagger-ui";
import { OpenAPIHono } from "@hono/zod-openapi";
import { cors } from "hono/cors";
import { HTTPException } from "hono/http-exception";
import { logger } from "hono/logger";
import type { ServiceName } from "../constants";
import { AppError } from "./errors";
import type { AppEnv } from "./middleware";

/**
 * Khung chung cho mọi service: CORS, log, xử lý lỗi thống nhất,
 * /health để giám sát, /doc (OpenAPI JSON) và /swagger (giao diện tài liệu API).
 */
export function createServiceApp(name: ServiceName, description: string) {
  const app = new OpenAPIHono<AppEnv>({
    defaultHook: (result, c) => {
      if (!result.success) {
        const issue = result.error.issues[0];
        return c.json(
          { error: { code: "VALIDATION_ERROR", message: `${issue.path.join(".") || "input"}: ${issue.message}` } },
          400,
        );
      }
    },
  });

  app.use("*", cors());
  if (process.env.NODE_ENV !== "test") app.use("*", logger());

  app.onError((err, c) => {
    if (err instanceof AppError) return c.json({ error: { code: err.code, message: err.message } }, err.status);
    if (err instanceof HTTPException) {
      const status = err.status as 400;
      return c.json({ error: { code: status === 400 ? "BAD_REQUEST" : "HTTP_ERROR", message: err.message || "Yêu cầu không hợp lệ" } }, status);
    }
    console.error(`[${name}-service]`, err);
    return c.json({ error: { code: "INTERNAL_ERROR", message: "Lỗi hệ thống, vui lòng thử lại" } }, 500);
  });
  app.notFound((c) => c.json({ error: { code: "NOT_FOUND", message: "Endpoint không tồn tại" } }, 404));

  const startedAt = Date.now();
  app.get("/health", (c) =>
    c.json({ service: `${name}-service`, status: "UP", uptimeSec: Math.round((Date.now() - startedAt) / 1000), time: new Date().toISOString() }),
  );

  app.openAPIRegistry.registerComponent("securitySchemes", "Bearer", { type: "http", scheme: "bearer", bearerFormat: "JWT" });
  app.openAPIRegistry.registerComponent("securitySchemes", "Internal", { type: "apiKey", in: "header", name: "x-internal-key" });
  app.doc31("/doc", { openapi: "3.1.0", info: { title: `${name}-service`, version: "1.0.0", description } });
  app.get("/swagger", swaggerUI({ url: "/doc" }));
  app.get("/", (c) => c.redirect("/swagger"));

  return app;
}
