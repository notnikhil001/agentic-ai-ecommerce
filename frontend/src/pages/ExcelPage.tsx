import React, { useState } from 'react';
import { Upload, Download, CheckCircle2, AlertTriangle, FileSpreadsheet } from 'lucide-react';
import { api, getApiErrorMessage } from '../lib/api';
import { useAuth } from '../context/AuthContext';

interface PreviewRow {
  rowNumber: number;
  name: string;
  sku: string;
  category: string;
  price: number;
  availableQuantity: number;
  action: 'CREATE' | 'UPDATE';
}

interface ValidationErrorRow {
  rowNumber: number;
  sku?: string;
  errors: string[];
}

export default function ExcelPage() {
  const { hasRole } = useAuth();
  const canImport = hasRole('ADMIN', 'INVENTORY_MANAGER');

  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [preview, setPreview] = useState<{
    filename: string;
    totalRows: number;
    validCount: number;
    errorCount: number;
    validRows: PreviewRow[];
    errors: ValidationErrorRow[];
  } | null>(null);

  const handleDownload = async (endpoint: string, filename: string) => {
    setError('');
    try {
      const res = await api.get(endpoint, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const handlePreview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError('Please select a .xlsx or .csv file first.');
      return;
    }
    setLoading(true);
    setError('');
    setSuccessMsg('');
    setPreview(null);

    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await api.post('/excel/preview', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setPreview(res.data);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmImport = async () => {
    if (!preview || preview.validRows.length === 0) return;
    setImporting(true);
    setError('');
    try {
      const res = await api.post('/excel/import', { rows: preview.validRows });
      setSuccessMsg(res.data.message);
      setPreview(null);
      setFile(null);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Export Reports */}
      <div className="card p-6">
        <h2 className="text-base font-semibold text-[#1E293B] mb-1">Export Excel Reports (.xlsx)</h2>
        <p className="text-sm text-[#64748B] mb-4">
          Download live snapshots directly from PostgreSQL.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            onClick={() => handleDownload('/excel/export/products', 'veloce-products-export.xlsx')}
            className="btn-secondary justify-start"
          >
            <Download className="w-4 h-4 text-[#2563EB]" /> Export All Products
          </button>
          <button
            onClick={() => handleDownload('/excel/export/inventory', 'veloce-inventory-report.xlsx')}
            className="btn-secondary justify-start"
          >
            <Download className="w-4 h-4 text-[#2563EB]" /> Export Inventory
          </button>
          <button
            onClick={() =>
              handleDownload('/excel/export/inventory?filter=low-stock', 'veloce-low-stock-report.xlsx')
            }
            className="btn-secondary justify-start"
          >
            <Download className="w-4 h-4 text-[#D97706]" /> Low-Stock Report
          </button>
          <button
            onClick={() => handleDownload('/excel/export/sales', 'veloce-sales-report.xlsx')}
            className="btn-secondary justify-start"
          >
            <Download className="w-4 h-4 text-[#16A34A]" /> Export Sales Report
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-md bg-red-50 border border-red-200 text-sm text-[#DC2626]">
          {error}
        </div>
      )}
      {successMsg && (
        <div className="p-3 rounded-md bg-green-50 border border-green-200 text-sm text-[#16A34A] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Import Section */}
      <div className="card p-6">
        <h2 className="text-base font-semibold text-[#1E293B] mb-1">
          Import Products & Inventory (.xlsx or .csv)
        </h2>
        <p className="text-sm text-[#64748B] mb-4">
          Required columns: <code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">name</code>,{' '}
          <code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">sku</code>,{' '}
          <code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">category</code>,{' '}
          <code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">price</code>,{' '}
          <code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">availableQuantity</code>.
          Try uploading <code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">sample-data/sample-inventory.xlsx</code>.
        </p>

        {!canImport ? (
          <div className="p-4 rounded-md bg-slate-50 border border-[#E2E8F0] text-sm text-[#64748B]">
            Your role (Analyst) has read-only access. Sign in as Admin or Inventory Manager to import files.
          </div>
        ) : (
          <form onSubmit={handlePreview} className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
            <label className="flex items-center gap-2 px-4 py-2 border border-dashed border-[#CBD5E1] rounded-md bg-slate-50 hover:bg-slate-100 cursor-pointer text-sm text-[#1E293B]">
              <FileSpreadsheet className="w-4 h-4 text-[#2563EB]" />
              <span>{file ? file.name : 'Choose .xlsx or .csv file'}</span>
              <input
                type="file"
                accept=".xlsx,.csv"
                className="hidden"
                onChange={(e) => {
                  setFile(e.target.files?.[0] || null);
                  setPreview(null);
                  setError('');
                  setSuccessMsg('');
                }}
              />
            </label>
            <button type="submit" disabled={!file || loading} className="btn-primary">
              <Upload className="w-4 h-4" />
              {loading ? 'Validating...' : 'Validate & Preview'}
            </button>
          </form>
        )}

        {/* Preview Results */}
        {preview && (
          <div className="mt-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-md bg-slate-50 border border-[#E2E8F0]">
              <div className="text-sm">
                <strong>{preview.filename}</strong>: {preview.totalRows} rows scanned —{' '}
                <span className="text-[#16A34A] font-medium">{preview.validCount} valid</span>,{' '}
                <span className="text-[#DC2626] font-medium">{preview.errorCount} with errors</span>
              </div>
              {preview.validCount > 0 && (
                <button
                  onClick={handleConfirmImport}
                  disabled={importing}
                  className="btn-primary"
                >
                  {importing ? 'Importing...' : `Confirm & Import ${preview.validCount} Row(s)`}
                </button>
              )}
            </div>

            {preview.errors.length > 0 && (
              <div className="p-4 rounded-md bg-red-50 border border-red-200">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#DC2626] mb-2">
                  <AlertTriangle className="w-4 h-4" /> Validation Errors
                </div>
                <ul className="space-y-1 text-xs text-[#DC2626]">
                  {preview.errors.map((err) => (
                    <li key={err.rowNumber}>
                      Row {err.rowNumber} {err.sku ? `(${err.sku})` : ''}: {err.errors.join(' ')}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {preview.validRows.length > 0 && (
              <div className="overflow-x-auto border border-[#E2E8F0] rounded-md">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 border-b border-[#E2E8F0] text-xs font-semibold text-[#64748B]">
                    <tr>
                      <th className="px-4 py-2.5">Row</th>
                      <th className="px-4 py-2.5">Action</th>
                      <th className="px-4 py-2.5">SKU</th>
                      <th className="px-4 py-2.5">Name</th>
                      <th className="px-4 py-2.5">Category</th>
                      <th className="px-4 py-2.5 text-right">Price</th>
                      <th className="px-4 py-2.5 text-right">Qty</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {preview.validRows.map((r) => (
                      <tr key={r.rowNumber}>
                        <td className="px-4 py-2 text-xs text-[#64748B]">{r.rowNumber}</td>
                        <td className="px-4 py-2">
                          <span
                            className={`px-2 py-0.5 text-xs font-medium rounded ${
                              r.action === 'CREATE'
                                ? 'bg-blue-50 text-[#2563EB]'
                                : 'bg-amber-50 text-[#D97706]'
                            }`}
                          >
                            {r.action}
                          </span>
                        </td>
                        <td className="px-4 py-2 font-mono text-xs">{r.sku}</td>
                        <td className="px-4 py-2 font-medium">{r.name}</td>
                        <td className="px-4 py-2 text-[#64748B]">{r.category}</td>
                        <td className="px-4 py-2 text-right">₹{r.price}</td>
                        <td className="px-4 py-2 text-right">{r.availableQuantity}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
