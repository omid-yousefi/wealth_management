# ثروت‌نگار — Wealth Management Platform

پلتفرم مدیریت ثروت و دستیار هوش مصنوعی پورتفولیو با تمرکز بر **صندوق‌های بورسی (ETF)**.
ترکیبی از بهترین تجربه‌های سه پلتفرم جهانی:

| الهام | قابلیت در ثروت‌نگار |
|---|---|
| **BlackRock Aladdin** | موتور تحلیل ریسک: شارپ، سورتینو، VaR/CVaR، حداکثر افت، بتا، ماتریس همبستگی، مواجهه با عوامل ریسک و استرس‌تست سناریوها |
| **Betterment** | سرمایه‌گذاری هدف‌محور: اهداف مالی با پیش‌بینی پیشرفت، ری‌بالانس خودکار بر اساس پروفایل ریسک |
| **Trading Agents** | دستیار هوش مصنوعی چندعاملی: تحلیل بنیادی، تکنیکال، ریسک و احساسات بازار + چت هوشمند فارسی |

## معماری

```
wealth_management/
├── backend/            # FastAPI + SQLAlchemy + Alembic
│   └── app/
│       ├── data.py         # کاتالوگ ETFها + شبیه‌سازی سری قیمت
│       ├── services.py     # ارزش‌گذاری و سرویس پورتفولیو کاربرمحور
│       ├── analytics.py    # موتور ریسک (Aladdin-style)
│       ├── ai.py           # دستیار فارسی + تحلیل چندعاملی (Trading-Agents-style)
│       └── routers/        # auth / market / portfolio / analytics / goals / ai
├── frontend/           # Next.js 15 + TypeScript + Tailwind + Recharts
│   └── src/app/            # داشبورد، پورتفو، صندوق‌ها، ریسک، اهداف، دستیار، ورود
├── docker-compose.yml  # PostgreSQL + API + Next.js
└── font/               # فونت مدام (ModamFaNum با اعداد فارسی)
```

## اجرا

### راه‌اندازی پیشنهادی (Docker)

```bash
docker compose up --build
```

سرویس‌ها روی `http://localhost:3000` (وب)، `http://localhost:8000/docs` (API) و PostgreSQL پورت 5432 در دسترس‌اند. دیتابیس، migrationها و داده دمو هنگام بالا آمدن سرویس API آماده می‌شوند.

**حساب نمایشی:** `demo@wealth.ir` / `demo1234`

### اجرای محلی بدون Docker (SQLite)

```bash
cd backend
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
DATABASE_URL=sqlite:///./dev.db .venv/bin/alembic upgrade head
DATABASE_URL=sqlite:///./dev.db .venv/bin/python -m app.seed
DATABASE_URL=sqlite:///./dev.db .venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 8000

# ترمینال دوم
cd frontend && npm install && npm run dev   # http://localhost:3000
```

برای اجرای PostgreSQL محلی، `DATABASE_URL` و `JWT_SECRET` را طبق `backend/.env.example` تنظیم کنید. فرانت‌اند درخواست‌های `/api/*` را از طریق Next.js به API پروکسی می‌کند؛ مقدار `API_URL` مقصد پروکسی را در Docker یا محیط‌های دیگر تعیین می‌کند (پیش‌فرض محلی: `http://localhost:8000`). ثبت‌نام/ورود JWT است و داده‌های پرتفوی، اهداف، معاملات و گفتگو برای هر کاربر جدا ذخیره می‌شود.

## حالت LLM (اختیاری)

برای اتصال به مدل زبانی واقعی، متغیرهای محیطی را تنظیم کنید (در غیر این صورت موتور هوشمند داخلی فارسی فعال است):

```bash
export OPENAI_API_KEY=...
export OPENAI_BASE_URL=https://api.openai.com/v1   # یا هر سرویس سازگار با OpenAI
export OPENAI_MODEL=gpt-4o-mini
```

## صفحات

- **داشبورد** — ارزش پورتفو، سود/زیان، نسبت شارپ، نمودار روند، ترکیب دارایی
- **پورتفولیو** — دارایی‌ها با وزن و سود/زیان هر صندوق
- **صندوق‌های بورسی** — ۱۴ صندوق (سهامی، درآمد ثابت، مختلط، طلا) + نمودار قیمت + تحلیل چندعاملی
- **تحلیل ریسک** — شاخص‌های ریسک، ری‌بالانس خودکار، استرس‌تست، ماتریس همبستگی
- **اهداف مالی** — برنامه‌ریزی هدف‌محور با پیش‌بینی پیشرفت
- **دستیار هوشمند** — چت فارسی با آگاهی از پورتفوی شما

> داده‌ها در حال حاضر شبیه‌سازی‌شده‌اند (seed ثابت)؛ در فاز بعد به منبع داده واقعی بازار (TSETMC / رهاورد) متصل می‌شود.
