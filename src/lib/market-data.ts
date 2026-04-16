import YahooFinance from 'yahoo-finance2';
import { getDb } from './db';

// yahoo-finance2 v3 requires instantiation
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const yf = new (YahooFinance as any)({ suppressNotices: ['yahooSurvey'] });

const QUOTE_CACHE_MINUTES = 15;
const HISTORICAL_CACHE_HOURS = 24;

export interface Quote {
  price: number;
  changePercent: number;
  dayHigh: number;
  dayLow: number;
  volume: number;
  marketCap: number;
  name: string;
  currency: string;
  exchange: string;
}

export interface HistoricalPrice {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface Dividend {
  exDate: string;
  amount: number;
  currency: string;
}

export async function getQuote(ticker: string): Promise<Quote | null> {
  const db = getDb();

  // Check cache
  const cached = db.prepare(
    `SELECT * FROM quote_cache WHERE ticker = ?
     AND cached_at > datetime('now', ?)`,
  ).get(ticker, `-${QUOTE_CACHE_MINUTES} minutes`) as Record<string, unknown> | undefined;

  if (cached) {
    return {
      price: cached.price as number,
      changePercent: cached.change_percent as number,
      dayHigh: cached.day_high as number,
      dayLow: cached.day_low as number,
      volume: cached.volume as number,
      marketCap: cached.market_cap as number,
      name: cached.name as string,
      currency: cached.currency as string,
      exchange: cached.exchange as string,
    };
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const result: any = await yf.quote(ticker);
    const quote: Quote = {
      price: result.regularMarketPrice ?? 0,
      changePercent: result.regularMarketChangePercent ?? 0,
      dayHigh: result.regularMarketDayHigh ?? 0,
      dayLow: result.regularMarketDayLow ?? 0,
      volume: result.regularMarketVolume ?? 0,
      marketCap: result.marketCap ?? 0,
      name: result.shortName ?? result.longName ?? ticker,
      currency: result.currency ?? 'USD',
      exchange: result.exchange ?? '',
    };

    db.prepare(
      `INSERT OR REPLACE INTO quote_cache
       (ticker, price, change_percent, day_high, day_low, volume, market_cap, name, currency, exchange, cached_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`,
    ).run(
      ticker, quote.price, quote.changePercent, quote.dayHigh, quote.dayLow,
      quote.volume, quote.marketCap, quote.name, quote.currency, quote.exchange,
    );

    return quote;
  } catch (error) {
    console.error(`Failed to fetch quote for ${ticker}:`, error);
    // Return stale cache if available
    const stale = db.prepare('SELECT * FROM quote_cache WHERE ticker = ?').get(ticker) as Record<string, unknown> | undefined;
    if (stale) {
      return {
        price: stale.price as number,
        changePercent: stale.change_percent as number,
        dayHigh: stale.day_high as number,
        dayLow: stale.day_low as number,
        volume: stale.volume as number,
        marketCap: stale.market_cap as number,
        name: stale.name as string,
        currency: stale.currency as string,
        exchange: stale.exchange as string,
      };
    }
    return null;
  }
}

export async function getHistoricalPrices(
  ticker: string,
  period1: string,
  period2?: string,
): Promise<HistoricalPrice[]> {
  const db = getDb();
  const endDate = period2 || new Date().toISOString().split('T')[0];

  // Check cache
  const cached = db.prepare(
    `SELECT * FROM market_data_cache
     WHERE ticker = ? AND date >= ? AND date <= ?
     AND cached_at > datetime('now', ?)
     ORDER BY date ASC`,
  ).all(ticker, period1, endDate, `-${HISTORICAL_CACHE_HOURS} hours`) as Record<string, unknown>[];

  if (cached.length > 5) {
    return cached.map((row) => ({
      date: row.date as string,
      open: row.open as number,
      high: row.high as number,
      low: row.low as number,
      close: row.close as number,
      volume: row.volume as number,
    }));
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const result: any[] = await yf.historical(ticker, {
      period1,
      period2: endDate,
      interval: '1d',
    });

    const insert = db.prepare(
      `INSERT OR REPLACE INTO market_data_cache
       (ticker, date, open, high, low, close, volume, cached_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))`,
    );

    const insertAll = db.transaction(() => {
      for (const row of result) {
        const dateStr = row.date instanceof Date
          ? row.date.toISOString().split('T')[0]
          : String(row.date).split('T')[0];
        insert.run(ticker, dateStr, row.open, row.high, row.low, row.close, row.volume);
      }
    });
    insertAll();

    return result.map((row) => {
      const dateStr = row.date instanceof Date
        ? row.date.toISOString().split('T')[0]
        : String(row.date).split('T')[0];
      return {
        date: dateStr,
        open: row.open ?? 0,
        high: row.high ?? 0,
        low: row.low ?? 0,
        close: row.close ?? 0,
        volume: row.volume ?? 0,
      };
    });
  } catch (error) {
    console.error(`Failed to fetch historical data for ${ticker}:`, error);
    const allCached = db.prepare(
      `SELECT * FROM market_data_cache WHERE ticker = ? AND date >= ? AND date <= ? ORDER BY date ASC`,
    ).all(ticker, period1, endDate) as Record<string, unknown>[];
    return allCached.map((row) => ({
      date: row.date as string,
      open: row.open as number,
      high: row.high as number,
      low: row.low as number,
      close: row.close as number,
      volume: row.volume as number,
    }));
  }
}

export async function getDividends(ticker: string, startDate?: string): Promise<Dividend[]> {
  const db = getDb();
  const start = startDate || '2020-01-01';

  // Check cache
  const cached = db.prepare(
    `SELECT * FROM dividend_cache
     WHERE ticker = ? AND ex_date >= ?
     AND cached_at > datetime('now', ?)
     ORDER BY ex_date ASC`,
  ).all(ticker, start, `-${HISTORICAL_CACHE_HOURS} hours`) as Record<string, unknown>[];

  if (cached.length > 0) {
    return cached.map((row) => ({
      exDate: row.ex_date as string,
      amount: row.amount as number,
      currency: row.currency as string,
    }));
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const result: any[] = await yf.historical(ticker, {
      period1: start,
      events: 'dividends',
    });

    const insert = db.prepare(
      `INSERT OR REPLACE INTO dividend_cache (ticker, ex_date, amount, currency, cached_at)
       VALUES (?, ?, ?, ?, datetime('now'))`,
    );

    const quote = await getQuote(ticker);
    const currency = quote?.currency ?? 'USD';

    const insertAll = db.transaction(() => {
      for (const row of result) {
        const dateStr = row.date instanceof Date
          ? row.date.toISOString().split('T')[0]
          : String(row.date).split('T')[0];
        insert.run(ticker, dateStr, row.dividends ?? row.amount ?? 0, currency);
      }
    });
    insertAll();

    return result.map((row) => {
      const dateStr = row.date instanceof Date
        ? row.date.toISOString().split('T')[0]
        : String(row.date).split('T')[0];
      return {
        exDate: dateStr,
        amount: row.dividends ?? row.amount ?? 0,
        currency,
      };
    });
  } catch (error) {
    console.error(`Failed to fetch dividends for ${ticker}:`, error);
    const allCached = db.prepare(
      `SELECT * FROM dividend_cache WHERE ticker = ? AND ex_date >= ? ORDER BY ex_date ASC`,
    ).all(ticker, start) as Record<string, unknown>[];
    return allCached.map((row) => ({
      exDate: row.ex_date as string,
      amount: row.amount as number,
      currency: row.currency as string,
    }));
  }
}

export async function getFxRate(from: string, to: string): Promise<number> {
  if (from === to) return 1;

  const db = getDb();
  const today = new Date().toISOString().split('T')[0];

  // Check cache
  const cached = db.prepare(
    `SELECT rate FROM fx_rates_cache
     WHERE from_currency = ? AND to_currency = ? AND date = ?
     AND cached_at > datetime('now', '-1 hours')`,
  ).get(from, to, today) as { rate: number } | undefined;

  if (cached) return cached.rate;

  try {
    const ticker = `${from}${to}=X`;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const result: any = await yf.quote(ticker);
    const rate = result.regularMarketPrice ?? 1;

    db.prepare(
      `INSERT OR REPLACE INTO fx_rates_cache (from_currency, to_currency, date, rate, cached_at)
       VALUES (?, ?, ?, ?, datetime('now'))`,
    ).run(from, to, today, rate);

    return rate;
  } catch (error) {
    console.error(`Failed to fetch FX rate ${from}/${to}:`, error);
    const reverse = db.prepare(
      `SELECT rate FROM fx_rates_cache WHERE from_currency = ? AND to_currency = ?
       ORDER BY date DESC LIMIT 1`,
    ).get(to, from) as { rate: number } | undefined;
    if (reverse) return 1 / reverse.rate;
    return 1;
  }
}

export async function getMultipleQuotes(tickers: string[]): Promise<Map<string, Quote>> {
  const results = new Map<string, Quote>();
  const promises = tickers.map(async (ticker) => {
    const quote = await getQuote(ticker);
    if (quote) results.set(ticker, quote);
  });
  await Promise.all(promises);
  return results;
}
