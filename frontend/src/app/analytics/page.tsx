"use client";

import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import TopBar from "@/components/TopBar";
import KpiCard from "@/components/KpiCard";
import { api, Risk } from "@/lib/api";
import { faNum, pct, toman } from "@/lib/format";

const PROFILES = ["محافظه‌کار", "متعادل", "تهاجمی"];

export default function AnalyticsPage() {
  const [risk, setRisk] = useState<Risk | null>(null);
  const [corr, setCorr] = useState<{ symbols: string[]; names: string[]; matrix: number[][] } | null>(null);
  const [profile, setProfile] = useState("متعادل");
  const [reb, setReb] = useState<Awaited<ReturnType<typeof api.rebalance>> | null>(null);
  const [stress, setStress] = useState<Awaited<ReturnType<typeof api.stressTest>> | null>(null);
  const [factors, setFactors] = useState<{ factor: string; exposure_pct: number }[]>([]);

  useEffect(() => {
    api.risk().then(setRisk).catch(() => {});
    api.correlation().then(setCorr).catch(() => {});
    api.stressTest().then(setStress).catch(() => {});
    api.factors().then((f) => setFactors(f.factors)).catch(() => {});
  }, []);

  useEffect(() => {
    api.rebalance(profile).then(setReb).catch(() => {});
  }, [profile]);

  if (!risk)
    return (
      <div>
        <TopBar title="تحلیل ریسک" />
        <div className="flex h-96 items-center justify-center text-slate-400">در حال محاسبه ریسک…</div>
      </div>
    );

  const gauge = (v: number, max: number) => Math.min(100, (v / max) * 100);

  return (
    <div>
      <TopBar title="تحلیل ریسک و بهینه‌سازی" />
      <div className="space-y-6 p-8">
        {/* Risk gauges */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          <KpiCard title="بازده سالانه" value={`${faNum(risk.annual_return)}٪`} sub={`CAGR: ${faNum(risk.cagr_pct)}٪`} icon="▲" />
          <KpiCard title="نوسان‌پذیری سالانه" value={`${faNum(risk.annual_volatility)}٪`} sub={`سطح ریسک: ${risk.risk_level}`} icon="◉" accent="text-accent-gold" />
          <KpiCard title="نسبت شارپ" value={faNum(risk.sharpe_ratio, 2)} sub={`سورتینو: ${faNum(risk.sortino_ratio, 2)}`} icon="✦" accent="text-accent-indigo" />
          <KpiCard title="بتا نسبت به بازار" value={faNum(risk.beta, 2)} sub={`همبستگی: ${faNum(risk.correlation_with_market, 2)}`} icon="◈" accent="text-accent-pink" />
        </div>

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {/* Drawdown & VaR */}
          <div className="glass rounded-2xl p-5">
            <h3 className="mb-4 font-bold text-white">شاخص‌های ریسک نزولی</h3>
            <div className="space-y-4 text-sm">
              <div>
                <div className="flex justify-between text-slate-300">
                  <span>حداکثر افت تاریخی</span>
                  <b className="text-accent-red">{faNum(risk.max_drawdown_pct)}٪</b>
                </div>
                <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-ink-700">
                  <div className="h-full rounded-full bg-accent-red" style={{ width: `${gauge(Math.abs(risk.max_drawdown_pct), 40)}%` }} />
                </div>
                <div className="mt-1 text-[11px] text-slate-500">
                  از {new Date(risk.max_drawdown_period.from).toLocaleDateString("fa-IR")} تا {new Date(risk.max_drawdown_period.to).toLocaleDateString("fa-IR")}
                </div>
              </div>
              <div>
                <div className="flex justify-between text-slate-300">
                  <span>ارزش در معرض ریسک روزانه (VaR 95٪)</span>
                  <b className="text-accent-gold">{faNum(risk.var_95_daily_pct)}٪</b>
                </div>
                <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-ink-700">
                  <div className="h-full rounded-full bg-accent-gold" style={{ width: `${gauge(Math.abs(risk.var_95_daily_pct), 5)}%` }} />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-slate-300">
                  <span>ریسک دمی (CVaR 95٪)</span>
                  <b className="text-accent-gold">{faNum(risk.cvar_95_daily_pct)}٪</b>
                </div>
                <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-ink-700">
                  <div className="h-full rounded-full bg-accent-gold" style={{ width: `${gauge(Math.abs(risk.cvar_95_daily_pct), 8)}%` }} />
                </div>
              </div>
              <p className="rounded-xl bg-ink-800 p-3 text-xs leading-6 text-slate-400">
                نرخ بدون ریسک مبنا {faNum(risk.risk_free_rate_pct)}٪ در نظر گرفته شده است. VaR یعنی در بدترین حالت روزانه، با اطمینان ۹۵٪ زیان شما از این مقدار بیشتر نخواهد شد.
              </p>
            </div>
          </div>

          {/* Factor exposure */}
          <div className="glass rounded-2xl p-5">
            <h3 className="mb-4 font-bold text-white">مواجهه با عوامل ریسک (Factor Exposure)</h3>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={factors} layout="vertical">
                <CartesianGrid stroke="#1a2440" strokeDasharray="3 3" />
                <XAxis type="number" tick={{ fill: "#64748b", fontSize: 10 }} unit="٪" />
                <YAxis type="category" dataKey="factor" tick={{ fill: "#cbd5e1", fontSize: 11 }} width={110} />
                <Tooltip
                  contentStyle={{ background: "#111a2e", border: "1px solid #26335a", borderRadius: 12, direction: "rtl" }}
                  formatter={(v: number) => [`${faNum(v)}٪`, "مواجهه"]}
                />
                <Bar dataKey="exposure_pct" radius={[0, 6, 6, 0]}>
                  {factors.map((_, i) => (
                    <Cell key={i} fill={["#10b981", "#6366f1", "#f59e0b", "#ec4899"][i % 4]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Rebalance */}
        <div className="glass rounded-2xl p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-bold text-white">پیشنهاد ری‌بالانس خودکار</h3>
            <div className="flex gap-2">
              {PROFILES.map((pr) => (
                <button
                  key={pr}
                  onClick={() => setProfile(pr)}
                  className={`rounded-full px-4 py-1.5 text-xs font-bold ring-1 transition ${
                    profile === pr
                      ? "bg-accent-green/20 text-accent-green ring-accent-green/50"
                      : "text-slate-400 ring-ink-600 hover:text-slate-200"
                  }`}
                >
                  {pr}
                </button>
              ))}
            </div>
          </div>
          {reb && (
            <>
              <div className="mb-4 flex items-center gap-3 text-sm">
                <span className={`rounded-full px-3 py-1 font-bold ring-1 ${reb.needs_rebalance ? "bg-accent-gold/15 text-accent-gold ring-accent-gold/40" : "bg-accent-green/15 text-accent-green ring-accent-green/40"}`}>
                  انحراف از هدف: {faNum(reb.drift_pct)}٪
                </span>
                <span className="text-slate-400">{reb.needs_rebalance ? "ری‌بالانس توصیه می‌شود" : "تخصیص در محدوده سالم است"}</span>
              </div>
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                {Object.entries(reb.target).map(([cat, tgt]) => {
                  const cur = reb.current[cat] ?? 0;
                  return (
                    <div key={cat} className="rounded-xl bg-ink-800 p-4">
                      <div className="flex justify-between text-sm">
                        <span className="font-bold text-slate-100">{cat}</span>
                        <span className="text-slate-400">{faNum(cur)}٪ → <b className="text-white">{faNum(tgt)}٪</b></span>
                      </div>
                      <div className="relative mt-3 h-2.5 rounded-full bg-ink-700">
                        <div className="absolute inset-y-0 right-0 rounded-full bg-accent-indigo/60" style={{ width: `${cur}%` }} />
                        <div className="absolute inset-y-0 right-0 rounded-full bg-accent-green" style={{ width: `${tgt}%` }} />
                      </div>
                      <div className="mt-1.5 text-[11px] text-slate-500">فعلی (بنفش) · هدف (سبز)</div>
                    </div>
                  );
                })}
              </div>
              {reb.trades.length > 0 && (
                <div className="mt-4 space-y-2">
                  {reb.trades.map((t) => (
                    <div key={t.category} className="flex items-center justify-between rounded-xl bg-ink-800 px-4 py-2.5 text-sm">
                      <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ${t.action === "خرید" ? "bg-accent-green/15 text-accent-green ring-accent-green/40" : "bg-accent-red/15 text-accent-red ring-accent-red/40"}`}>
                        {t.action}
                      </span>
                      <span className="font-bold text-slate-100">{t.category}</span>
                      <span className="text-slate-300">{toman(t.amount_toman)} تومان</span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        {/* Stress test */}
        <div className="glass rounded-2xl p-5">
          <h3 className="mb-1 font-bold text-white">استرس‌تست سناریوها</h3>
          <p className="mb-4 text-xs text-slate-500">برآورد اثر شوک‌های کلان بر ارزش فعلی پورتفو (با لحاظ تنوع‌بخشی)</p>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {stress?.scenarios.map((s) => (
              <div key={s.name} className="rounded-xl bg-ink-800 p-4">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-100">{s.name}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ring-1 ${
                    s.severity === "بالا" ? "bg-accent-red/15 text-accent-red ring-accent-red/40"
                    : s.severity === "متوسط" ? "bg-accent-gold/15 text-accent-gold ring-accent-gold/40"
                    : "bg-accent-green/15 text-accent-green ring-accent-green/40"
                  }`}>
                    شدت {s.severity}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-6 text-slate-400">{s.desc}</p>
                <div className="mt-3 flex items-end justify-between">
                  <div>
                    <div className="text-[11px] text-slate-500">اثر تخمینی</div>
                    <div className={`text-lg font-extrabold ${s.estimated_impact_pct >= 0 ? "text-accent-green" : "text-accent-red"}`}>
                      {pct(s.estimated_impact_pct)}
                    </div>
                  </div>
                  <div className="text-left">
                    <div className="text-[11px] text-slate-500">تغییر ارزش</div>
                    <div className="font-bold text-slate-200">{toman(s.estimated_value_change)} تومان</div>
                  </div>
                </div>
                <div className="mt-2 text-[11px] text-slate-500">احتمال وقوع: {s.prob}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Correlation heatmap */}
        {corr && (
          <div className="glass overflow-x-auto rounded-2xl p-5">
            <h3 className="mb-4 font-bold text-white">ماتریس همبستگی صندوق‌ها</h3>
            <table className="w-full text-center text-[11px]">
              <thead>
                <tr>
                  <th className="p-1.5" />
                  {corr.symbols.map((s) => (
                    <th key={s} className="p-1.5 font-bold text-slate-400">{s}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {corr.matrix.map((row, i) => (
                  <tr key={i}>
                    <td className="p-1.5 text-right font-bold text-slate-400">{corr.symbols[i]}</td>
                    {row.map((v, j) => (
                      <td
                        key={j}
                        className="p-1.5"
                        title={`${corr.names[i]} ↔ ${corr.names[j]}: ${v}`}
                      >
                        <span
                          className="inline-block w-full rounded-md py-1 font-bold"
                          style={{
                            backgroundColor: v >= 0 ? `rgba(16,185,129,${Math.abs(v) * 0.55})` : `rgba(244,63,94,${Math.abs(v) * 0.55})`,
                            color: "#e2e8f0",
                          }}
                        >
                          {faNum(v, 2)}
                        </span>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
