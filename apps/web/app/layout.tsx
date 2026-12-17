import type { Metadata, Viewport } from "next";
import { Toaster } from "sonner";
import { Footer } from "@/components/footer";
import { Navbar } from "@/components/navbar";
import { LangProvider } from "@/lib/i18n/client";
import { getLang, getT } from "@/lib/i18n/server";
import { BRAND } from "@/lib/utils";
// Font tự host (không phụ thuộc Google Fonts), tự tách theo bảng mã nên chỉ tải phần cần dùng
import "@fontsource/be-vietnam-pro/vietnamese-400.css";
import "@fontsource/be-vietnam-pro/vietnamese-500.css";
import "@fontsource/be-vietnam-pro/vietnamese-600.css";
import "@fontsource/be-vietnam-pro/vietnamese-700.css";
import "@fontsource/be-vietnam-pro/vietnamese-800.css";
import "@fontsource/be-vietnam-pro/latin-400.css";
import "@fontsource/be-vietnam-pro/latin-500.css";
import "@fontsource/be-vietnam-pro/latin-600.css";
import "@fontsource/be-vietnam-pro/latin-700.css";
import "@fontsource/be-vietnam-pro/latin-800.css";
import "@fontsource/chakra-petch/vietnamese-600.css";
import "@fontsource/chakra-petch/vietnamese-700.css";
import "@fontsource/chakra-petch/vietnamese-700-italic.css";
import "@fontsource/chakra-petch/latin-600.css";
import "@fontsource/chakra-petch/latin-700.css";
import "@fontsource/chakra-petch/latin-700-italic.css";
import "./globals.css";


export async function generateMetadata(): Promise<Metadata> {
  const tr = await getT();
  return {
    title: { default: `${BRAND.name} — ${tr(BRAND.tagline)}`, template: `%s · ${BRAND.name}` },
    description: tr("PhuiLeague — đặt sân bóng, cáp kèo, tổ chức giải đấu phong trào trên toàn miền Bắc. Xây dựng theo kiến trúc hướng dịch vụ (SOA)."),
  };
}

export const viewport: Viewport = { themeColor: "#0b1426" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = await getLang();
  return (
    <html lang={lang}>
      <body className="flex min-h-dvh flex-col font-sans">
        <LangProvider lang={lang}>
          <Navbar />
          <main className="flex-1">{children}</main>
          <Footer />
          <Toaster position="top-center" richColors closeButton />
        </LangProvider>
      </body>
    </html>
  );
}
