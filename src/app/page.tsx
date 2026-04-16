'use client';

import { useEffect, useState } from 'react';
import { DollarSign, TrendingUp, TrendingDown, Wallet, BarChart3 } from 'lucide-react';
import { StatCard } from '@/components/ui/stat-card';
import { PortfolioChart } from '@/components/charts/portfolio-chart';
import { AllocationChart } from '@/components/charts/allocation-chart';
import { DividendChart } from '@/components/charts/dividend-chart';
import { formatCurrency, formatPercent } from '@/lib/utils';
import Link from 'next/link';

interface PortfolioSummary {
  totalInvested: number;
  totalValue: number;
  totalReturn: number;
  totalReturnPercent: number;
  totalDividendIncome: number;
  dayChange: number;
  dayChangePercent: number;
  holdings: {
    ticker: string;
    name: string;
    currentValueAud: number;
    returnPercent: number;
    changePercent: number;
    unrealisedGainAud: number;
    currency: string;
  }[];
  allocationByTicker: { name: string; value: number; ticker: string }[];
  allocationByCurrency: { name: string; value: number }[];
}

export default function Dashboard() {
  const [summary, setSummary] = useState<PortfolioSummary | null>(null);
  const [performance, setPerformance] = useState<{ date: string; value: number }[]>([]);
  const [dividends, setDividends] = useState<{ month: string; amount: number }[]>([]);
  const [period, setPeriod] = useState<string>('1Y');
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);

  useEffect(() => {
    loadData();
  }, [period]);

  async function loadData() {
    setLoading(true);
    try {
      const [summaryRes, perfRes, divRes] = await Promise.all([
        fetch('/api/portfolio/summary'),
        fetch(`/api/portfolio/performance?period=${period}`),
        fetch('/api/dividends'),
      ]);

      const summaryData = await summaryRes.json();
      const perfData = await perfRes.json();
      const divData = await divRes.json();

      setSummary(summaryData);
      setPerformance(perfData);
      setDividends(divData.monthlyChart || []);
    } catch (error) {
      console.error('Failed to load dashboard:', error);
    } finally {
      setLoading(false);
    }
  }

  async function seedData() {
    setSeeding(true);
    await fetch('/api/seed', { method: 'POST' });
    await loadData();
    setSeeding(false);
  }

  if (loading && !summary) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600 mx-auto"></div>
          <p className="mt-4 text-slate-500">Loading portfolio data...</p>
          <p className="mt-1 text-xs text-slate-400">Fetching live market data (this may take a moment)</p>
        </div>
      </div>
    );
  }

  if (!summary || summary.holdings.length === 0) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <Wallet className="h-12 w-12 text-slate-300 mx-auto" />
          <h2 className="mt-4 text-lg font-semibold text-slate-700">No Holdings Yet</h2>
          <p className="mt-2 text-slate-500">Add your first holding or load example data to get started.</p>
          <div className="mt-6 flex gap-3 justify-center">
            <button
              onClick={seedData}
              disabled={seeding}
              className="px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-50"
            >
              {seeding ? 'Loading...' : 'Load Example Data'}
            </button>
            <Link
              href="/holdings"
              className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50"
            >
              Add Holdings Manually
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Portfolio Dashboard</h1>
          <p className="text-sm text-slate-500 mt-1">All values in AUD</p>
        </div>
        <div className="flex gap-1 bg-white rounded-lg border border-slate-200 p-1">
          {['1M', '3M', '6M', '1Y', 'ALL'].map((p) => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                period === p
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard
          title="Total Value"
          value={formatCurrency(summary.totalValue)}
          icon={Wallet}
        />
        <StatCard
          title="Total Invested"
          value={formatCurrency(summary.totalInvested)}
          icon={DollarSign}
        />
        <StatCard
          title="Total Return"
          value={formatCurrency(summary.totalReturn)}
          subtitle={formatPercent(summary.totalReturnPercent)}
          icon={summary.totalReturn >= 0 ? TrendingUp : TrendingDown}
          trend={summary.totalReturn >= 0 ? 'up' : 'down'}
        />
        <StatCard
          title="Day Change"
          value={formatCurrency(summary.dayChange)}
          subtitle={formatPercent(summary.dayChangePercent)}
          trend={summary.dayChange >= 0 ? 'up' : 'down'}
        />
        <StatCard
          title="Dividend Income"
          value={formatCurrency(summary.totalDividendIncome)}
          icon={BarChart3}
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <PortfolioChart data={performance} />
        <AllocationChart data={summary.allocationByTicker} title="Holdings Allocation" />
      </div>

      <DividendChart data={dividends} />

      {/* Holdings Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-200">
          <h3 className="text-sm font-medium text-slate-700">Holdings Summary</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 text-left">
                <th className="px-5 py-3 font-medium text-slate-500">Ticker</th>
                <th className="px-5 py-3 font-medium text-slate-500">Name</th>
                <th className="px-5 py-3 font-medium text-slate-500 text-right">Value (AUD)</th>
                <th className="px-5 py-3 font-medium text-slate-500 text-right">Gain/Loss</th>
                <th className="px-5 py-3 font-medium text-slate-500 text-right">Return</th>
                <th className="px-5 py-3 font-medium text-slate-500 text-right">Day Change</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {summary.holdings.map((h) => (
                <tr key={h.ticker} className="hover:bg-slate-50">
                  <td className="px-5 py-3">
                    <Link
                      href={`/holdings/${h.ticker}`}
                      className="font-medium text-emerald-600 hover:text-emerald-700"
                    >
                      {h.ticker}
                    </Link>
                  </td>
                  <td className="px-5 py-3 text-slate-600">{h.name}</td>
                  <td className="px-5 py-3 text-right font-medium">{formatCurrency(h.currentValueAud)}</td>
                  <td className={`px-5 py-3 text-right font-medium ${
                    h.unrealisedGainAud >= 0 ? 'text-emerald-600' : 'text-red-600'
                  }`}>
                    {formatCurrency(h.unrealisedGainAud)}
                  </td>
                  <td className={`px-5 py-3 text-right ${
                    h.returnPercent >= 0 ? 'text-emerald-600' : 'text-red-600'
                  }`}>
                    {formatPercent(h.returnPercent)}
                  </td>
                  <td className={`px-5 py-3 text-right ${
                    h.changePercent >= 0 ? 'text-emerald-600' : 'text-red-600'
                  }`}>
                    {formatPercent(h.changePercent)}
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
