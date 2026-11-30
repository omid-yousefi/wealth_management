"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import TopBar from "@/components/TopBar";
import KpiCard from "@/components/KpiCard";
import { api, Portfolio, Risk } from "@/lib/api";
import { faNum, pct, toman, tomanShort } from "@/lib/format";

const COLORS = ["#10b981", "#6366f1", "#f59e0b", "#ec4899", "#06b6d4", "#f43f5e", "#84cc16", "#a78bfa"];

export default function Dashboard() {
  const [portfolio, setPortfolio] = useState<Portfolio | null>(null);
  const [risk, setRisk] = useState<Risk | null>(null);
  const [history, setHistory] = useState<{ dates: string[]; values: number[] }>({ dates: [], values: [] });
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([api.portfolio(), api.risk(), api.portfolioHistory(365)])
      .then(([p, r, h]) => {
        setPortfolio(p);
        setRisk(r);
        setHistory(h);
      })
      .catch(() => setError("ارتباط با سرور برقرار نشد. مطمئن شوید بک‌اند روی پورت ۸۰۰۰ در حال اجراست."));
  }, []);

  const chartData = useMemo(
    () => history.dates.map((d, i) => ({ date: d, value: history.values[i] })),
    [history]
  );

  const pieData = useMemo(
    () =>
      portfolio
        ? [
            ...portfolio.holdings.map((h) => ({ name: h.name, value: h.value })),
            { name: "نقد", value: portfolio.cash },
          ]
        : [],
    [portfolio]
  );

  if (error)
    return (
      <div>
        <TopBar title="داشبورد" />
        <div className="m-8 rounded-2xl bg-accent-red/10 p-6 text-accent-red ring-1 ring-accent-red/30">{error}</div>
      </div>
    );

  if (!portfolio || !risk)
    return (
      <div>
        <TopBar title="داشبورد" />
        <div className="flex h-96 items-center justify-center text-slate-400">در حال بارگذاری داده‌ها…</div>
      </div>
    );

  return (
    <div>
      <TopBar title="داشبورد ثروت" />
      <div className="space-y-6 p-8">
        {/* KPI row */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            title="ارزش کل پورتفو"
            value={`${toman(portfolio.total_value)} تومان`}
            sub={`هزینه کل: ${tomanShort(portfolio.total_cost)} تومان`}
            trend={portfolio.total_pnl_pct}
            icon="◈"
          />
          <KpiCard
            title="سود / زیان کل"
            value={`${toman(portfolio.total_pnl)} تومان`}
            sub={`بازده یک‌ساله: ${pct(risk.total_return_pct)}`}
            trend={portfolio.total_pnl_pct}
            icon="▲"
            accent={portfolio.total_pnl >= 0 ? "text-accent-green" : "text-accent-red"}
          />
          <KpiCard
            title="نسبت شارپ"
            value={faNum(risk.sharpe_ratio, 2)}
            sub={`نوسان‌پذیری: ${faNum(risk.annual_volatility)}٪ · سطح ریسک: ${risk.risk_level}`}
            icon="◉"
            accent="text-accent-indigo"
          />
          <KpiCard
            title="حداکثر افت تاریخی"
            value={`${faNum(risk.max_drawdown_pct)}٪`}
            sub={`VaR روزانه ۹۵٪: ${faNum(risk.var_95_daily_pct)}٪`}
            icon="▼"
            accent="text-accent-red"
          />
        </div>

        {/* Charts row */}
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          <div className="glass rounded-2xl p-5 xl:col-span-2">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-bold text-white">روند ارزش پورتفو — یک سال اخیر</h3>
              <span className="rounded-full bg-accent-green/15 px-3 py-1 text-xs font-bold text-accent-green">
                CAGR {pct(risk.cagr_pct)}
              </span>
            </div>
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="g1" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity={0.45} />
                    <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#1a2440" strokeDasharray="3 3" />
                <XAxis dataKey="date" tick={{ fill: "#64748b", fontSize: 10 }} minTickGap={60} />
                <YAxis
                  tick={{ fill: "#64748b", fontSize: 10 }}
                  tickFormatter={(v: number) => tomanShort(v)}
                  width={70}
                />
                <Tooltip
                  contentStyle={{ background: "#111a2e", border: "1px solid #26335a", borderRadius: 12, direction: "rtl" }}
                  formatter={(v: number) => [`${toman(v)} تومان`, "ارزش پورتفو"]}
                  labelFormatter={(l: string) => new Date(l).toLocaleDateString("fa-IR")}
                />
                <Area type="monotone" dataKey="value" stroke="#10b981" strokeWidth={2.5} fill="url(#g1)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="glass rounded-2xl p-5">
            <h3 className="mb-4 font-bold text-white">ترکیب پورتفو</h3>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={90} paddingAngle={2}>
                  {pieData.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ background: "#111a2e", border: "1px solid #26335a", borderRadius: 12, direction: "rtl" }}
                  formatter={(v: number) => [`${toman(v)} تومان`, ""]}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="mt-2 space-y-1.5">
              {pieData.slice(0, 5).map((d, i) => (
                <div key={d.name} className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-2 text-slate-300">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
                    {d.name}
                  </span>
                  <span className="font-bold text-slate-200">{faNum((d.value / portfolio.total_value) * 100, 1)}٪</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Holdings + AI insight */}
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          <div className="glass overflow-hidden rounded-2xl xl:col-span-2">
            <div className="flex items-center justify-between p-5 pb-3">
              <h3 className="font-bold text-white">دارایی‌های برتر</h3>
              <Link href="/portfolio" className="text-xs font-bold text-accent-green hover:underline">
                مشاهده همه ←
              </Link>
            </div>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-y border-ink-700 text-xs text-slate-500">
                  <th className="p-3 text-right font-medium">صندوق</th>
                  <th className="p-3 text-right font-medium">دسته</th>
                  <th className="p-3 text-right font-medium">ارزش</th>
                  <th className="p-3 text-right font-medium">وزن</th>
                  <th className="p-3 text-right font-medium">سود/زیان</th>
                </tr>
              </thead>
              <tbody>
                {portfolio.holdings.slice(0, 5).map((h) => (
                  <tr key={h.symbol} className="border-b border-ink-800 hover:bg-ink-800/50">
                    <td className="p-3 font-bold text-slate-100">{h.name}</td>
                    <td className="p-3 text-slate-400">{h.category}</td>
                    <td className="p-3 text-slate-200">{toman(h.value)}</td>
                    <td className="p-3 text-slate-200">{faNum(h.weight_pct)}٪</td>
                    <td className={`p-3 font-bold ${h.pnl >= 0 ? "text-accent-green" : "text-accent-red"}`}>
                      {pct(h.pnl_pct)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="glass rounded-2xl bg-gradient-to-b from-accent-indigo/15 to-transparent p-5">
            <div className="mb-3 flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent-indigo text-white">✦</span>
              <h3 className="font-bold text-white">بینش هوش مصنوعی</h3>
            </div>
            <ul className="space-y-3 text-sm leading-7 text-slate-300">
              <li>• نسبت شارپ <b className="text-white">{faNum(risk.sharpe_ratio, 2)}</b> نشان می‌دهد بازده شما نسبت به ریسک، عملکرد خوبی دارد.</li>
              <li>• بتا <b className="text-white">{faNum(risk.beta, 2)}</b> یعنی پورتفو کمی تهاجمی‌تر از میانگین بازار است.</li>
              <li>• برای بهینه‌سازی تخصیص، صفحه <Link href="/analytics" className="font-bold text-accent-green hover:underline">تحلیل ریسک</Link> را ببینید.</li>
              <li>• سوالی دارید؟ <Link href="/assistant" className="font-bold text-accent-green hover:underline">دستیار هوشمند</Link> آماده پاسخ است.</li>
            </ul>
            <Link
              href="/assistant"
              className="mt-4 block rounded-xl bg-gradient-to-l from-accent-green to-accent-indigo py-2.5 text-center text-sm font-bold text-white transition hover:opacity-90"
            >
              گفتگو با دستیار ✦
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
