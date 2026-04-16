import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export async function GET(request: Request) {
  const db = getDb();
  const { searchParams } = new URL(request.url);
  const holdingId = searchParams.get('holding_id');

  let transactions;
  if (holdingId) {
    transactions = db.prepare(
      `SELECT t.*, h.ticker, h.name as holding_name
       FROM transactions t JOIN holdings h ON h.id = t.holding_id
       WHERE t.holding_id = ? ORDER BY t.date DESC`,
    ).all(holdingId);
  } else {
    transactions = db.prepare(
      `SELECT t.*, h.ticker, h.name as holding_name
       FROM transactions t JOIN holdings h ON h.id = t.holding_id
       ORDER BY t.date DESC`,
    ).all();
  }
  return NextResponse.json(transactions);
}

export async function POST(request: Request) {
  const db = getDb();
  const body = await request.json();
  const { holding_id, type, quantity, price, fees, date, notes } = body;

  if (!holding_id || !type || !quantity || !price || !date) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
  }

  const result = db.prepare(
    `INSERT INTO transactions (holding_id, type, quantity, price, fees, date, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(holding_id, type, quantity, price, fees || 0, date, notes || null);

  return NextResponse.json({ id: result.lastInsertRowid }, { status: 201 });
}
