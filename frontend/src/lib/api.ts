/** Typed API client — talks to FastAPI via Next.js rewrites (/api → :8000).
 *  Attaches the JWT bearer token from localStorage when present. */

const BASE = "/api";
const TOKEN_KEY = "wealth_token";
const USER_KEY = "wealth_user";

export const tokenStore = {
  get: () => (typeof window !== "undefined" ? localStorage.getItem(TOKEN_KEY) : null),
  set: (t: string, u: unknown) => {
    localStorage.setItem(TOKEN_KEY, t);
    localStorage.setItem(USER_KEY, JSON.stringify(u));
  },
  clear: () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  },
  user: (): { email: string; name: string; risk_profile: string } | null => {
    try {
      return JSON.parse(localStorage.getItem(USER_KEY) || "null");
    } catch {
      return null;
    }
  },
};

function headers(): Record<string, string> {
  const t = tokenStore.get();
  return t ? { Authorization: `Bearer ${t}` } : {};
}

async function get<T>(path: string): Promise<T> {
  const r = await fetch(`${BASE}${path}`, { cache: "no-store", headers: headers() });
  if (r.status === 401 && typeof window !== "undefined" && !path.startsWith("/auth")) {
    tokenStore.clear();
    window.location.href = "/login";
  }
  if (!r.ok) throw new Error(`API ${r.status}: ${path}`);
  return r.json();
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const r = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers() },
    body: JSON.stringify(body),
  });
  if (!r.ok) {
    const err = await r.json().catch(() => ({}));
    throw new Error(err.detail || `API ${r.status}: ${path}`);
  }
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
  id: number;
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

export interface Transaction {
  id: number;
  symbol: string | null;
  type: string;
  units: number;
  price: number;
  amount: number;
  created_at: string | null;
}

// ---------------------------------------------------------------- calls

export const api = {
  // auth
  login: (email: string, password: string) =>
    post<{ access_token: string; user: unknown }>("/auth/login", { email, password }),
  register: (email: string, password: string, name: string) =>
    post<{ access_token: string; user: unknown }>("/auth/register", { email, password, name }),
  me: () => get<{ email: string; name: string; risk_profile: string }>("/auth/me"),

  // portfolio
  portfolio: () => get<Portfolio>("/portfolio"),
  portfolioHistory: (days = 365) =>
    get<{ dates: string[]; values: number[] }>(`/portfolio/history?days=${days}`),
  trade: (symbol: string, units: number) =>
    post<{ message: string; tx_type: string; amount: number }>("/portfolio/trade", { symbol, units }),
  cashOperation: (amount: number, operation: "deposit" | "withdraw") =>
    post<{ message: string; cash: number }>("/portfolio/cash", { amount, operation }),
  transactions: () => get<{ transactions: Transaction[] }>("/portfolio/transactions"),

  // market
  etfs: (category = "همه") =>
    get<{ categories: string[]; items: EtfCard[]; count: number }>(
      `/market/etfs?category=${encodeURIComponent(category)}`
    ),
  etfHistory: (symbol: string, days = 365) =>
    get<{ dates: string[]; prices: number[] }>(`/market/etfs/${symbol}/history?days=${days}`),

  // analytics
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

  // goals
  goals: () => get<{ goals: Goal[] }>("/goals"),
  createGoal: (g: Record<string, unknown>) => post<Goal>("/goals", g),
  deleteGoal: (id: number) =>
    fetch(`${BASE}/goals/${id}`, { method: "DELETE", headers: headers() }).then((r) => {
      if (!r.ok) throw new Error("حذف هدف ناموفق بود");
      return r.json();
    }),

  // ai
  chat: (messages: { role: string; content: string }[]) =>
    post<{ answer: string; mode: string; intent: string }>("/ai/chat", { messages }),
  chatHistory: () => get<{ messages: { role: string; content: string }[] }>("/ai/history"),
  analyze: (symbol: string) => get<Analysis>(`/ai/analyze/${symbol}`),
  aiStatus: () => get<{ llm_enabled: boolean; mode: string }>("/ai/status"),
};
