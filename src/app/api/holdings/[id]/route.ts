import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const db = getDb();
  const holding = db.prepare('SELECT * FROM holdings WHERE id = ?').get(id);
  if (!holding) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }
  const transactions = db.prepare(
    'SELECT * FROM transactions WHERE holding_id = ? ORDER BY date DESC',
  ).all(id);
  return NextResponse.json({ ...holding as object, transactions });
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const db = getDb();
  const body = await request.json();
  const { name, exchange, currency } = body;

  db.prepare(
    'UPDATE holdings SET name = COALESCE(?, name), exchange = COALESCE(?, exchange), currency = COALESCE(?, currency) WHERE id = ?',
  ).run(name, exchange, currency, id);

  return NextResponse.json({ success: true });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const db = getDb();
  db.prepare('DELETE FROM holdings WHERE id = ?').run(id);
  return NextResponse.json({ success: true });
}
