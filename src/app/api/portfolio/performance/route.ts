import { NextResponse } from 'next/server';
import { getPortfolioPerformance } from '@/lib/portfolio';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const period = (searchParams.get('period') || '1Y') as '1M' | '3M' | '6M' | '1Y' | 'ALL';

  try {
    const performance = await getPortfolioPerformance(period);
    return NextResponse.json(performance);
  } catch (error) {
    console.error('Portfolio performance error:', error);
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}
