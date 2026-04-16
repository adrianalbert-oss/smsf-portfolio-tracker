import { NextResponse } from 'next/server';
import { getDb, seedExampleData } from '@/lib/db';

export async function POST() {
  try {
    const db = getDb();
    seedExampleData(db);
    return NextResponse.json({ success: true, message: 'Example data seeded' });
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}
