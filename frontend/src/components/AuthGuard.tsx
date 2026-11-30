"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { tokenStore } from "@/lib/api";

export default function AuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const hasToken = !!tokenStore.get();
    if (!hasToken && pathname !== "/login") {
      router.replace("/login");
    } else if (hasToken && pathname === "/login") {
      router.replace("/");
    } else {
      setReady(true);
    }
  }, [pathname, router]);

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ink-950 text-slate-400">
        در حال بررسی نشست…
      </div>
    );
  }
  return <>{children}</>;
}
