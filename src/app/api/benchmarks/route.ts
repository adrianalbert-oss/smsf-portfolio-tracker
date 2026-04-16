import { NextResponse } from 'next/server';
import { getBenchmarkPerformance } from '@/lib/portfolio';

const BENCHMARKS: Record<string, string> = {
  '^AXJO': 'ASX 200',
  '^GSPC': 'S&P 500',
  '^IXIC': 'NASDAQ',
};

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const period = (searchParams.get('period') || '1Y') as '1M' | '3M' | '6M' | '1Y' | 'ALL';
  const index = searchParams.get('index');

  try {
    if (index) {
      const data = await getBenchmarkPerformance(index, period);
      return NextResponse.json({ index, name: BENCHMARKS[index] || index, data });
    }

    // Return all benchmarks
    const results = await Promise.all(
      Object.entries(BENCHMARKS).map(async ([ticker, name]) => {
        const data = await getBenchmarkPerformance(ticker, period);
        return { index: ticker, name, data };
      }),
    );

    return NextResponse.json(results);
  } catch (error) {
    console.error('Benchmark error:', error);
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}
