"use client";

import { useEffect, useRef, useState } from "react";
import TopBar from "@/components/TopBar";
import { api } from "@/lib/api";

interface Msg {
  role: "user" | "assistant";
  content: string;
}

const SUGGESTIONS = [
  "ریسک پورتفوی من چقدره؟",
  "چطور ری‌بالانس کنم؟",
  "به اهداف مالی‌ام می‌رسم؟",
  "پیشنهاد سرمایه‌گذاری بده",
  "اگه بازار بریزه چی می‌شه؟",
  "عملکرد پورتفوی من چطوره؟",
];

export default function AssistantPage() {
  const [messages, setMessages] = useState<Msg[]>([
    {
      role: "assistant",
      content:
        "سلام! 👋 من دستیار هوشمند ثروت شما هستم. می‌توانم پورتفوی‌تان را تحلیل کنم، پیشنهاد ری‌بالانس بدهم، وضعیت اهداف مالی را بررسی کنم و درباره صندوق‌های بورسی راهنمایی‌تان کنم. چه کمکی از دستم برمی‌آید؟",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState("rule-engine");
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api.aiStatus().then((s) => setMode(s.mode)).catch(() => {});
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const send = async (text: string) => {
    const content = text.trim();
    if (!content || loading) return;
    const next = [...messages, { role: "user" as const, content }];
    setMessages(next);
    setInput("");
    setLoading(true);
    try {
      const res = await api.chat(next.map((m) => ({ role: m.role, content: m.content })));
      setMessages([...next, { role: "assistant", content: res.answer }]);
    } catch {
      setMessages([...next, { role: "assistant", content: "⚠️ ارتباط با سرور برقرار نشد. لطفاً مطمئن شوید بک‌اند در حال اجراست." }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex h-screen flex-col">
      <TopBar title="دستیار هوشمند ثروت" />
      <div className="flex flex-1 flex-col overflow-hidden p-8 pt-4">
        <div className="mb-3 flex flex-wrap gap-2">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              onClick={() => send(s)}
              className="rounded-full bg-ink-800 px-3.5 py-1.5 text-xs font-medium text-slate-300 ring-1 ring-ink-600 transition hover:bg-ink-700 hover:text-white"
            >
              {s}
            </button>
          ))}
        </div>

        <div className="glass flex-1 space-y-4 overflow-y-auto rounded-3xl p-6">
          {messages.map((m, i) => (
            <div key={i} className={`flex ${m.role === "user" ? "justify-start" : "justify-end"}`}>
              <div
                className={`max-w-[75%] whitespace-pre-line rounded-2xl px-5 py-3.5 text-sm leading-8 ${
                  m.role === "user"
                    ? "rounded-br-md bg-gradient-to-l from-accent-green to-accent-indigo text-white"
                    : "rounded-bl-md bg-ink-800 text-slate-200 ring-1 ring-ink-600"
                }`}
              >
                {m.content}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex justify-end">
              <div className="flex items-center gap-1.5 rounded-2xl rounded-bl-md bg-ink-800 px-5 py-4 ring-1 ring-ink-600">
                <span className="typing-dot h-2 w-2 rounded-full bg-accent-green" />
                <span className="typing-dot h-2 w-2 rounded-full bg-accent-green" />
                <span className="typing-dot h-2 w-2 rounded-full bg-accent-green" />
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
          className="mt-4 flex gap-3"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="پیام خود را بنویسید… (مثلاً: ریسک پورتفوی من چقدره؟)"
            className="flex-1 rounded-2xl bg-ink-800 px-5 py-3.5 text-sm text-slate-100 ring-1 ring-ink-600 outline-none placeholder:text-slate-500 focus:ring-accent-green/50"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="rounded-2xl bg-gradient-to-l from-accent-green to-accent-indigo px-7 py-3.5 text-sm font-bold text-white transition hover:opacity-90 disabled:opacity-40"
          >
            ارسال ✦
          </button>
        </form>
        <p className="mt-3 text-center text-[11px] text-slate-500">
          حالت فعلی: {mode === "llm" ? "مدل زبانی (LLM)" : "موتور هوشمند داخلی"} · این پاسخ‌ها توصیه سرمایه‌گذاری قطعی نیستند.
        </p>
      </div>
    </div>
  );
}
