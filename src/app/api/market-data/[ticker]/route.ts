import { NextResponse } from 'next/server';
import { getQuote, getHistoricalPrices, getDividends } from '@/lib/market-data';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ ticker: string }> },
) {
  const { ticker } = await params;
  const { searchParams } = new URL(request.url);
  const period = searchParams.get('period') || '1Y';

  let startDate: string;
  const now = new Date();
  switch (period) {
    case '1M': startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]; break;
    case '3M': startDate = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]; break;
    case '6M': startDate = new Date(now.getTime() - 180 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]; break;
    case '1Y': startDate = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]; break;
    default: startDate = '2020-01-01';
  }

  try {
    const [quote, history, dividends] = await Promise.all([
      getQuote(ticker),
      getHistoricalPrices(ticker, startDate),
      getDividends(ticker, startDate),
    ]);

    return NextResponse.json({ quote, history, dividends });
  } catch (error) {
    console.error(`Market data error for ${ticker}:`, error);
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}
