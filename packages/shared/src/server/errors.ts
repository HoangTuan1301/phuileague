import type { ContentfulStatusCode } from "hono/utils/http-status";

export class AppError extends Error {
  constructor(public status: ContentfulStatusCode, public code: string, message: string) {
    super(message);
  }
}

export const notFound = (msg = "Không tìm thấy dữ liệu") => new AppError(404, "NOT_FOUND", msg);
export const badRequest = (msg: string, code = "BAD_REQUEST") => new AppError(400, code, msg);
export const conflict = (msg: string, code = "CONFLICT") => new AppError(409, code, msg);
export const unauthorized = (msg = "Bạn cần đăng nhập") => new AppError(401, "UNAUTHORIZED", msg);
export const forbidden = (msg = "Bạn không có quyền thực hiện thao tác này") => new AppError(403, "FORBIDDEN", msg);
