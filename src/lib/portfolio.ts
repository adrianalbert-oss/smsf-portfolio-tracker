import { getDb } from './db';
import { getQuote, getFxRate, getDividends, getHistoricalPrices, type Quote } from './market-data';

export interface HoldingWithDetails {
  id: number;
  ticker: string;
  name: string;
  exchange: string;
  currency: string;
  quantity: number;
  avgCostBasis: number;
  totalCost: number;
  totalFees: number;
  currentPrice: number;
  currentValue: number;
  currentValueAud: number;
  totalCostAud: number;
  unrealisedGain: number;
  unrealisedGainAud: number;
  returnPercent: number;
  dividendIncome: number;
  dividendIncomeAud: number;
  dividendYield: number;
  fxRate: number;
  changePercent: number;
  transactions: Transaction[];
}

export interface Transaction {
  id: number;
  holdingId: number;
  type: 'BUY' | 'SELL';
  quantity: number;
  price: number;
  fees: number;
  date: string;
  notes: string;
}

export interface PortfolioSummary {
  totalInvested: number;
  totalValue: number;
  totalReturn: number;
  totalReturnPercent: number;
  totalDividendIncome: number;
  dayChange: number;
  dayChangePercent: number;
  holdings: HoldingWithDetails[];
  allocationByTicker: { name: string; value: number; ticker: string }[];
  allocationByCurrency: { name: string; value: number }[];
}

export async function getPortfolioSummary(): Promise<PortfolioSummary> {
  const db = getDb();

  const holdings = db.prepare('SELECT * FROM holdings ORDER BY ticker').all() as {
    id: number; ticker: string; name: string; exchange: string; currency: string;
  }[];

  const holdingDetails: HoldingWithDetails[] = [];

  for (const holding of holdings) {
    const transactions = db.prepare(
      'SELECT * FROM transactions WHERE holding_id = ? ORDER BY date ASC',
    ).all(holding.id) as Transaction[];

    // Calculate position
    let totalQuantity = 0;
    let totalCostBasis = 0;
    let totalFees = 0;

    for (const txn of transactions) {
      if (txn.type === 'BUY') {
        totalQuantity += txn.quantity;
        totalCostBasis += txn.quantity * txn.price;
        totalFees += txn.fees;
      } else {
        totalQuantity -= txn.quantity;
        // Reduce cost basis proportionally (FIFO simplified)
        const avgCost = totalCostBasis / (totalQuantity + txn.quantity);
        totalCostBasis -= txn.quantity * avgCost;
      }
    }

    if (totalQuantity <= 0) continue;

    const avgCostBasis = totalCostBasis / totalQuantity;

    // Fetch market data
    const quote = await getQuote(holding.ticker);
    const fxRate = holding.currency === 'AUD' ? 1 : await getFxRate(holding.currency, 'AUD');

    const currentPrice = quote?.price ?? 0;
    const currentValue = currentPrice * totalQuantity;
    const currentValueAud = currentValue * fxRate;
    const totalCostAud = (totalCostBasis + totalFees) * fxRate;
    const unrealisedGain = currentValue - totalCostBasis - totalFees;
    const unrealisedGainAud = unrealisedGain * fxRate;
    const returnPercent = totalCostBasis > 0 ? (unrealisedGain / (totalCostBasis + totalFees)) * 100 : 0;

    // Dividends
    const earliestDate = transactions[0]?.date ?? '2020-01-01';
    const divs = await getDividends(holding.ticker, earliestDate);
    const dividendIncome = divs.reduce((sum, d) => sum + d.amount * totalQuantity, 0);
    const dividendIncomeAud = dividendIncome * fxRate;
    const dividendYield = currentValue > 0
      ? (divs.filter(d => d.exDate >= new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0])
          .reduce((sum, d) => sum + d.amount, 0) / currentPrice) * 100
      : 0;

    holdingDetails.push({
      id: holding.id,
      ticker: holding.ticker,
      name: quote?.name ?? holding.name ?? holding.ticker,
      exchange: quote?.exchange ?? holding.exchange ?? '',
      currency: holding.currency,
      quantity: totalQuantity,
      avgCostBasis,
      totalCost: totalCostBasis + totalFees,
      totalFees,
      currentPrice,
      currentValue,
      currentValueAud,
      totalCostAud,
      unrealisedGain,
      unrealisedGainAud,
      returnPercent,
      dividendIncome,
      dividendIncomeAud,
      dividendYield,
      fxRate,
      changePercent: quote?.changePercent ?? 0,
      transactions,
    });
  }

  const totalInvested = holdingDetails.reduce((sum, h) => sum + h.totalCostAud, 0);
  const totalValue = holdingDetails.reduce((sum, h) => sum + h.currentValueAud, 0);
  const totalReturn = totalValue - totalInvested;
  const totalReturnPercent = totalInvested > 0 ? (totalReturn / totalInvested) * 100 : 0;
  const totalDividendIncome = holdingDetails.reduce((sum, h) => sum + h.dividendIncomeAud, 0);
  const dayChange = holdingDetails.reduce(
    (sum, h) => sum + (h.currentValueAud * (h.changePercent / 100) / (1 + h.changePercent / 100)),
    0,
  );
  const dayChangePercent = totalValue > 0 ? (dayChange / (totalValue - dayChange)) * 100 : 0;

  const allocationByTicker = holdingDetails.map((h) => ({
    name: h.name,
    value: h.currentValueAud,
    ticker: h.ticker,
  }));

  const currencyMap = new Map<string, number>();
  for (const h of holdingDetails) {
    currencyMap.set(h.currency, (currencyMap.get(h.currency) ?? 0) + h.currentValueAud);
  }
  const allocationByCurrency = Array.from(currencyMap.entries()).map(([name, value]) => ({ name, value }));

  return {
    totalInvested,
    totalValue,
    totalReturn,
    totalReturnPercent,
    totalDividendIncome,
    dayChange,
    dayChangePercent,
    holdings: holdingDetails,
    allocationByTicker,
    allocationByCurrency,
  };
}

export async function getPortfolioPerformance(
  period: '1M' | '3M' | '6M' | '1Y' | 'ALL' = '1Y',
): Promise<{ date: string; value: number }[]> {
  const db = getDb();
  const now = new Date();
  let startDate: Date;

  switch (period) {
    case '1M': startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000); break;
    case '3M': startDate = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000); break;
    case '6M': startDate = new Date(now.getTime() - 180 * 24 * 60 * 60 * 1000); break;
    case '1Y': startDate = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000); break;
    case 'ALL': startDate = new Date('2020-01-01'); break;
  }

  const holdings = db.prepare('SELECT * FROM holdings').all() as {
    id: number; ticker: string; currency: string;
  }[];

  const startStr = startDate.toISOString().split('T')[0];

  // Fetch historical data for all holdings
  const historicalMap = new Map<string, Map<string, number>>();
  for (const holding of holdings) {
    const prices = await getHistoricalPrices(holding.ticker, startStr);
    const priceMap = new Map<string, number>();
    for (const p of prices) {
      priceMap.set(p.date, p.close);
    }
    historicalMap.set(holding.ticker, priceMap);
  }

  // Get all unique dates
  const allDates = new Set<string>();
  for (const priceMap of historicalMap.values()) {
    for (const date of priceMap.keys()) {
      allDates.add(date);
    }
  }

  const sortedDates = Array.from(allDates).sort();

  // Calculate portfolio value per date
  const performance: { date: string; value: number }[] = [];
  let lastPrices = new Map<string, number>();

  for (const date of sortedDates) {
    let totalValue = 0;

    for (const holding of holdings) {
      const transactions = db.prepare(
        'SELECT * FROM transactions WHERE holding_id = ? AND date <= ? ORDER BY date ASC',
      ).all(holding.id, date) as Transaction[];

      let qty = 0;
      for (const txn of transactions) {
        qty += txn.type === 'BUY' ? txn.quantity : -txn.quantity;
      }

      if (qty <= 0) continue;

      const priceMap = historicalMap.get(holding.ticker);
      const price = priceMap?.get(date) ?? lastPrices.get(holding.ticker) ?? 0;
      lastPrices.set(holding.ticker, price);

      const fxRate = holding.currency === 'AUD' ? 1 : await getFxRate(holding.currency, 'AUD');
      totalValue += qty * price * fxRate;
    }

    if (totalValue > 0) {
      performance.push({ date, value: Math.round(totalValue * 100) / 100 });
    }
  }

  return performance;
}

export async function getBenchmarkPerformance(
  index: string,
  period: '1M' | '3M' | '6M' | '1Y' | 'ALL' = '1Y',
): Promise<{ date: string; value: number }[]> {
  const now = new Date();
  let startDate: Date;

  switch (period) {
    case '1M': startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000); break;
    case '3M': startDate = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000); break;
    case '6M': startDate = new Date(now.getTime() - 180 * 24 * 60 * 60 * 1000); break;
    case '1Y': startDate = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000); break;
    case 'ALL': startDate = new Date('2020-01-01'); break;
  }

  const prices = await getHistoricalPrices(index, startDate.toISOString().split('T')[0]);
  if (prices.length === 0) return [];

  // Normalise to percentage return from start
  const startPrice = prices[0].close;
  return prices.map((p) => ({
    date: p.date,
    value: Math.round(((p.close / startPrice - 1) * 100) * 100) / 100,
  }));
}

// XIRR calculation for annualised return
export function calculateXIRR(
  cashflows: { date: Date; amount: number }[],
): number {
  if (cashflows.length < 2) return 0;

  const daysBetween = (d1: Date, d2: Date) =>
    (d2.getTime() - d1.getTime()) / (365.25 * 24 * 60 * 60 * 1000);

  const xnpv = (rate: number) => {
    const d0 = cashflows[0].date;
    return cashflows.reduce(
      (sum, cf) => sum + cf.amount / Math.pow(1 + rate, daysBetween(d0, cf.date)),
      0,
    );
  };

  // Newton's method
  let rate = 0.1;
  for (let i = 0; i < 100; i++) {
    const npv = xnpv(rate);
    const d0 = cashflows[0].date;
    const dnpv = cashflows.reduce(
      (sum, cf) => {
        const t = daysBetween(d0, cf.date);
        return sum - t * cf.amount / Math.pow(1 + rate, t + 1);
      },
      0,
    );
    if (Math.abs(dnpv) < 1e-10) break;
    const newRate = rate - npv / dnpv;
    if (Math.abs(newRate - rate) < 1e-7) break;
    rate = newRate;
  }

  return Math.round(rate * 10000) / 100;
}
