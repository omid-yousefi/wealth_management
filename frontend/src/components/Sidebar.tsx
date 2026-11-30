"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { tokenStore } from "@/lib/api";

const NAV = [
  { href: "/", label: "داشبورد", icon: "◈" },
  { href: "/portfolio", label: "پورتفولیو", icon: "▦" },
  { href: "/etfs", label: "صندوق‌های بورسی", icon: "⬢" },
  { href: "/analytics", label: "تحلیل ریسک", icon: "◉" },
  { href: "/goals", label: "اهداف مالی", icon: "◎" },
  { href: "/assistant", label: "دستیار هوشمند", icon: "✦" },
];

export default function Sidebar() {
  const path = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<{ email: string; name: string } | null>(null);
  useEffect(() => setUser(tokenStore.user()), []);
  const logout = () => {
    tokenStore.clear();
    router.replace("/login");
  };
  return (
    <aside className="fixed inset-y-0 right-0 z-40 flex w-60 flex-col border-l border-ink-700/60 bg-ink-900/90 backdrop-blur">
      <div className="flex items-center gap-3 px-5 py-6">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-accent-green to-accent-indigo text-2xl font-black text-white glow-green">
          ث
        </div>
        <div>
          <div className="text-lg font-extrabold leading-5 text-white">ثروت‌نگار</div>
          <div className="text-[11px] text-slate-400">Wealth Management</div>
        </div>
      </div>

      <nav className="mt-2 flex-1 space-y-1 px-3">
        {NAV.map((n) => {
          const active = path === n.href;
          return (
            <Link
              key={n.href}
              href={n.href}
              className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-all ${
                active
                  ? "bg-gradient-to-l from-accent-green/20 to-accent-indigo/10 text-white ring-1 ring-accent-green/40"
                  : "text-slate-400 hover:bg-ink-800 hover:text-slate-200"
              }`}
            >
              <span className={`text-base ${active ? "text-accent-green" : "text-slate-500"}`}>{n.icon}</span>
              {n.label}
              {active && <span className="mr-auto h-2 w-2 rounded-full bg-accent-green" />}
            </Link>
          );
        })}
      </nav>

      <div className="m-3 rounded-2xl bg-ink-800 p-4 text-xs leading-6 text-slate-400">
        <div className="mb-1 font-bold text-slate-200">دستیار ثروت شما</div>
        تحلیل ریسک به سبک Aladdin، سرمایه‌گذاری خودکار به سبک Betterment و تحلیل چندعاملی به سبک Trading Agents.
      </div>
      <div className="border-t border-ink-700 px-4 py-4">
        <div className="mb-3 truncate text-xs text-slate-400" dir="ltr">{user?.name || user?.email || "حساب کاربری"}</div>
        <button onClick={logout} className="w-full rounded-xl px-3 py-2 text-right text-xs text-slate-400 transition hover:bg-accent-red/10 hover:text-accent-red">
          خروج از حساب
        </button>
      </div>
    </aside>
  );
}
