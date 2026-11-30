"use client";

import { useEffect, useState } from "react";
import TopBar from "@/components/TopBar";
import { api, Goal } from "@/lib/api";
import { faDate, faNum, toman, tomanShort } from "@/lib/format";

export default function GoalsPage() {
  const [goals, setGoals] = useState<Goal[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: "", target: "", saved: "", deadline: "", monthly: "", risk_profile: "متعادل" });

  const load = () => api.goals().then((d) => setGoals(d.goals)).catch(() => {});
  useEffect(() => {
    void load();
  }, []);

  const submit = async () => {
    await api.createGoal({
      name: form.name,
      target: Number(form.target),
      saved: Number(form.saved || 0),
      deadline: form.deadline,
      monthly: Number(form.monthly || 0),
      risk_profile: form.risk_profile,
    });
    setShowForm(false);
    setForm({ name: "", target: "", saved: "", deadline: "", monthly: "", risk_profile: "متعادل" });
    load();
  };

  const totalTarget = goals.reduce((s, g) => s + g.target, 0);
  const totalSaved = goals.reduce((s, g) => s + g.saved, 0);

  return (
    <div>
      <TopBar title="اهداف مالی" />
      <div className="space-y-6 p-8">
        <div className="glass flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
          <div>
            <div className="text-sm text-slate-400">مجموع اهداف</div>
            <div className="text-2xl font-extrabold text-white">
              {tomanShort(totalSaved)} <span className="text-base text-slate-500">از</span> {tomanShort(totalTarget)} تومان
            </div>
            <div className="mt-2 h-2.5 w-72 overflow-hidden rounded-full bg-ink-700">
              <div
                className="h-full rounded-full bg-gradient-to-l from-accent-green to-accent-indigo"
                style={{ width: `${totalTarget ? (totalSaved / totalTarget) * 100 : 0}%` }}
              />
            </div>
          </div>
          <button
            onClick={() => setShowForm(!showForm)}
            className="rounded-xl bg-gradient-to-l from-accent-green to-accent-indigo px-5 py-2.5 text-sm font-bold text-white transition hover:opacity-90"
          >
            + هدف جدید
          </button>
        </div>

        {showForm && (
          <div className="glass rounded-2xl p-5">
            <h3 className="mb-4 font-bold text-white">هدف جدید</h3>
            <div className="grid gap-3 md:grid-cols-3">
              <input placeholder="نام هدف (مثلاً: خانه)" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="rounded-xl bg-ink-800 px-4 py-2.5 text-sm ring-1 ring-ink-600 outline-none focus:ring-accent-green/50" />
              <input placeholder="مبلغ هدف (تومان)" type="number" value={form.target} onChange={(e) => setForm({ ...form, target: e.target.value })} className="rounded-xl bg-ink-800 px-4 py-2.5 text-sm ring-1 ring-ink-600 outline-none focus:ring-accent-green/50" />
              <input placeholder="پس‌انداز فعلی (تومان)" type="number" value={form.saved} onChange={(e) => setForm({ ...form, saved: e.target.value })} className="rounded-xl bg-ink-800 px-4 py-2.5 text-sm ring-1 ring-ink-600 outline-none focus:ring-accent-green/50" />
              <input placeholder="واریز ماهانه (تومان)" type="number" value={form.monthly} onChange={(e) => setForm({ ...form, monthly: e.target.value })} className="rounded-xl bg-ink-800 px-4 py-2.5 text-sm ring-1 ring-ink-600 outline-none focus:ring-accent-green/50" />
              <input type="date" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} className="rounded-xl bg-ink-800 px-4 py-2.5 text-sm ring-1 ring-ink-600 outline-none focus:ring-accent-green/50 [color-scheme:dark]" />
              <select value={form.risk_profile} onChange={(e) => setForm({ ...form, risk_profile: e.target.value })} className="rounded-xl bg-ink-800 px-4 py-2.5 text-sm ring-1 ring-ink-600 outline-none">
                <option>محافظه‌کار</option>
                <option>متعادل</option>
                <option>تهاجمی</option>
              </select>
            </div>
            <button onClick={submit} disabled={!form.name || !form.target || !form.deadline} className="mt-4 rounded-xl bg-accent-green px-6 py-2.5 text-sm font-bold text-white transition hover:opacity-90 disabled:opacity-40">
              ثبت هدف
            </button>
          </div>
        )}

        <div className="grid gap-4 md:grid-cols-2">
          {goals.map((g) => (
            <div key={g.id} className="glass rounded-2xl p-5">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-lg font-extrabold text-white">{g.name}</h3>
                  <div className="mt-0.5 text-xs text-slate-500">
                    مهلت: {faDate(g.deadline)} · {faNum(g.months_left)} ماه مانده · پروفایل {g.risk_profile}
                  </div>
                </div>
                <span className={`rounded-full px-3 py-1 text-[11px] font-bold ring-1 ${g.on_track ? "bg-accent-green/15 text-accent-green ring-accent-green/40" : "bg-accent-gold/15 text-accent-gold ring-accent-gold/40"}`}>
                  {g.on_track ? "✓ در مسیر درست" : "⚠ نیاز به افزایش واریز"}
                </span>
              </div>

              <div className="mt-4 flex items-end justify-between">
                <div className="text-3xl font-extrabold" style={{ color: g.color }}>{faNum(g.progress_pct)}٪</div>
                <div className="text-left text-sm text-slate-400">
                  {toman(g.saved)} <span className="text-slate-600">از</span> {toman(g.target)} تومان
                </div>
              </div>
              <div className="mt-2 h-3 overflow-hidden rounded-full bg-ink-700">
                <div className="h-full rounded-full transition-all" style={{ width: `${g.progress_pct}%`, background: g.color }} />
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 border-t border-ink-700 pt-4 text-center text-xs">
                <div>
                  <div className="text-slate-500">واریز ماهانه فعلی</div>
                  <div className="mt-1 font-bold text-slate-100">{tomanShort(g.monthly)} تومان</div>
                </div>
                <div>
                  <div className="text-slate-500">واریز لازم</div>
                  <div className="mt-1 font-bold text-slate-100">{tomanShort(g.required_monthly)} تومان</div>
                </div>
                <div>
                  <div className="text-slate-500">پیش‌بینی در مهلت</div>
                  <div className="mt-1 font-bold text-slate-100">{faNum(g.projected_pct)}٪</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
