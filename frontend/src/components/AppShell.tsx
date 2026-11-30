"use client";

import { usePathname } from "next/navigation";
import AuthGuard from "@/components/AuthGuard";
import Sidebar from "@/components/Sidebar";

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isLogin = pathname === "/login";
  return (
    <AuthGuard>
      {!isLogin && <Sidebar />}
      <main className={`${isLogin ? "" : "mr-60"} min-h-screen bg-ink-950`}>{children}</main>
    </AuthGuard>
  );
}
