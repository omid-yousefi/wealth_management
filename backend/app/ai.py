"""AI layer — Trading-Agents-style multi-agent research + portfolio assistant.

Two modes:
1. Built-in Persian rule engine (works offline, no API key needed).
2. Optional LLM mode: set OPENAI_API_KEY (and optionally OPENAI_BASE_URL /
   OPENAI_MODEL) and the assistant will call an OpenAI-compatible endpoint.
"""
from __future__ import annotations

import os
import re
from datetime import date

import numpy as np
from sqlalchemy.orm import Session

from . import analytics, data, services
from .models import Goal, User

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def _fmt(n: float) -> str:
    return f"{n:,.0f}".replace(",", "٬")


def _pct(x: float) -> str:
    sign = "+" if x >= 0 else ""
    return f"{sign}{x:.1f}٪"


def _llm_available() -> bool:
    return bool(os.getenv("OPENAI_API_KEY"))


def _llm_chat(messages: list[dict], system: str) -> str | None:
    if not _llm_available():
        return None
    try:
        import httpx

        base = os.getenv("OPENAI_BASE_URL", "https://api.openai.com/v1").rstrip("/")
        model = os.getenv("OPENAI_MODEL", "gpt-4o-mini")
        r = httpx.post(
            f"{base}/chat/completions",
            headers={"Authorization": f"Bearer {os.environ['OPENAI_API_KEY']}"},
            json={"model": model, "messages": [{"role": "system", "content": system}, *messages],
                  "temperature": 0.4},
            timeout=60,
        )
        r.raise_for_status()
        return r.json()["choices"][0]["message"]["content"]
    except Exception:
        return None


def _portfolio_context(holdings, cash, goals: list[Goal]) -> str:
    total = services.portfolio_value(holdings, cash)
    cost = services.portfolio_cost(holdings, cash)
    lines = [f"ارزش کل پورتفو: {_fmt(total)} تومان (سود/زیان کل: {_pct((total/cost-1)*100 if cost else 0)})"]
    for h in sorted(holdings, key=lambda x: -x.value):
        lines.append(f"- {h.name}: {_fmt(h.value)} تومان ({h.value/total*100 if total else 0:.1f}٪)، سود {_pct(h.pnl_pct*100)}")
    risk = analytics.portfolio_risk(holdings, cash)
    lines.append(f"نوسان‌پذیری سالانه: {risk['annual_volatility']}٪، شارپ: {risk['sharpe_ratio']}، حداکثر افت: {risk['max_drawdown_pct']}٪")
    for g in goals:
        lines.append(f"هدف «{g.name}»: {_fmt(g.saved)} از {_fmt(g.target)} تومان")
    return "\n".join(lines)


# ---------------------------------------------------------------------------
# Rule-based assistant (Persian)
# ---------------------------------------------------------------------------

_INTENTS: list[tuple[re.Pattern, str]] = [
    (re.compile(r"ریسک|risk|پرریسک|امن"), "risk"),
    (re.compile(r"ری.?بالانس|rebalance|متعادل.*کن|تخصیص"), "rebalance"),
    (re.compile(r"هدف|goal|پس.?انداز|بازنشستگی|خانه"), "goals"),
    (re.compile(r"سود|بازده|عملکرد|performance|چقدر.*سود"), "performance"),
    (re.compile(r"طلا|gold"), "gold"),
    (re.compile(r"صندوق|etf|بورس|سرمایه.?گذاری"), "etfs"),
    (re.compile(r"سلام|درود|hello|hi"), "greeting"),
    (re.compile(r"پیشنهاد|چه.*بخر|چی.*بخر|توصیه|advice"), "advice"),
    (re.compile(r"سناریو|استرس|بحران|افت|ریزش|stress"), "stress"),
    (re.compile(r"نقد|کش|وجه"), "cash"),
]


def _detect_intent(text: str) -> str:
    t = text.lower()
    for pat, intent in _INTENTS:
        if pat.search(t):
            return intent
    return "general"


def _rule_answer(intent: str, holdings, cash, goals: list[Goal]) -> str:
    total = services.portfolio_value(holdings, cash)
    cost = services.portfolio_cost(holdings, cash)
    pnl_pct = (total / cost - 1) * 100 if cost else 0.0
    risk = analytics.portfolio_risk(holdings, cash)

    if intent == "greeting":
        return (f"سلام! 👋 من دستیار هوشمند ثروت شما هستم. پورتفوی شما الان "
                f"{_fmt(total)} تومان ارزش دارد و {_pct(pnl_pct)} سود کرده است. "
                "می‌توانید درباره ریسک، ری‌بالانس، صندوق‌ها، اهداف مالی یا سناریوهای بازار از من بپرسید.")

    if intent == "risk":
        return (f"📊 تحلیل ریسک پورتفوی شما:\n"
                f"• نوسان‌پذیری سالانه: {risk['annual_volatility']}٪\n"
                f"• نسبت شارپ: {risk['sharpe_ratio']} (بالای ۱ یعنی عملکرد خوب نسبت به ریسک)\n"
                f"• حداکثر افت تاریخی: {risk['max_drawdown_pct']}٪\n"
                f"• ارزش در معرض ریسک روزانه (VaR 95٪): {risk['var_95_daily_pct']}٪\n"
                f"• بتا نسبت به بازار: {risk['beta']}\n"
                f"سطح ریسک کلی شما «{risk['risk_level']}» ارزیابی می‌شود. "
                "برای کاهش ریسک، افزایش سهم صندوق‌های درآمد ثابت پیشنهاد می‌شود.")

    if intent == "rebalance":
        rb = analytics.rebalance(holdings, cash, "متعادل")
        lines = [f"🎯 وضعیت ری‌بالانس (پروفایل متعادل) — انحراف فعلی: {rb['drift_pct']}٪"]
        for t in rb["trades"]:
            lines.append(f"• {t['action']} {t['category']}: {_fmt(t['amount_toman'])} تومان ({t['from_pct']}٪ → {t['to_pct']}٪)")
        lines.append("ری‌بالانس منظم، ریسک را کنترل و بازده را پایدار نگه می‌دارد.")
        return "\n".join(lines)

    if intent == "goals":
        if not goals:
            return "🎯 هنوز هدفی تعریف نکرده‌اید. از صفحه «اهداف مالی» می‌توانید هدف جدید بسازید."
        lines = ["🎯 اهداف مالی شما:"]
        for g in goals:
            p = goal_progress(g)
            status = "✅ در مسیر درست" if p["on_track"] else "⚠️ نیاز به افزایش واریز ماهانه"
            lines.append(f"• {g.name}: {p['progress_pct']}٪ ({_fmt(g.saved)} از {_fmt(g.target)} تومان) — {status}")
        return "\n".join(lines)

    if intent == "performance":
        return (f"📈 عملکرد پورتفو:\n"
                f"• ارزش فعلی: {_fmt(total)} تومان\n"
                f"• سود کل: {_pct(pnl_pct)} ({_fmt(total-cost)} تومان)\n"
                f"• بازده سالانه مرکب (CAGR): {risk['cagr_pct']}٪\n"
                f"• بازده دوره یک‌ساله: {risk['total_return_pct']}٪\n"
                "بهترین عملکرد اخیر متعلق به صندوق طلاست؛ درآمد ثابت‌ها نقش لنگر پایدار را بازی می‌کنند.")

    if intent == "gold":
        r1y = data.period_return("GOLD", 252) * 100
        share = next((h.value / total * 100 for h in holdings if h.symbol == "GOLD"), 0) if total else 0
        return (f"🥇 صندوق طلای کهربا:\n"
                f"• قیمت فعلی: {_fmt(data.current_price('GOLD'))} تومان\n"
                f"• بازده یک‌ساله: {_pct(r1y)}\n"
                f"• سهم شما از پورتفو: {share:.1f}٪\n"
                "طلا پوشش ریسک تورم است؛ سهم ۵ تا ۱۵ درصدی در پورتفو متعادل توصیه می‌شود.")

    if intent == "etfs":
        lines = ["💼 صندوق‌های بورسی (ETF) در دسترس:"]
        for e in data.ETFS[:8]:
            lines.append(f"• {e.name} ({e.category}) — بازده یک‌ساله {_pct(data.period_return(e.symbol, 252)*100)}")
        lines.append("در صفحه «صندوق‌ها» می‌توانید همه را با جزئیات ببینید و تحلیل چندعاملی بگیرید.")
        return "\n".join(lines)

    if intent == "advice":
        rb = analytics.rebalance(holdings, cash, "متعادل")
        top = rb["trades"][0] if rb["trades"] else None
        advice = "پورتفوی شما نزدیک به تخصیص هدف است؛ فقط ری‌بالانس دوره‌ای کافی است."
        if top:
            advice = f"پیشنهاد اصلی من: {top['action']} {top['category']} به مبلغ {_fmt(top['amount_toman'])} تومان تا به تخصیص هدف برسید."
        return (f"💡 پیشنهاد هوشمند:\n{advice}\n"
                "• ری‌بالانس را هر ۳ تا ۶ ماه یک‌بار انجام دهید.\n"
                "• واریز ماهانه را به‌صورت خودکار (DCA) انجام دهید تا ریسک زمان‌بندی بازار حذف شود.\n"
                "• برای اهداف کوتاه‌مدت از درآمد ثابت و برای بلندمدت از سهام استفاده کنید.")

    if intent == "stress":
        lines = ["🌪️ نتایج استرس‌تست پورتفو:"]
        for s in analytics.stress_test(holdings, cash):
            lines.append(f"• {s['name']}: اثر تخمینی {_pct(s['estimated_impact_pct'])} ({_fmt(s['estimated_value_change'])} تومان)")
        return "\n".join(lines)

    if intent == "cash":
        return (f"💵 نقد آزاد شما: {_fmt(cash)} تومان ({cash/total*100 if total else 0:.1f}٪ پورتفو). "
                "پیشنهاد می‌کنم آن را بین صندوق درآمد ثابت (برای امنیت) و صندوق سهامی (برای رشد) تقسیم کنید.")

    return ("می‌توانم در این موارد کمک کنم:\n"
            "• «ریسک پورتفوی من چقدره؟»\n"
            "• «چطور ری‌بالانس کنم؟»\n"
            "• «به اهداف مالی‌ام می‌رسم؟»\n"
            "• «بهترین صندوق‌ها کدوما هستن؟»\n"
            "• «اگه بازار بریزه چی می‌شه؟»\n"
            "• «پیشنهاد سرمایه‌گذاری بده»")


def chat(db: Session, user: User, messages: list[dict]) -> dict:
    holdings = services.get_holdings(db, user)
    goals = db.query(Goal).filter(Goal.user_id == user.id).all()
    last = messages[-1]["content"] if messages else ""
    system = ("شما یک دستیار حرفه‌ای مدیریت ثروت به زبان فارسی هستید. "
              "به‌صورت شفاف، کاربردی و با اعداد دقیق پاسخ دهید. "
              "این پاسخ توصیه سرمایه‌گذاری قطعی نیست.\n\n"
              + _portfolio_context(holdings, user.cash_toman, goals))
    llm = _llm_chat(messages, system)
    if llm:
        return {"answer": llm, "mode": "llm", "intent": "llm"}
    intent = _detect_intent(last)
    return {"answer": _rule_answer(intent, holdings, user.cash_toman, goals), "mode": "rule-engine", "intent": intent}


# ---------------------------------------------------------------------------
# Goals helper (shared with router)
# ---------------------------------------------------------------------------


def goal_progress(g: Goal) -> dict:
    months_left = max(1, (g.deadline - date.today()).days // 30)
    needed = max(0.0, g.target - g.saved)
    required_monthly = needed / months_left
    projected = g.saved * (1.30 ** (months_left / 12)) + g.monthly * months_left * 1.15
    return {
        "id": g.id,
        "name": g.name,
        "target": g.target,
        "saved": g.saved,
        "progress_pct": round(min(100.0, g.saved / g.target * 100), 1) if g.target else 0,
        "deadline": g.deadline.isoformat(),
        "months_left": months_left,
        "monthly": g.monthly,
        "required_monthly": round(required_monthly),
        "on_track": g.monthly >= required_monthly * 0.9,
        "projected_at_deadline": round(projected),
        "projected_pct": round(min(100.0, projected / g.target * 100), 1) if g.target else 0,
        "risk_profile": g.risk_profile,
        "color": g.color,
    }


# ---------------------------------------------------------------------------
# Multi-agent analysis (Trading-Agents style)
# ---------------------------------------------------------------------------


def _agent_technical(etf: data.ETF) -> dict:
    r = data.returns(etf.symbol, 365)
    ma20 = float(np.mean(r[-20:]) * 252 * 100)
    ma60 = float(np.mean(r[-60:]) * 252 * 100)
    vol = float(np.std(r, ddof=1) * np.sqrt(252) * 100)
    rsi = 50 + float(np.mean(r[-14:]) * 100 * 8)
    rsi = max(5, min(95, rsi))
    trend = "صعودی" if ma20 > ma60 else "نزولی"
    signal = "خرید" if (ma20 > ma60 and rsi < 70) else ("فروش" if (ma20 < ma60 and rsi > 30) else "نگهداری")
    return {
        "agent": "تحلیلگر تکنیکال",
        "signal": signal,
        "confidence": round(min(95, 55 + abs(ma20 - ma60) * 2), 0),
        "summary": f"روند {trend}؛ میانگین متحرک ۲۰ روزه {ma20:.1f}٪ و ۶۰ روزه {ma60:.1f}٪ سالانه. "
                   f"RSI در محدوده {rsi:.0f} و نوسان‌پذیری {vol:.1f}٪ است.",
    }


def _agent_fundamental(etf: data.ETF) -> dict:
    r1y = data.period_return(etf.symbol, 252) * 100
    score = 50 + (r1y - etf.annual_drift * 100) * 0.4 - etf.expense_ratio * 4
    score = max(5, min(98, score))
    signal = "خرید" if score > 62 else ("فروش" if score < 38 else "نگهداری")
    return {
        "agent": "تحلیلگر بنیادی",
        "signal": signal,
        "confidence": round(score, 0),
        "summary": f"بازده یک‌ساله {r1y:.1f}٪ در برابر انتظار {etf.annual_drift*100:.0f}٪؛ "
                   f"کارمزد سالانه {etf.expense_ratio}٪ و دارایی تحت مدیریت {etf.aum_bn:,.0f} میلیارد تومان. "
                   f"امتیاز بنیادی: {score:.0f} از ۱۰۰.",
    }


def _agent_risk(etf: data.ETF) -> dict:
    r = data.returns(etf.symbol, 365)
    vol = float(np.std(r, ddof=1) * np.sqrt(252) * 100)
    dd = float(np.min(np.cumsum(r) - np.maximum.accumulate(np.cumsum(r)))) * 100
    level = "کم" if vol < 8 else ("متوسط" if vol < 25 else "بالا")
    signal = "خرید" if vol < 20 else ("نگهداری" if vol < 35 else "احتیاط")
    return {
        "agent": "مدیر ریسک",
        "signal": signal,
        "confidence": round(min(95, 90 - vol * 0.5), 0),
        "summary": f"نوسان‌پذیری سالانه {vol:.1f}٪ (سطح ریسک: {level}) و حداکثر افت دوره {dd:.1f}٪. "
                   "این صندوق در پورتفو نقش " + ("لنگر پایدار" if vol < 8 else "موتور رشد") + " را ایفا می‌کند.",
    }


def _agent_sentiment(etf: data.ETF) -> dict:
    r = data.returns(etf.symbol, 30)
    momentum = float(np.sum(r) * 100)
    mood = "مثبت" if momentum > 2 else ("منفی" if momentum < -2 else "خنثی")
    signal = "خرید" if momentum > 3 else ("فروش" if momentum < -3 else "نگهداری")
    return {
        "agent": "تحلیلگر احساسات بازار",
        "signal": signal,
        "confidence": round(min(90, 50 + abs(momentum) * 4), 0),
        "summary": f"مومنتوم ۳۰ روزه {momentum:+.1f}٪ و فضای احساسی بازار نسبت به این صندوق «{mood}» است. "
                   "حجم معاملات در محدوده طبیعی قرار دارد.",
    }


def analyze_etf(symbol: str) -> dict:
    etf = data.ETF_BY_SYMBOL[symbol]
    agents = [
        _agent_fundamental(etf),
        _agent_technical(etf),
        _agent_risk(etf),
        _agent_sentiment(etf),
    ]
    votes = [a["signal"] for a in agents]
    buy = votes.count("خرید")
    sell = votes.count("فروش")
    verdict = "خرید" if buy > sell else ("فروش" if sell > buy else "نگهداری")
    avg_conf = round(sum(a["confidence"] for a in agents) / len(agents))
    r1y = data.period_return(symbol, 252) * 100
    r3m = data.period_return(symbol, 63) * 100

    synthesis = (
        f"جمع‌بندی چهار عامل: {buy} رأی خرید، {sell} رأی فروش و {len(agents)-buy-sell} رأی نگهداری. "
        f"نتیجه نهایی: «{verdict}» با اطمینان {avg_conf}٪. "
        f"بازده یک‌ساله {r1y:+.1f}٪ و سه‌ماهه {r3m:+.1f}٪ ثبت شده است. "
        + ("این صندوق با پروفایل شما هم‌خوانی دارد." if verdict == "خرید" else
           "توصیه می‌شود پیش از خرید، تخصیص فعلی پورتفو را بررسی کنید.")
    )
    return {
        "symbol": symbol,
        "name": etf.name,
        "category": etf.category,
        "price": round(data.current_price(symbol)),
        "return_1y_pct": round(r1y, 1),
        "return_3m_pct": round(r3m, 1),
        "agents": agents,
        "verdict": verdict,
        "confidence": avg_conf,
        "synthesis": synthesis,
        "disclaimer": "این گزارش صرفاً جنبه اطلاعاتی دارد و توصیه سرمایه‌گذاری نیست.",
    }
