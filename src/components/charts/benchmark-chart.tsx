'use client';

import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';

const COLORS = ['#059669', '#0891b2', '#7c3aed', '#dc2626'];

interface BenchmarkData {
  index: string;
  name: string;
  data: { date: string; value: number }[];
}

interface BenchmarkChartProps {
  benchmarks: BenchmarkData[];
  portfolioPerformance?: { date: string; value: number }[];
}

export function BenchmarkChart({ benchmarks, portfolioPerformance }: BenchmarkChartProps) {
  // Merge all data into a single dataset by date
  const dateMap = new Map<string, Record<string, number>>();

  // Add portfolio performance (normalised to %)
  if (portfolioPerformance && portfolioPerformance.length > 0) {
    const startVal = portfolioPerformance[0].value;
    for (const p of portfolioPerformance) {
      const entry = dateMap.get(p.date) || {};
      entry['Portfolio'] = startVal > 0 ? ((p.value / startVal - 1) * 100) : 0;
      dateMap.set(p.date, entry);
    }
  }

  // Add benchmark data
  for (const bm of benchmarks) {
    for (const p of bm.data) {
      const entry = dateMap.get(p.date) || {};
      entry[bm.name] = p.value;
      dateMap.set(p.date, entry);
    }
  }

  const merged = Array.from(dateMap.entries())
    .map(([date, values]) => ({ date, ...values }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const lines = portfolioPerformance ? ['Portfolio', ...benchmarks.map((b) => b.name)] : benchmarks.map((b) => b.name);

  if (merged.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
        <h3 className="text-sm font-medium text-slate-500 mb-4">Benchmark Comparison</h3>
        <div className="h-64 flex items-center justify-center text-slate-400">
          Loading benchmark data...
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
      <h3 className="text-sm font-medium text-slate-500 mb-4">Performance vs Benchmarks (%)</h3>
      <ResponsiveContainer width="100%" height={400}>
        <LineChart data={merged}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis
            dataKey="date"
            tick={{ fontSize: 12 }}
            tickFormatter={(v) => {
              const d = new Date(v);
              return `${d.getDate()}/${d.getMonth() + 1}`;
            }}
            interval="preserveStartEnd"
          />
          <YAxis tick={{ fontSize: 12 }} tickFormatter={(v) => `${v}%`} />
          <Tooltip
            formatter={(value) => [`${Number(value).toFixed(2)}%`]}
            labelFormatter={(label) => new Date(label).toLocaleDateString('en-AU')}
          />
          <Legend />
          {lines.map((name, i) => (
            <Line
              key={name}
              type="monotone"
              dataKey={name}
              stroke={COLORS[i % COLORS.length]}
              strokeWidth={name === 'Portfolio' ? 3 : 1.5}
              dot={false}
              connectNulls
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
