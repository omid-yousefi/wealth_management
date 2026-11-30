"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, tokenStore } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("demo@wealth.ir");
  const [password, setPassword] = useState("demo1234");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res =
        mode === "login"
          ? await api.login(email, password)
          : await api.register(email, password, name);
      tokenStore.set(res.access_token, res.user);
      router.push("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ورود");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-ink-950 p-4">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-accent-green to-accent-indigo text-3xl font-black text-white glow-green">
            ث
          </div>
          <h1 className="text-3xl font-black text-white">ثروت‌نگار</h1>
          <p className="mt-2 text-sm text-slate-400">پلتفرم مدیریت ثروت و دستیار هوش مصنوعی پورتفولیو</p>
        </div>

        <form onSubmit={submit} className="glass space-y-4 rounded-3xl p-6">
          <div className="flex rounded-2xl bg-ink-800 p-1">
            {(["login", "register"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`flex-1 rounded-xl py-2 text-sm font-bold transition ${
                  mode === m ? "bg-accent-green/20 text-accent-green" : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {m === "login" ? "ورود" : "ثبت‌نام"}
              </button>
            ))}
          </div>

          {mode === "register" && (
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="نام و نام خانوادگی"
              className="w-full rounded-xl bg-ink-800 px-4 py-3 text-sm text-slate-100 ring-1 ring-ink-600 outline-none placeholder:text-slate-500 focus:ring-accent-green/50"
            />
          )}
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="ایمیل"
            className="w-full rounded-xl bg-ink-800 px-4 py-3 text-sm text-slate-100 ring-1 ring-ink-600 outline-none placeholder:text-slate-500 focus:ring-accent-green/50"
          />
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="رمز عبور"
            className="w-full rounded-xl bg-ink-800 px-4 py-3 text-sm text-slate-100 ring-1 ring-ink-600 outline-none placeholder:text-slate-500 focus:ring-accent-green/50"
          />

          {error && (
            <div className="rounded-xl bg-accent-red/10 px-4 py-2.5 text-sm text-accent-red ring-1 ring-accent-red/30">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-gradient-to-l from-accent-green to-accent-indigo py-3 text-sm font-bold text-white transition hover:opacity-90 disabled:opacity-50"
          >
            {loading ? "در حال بررسی…" : mode === "login" ? "ورود به ثروت‌نگار" : "ساخت حساب"}
          </button>

          {mode === "login" && (
            <p className="text-center text-xs text-slate-500">
              حساب دمو: <span dir="ltr" className="font-bold text-slate-300">demo@wealth.ir / demo1234</span>
            </p>
          )}
        </form>
      </div>
    </div>
  );
}
