# SMSF Portfolio Tracker

A personal portfolio tracking web app for Australian (ASX) and international share markets. Track performance, dividends, and benchmark against major indices — all with automatic AUD conversion.

## Features

- **Portfolio Management** — Add holdings with multiple transactions per ticker, track cost basis (FIFO)
- **Live Market Data** — Real-time quotes and historical prices via Yahoo Finance
- **Portfolio Calculations** — Unrealised P&L, % return, dividend income, dividend yield
- **Benchmarking** — Compare performance against ASX 200, S&P 500, and NASDAQ
- **Currency Handling** — Automatic USD/AUD conversion using live FX rates
- **Visualisations** — Portfolio value over time, allocation pie chart, dividend income bar chart
- **CSV Import** — Import transactions from broker CSV exports
- **Data Caching** — SQLite-backed cache to avoid API rate limits

## Tech Stack

- **Frontend**: Next.js 15, React, Tailwind CSS, Recharts
- **Backend**: Next.js API Routes
- **Database**: SQLite (via better-sqlite3)
- **Market Data**: yahoo-finance2

## Quick Start

```bash
# Install dependencies
npm install

# Run development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and click "Load Example Data" to populate with sample holdings.

## Project Structure

```
src/
├── app/
│   ├── api/              # API routes
│   │   ├── holdings/     # CRUD for holdings
│   │   ├── transactions/ # CRUD for transactions
│   │   ├── portfolio/    # Summary & performance
│   │   ├── benchmarks/   # Index comparisons
│   │   ├── dividends/    # Dividend history
│   │   ├── market-data/  # Price & dividend data
│   │   ├── import/       # CSV import
│   │   └── seed/         # Load example data
│   ├── holdings/         # Holdings list & detail pages
│   ├── benchmarks/       # Benchmark comparison page
│   ├── dividends/        # Dividend income page
│   └── import/           # CSV import page
├── components/
│   ├── charts/           # Recharts components
│   ├── layout/           # Sidebar navigation
│   └── ui/               # Reusable UI components
└── lib/
    ├── db.ts             # SQLite database setup & schema
    ├── market-data.ts    # Yahoo Finance integration & caching
    ├── portfolio.ts      # Portfolio calculations & XIRR
    └── utils.ts          # Formatting utilities
```

## Database

SQLite database (`portfolio.db`) is created automatically on first run. Tables:

- `holdings` — Ticker, name, exchange, currency
- `transactions` — Buy/sell with quantity, price, fees, date
- `market_data_cache` — Historical price cache
- `dividend_cache` — Dividend history cache
- `fx_rates_cache` — Exchange rate cache
- `quote_cache` — Current quote cache

## CSV Import Format

```csv
ticker,type,quantity,price,fees,date,notes
BHP.AX,BUY,100,42.50,9.95,2023-06-15,Initial purchase
AAPL,BUY,30,175.50,0,2023-07-01,US stock
```

Required columns: `ticker/symbol`, `quantity/qty`, `price`, `date`
Optional: `type` (BUY/SELL), `fees/brokerage`, `notes`

## Environment Variables

No API keys required. Yahoo Finance data is fetched via the `yahoo-finance2` library which uses public endpoints.

See `.env.example` for optional configuration.

## Notes

- ASX tickers must use the `.AX` suffix (e.g., `BHP.AX`, `CBA.AX`)
- All portfolio totals are displayed in AUD
- Market data is cached (quotes: 15 min, historical: 24 hours, FX: 1 hour)
- Single-user app — no authentication required
