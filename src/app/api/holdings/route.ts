import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export async function GET() {
  const db = getDb();
  const holdings = db.prepare(`
    SELECT h.*,
      COALESCE(SUM(CASE WHEN t.type = 'BUY' THEN t.quantity ELSE -t.quantity END), 0) as total_quantity,
      COUNT(t.id) as transaction_count
    FROM holdings h
    LEFT JOIN transactions t ON t.holding_id = h.id
    GROUP BY h.id
    ORDER BY h.ticker
  `).all();
  return NextResponse.json(holdings);
}

export async function POST(request: Request) {
  const db = getDb();
  const body = await request.json();
  const { ticker, name, exchange, currency } = body;

  if (!ticker) {
    return NextResponse.json({ error: 'Ticker is required' }, { status: 400 });
  }

  try {
    const result = db.prepare(
      'INSERT INTO holdings (ticker, name, exchange, currency) VALUES (?, ?, ?, ?)',
    ).run(ticker.toUpperCase(), name || null, exchange || null, currency || 'AUD');

    return NextResponse.json({ id: result.lastInsertRowid, ticker: ticker.toUpperCase() }, { status: 201 });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('UNIQUE')) {
      return NextResponse.json({ error: 'Holding already exists' }, { status: 409 });
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
