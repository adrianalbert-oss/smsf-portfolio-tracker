'use client';

import { useState } from 'react';
import { Upload, FileText, CheckCircle2, AlertCircle } from 'lucide-react';

export default function ImportPage() {
  const [file, setFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<{ imported?: number; errors?: string[] } | null>(null);

  async function handleImport() {
    if (!file) return;
    setImporting(true);
    setResult(null);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('/api/import/csv', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      setResult(data);
    } catch (error) {
      setResult({ errors: [String(error)] });
    }
    setImporting(false);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Import CSV</h1>
        <p className="text-sm text-slate-500 mt-1">Import transactions from a broker CSV export</p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-8 shadow-sm">
        <div className="max-w-xl mx-auto text-center">
          <Upload className="h-12 w-12 text-slate-300 mx-auto" />
          <h3 className="mt-4 font-medium text-slate-700">Upload CSV File</h3>
          <p className="mt-2 text-sm text-slate-500">
            Your CSV should contain columns for: <strong>ticker/symbol</strong>, <strong>quantity</strong>,{' '}
            <strong>price</strong>, and <strong>date</strong>.
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Optional columns: type (BUY/SELL), fees/brokerage, notes.
          </p>

          <div className="mt-6">
            <label className="block">
              <input
                type="file"
                accept=".csv"
                onChange={(e) => { setFile(e.target.files?.[0] || null); setResult(null); }}
                className="block w-full text-sm text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-emerald-50 file:text-emerald-700 hover:file:bg-emerald-100"
              />
            </label>
          </div>

          {file && (
            <div className="mt-4 flex items-center justify-center gap-2 text-sm text-slate-600">
              <FileText className="h-4 w-4" />
              {file.name} ({(file.size / 1024).toFixed(1)} KB)
            </div>
          )}

          <button
            onClick={handleImport}
            disabled={!file || importing}
            className="mt-6 px-6 py-2.5 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {importing ? 'Importing...' : 'Import Transactions'}
          </button>
        </div>
      </div>

      {result && (
        <div className={`rounded-xl border p-6 ${result.errors?.length ? 'bg-amber-50 border-amber-200' : 'bg-emerald-50 border-emerald-200'}`}>
          {result.imported !== undefined && result.imported > 0 && (
            <div className="flex items-center gap-2 text-emerald-700">
              <CheckCircle2 className="h-5 w-5" />
              <span className="font-medium">Successfully imported {result.imported} transactions</span>
            </div>
          )}
          {result.errors && result.errors.length > 0 && (
            <div className="mt-2">
              <div className="flex items-center gap-2 text-amber-700">
                <AlertCircle className="h-5 w-5" />
                <span className="font-medium">Some rows had errors:</span>
              </div>
              <ul className="mt-2 text-sm text-amber-600 space-y-1">
                {result.errors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Example CSV format */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
        <h3 className="font-medium text-slate-700 mb-3">Expected CSV Format</h3>
        <pre className="text-xs bg-slate-50 p-4 rounded-lg overflow-x-auto text-slate-600">
{`ticker,type,quantity,price,fees,date,notes
BHP.AX,BUY,100,42.50,9.95,2023-06-15,Initial purchase
AAPL,BUY,30,175.50,0,2023-07-01,US stock
CBA.AX,BUY,80,98.50,9.95,2023-03-20,Bank shares`}
        </pre>
      </div>
    </div>
  );
}
