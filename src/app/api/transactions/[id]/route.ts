import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const db = getDb();
  const body = await request.json();
  const { type, quantity, price, fees, date, notes } = body;

  db.prepare(
    `UPDATE transactions SET
     type = COALESCE(?, type),
     quantity = COALESCE(?, quantity),
     price = COALESCE(?, price),
     fees = COALESCE(?, fees),
     date = COALESCE(?, date),
     notes = COALESCE(?, notes)
     WHERE id = ?`,
  ).run(type, quantity, price, fees, date, notes, id);

  return NextResponse.json({ success: true });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const db = getDb();
  db.prepare('DELETE FROM transactions WHERE id = ?').run(id);
  return NextResponse.json({ success: true });
}
