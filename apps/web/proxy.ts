/** Chặn sớm (trước khi render) các trang cần đăng nhập. Phân quyền chi tiết kiểm tra lại trong trang/service. */
import { NextResponse, type NextRequest } from "next/server";

export function proxy(req: NextRequest) {
  if (!req.cookies.get("sb_token")) {
    const url = new URL("/dang-nhap", req.url);
    url.searchParams.set("next", req.nextUrl.pathname + req.nextUrl.search);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ["/tai-khoan/:path*", "/quan-ly/:path*", "/thanh-toan/:path*", "/chu-san/dang-ky"] };
