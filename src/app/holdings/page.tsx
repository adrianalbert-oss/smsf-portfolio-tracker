'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Plus, Trash2 } from 'lucide-react';
import { formatCurrency, formatPercent } from '@/lib/utils';

interface Holding {
  ticker: string;
  name: string;
  id: number;
  currency: string;
  currentValueAud: number;
  totalCostAud: number;
  unrealisedGainAud: number;
  returnPercent: number;
  quantity: number;
  currentPrice: number;
  avgCostBasis: number;
  dividendYield: number;
  fxRate: number;
  changePercent: number;
}

export default function HoldingsPage() {
  const [holdings, setHoldings] = useState<Holding[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    ticker: '',
    type: 'BUY',
    quantity: '',
    price: '',
    fees: '',
    date: new Date().toISOString().split('T')[0],
    notes: '',
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => { loadHoldings(); }, []);

  async function loadHoldings() {
    setLoading(true);
    try {
      const res = await fetch('/api/portfolio/summary');
      const data = await res.json();
      setHoldings(data.holdings || []);
    } catch (error) {
      console.error('Failed to load holdings:', error);
    }
    setLoading(false);
  }

  async function addTransaction(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const ticker = form.ticker.toUpperCase();
      const currency = ticker.endsWith('.AX') ? 'AUD' : 'USD';

      // Create or get holding
      const holdingRes = await fetch('/api/holdings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ticker, currency }),
      });

      let holdingId: number;
      if (holdingRes.status === 409) {
        // Already exists, find ID
        const allRes = await fetch('/api/holdings');
        const all = await allRes.json();
        holdingId = all.find((h: { ticker: string; id: number }) => h.ticker === ticker)?.id;
      } else {
        const hData = await holdingRes.json();
        holdingId = hData.id;
      }

      // Add transaction
      await fetch('/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          holding_id: holdingId,
          type: form.type,
          quantity: parseFloat(form.quantity),
          price: parseFloat(form.price),
          fees: parseFloat(form.fees) || 0,
          date: form.date,
          notes: form.notes,
        }),
      });

      setForm({ ticker: '', type: 'BUY', quantity: '', price: '', fees: '', date: new Date().toISOString().split('T')[0], notes: '' });
      setShowAdd(false);
      await loadHoldings();
    } catch (error) {
      console.error('Failed to add transaction:', error);
    }
    setSubmitting(false);
  }

  async function deleteHolding(id: number) {
    if (!confirm('Delete this holding and all its transactions?')) return;
    await fetch(`/api/holdings/${id}`, { method: 'DELETE' });
    await loadHoldings();
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900">Holdings</h1>
        <button
          onClick={() => setShowAdd(!showAdd)}
          className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700"
        >
          <Plus className="h-4 w-4" />
          Add Transaction
        </button>
      </div>

      {/* Add Transaction Form */}
      {showAdd && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
          <h3 className="font-medium text-slate-700 mb-4">New Transaction</h3>
          <form onSubmit={addTransaction} className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Ticker</label>
              <input
                type="text"
                placeholder="e.g. BHP.AX or AAPL"
                value={form.ticker}
                onChange={(e) => setForm({ ...form, ticker: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Type</label>
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500"
              >
                <option value="BUY">Buy</option>
                <option value="SELL">Sell</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Quantity</label>
              <input
                type="number"
                step="any"
                placeholder="100"
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Price per Share</label>
              <input
                type="number"
                step="any"
                placeholder="42.50"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Brokerage/Fees</label>
              <input
                type="number"
                step="any"
                placeholder="9.95"
                value={form.fees}
                onChange={(e) => setForm({ ...form, fees: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Date</label>
              <input
                type="date"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Notes</label>
              <input
                type="text"
                placeholder="Optional"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-50 text-sm"
              >
                {submitting ? 'Adding...' : 'Add'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Holdings Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 text-left">
                <th className="px-5 py-3 font-medium text-slate-500">Ticker</th>
                <th className="px-5 py-3 font-medium text-slate-500">Name</th>
                <th className="px-5 py-3 font-medium text-slate-500 text-right">Qty</th>
                <th className="px-5 py-3 font-medium text-slate-500 text-right">Avg Cost</th>
                <th className="px-5 py-3 font-medium text-slate-500 text-right">Price</th>
                <th className="px-5 py-3 font-medium text-slate-500 text-right">Value (AUD)</th>
                <th className="px-5 py-3 font-medium text-slate-500 text-right">Gain/Loss</th>
                <th className="px-5 py-3 font-medium text-slate-500 text-right">Return</th>
                <th className="px-5 py-3 font-medium text-slate-500 text-right">Yield</th>
                <th className="px-5 py-3 font-medium text-slate-500 text-right">FX</th>
                <th className="px-5 py-3 font-medium text-slate-500"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {holdings.map((h) => (
                <tr key={h.ticker} className="hover:bg-slate-50">
                  <td className="px-5 py-3">
                    <Link href={`/holdings/${h.ticker}`} className="font-medium text-emerald-600 hover:text-emerald-700">
                      {h.ticker}
                    </Link>
                  </td>
                  <td className="px-5 py-3 text-slate-600">{h.name}</td>
                  <td className="px-5 py-3 text-right">{h.quantity}</td>
                  <td className="px-5 py-3 text-right">{formatCurrency(h.avgCostBasis, h.currency)}</td>
                  <td className="px-5 py-3 text-right">{formatCurrency(h.currentPrice, h.currency)}</td>
                  <td className="px-5 py-3 text-right font-medium">{formatCurrency(h.currentValueAud)}</td>
                  <td className={`px-5 py-3 text-right font-medium ${h.unrealisedGainAud >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                    {formatCurrency(h.unrealisedGainAud)}
                  </td>
                  <td className={`px-5 py-3 text-right ${h.returnPercent >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                    {formatPercent(h.returnPercent)}
                  </td>
                  <td className="px-5 py-3 text-right">{h.dividendYield.toFixed(1)}%</td>
                  <td className="px-5 py-3 text-right text-slate-400 text-xs">
                    {h.currency !== 'AUD' ? `${h.fxRate.toFixed(4)}` : '-'}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <button
                      onClick={() => deleteHolding(h.id)}
                      className="text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
