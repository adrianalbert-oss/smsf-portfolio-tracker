'use client';

import { useEffect, useState } from 'react';
import { BenchmarkChart } from '@/components/charts/benchmark-chart';

interface BenchmarkData {
  index: string;
  name: string;
  data: { date: string; value: number }[];
}

export default function BenchmarksPage() {
  const [benchmarks, setBenchmarks] = useState<BenchmarkData[]>([]);
  const [portfolioPerf, setPortfolioPerf] = useState<{ date: string; value: number }[]>([]);
  const [period, setPeriod] = useState('1Y');
  const [loading, setLoading] = useState(true);

  useEffect(() => { loadData(); }, [period]);

  async function loadData() {
    setLoading(true);
    try {
      const [bmRes, perfRes] = await Promise.all([
        fetch(`/api/benchmarks?period=${period}`),
        fetch(`/api/portfolio/performance?period=${period}`),
      ]);
      const bmData = await bmRes.json();
      const perfData = await perfRes.json();
      setBenchmarks(bmData);
      setPortfolioPerf(perfData);
    } catch (error) {
      console.error('Failed to load benchmarks:', error);
    }
    setLoading(false);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Benchmarks</h1>
          <p className="text-sm text-slate-500 mt-1">Compare your portfolio against major indices</p>
        </div>
        <div className="flex gap-1 bg-white rounded-lg border border-slate-200 p-1">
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

      {loading ? (
        <div className="flex items-center justify-center h-96">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600 mx-auto"></div>
            <p className="mt-4 text-slate-500">Loading benchmark data...</p>
          </div>
        </div>
      ) : (
        <>
          <BenchmarkChart benchmarks={benchmarks} portfolioPerformance={portfolioPerf} />

          {/* Summary Table */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-5 border-b border-slate-200">
              <h3 className="text-sm font-medium text-slate-700">Period Returns</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 text-left">
                    <th className="px-5 py-3 font-medium text-slate-500">Index</th>
                    <th className="px-5 py-3 font-medium text-slate-500 text-right">Return</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {portfolioPerf.length > 0 && (
                    <tr className="bg-emerald-50">
                      <td className="px-5 py-3 font-medium text-emerald-700">Your Portfolio</td>
                      <td className="px-5 py-3 text-right font-medium text-emerald-700">
                        {portfolioPerf.length > 1
                          ? `${((portfolioPerf[portfolioPerf.length - 1].value / portfolioPerf[0].value - 1) * 100).toFixed(2)}%`
                          : 'N/A'}
                      </td>
                    </tr>
                  )}
                  {benchmarks.map((bm) => {
                    const lastVal = bm.data[bm.data.length - 1]?.value ?? 0;
                    return (
                      <tr key={bm.index} className="hover:bg-slate-50">
                        <td className="px-5 py-3 font-medium text-slate-700">{bm.name}</td>
                        <td className={`px-5 py-3 text-right font-medium ${lastVal >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                          {lastVal.toFixed(2)}%
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
