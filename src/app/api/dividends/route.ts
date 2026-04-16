import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getDividends, getFxRate } from '@/lib/market-data';

export async function GET() {
  const db = getDb();

  try {
    const holdings = db.prepare('SELECT * FROM holdings').all() as {
      id: number; ticker: string; currency: string;
    }[];

    const allDividends: {
      ticker: string;
      exDate: string;
      amount: number;
      currency: string;
      amountAud: number;
      totalAmount: number;
      totalAmountAud: number;
    }[] = [];

    for (const holding of holdings) {
      const transactions = db.prepare(
        'SELECT * FROM transactions WHERE holding_id = ? ORDER BY date ASC',
      ).all(holding.id) as { type: string; quantity: number; date: string }[];

      let qty = 0;
      for (const t of transactions) {
        qty += t.type === 'BUY' ? t.quantity : -t.quantity;
      }
      if (qty <= 0) continue;

      const divs = await getDividends(holding.ticker, transactions[0]?.date);
      const fxRate = holding.currency === 'AUD' ? 1 : await getFxRate(holding.currency, 'AUD');

      for (const div of divs) {
        allDividends.push({
          ticker: holding.ticker,
          exDate: div.exDate,
          amount: div.amount,
          currency: div.currency,
          amountAud: div.amount * fxRate,
          totalAmount: div.amount * qty,
          totalAmountAud: div.amount * qty * fxRate,
        });
      }
    }

    allDividends.sort((a, b) => b.exDate.localeCompare(a.exDate));

    // Aggregate by year/month for charting
    const byMonth = new Map<string, number>();
    for (const d of allDividends) {
      const month = d.exDate.substring(0, 7);
      byMonth.set(month, (byMonth.get(month) ?? 0) + d.totalAmountAud);
    }
    const monthlyChart = Array.from(byMonth.entries())
      .map(([month, amount]) => ({ month, amount: Math.round(amount * 100) / 100 }))
      .sort((a, b) => a.month.localeCompare(b.month));

    return NextResponse.json({ dividends: allDividends, monthlyChart });
  } catch (error) {
    console.error('Dividends error:', error);
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}
