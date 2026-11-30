"use client";

import { useEffect, useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import TopBar from "@/components/TopBar";
import KpiCard from "@/components/KpiCard";
import { api, Portfolio, EtfCard } from "@/lib/api";
import { faNum, pct, toman, tomanShort } from "@/lib/format";

export default function PortfolioPage() {
  const [p, setP] = useState<Portfolio | null>(null);
  const [hist, setHist] = useState<{ dates: string[]; values: number[] }>({ dates: [], values: [] });
  const [range, setRange] = useState(365);
  const [etfs, setEtfs] = useState<EtfCard[]>([]);
  const [tradeOpen, setTradeOpen] = useState(false);
  const [symbol, setSymbol] = useState("");
  const [units, setUnits] = useState("1");
  const [side, setSide] = useState<"buy" | "sell">("buy");
  const [tradeError, setTradeError] = useState("");
  const [tradeBusy, setTradeBusy] = useState(false);
  const [cashOpen, setCashOpen] = useState(false);
  const [cashAmount, setCashAmount] = useState("");
  const [cashOperation, setCashOperation] = useState<"deposit" | "withdraw">("deposit");
  const [cashError, setCashError] = useState("");

  const refresh = () => api.portfolio().then(setP).catch(() => {});
  const submitCashOperation = async () => {
    setCashError("");
    try {
      await api.cashOperation(Number(cashAmount), cashOperation);
      await refresh();
      setCashOpen(false);
      setCashAmount("");
    } catch (e) {
      setCashError(e instanceof Error ? e.message : "عملیات ناموفق بود");
    }
  };

  const submitTrade = async () => {
    setTradeError("");
    setTradeBusy(true);
    try {
      await api.trade(symbol, Number(units) * (side === "buy" ? 1 : -1));
      await refresh();
      setTradeOpen(false);
    } catch (e) {
      setTradeError(e instanceof Error ? e.message : "ثبت معامله ناموفق بود");
    } finally {
      setTradeBusy(false);
    }
  };

  useEffect(() => {
    api.etfs().then((r) => {
      setEtfs(r.items);
      if (r.items[0]) setSymbol(r.items[0].symbol);
    }).catch(() => {});
  }, []);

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
        <div className="flex items-center justify-between">
          <div className="text-sm text-slate-400">مدیریت دارایی‌ها و ثبت معاملات صندوق‌ها</div>
          <div className="flex gap-2">
            <button onClick={() => setCashOpen(true)} className="rounded-xl bg-ink-800 px-4 py-2.5 text-sm font-bold text-accent-gold ring-1 ring-ink-600 transition hover:bg-ink-700">مدیریت نقد</button>
            <button onClick={() => setTradeOpen(true)} className="rounded-xl bg-accent-green px-4 py-2.5 text-sm font-bold text-ink-950 transition hover:brightness-110">＋ معامله جدید</button>
          </div>
        </div>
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
        {cashOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={() => setCashOpen(false)}>
            <div className="glass w-full max-w-md space-y-4 rounded-3xl p-6" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between"><h3 className="text-lg font-black text-white">مدیریت موجودی نقد</h3><button onClick={() => setCashOpen(false)} className="text-slate-400">✕</button></div>
              <div className="flex rounded-xl bg-ink-800 p-1">
                {(["deposit", "withdraw"] as const).map((op) => <button key={op} onClick={() => setCashOperation(op)} className={`flex-1 rounded-lg py-2 text-sm font-bold ${cashOperation === op ? "bg-accent-green/20 text-accent-green" : "text-slate-400"}`}>{op === "deposit" ? "افزایش موجودی" : "برداشت"}</button>)}
              </div>
              <label className="block text-xs text-slate-400">مبلغ (تومان)<input type="number" min="1" value={cashAmount} onChange={(e) => setCashAmount(e.target.value)} className="mt-2 w-full rounded-xl bg-ink-800 px-3 py-3 text-sm text-white outline-none ring-1 ring-ink-600" /></label>
              {cashError && <div className="rounded-xl bg-accent-red/10 p-3 text-sm text-accent-red">{cashError}</div>}
              <button disabled={Number(cashAmount) <= 0} onClick={submitCashOperation} className="w-full rounded-xl bg-accent-green py-3 text-sm font-bold text-ink-950 disabled:opacity-50">تأیید</button>
              <p className="text-center text-[11px] text-slate-500">محیط آزمایشی؛ عملیات فقط موجودی نمایشی حساب را تغییر می‌دهد.</p>
            </div>
          </div>
        )}
        {tradeOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={() => setTradeOpen(false)}>
            <div className="glass w-full max-w-md space-y-4 rounded-3xl p-6" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-black text-white">ثبت معامله صندوق</h3>
                <button onClick={() => setTradeOpen(false)} className="text-slate-400 hover:text-white">✕</button>
              </div>
              <div className="flex rounded-xl bg-ink-800 p-1">
                {(["buy", "sell"] as const).map((s) => <button key={s} onClick={() => setSide(s)} className={`flex-1 rounded-lg py-2 text-sm font-bold ${side === s ? (s === "buy" ? "bg-accent-green/20 text-accent-green" : "bg-accent-red/20 text-accent-red") : "text-slate-400"}`}>{s === "buy" ? "خرید" : "فروش"}</button>)}
              </div>
              <label className="block text-xs text-slate-400">صندوق
                <select value={symbol} onChange={(e) => setSymbol(e.target.value)} className="mt-2 w-full rounded-xl bg-ink-800 px-3 py-3 text-sm text-white outline-none ring-1 ring-ink-600">
                  {etfs.map((e) => <option key={e.symbol} value={e.symbol}>{e.name} · {e.symbol}</option>)}
                </select>
              </label>
              <label className="block text-xs text-slate-400">تعداد واحد
                <input type="number" min="0.01" step="any" value={units} onChange={(e) => setUnits(e.target.value)} className="mt-2 w-full rounded-xl bg-ink-800 px-3 py-3 text-sm text-white outline-none ring-1 ring-ink-600" />
              </label>
              {tradeError && <div className="rounded-xl bg-accent-red/10 p-3 text-sm text-accent-red">{tradeError}</div>}
              <button disabled={!symbol || Number(units) <= 0 || tradeBusy} onClick={submitTrade} className="w-full rounded-xl bg-accent-green py-3 text-sm font-bold text-ink-950 disabled:opacity-50">{tradeBusy ? "در حال ثبت…" : "تأیید معامله"}</button>
              <p className="text-center text-[11px] text-slate-500">معاملات در حساب شما ثبت می‌شوند و از موجودی نقد/واحدها کم یا اضافه می‌کنند.</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
