"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { faNum } from "@/lib/format";

export default function TopBar({ title }: { title: string }) {
  const [today, setToday] = useState("");
  const [mode, setMode] = useState("rule-engine");

  useEffect(() => {
    setToday(new Date().toLocaleDateString("fa-IR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }));
    api.aiStatus().then((s) => setMode(s.mode)).catch(() => {});
  }, []);

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between border-b border-ink-700/60 bg-ink-950/80 px-8 py-4 backdrop-blur">
      <div>
        <h1 className="text-xl font-extrabold text-white">{title}</h1>
        <p className="text-xs text-slate-400">{today}</p>
      </div>
      <div className="flex items-center gap-3">
        <span
          className={`rounded-full px-3 py-1 text-[11px] font-bold ring-1 ${
            mode === "llm"
              ? "bg-accent-green/15 text-accent-green ring-accent-green/40"
              : "bg-accent-gold/10 text-accent-gold ring-accent-gold/30"
          }`}
        >
          {mode === "llm" ? "✦ حالت LLM فعال" : "✦ موتور هوشمند داخلی"}
        </span>
        <div className="flex items-center gap-2 rounded-full bg-ink-800 py-1.5 pl-4 pr-1.5 ring-1 ring-ink-600">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-accent-gold to-accent-pink text-sm font-black text-white">
            س
          </div>
          <div className="text-xs leading-4">
            <div className="font-bold text-slate-200">سرمایه‌گذار</div>
            <div className="text-slate-500">پروفایل {faNum(2)} — متعادل</div>
          </div>
        </div>
      </div>
    </header>
  );
}
