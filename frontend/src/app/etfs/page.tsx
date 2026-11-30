"use client";

import { useEffect, useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import TopBar from "@/components/TopBar";
import { api, Analysis, EtfCard } from "@/lib/api";
import { faNum, pct, toman } from "@/lib/format";

const CAT_COLORS: Record<string, string> = {
  سهامی: "bg-accent-green/15 text-accent-green ring-accent-green/30",
  "درآمد ثابت": "bg-accent-indigo/15 text-accent-indigo ring-accent-indigo/30",
  مختلط: "bg-accent-gold/15 text-accent-gold ring-accent-gold/30",
  طلا: "bg-accent-pink/15 text-accent-pink ring-accent-pink/30",
};

const SIGNAL_COLORS: Record<string, string> = {
  خرید: "bg-accent-green/15 text-accent-green ring-accent-green/40",
  فروش: "bg-accent-red/15 text-accent-red ring-accent-red/40",
  نگهداری: "bg-accent-gold/15 text-accent-gold ring-accent-gold/40",
  احتیاط: "bg-accent-gold/15 text-accent-gold ring-accent-gold/40",
};

export default function EtfsPage() {
  const [items, setItems] = useState<EtfCard[]>([]);
  const [cats, setCats] = useState<string[]>(["همه"]);
  const [cat, setCat] = useState("همه");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<EtfCard | null>(null);
  const [history, setHistory] = useState<{ dates: string[]; prices: number[] }>({ dates: [], prices: [] });
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [loadingAnalysis, setLoadingAnalysis] = useState(false);

  useEffect(() => {
    api.etfs(cat).then((d) => {
      setItems(d.items);
      setCats(d.categories);
    }).catch(() => {});
  }, [cat]);

  useEffect(() => {
    if (!selected) return;
    setAnalysis(null);
    api.etfHistory(selected.symbol, 365).then(setHistory).catch(() => {});
  }, [selected]);

  const filtered = useMemo(
    () => items.filter((e) => e.name.includes(query) || e.symbol.toLowerCase().includes(query.toLowerCase())),
    [items, query]
  );

  const runAnalysis = async (symbol: string) => {
    setLoadingAnalysis(true);
    try {
      setAnalysis(await api.analyze(symbol));
    } finally {
      setLoadingAnalysis(false);
    }
  };

  return (
    <div>
      <TopBar title="صندوق‌های بورسی (ETF)" />
      <div className="space-y-6 p-8">
        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex gap-2">
            {cats.map((c) => (
              <button
                key={c}
                onClick={() => setCat(c)}
                className={`rounded-full px-4 py-2 text-sm font-bold ring-1 transition ${
                  cat === c
                    ? "bg-accent-green/20 text-accent-green ring-accent-green/50"
                    : "text-slate-400 ring-ink-600 hover:text-slate-200"
                }`}
              >
                {c}
              </button>
            ))}
          </div>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="جستجوی صندوق…"
            className="mr-auto w-64 rounded-xl bg-ink-800 px-4 py-2 text-sm text-slate-200 ring-1 ring-ink-600 outline-none placeholder:text-slate-500 focus:ring-accent-green/50"
          />
        </div>

        {/* Grid */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((e) => (
            <button
              key={e.symbol}
              onClick={() => setSelected(e)}
              className="glass group rounded-2xl p-5 text-right transition hover:-translate-y-1 hover:ring-1 hover:ring-accent-green/40"
            >
              <div className="flex items-start justify-between">
                <div>
                  <div className="font-extrabold text-white">{e.name}</div>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    {e.manager} · از {e.inception}
                  </div>
                </div>
                <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ${CAT_COLORS[e.category]}`}>
                  {e.category}
                </span>
              </div>
              <div className="mt-4 flex items-end justify-between">
                <div>
                  <div className="text-xl font-extrabold text-white">{toman(e.price)}</div>
                  <div className="text-[11px] text-slate-500">تومان</div>
                </div>
                <div className={`text-sm font-bold ${e.return_1y_pct >= 0 ? "text-accent-green" : "text-accent-red"}`}>
                  {pct(e.return_1y_pct)} <span className="text-[11px] font-normal text-slate-500">یک‌ساله</span>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 border-t border-ink-700 pt-3 text-center text-[11px] text-slate-400">
                <div>سه‌ماهه<div className={`font-bold ${e.return_3m_pct >= 0 ? "text-accent-green" : "text-accent-red"}`}>{pct(e.return_3m_pct)}</div></div>
                <div>کارمزد<div className="font-bold text-slate-200">{faNum(e.expense_ratio)}٪</div></div>
                <div>دارایی<div className="font-bold text-slate-200">{faNum(e.aum_bn)} م.ت</div></div>
              </div>
            </button>
          ))}
        </div>

        {/* Detail modal */}
        {selected && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onClick={() => setSelected(null)}>
            <div
              className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl bg-ink-900 p-6 ring-1 ring-ink-600"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-2xl font-extrabold text-white">{selected.name}</h2>
                  <p className="mt-1 text-sm text-slate-400">{selected.description}</p>
                </div>
                <button onClick={() => setSelected(null)} className="rounded-full bg-ink-800 px-3 py-1 text-slate-300 ring-1 ring-ink-600 hover:text-white">
                  ✕
                </button>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3 text-sm md:grid-cols-4">
                <div className="rounded-xl bg-ink-800 p-3"><div className="text-[11px] text-slate-500">قیمت</div><div className="font-bold text-white">{toman(selected.price)}</div></div>
                <div className="rounded-xl bg-ink-800 p-3"><div className="text-[11px] text-slate-500">بازده یک‌ساله</div><div className={`font-bold ${selected.return_1y_pct >= 0 ? "text-accent-green" : "text-accent-red"}`}>{pct(selected.return_1y_pct)}</div></div>
                <div className="rounded-xl bg-ink-800 p-3"><div className="text-[11px] text-slate-500">نوسان‌پذیری</div><div className="font-bold text-white">{faNum(selected.annual_volatility_pct)}٪</div></div>
                <div className="rounded-xl bg-ink-800 p-3"><div className="text-[11px] text-slate-500">کارمزد سالانه</div><div className="font-bold text-white">{faNum(selected.expense_ratio)}٪</div></div>
              </div>

              <div className="mt-5 rounded-2xl bg-ink-850 p-4">
                <h3 className="mb-3 font-bold text-white">نمودار قیمت — یک سال</h3>
                <ResponsiveContainer width="100%" height={220}>
                  <AreaChart data={history.dates.map((d, i) => ({ date: d, price: history.prices[i] }))}>
                    <defs>
                      <linearGradient id="g3" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#10b981" stopOpacity={0.4} />
                        <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="#1a2440" strokeDasharray="3 3" />
                    <XAxis dataKey="date" tick={{ fill: "#64748b", fontSize: 10 }} minTickGap={70} />
                    <YAxis tick={{ fill: "#64748b", fontSize: 10 }} width={60} domain={["auto", "auto"]} />
                    <Tooltip
                      contentStyle={{ background: "#111a2e", border: "1px solid #26335a", borderRadius: 12, direction: "rtl" }}
                      formatter={(v: number) => [`${toman(v)} تومان`, "قیمت"]}
                      labelFormatter={(l: string) => new Date(l).toLocaleDateString("fa-IR")}
                    />
                    <Area type="monotone" dataKey="price" stroke="#10b981" strokeWidth={2} fill="url(#g3)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              {/* Multi-agent analysis */}
              <div className="mt-5 rounded-2xl bg-gradient-to-b from-accent-indigo/10 to-transparent p-4 ring-1 ring-accent-indigo/25">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-white">✦ تحلیل چندعاملی هوش مصنوعی</h3>
                  <button
                    onClick={() => runAnalysis(selected.symbol)}
                    disabled={loadingAnalysis}
                    className="rounded-xl bg-gradient-to-l from-accent-green to-accent-indigo px-4 py-2 text-sm font-bold text-white transition hover:opacity-90 disabled:opacity-50"
                  >
                    {loadingAnalysis ? "در حال تحلیل…" : "اجرای تحلیل"}
                  </button>
                </div>

                {analysis && (
                  <div className="mt-4 space-y-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className={`rounded-full px-4 py-1.5 text-sm font-extrabold ring-1 ${SIGNAL_COLORS[analysis.verdict]}`}>
                        نتیجه نهایی: {analysis.verdict}
                      </span>
                      <span className="text-sm text-slate-300">اطمینان: <b className="text-white">{faNum(analysis.confidence)}٪</b></span>
                    </div>
                    <div className="grid gap-3 md:grid-cols-2">
                      {analysis.agents.map((a) => (
                        <div key={a.agent} className="rounded-xl bg-ink-800 p-3">
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-bold text-slate-100">{a.agent}</span>
                            <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ring-1 ${SIGNAL_COLORS[a.signal]}`}>{a.signal}</span>
                          </div>
                          <p className="mt-2 text-xs leading-6 text-slate-400">{a.summary}</p>
                          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink-700">
                            <div className="h-full bg-accent-indigo" style={{ width: `${a.confidence}%` }} />
                          </div>
                        </div>
                      ))}
                    </div>
                    <p className="rounded-xl bg-ink-800 p-3 text-sm leading-7 text-slate-200">{analysis.synthesis}</p>
                    <p className="text-[11px] text-slate-500">{analysis.disclaimer}</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
