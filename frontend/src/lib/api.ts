/** Typed API client — talks to FastAPI via Next.js rewrites (/api → :8000). */

const BASE = "/api";

async function get<T>(path: string): Promise<T> {
  const r = await fetch(`${BASE}${path}`, { cache: "no-store" });
  if (!r.ok) throw new Error(`API ${r.status}: ${path}`);
  return r.json();
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const r = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`API ${r.status}: ${path}`);
  return r.json();
}

// ---------------------------------------------------------------- types

export interface Holding {
  symbol: string;
  name: string;
  category: string;
  units: number;
  avg_cost: number;
  price: number;
  value: number;
  weight_pct: number;
  pnl: number;
  pnl_pct: number;
}

export interface Portfolio {
  total_value: number;
  total_cost: number;
  total_pnl: number;
  total_pnl_pct: number;
  cash: number;
  cash_pct: number;
  holdings: Holding[];
}

export interface EtfCard {
  symbol: string;
  name: string;
  category: string;
  price: number;
  change_1d_pct: number;
  return_1m_pct: number;
  return_3m_pct: number;
  return_1y_pct: number;
  expense_ratio: number;
  aum_bn: number;
  manager: string;
  inception: string;
  description: string;
  annual_volatility_pct: number;
  sparkline?: number[];
}

export interface Risk {
  annual_return: number;
  annual_volatility: number;
  sharpe_ratio: number;
  sortino_ratio: number;
  max_drawdown_pct: number;
  max_drawdown_period: { from: string; to: string };
  var_95_daily_pct: number;
  cvar_95_daily_pct: number;
  beta: number;
  correlation_with_market: number;
  total_return_pct: number;
  cagr_pct: number;
  risk_free_rate_pct: number;
  risk_level: string;
}

export interface Goal {
  id: string;
  name: string;
  target: number;
  saved: number;
  progress_pct: number;
  deadline: string;
  months_left: number;
  monthly: number;
  required_monthly: number;
  on_track: boolean;
  projected_at_deadline: number;
  projected_pct: number;
  risk_profile: string;
  color: string;
}

export interface AgentReport {
  agent: string;
  signal: string;
  confidence: number;
  summary: string;
}

export interface Analysis {
  symbol: string;
  name: string;
  category: string;
  price: number;
  return_1y_pct: number;
  return_3m_pct: number;
  agents: AgentReport[];
  verdict: string;
  confidence: number;
  synthesis: string;
  disclaimer: string;
}

// ---------------------------------------------------------------- calls

export const api = {
  portfolio: () => get<Portfolio>("/portfolio"),
  portfolioHistory: (days = 365) =>
    get<{ dates: string[]; values: number[] }>(`/portfolio/history?days=${days}`),
  portfolioSummary: () => get<Record<string, unknown>>("/portfolio/summary"),
  etfs: (category = "همه") =>
    get<{ categories: string[]; items: EtfCard[]; count: number }>(
      `/market/etfs?category=${encodeURIComponent(category)}`
    ),
  etfHistory: (symbol: string, days = 365) =>
    get<{ dates: string[]; prices: number[] }>(`/market/etfs/${symbol}/history?days=${days}`),
  risk: () => get<Risk>("/analytics/risk"),
  correlation: () =>
    get<{ symbols: string[]; names: string[]; matrix: number[][] }>("/analytics/correlation"),
  rebalance: (profile = "متعادل") =>
    get<{
      profile: string;
      target: Record<string, number>;
      current: Record<string, number>;
      trades: { category: string; action: string; amount_toman: number; from_pct: number; to_pct: number }[];
      drift_pct: number;
      needs_rebalance: boolean;
      note: string;
    }>(`/analytics/rebalance?profile=${encodeURIComponent(profile)}`),
  stressTest: () =>
    get<{ scenarios: { name: string; shock: number; prob: string; desc: string; estimated_impact_pct: number; estimated_value_change: number; severity: string }[] }>(
      "/analytics/stress-test"
    ),
  factors: () => get<{ factors: { factor: string; exposure_pct: number }[] }>("/analytics/factors"),
  goals: () => get<{ goals: Goal[] }>("/goals"),
  createGoal: (g: Record<string, unknown>) => post<Goal>("/goals", g),
  chat: (messages: { role: string; content: string }[]) =>
    post<{ answer: string; mode: string; intent: string }>("/ai/chat", { messages }),
  analyze: (symbol: string) => get<Analysis>(`/ai/analyze/${symbol}`),
  aiStatus: () => get<{ llm_enabled: boolean; mode: string }>("/ai/status"),
};
