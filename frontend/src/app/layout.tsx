import type { Metadata } from "next";
import Sidebar from "@/components/Sidebar";
import "./globals.css";

export const metadata: Metadata = {
  title: "ثروت‌نگار | مدیریت ثروت و دستیار هوش مصنوعی",
  description: "پلتفرم مدیریت ثروت با تحلیل ریسک، سرمایه‌گذاری خودکار و دستیار هوش مصنوعی چندعاملی برای صندوق‌های بورسی",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl">
      <body className="font-modam">
        <Sidebar />
        <main className="mr-60 min-h-screen bg-ink-950">{children}</main>
      </body>
    </html>
  );
}
