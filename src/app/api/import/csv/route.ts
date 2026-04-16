import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export async function POST(request: Request) {
  const db = getDb();

  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;
    if (!file) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }

    const text = await file.text();
    const lines = text.split('\n').filter((l) => l.trim());

    if (lines.length < 2) {
      return NextResponse.json({ error: 'CSV must have a header row and at least one data row' }, { status: 400 });
    }

    const header = lines[0].toLowerCase().split(',').map((h) => h.trim());

    // Expected columns: ticker, type (BUY/SELL), quantity, price, fees, date, notes
    const tickerIdx = header.findIndex((h) => h.includes('ticker') || h.includes('symbol') || h.includes('code'));
    const typeIdx = header.findIndex((h) => h.includes('type') || h.includes('side'));
    const qtyIdx = header.findIndex((h) => h.includes('quantity') || h.includes('qty') || h.includes('units'));
    const priceIdx = header.findIndex((h) => h.includes('price'));
    const feesIdx = header.findIndex((h) => h.includes('fee') || h.includes('commission') || h.includes('brokerage'));
    const dateIdx = header.findIndex((h) => h.includes('date'));
    const notesIdx = header.findIndex((h) => h.includes('note') || h.includes('description'));

    if (tickerIdx === -1 || qtyIdx === -1 || priceIdx === -1 || dateIdx === -1) {
      return NextResponse.json({
        error: 'CSV must contain columns: ticker/symbol, quantity/qty, price, date',
      }, { status: 400 });
    }

    let imported = 0;
    let errors: string[] = [];

    const insertHolding = db.prepare(
      'INSERT OR IGNORE INTO holdings (ticker, currency) VALUES (?, ?)',
    );
    const getHolding = db.prepare('SELECT id FROM holdings WHERE ticker = ?');
    const insertTransaction = db.prepare(
      'INSERT INTO transactions (holding_id, type, quantity, price, fees, date, notes) VALUES (?, ?, ?, ?, ?, ?, ?)',
    );

    const importAll = db.transaction(() => {
      for (let i = 1; i < lines.length; i++) {
        const cols = lines[i].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
        try {
          const ticker = cols[tickerIdx]?.toUpperCase();
          if (!ticker) continue;

          const type = typeIdx >= 0 ? (cols[typeIdx]?.toUpperCase() === 'SELL' ? 'SELL' : 'BUY') : 'BUY';
          const quantity = parseFloat(cols[qtyIdx]);
          const price = parseFloat(cols[priceIdx]);
          const fees = feesIdx >= 0 ? parseFloat(cols[feesIdx]) || 0 : 0;
          const date = cols[dateIdx];
          const notes = notesIdx >= 0 ? cols[notesIdx] : null;

          if (isNaN(quantity) || isNaN(price) || !date) {
            errors.push(`Row ${i + 1}: invalid data`);
            continue;
          }

          const currency = ticker.endsWith('.AX') ? 'AUD' : 'USD';
          insertHolding.run(ticker, currency);
          const holding = getHolding.get(ticker) as { id: number };
          insertTransaction.run(holding.id, type, quantity, price, fees, date, notes);
          imported++;
        } catch (err) {
          errors.push(`Row ${i + 1}: ${String(err)}`);
        }
      }
    });

    importAll();

    return NextResponse.json({ imported, errors: errors.slice(0, 10) });
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}
