import React, { useState } from 'react';
import { Send, Sparkles, Download, AlertTriangle } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { api, getApiErrorMessage } from '../lib/api';
import { PromptResponse } from '../types';

const EXAMPLE_PROMPTS = [
  'Add a new product called Air Max with SKU AM001 and price 5999.',
  'Increase stock of SKU AM001 by 20 units.',
  'Show all products with stock below 10.',
  'Create a sales dashboard for the last 7 days.',
  'Which are the top 5 selling products?',
  'Delete product with SKU AM001.',
];

const COLORS = ['#2563EB', '#16A34A', '#D97706', '#64748B', '#0EA5E9'];

interface HistoryItem {
  id: string;
  prompt: string;
  response?: PromptResponse;
  error?: string;
}

export default function AssistantPage() {
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<HistoryItem[]>([]);

  const executePrompt = async (text: string, confirmed = false) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setLoading(true);
    try {
      const res = await api.post<PromptResponse>('/prompts/execute', {
        prompt: trimmed,
        confirmed,
      });
      setHistory((prev) => [
        { id: String(Date.now()), prompt: trimmed, response: res.data },
        ...prev,
      ]);
      if (!confirmed) setPrompt('');
    } catch (err) {
      setHistory((prev) => [
        { id: String(Date.now()), prompt: trimmed, error: getApiErrorMessage(err) },
        ...prev,
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    executePrompt(prompt, false);
  };

  const handleDownload = async (downloadUrl: string) => {
    try {
      const cleanPath = downloadUrl.replace(/^\/api/, '');
      const res = await api.get(cleanPath, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'veloce-report.xlsx');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      alert(getApiErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      {/* Prompt Input Card */}
      <div className="card p-6">
        <div className="flex items-center gap-2 mb-2">
          <Sparkles className="w-5 h-5 text-[#2563EB]" />
          <h2 className="text-base font-semibold text-[#1E293B]">
            Natural-Language Admin & Dashboard Assistant
          </h2>
        </div>
        <p className="text-sm text-[#64748B] mb-4">
          Manage products, adjust inventory, export Excel reports, or generate live charts using plain English. All actions respect your role permissions.
        </p>

        <form onSubmit={handleSubmit} className="flex gap-2">
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder='e.g. "Show top 5 selling products" or "Increase stock of SKU VEL-FTW-001 by 10 units"'
            className="input-field flex-1"
          />
          <button type="submit" disabled={loading || !prompt.trim()} className="btn-primary shrink-0">
            <Send className="w-4 h-4" />
            {loading ? 'Running...' : 'Run'}
          </button>
        </form>

        <div className="mt-4">
          <div className="text-xs font-medium text-[#64748B] mb-2">Try an example:</div>
          <div className="flex flex-wrap gap-1.5">
            {EXAMPLE_PROMPTS.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => setPrompt(ex)}
                className="px-2.5 py-1 text-xs bg-slate-50 hover:bg-blue-50 text-[#1E293B] hover:text-[#2563EB] border border-[#E2E8F0] rounded-md transition-colors"
              >
                {ex}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Results Feed */}
      <div className="space-y-4">
        {history.map((item) => (
          <div key={item.id} className="card p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
              <div className="text-sm font-medium text-[#1E293B]">“{item.prompt}”</div>
              {item.response && (
                <span className="px-2 py-0.5 text-xs rounded bg-slate-100 text-[#64748B]">
                  {item.response.engine === 'llm' ? 'LLM Parser' : 'Deterministic Engine'}
                </span>
              )}
            </div>

            {item.error && (
              <div className="p-3 rounded-md bg-red-50 border border-red-200 text-sm text-[#DC2626]">
                {item.error}
              </div>
            )}

            {item.response && (
              <>
                <p className="text-sm text-[#1E293B]">{item.response.message}</p>

                {item.response.requiresConfirmation && (
                  <div className="p-3 rounded-md bg-amber-50 border border-amber-200 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs text-[#D97706]">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>Destructive action requires explicit confirmation.</span>
                    </div>
                    <button
                      onClick={() => executePrompt(item.prompt, true)}
                      disabled={loading}
                      className="btn-danger px-3 py-1.5 text-xs"
                    >
                      Confirm & Execute
                    </button>
                  </div>
                )}

                {item.response.downloadUrl && (
                  <div>
                    <button
                      onClick={() => handleDownload(item.response!.downloadUrl!)}
                      className="btn-secondary"
                    >
                      <Download className="w-4 h-4 text-[#2563EB]" /> Download Excel Report
                    </button>
                  </div>
                )}

                {item.response.summaryCards && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {item.response.summaryCards.map((c) => (
                      <div key={c.label} className="p-3 rounded-md bg-slate-50 border border-[#E2E8F0]">
                        <div className="text-xs text-[#64748B]">{c.label}</div>
                        <div className="text-lg font-semibold text-[#1E293B] mt-0.5">{c.value}</div>
                      </div>
                    ))}
                  </div>
                )}

                {item.response.chart && item.response.chart.data.length > 0 && (
                  <div className="p-4 rounded-md border border-[#E2E8F0] bg-white">
                    <h3 className="text-xs font-semibold text-[#64748B] uppercase mb-3">
                      {item.response.chart.title}
                    </h3>
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        {item.response.chart.type === 'line' ? (
                          <LineChart data={item.response.chart.data}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                            <XAxis dataKey={item.response.chart.xKey} tick={{ fontSize: 11 }} />
                            <YAxis tick={{ fontSize: 11 }} />
                            <Tooltip />
                            <Line
                              type="monotone"
                              dataKey={item.response.chart.yKey}
                              stroke="#2563EB"
                              strokeWidth={2}
                            />
                          </LineChart>
                        ) : item.response.chart.type === 'pie' ? (
                          <PieChart>
                            <Pie
                              data={item.response.chart.data}
                              dataKey={item.response.chart.yKey}
                              nameKey={item.response.chart.xKey}
                              cx="50%"
                              cy="50%"
                              innerRadius={45}
                              outerRadius={85}
                              label
                            >
                              {item.response.chart.data.map((_, idx) => (
                                <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                              ))}
                            </Pie>
                            <Tooltip />
                          </PieChart>
                        ) : (
                          <BarChart data={item.response.chart.data}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                            <XAxis dataKey={item.response.chart.xKey} tick={{ fontSize: 11 }} />
                            <YAxis tick={{ fontSize: 11 }} />
                            <Tooltip />
                            <Bar
                              dataKey={item.response.chart.yKey}
                              fill="#2563EB"
                              radius={[4, 4, 0, 0]}
                            />
                          </BarChart>
                        )}
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}

                {item.response.table && item.response.table.rows.length > 0 && (
                  <div className="overflow-x-auto border border-[#E2E8F0] rounded-md">
                    <table className="w-full text-sm text-left">
                      <thead className="bg-slate-50 border-b border-[#E2E8F0] text-xs font-semibold text-[#64748B]">
                        <tr>
                          {item.response.table.columns.map((col) => (
                            <th key={col} className="px-4 py-2">
                              {col}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2E8F0]">
                        {item.response.table.rows.map((row, rIdx) => (
                          <tr key={rIdx}>
                            {item.response!.table!.columns.map((col) => (
                              <td key={col} className="px-4 py-2 text-xs text-[#1E293B]">
                                {row[col]}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
