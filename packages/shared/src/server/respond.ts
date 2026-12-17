import { z } from "@hono/zod-openapi";
import { ErrorResponse } from "../schemas";

/** Viết gọn phần responses trong createRoute. */
export function json<T extends z.ZodType>(schema: T, description = "Thành công") {
  return { content: { "application/json": { schema } }, description };
}
export const errors = {
  400: json(ErrorResponse, "Dữ liệu không hợp lệ"),
  401: json(ErrorResponse, "Chưa đăng nhập"),
  403: json(ErrorResponse, "Không có quyền"),
  404: json(ErrorResponse, "Không tìm thấy"),
  409: json(ErrorResponse, "Xung đột dữ liệu"),
};
export const bearer = [{ Bearer: [] }];
export const internal = [{ Internal: [] }];
