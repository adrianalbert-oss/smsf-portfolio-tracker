'use client';

import { useEffect, useState } from 'react';
import { DividendChart } from '@/components/charts/dividend-chart';
import { formatCurrency } from '@/lib/utils';

interface DividendEntry {
  ticker: string;
  exDate: string;
  amount: number;
  currency: string;
  amountAud: number;
  totalAmount: number;
  totalAmountAud: number;
}

export default function DividendsPage() {
  const [dividends, setDividends] = useState<DividendEntry[]>([]);
  const [monthlyChart, setMonthlyChart] = useState<{ month: string; amount: number }[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/dividends')
      .then((r) => r.json())
      .then((data) => {
        setDividends(data.dividends || []);
        setMonthlyChart(data.monthlyChart || []);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const totalDividends = dividends.reduce((sum, d) => sum + d.totalAmountAud, 0);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Dividends</h1>
        <p className="text-sm text-slate-500 mt-1">
          Total dividend income: <span className="font-semibold text-emerald-600">{formatCurrency(totalDividends)}</span>
        </p>
      </div>

      <DividendChart data={monthlyChart} title="Monthly Dividend Income (AUD)" />

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-200">
          <h3 className="text-sm font-medium text-slate-700">Dividend History</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 text-left">
                <th className="px-5 py-3 font-medium text-slate-500">Date</th>
                <th className="px-5 py-3 font-medium text-slate-500">Ticker</th>
                <th className="px-5 py-3 font-medium text-slate-500 text-right">Per Share</th>
                <th className="px-5 py-3 font-medium text-slate-500 text-right">Total</th>
                <th className="px-5 py-3 font-medium text-slate-500 text-right">Total (AUD)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {dividends.map((d, i) => (
                <tr key={i} className="hover:bg-slate-50">
                  <td className="px-5 py-3">{new Date(d.exDate).toLocaleDateString('en-AU')}</td>
                  <td className="px-5 py-3 font-medium">{d.ticker}</td>
                  <td className="px-5 py-3 text-right">{formatCurrency(d.amount, d.currency)}</td>
                  <td className="px-5 py-3 text-right">{formatCurrency(d.totalAmount, d.currency)}</td>
                  <td className="px-5 py-3 text-right font-medium text-emerald-600">
                    {formatCurrency(d.totalAmountAud)}
                  </td>
                </tr>
              ))}
              {dividends.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-slate-400">No dividends recorded</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
