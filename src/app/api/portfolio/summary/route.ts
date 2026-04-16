import { NextResponse } from 'next/server';
import { getPortfolioSummary } from '@/lib/portfolio';

export async function GET() {
  try {
    const summary = await getPortfolioSummary();
    return NextResponse.json(summary);
  } catch (error) {
    console.error('Portfolio summary error:', error);
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}
