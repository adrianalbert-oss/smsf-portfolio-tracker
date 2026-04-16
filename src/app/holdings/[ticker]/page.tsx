'use client';

import { useEffect, useState, use } from 'react';
import { ArrowLeft, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { formatCurrency, formatPercent } from '@/lib/utils';
import { StatCard } from '@/components/ui/stat-card';

interface StockData {
  quote: {
    price: number;
    changePercent: number;
    dayHigh: number;
    dayLow: number;
    volume: number;
    marketCap: number;
    name: string;
    currency: string;
    exchange: string;
  } | null;
  history: { date: string; close: number }[];
  dividends: { exDate: string; amount: number }[];
}

interface HoldingInfo {
  ticker: string;
  name: string;
  currency: string;
  quantity: number;
  avgCostBasis: number;
  totalCost: number;
  currentPrice: number;
  currentValue: number;
  currentValueAud: number;
  unrealisedGainAud: number;
  returnPercent: number;
  dividendIncomeAud: number;
  fxRate: number;
}

export default function StockPage({ params }: { params: Promise<{ ticker: string }> }) {
  const { ticker } = use(params);
  const decodedTicker = decodeURIComponent(ticker);
  const [stockData, setStockData] = useState<StockData | null>(null);
  const [holdingInfo, setHoldingInfo] = useState<HoldingInfo | null>(null);
  const [transactions, setTransactions] = useState<{
    id: number; type: string; quantity: number; price: number; fees: number; date: string; notes: string;
  }[]>([]);
  const [period, setPeriod] = useState('1Y');
  const [loading, setLoading] = useState(true);

  useEffect(() => { loadData(); }, [period, decodedTicker]);

  async function loadData() {
    setLoading(true);
    try {
      const [marketRes, portfolioRes, txnRes] = await Promise.all([
        fetch(`/api/market-data/${encodeURIComponent(decodedTicker)}?period=${period}`),
        fetch('/api/portfolio/summary'),
        fetch('/api/transactions'),
      ]);

      const marketData = await marketRes.json();
      setStockData(marketData);

      const portfolioData = await portfolioRes.json();
      const holding = portfolioData.holdings?.find((h: { ticker: string }) => h.ticker === decodedTicker);
      setHoldingInfo(holding || null);

      const txnData = await txnRes.json();
      setTransactions(txnData.filter((t: { ticker: string }) => t.ticker === decodedTicker));
    } catch (error) {
      console.error('Failed to load stock data:', error);
    }
    setLoading(false);
  }

  async function deleteTransaction(id: number) {
    if (!confirm('Delete this transaction?')) return;
    await fetch(`/api/transactions/${id}`, { method: 'DELETE' });
    await loadData();
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600"></div>
      </div>
    );
  }

  const quote = stockData?.quote;
  const currency = quote?.currency || holdingInfo?.currency || 'AUD';

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/holdings" className="text-slate-400 hover:text-slate-600">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{decodedTicker}</h1>
          <p className="text-sm text-slate-500">{quote?.name || holdingInfo?.name} &middot; {quote?.exchange}</p>
        </div>
        <div className="ml-auto flex gap-1 bg-white rounded-lg border border-slate-200 p-1">
          {['1M', '3M', '6M', '1Y', 'ALL'].map((p) => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md ${
                period === p ? 'bg-emerald-600 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {/* Price and Stats */}
      {quote && (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
          <StatCard
            title="Current Price"
            value={formatCurrency(quote.price, currency)}
            subtitle={formatPercent(quote.changePercent)}
            trend={quote.changePercent >= 0 ? 'up' : 'down'}
          />
          {holdingInfo && (
            <>
              <StatCard title="Quantity" value={String(holdingInfo.quantity)} />
              <StatCard
                title="Market Value"
                value={formatCurrency(holdingInfo.currentValueAud)}
                subtitle={currency !== 'AUD' ? `${formatCurrency(holdingInfo.currentValue, currency)} @ ${holdingInfo.fxRate.toFixed(4)}` : undefined}
              />
              <StatCard
                title="Unrealised P&L"
                value={formatCurrency(holdingInfo.unrealisedGainAud)}
                subtitle={formatPercent(holdingInfo.returnPercent)}
                trend={holdingInfo.unrealisedGainAud >= 0 ? 'up' : 'down'}
              />
              <StatCard title="Avg Cost" value={formatCurrency(holdingInfo.avgCostBasis, currency)} />
              <StatCard title="Dividends" value={formatCurrency(holdingInfo.dividendIncomeAud)} />
            </>
          )}
        </div>
      )}

      {/* Price Chart */}
      {stockData?.history && stockData.history.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
          <h3 className="text-sm font-medium text-slate-500 mb-4">Price History ({currency})</h3>
          <ResponsiveContainer width="100%" height={350}>
            <LineChart data={stockData.history}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 12 }}
                tickFormatter={(v) => { const d = new Date(v); return `${d.getDate()}/${d.getMonth() + 1}`; }}
                interval="preserveStartEnd"
              />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip
                formatter={(value) => [formatCurrency(Number(value), currency), 'Price']}
                labelFormatter={(label) => new Date(label).toLocaleDateString('en-AU')}
              />
              <Line type="monotone" dataKey="close" stroke="#059669" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Transactions */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-200">
          <h3 className="text-sm font-medium text-slate-700">Transaction History</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 text-left">
                <th className="px-5 py-3 font-medium text-slate-500">Date</th>
                <th className="px-5 py-3 font-medium text-slate-500">Type</th>
                <th className="px-5 py-3 font-medium text-slate-500 text-right">Qty</th>
                <th className="px-5 py-3 font-medium text-slate-500 text-right">Price</th>
                <th className="px-5 py-3 font-medium text-slate-500 text-right">Fees</th>
                <th className="px-5 py-3 font-medium text-slate-500 text-right">Total</th>
                <th className="px-5 py-3 font-medium text-slate-500">Notes</th>
                <th className="px-5 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {transactions.map((t) => (
                <tr key={t.id} className="hover:bg-slate-50">
                  <td className="px-5 py-3">{new Date(t.date).toLocaleDateString('en-AU')}</td>
                  <td className="px-5 py-3">
                    <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                      t.type === 'BUY' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                    }`}>
                      {t.type}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-right">{t.quantity}</td>
                  <td className="px-5 py-3 text-right">{formatCurrency(t.price, currency)}</td>
                  <td className="px-5 py-3 text-right">{formatCurrency(t.fees, currency)}</td>
                  <td className="px-5 py-3 text-right font-medium">
                    {formatCurrency(t.quantity * t.price + t.fees, currency)}
                  </td>
                  <td className="px-5 py-3 text-slate-500">{t.notes || '-'}</td>
                  <td className="px-5 py-3">
                    <button onClick={() => deleteTransaction(t.id)} className="text-slate-400 hover:text-red-600">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
              {transactions.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-5 py-8 text-center text-slate-400">No transactions found</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Dividend History */}
      {stockData?.dividends && stockData.dividends.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-5 border-b border-slate-200">
            <h3 className="text-sm font-medium text-slate-700">Dividend History</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 text-left">
                  <th className="px-5 py-3 font-medium text-slate-500">Ex-Date</th>
                  <th className="px-5 py-3 font-medium text-slate-500 text-right">Amount per Share</th>
                  {holdingInfo && (
                    <th className="px-5 py-3 font-medium text-slate-500 text-right">Total ({currency})</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stockData.dividends.map((d, i) => (
                  <tr key={i} className="hover:bg-slate-50">
                    <td className="px-5 py-3">{new Date(d.exDate).toLocaleDateString('en-AU')}</td>
                    <td className="px-5 py-3 text-right">{formatCurrency(d.amount, currency)}</td>
                    {holdingInfo && (
                      <td className="px-5 py-3 text-right font-medium text-emerald-600">
                        {formatCurrency(d.amount * holdingInfo.quantity, currency)}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
