"use client";

import { useEffect, useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import TopBar from "@/components/TopBar";
import KpiCard from "@/components/KpiCard";
import { api, Portfolio } from "@/lib/api";
import { faNum, pct, toman, tomanShort } from "@/lib/format";

export default function PortfolioPage() {
  const [p, setP] = useState<Portfolio | null>(null);
  const [hist, setHist] = useState<{ dates: string[]; values: number[] }>({ dates: [], values: [] });
  const [range, setRange] = useState(365);

  useEffect(() => {
    api.portfolio().then(setP).catch(() => {});
  }, []);

  useEffect(() => {
    api.portfolioHistory(range).then(setHist).catch(() => {});
  }, [range]);

  if (!p)
    return (
      <div>
        <TopBar title="پورتفولیو" />
        <div className="flex h-96 items-center justify-center text-slate-400">در حال بارگذاری…</div>
      </div>
    );

  const chartData = hist.dates.map((d, i) => ({ date: d, value: hist.values[i] }));

  return (
    <div>
      <TopBar title="پورتفولیو من" />
      <div className="space-y-6 p-8">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <KpiCard title="ارزش کل" value={`${toman(p.total_value)} تومان`} trend={p.total_pnl_pct} icon="◈" />
          <KpiCard
            title="سود / زیان تحقق‌نیافته"
            value={`${toman(p.total_pnl)} تومان`}
            trend={p.total_pnl_pct}
            icon="▲"
            accent={p.total_pnl >= 0 ? "text-accent-green" : "text-accent-red"}
          />
          <KpiCard
            title="نقد آزاد"
            value={`${toman(p.cash)} تومان`}
            sub={`${faNum(p.cash_pct)}٪ از پورتفو`}
            icon="◐"
            accent="text-accent-gold"
          />
        </div>

        <div className="glass rounded-2xl p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-bold text-white">ارزش پورتفو در طول زمان</h3>
            <div className="flex gap-2">
              {[90, 365, 730].map((d) => (
                <button
                  key={d}
                  onClick={() => setRange(d)}
                  className={`rounded-full px-3 py-1 text-xs font-bold ring-1 transition ${
                    range === d
                      ? "bg-accent-green/20 text-accent-green ring-accent-green/50"
                      : "text-slate-400 ring-ink-600 hover:text-slate-200"
                  }`}
                >
                  {d === 90 ? "۳ ماه" : d === 365 ? "۱ سال" : "۲ سال"}
                </button>
              ))}
            </div>
          </div>
          <ResponsiveContainer width="100%" height={280}>
            <AreaChart data={chartData}>
              <defs>
                <linearGradient id="g2" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#6366f1" stopOpacity={0.45} />
                  <stop offset="100%" stopColor="#6366f1" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#1a2440" strokeDasharray="3 3" />
              <XAxis dataKey="date" tick={{ fill: "#64748b", fontSize: 10 }} minTickGap={70} />
              <YAxis tick={{ fill: "#64748b", fontSize: 10 }} tickFormatter={(v: number) => tomanShort(v)} width={70} />
              <Tooltip
                contentStyle={{ background: "#111a2e", border: "1px solid #26335a", borderRadius: 12, direction: "rtl" }}
                formatter={(v: number) => [`${toman(v)} تومان`, "ارزش"]}
                labelFormatter={(l: string) => new Date(l).toLocaleDateString("fa-IR")}
              />
              <Area type="monotone" dataKey="value" stroke="#6366f1" strokeWidth={2.5} fill="url(#g2)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="glass overflow-hidden rounded-2xl">
          <h3 className="p-5 pb-3 font-bold text-white">دارایی‌ها ({faNum(p.holdings.length)})</h3>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-y border-ink-700 text-xs text-slate-500">
                <th className="p-3 text-right font-medium">صندوق</th>
                <th className="p-3 text-right font-medium">دسته</th>
                <th className="p-3 text-right font-medium">واحد</th>
                <th className="p-3 text-right font-medium">میانگین خرید</th>
                <th className="p-3 text-right font-medium">قیمت فعلی</th>
                <th className="p-3 text-right font-medium">ارزش</th>
                <th className="p-3 text-right font-medium">وزن</th>
                <th className="p-3 text-right font-medium">سود/زیان</th>
              </tr>
            </thead>
            <tbody>
              {p.holdings.map((h) => (
                <tr key={h.symbol} className="border-b border-ink-800 hover:bg-ink-800/50">
                  <td className="p-3 font-bold text-slate-100">{h.name}</td>
                  <td className="p-3 text-slate-400">{h.category}</td>
                  <td className="p-3 text-slate-200">{faNum(h.units)}</td>
                  <td className="p-3 text-slate-400">{toman(h.avg_cost)}</td>
                  <td className="p-3 text-slate-200">{toman(h.price)}</td>
                  <td className="p-3 font-bold text-slate-100">{toman(h.value)}</td>
                  <td className="p-3">
                    <div className="flex items-center gap-2">
                      <div className="h-2 w-20 overflow-hidden rounded-full bg-ink-700">
                        <div className="h-full rounded-full bg-gradient-to-l from-accent-green to-accent-indigo" style={{ width: `${h.weight_pct}%` }} />
                      </div>
                      <span className="text-slate-300">{faNum(h.weight_pct)}٪</span>
                    </div>
                  </td>
                  <td className={`p-3 font-bold ${h.pnl >= 0 ? "text-accent-green" : "text-accent-red"}`}>
                    {pct(h.pnl_pct)}
                    <div className="text-[11px] font-normal text-slate-500">{toman(h.pnl)} تومان</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
