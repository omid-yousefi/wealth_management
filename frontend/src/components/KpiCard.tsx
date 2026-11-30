interface Props {
  title: string;
  value: string;
  sub?: string;
  trend?: number; // percent, positive = green
  icon: string;
  accent?: string;
}

export default function KpiCard({ title, value, sub, trend, icon, accent = "text-accent-green" }: Props) {
  return (
    <div className="glass rounded-2xl p-5 transition-transform hover:-translate-y-0.5">
      <div className="flex items-start justify-between">
        <div>
          <div className="text-xs font-medium text-slate-400">{title}</div>
          <div className="mt-2 text-2xl font-extrabold text-white">{value}</div>
          {sub && <div className="mt-1 text-[11px] text-slate-500">{sub}</div>}
        </div>
        <div className={`flex h-10 w-10 items-center justify-center rounded-xl bg-ink-700 text-lg ${accent}`}>
          {icon}
        </div>
      </div>
      {trend !== undefined && (
        <div className={`mt-3 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${
          trend >= 0 ? "bg-accent-green/15 text-accent-green" : "bg-accent-red/15 text-accent-red"
        }`}>
          {trend >= 0 ? "▲" : "▼"} {Math.abs(trend).toLocaleString("fa-IR", { maximumFractionDigits: 1 })}٪
        </div>
      )}
    </div>
  );
}
