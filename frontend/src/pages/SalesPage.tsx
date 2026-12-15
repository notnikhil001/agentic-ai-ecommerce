import React, { useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { api, getApiErrorMessage } from '../lib/api';
import { Product, Sale } from '../types';
import { useAuth } from '../context/AuthContext';

interface SalesReport {
  periodDays: number;
  summary: {
    totalRevenue: number;
    totalUnits: number;
    totalOrders: number;
    averageOrderValue: number;
    estimatedProfit: number;
  };
  dailyTrend: Array<{ date: string; revenue: number; units: number; orders: number }>;
  byCategory: Array<{ category: string; revenue: number; units: number }>;
  topProducts: Array<{
    productId: string;
    name: string;
    sku: string;
    category: string;
    revenue: number;
    units: number;
  }>;
}

export default function SalesPage() {
  const { hasRole } = useAuth();
  const canRecordSale = hasRole('ADMIN', 'INVENTORY_MANAGER');

  const [days, setDays] = useState(30);
  const [report, setReport] = useState<SalesReport | null>(null);
  const [sales, setSales] = useState<Sale[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [saleProductId, setSaleProductId] = useState('');
  const [saleQty, setSaleQty] = useState('1');
  const [customerName, setCustomerName] = useState('');
  const [channel, setChannel] = useState('D2C Web');
  const [saving, setSaving] = useState(false);

  const loadSalesData = async () => {
    setLoading(true);
    setError('');
    try {
      const [repRes, listRes, prodRes] = await Promise.all([
        api.get('/sales/report', { params: { days } }),
        api.get('/sales', { params: { days, limit: 25 } }),
        api.get('/products', { params: { limit: 100 } }),
      ]);
      setReport(repRes.data);
      setSales(listRes.data.data);
      setProducts(prodRes.data.data);
      if (!saleProductId && prodRes.data.data.length > 0) {
        setSaleProductId(prodRes.data.data[0].id);
      }
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSalesData();
  }, [days]);

  const handleRecordSale = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.post('/sales', {
        productId: saleProductId,
        quantitySold: Number(saleQty),
        customerName: customerName || undefined,
        channel,
      });
      setShowModal(false);
      setCustomerName('');
      setSaleQty('1');
      loadSalesData();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-[#64748B]">Timeframe:</span>
          {[7, 30, 90, 365].map((d) => (
            <button
              key={d}
              onClick={() => setDays(d)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md ${
                days === d ? 'bg-[#2563EB] text-white' : 'text-[#64748B] hover:bg-slate-100'
              }`}
            >
              Last {d} days
            </button>
          ))}
        </div>

        {canRecordSale && (
          <button onClick={() => setShowModal(true)} className="btn-primary">
            <Plus className="w-4 h-4" /> Record Sale
          </button>
        )}
      </div>

      {error && (
        <div className="p-3 rounded-md bg-red-50 border border-red-200 text-sm text-[#DC2626]">
          {error}
        </div>
      )}

      {loading || !report ? (
        <div className="card p-8 text-center text-sm text-[#64748B]">Loading sales analytics...</div>
      ) : (
        <>
          {/* KPI Row */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="card p-4">
              <div className="text-xs text-[#64748B]">Revenue</div>
              <div className="text-lg font-semibold text-[#1E293B] mt-1">
                ₹{report.summary.totalRevenue.toLocaleString('en-IN')}
              </div>
            </div>
            <div className="card p-4">
              <div className="text-xs text-[#64748B]">Est. Profit</div>
              <div className="text-lg font-semibold text-[#16A34A] mt-1">
                ₹{report.summary.estimatedProfit.toLocaleString('en-IN')}
              </div>
            </div>
            <div className="card p-4">
              <div className="text-xs text-[#64748B]">Orders</div>
              <div className="text-lg font-semibold text-[#1E293B] mt-1">
                {report.summary.totalOrders}
              </div>
            </div>
            <div className="card p-4">
              <div className="text-xs text-[#64748B]">Units Sold</div>
              <div className="text-lg font-semibold text-[#1E293B] mt-1">
                {report.summary.totalUnits}
              </div>
            </div>
            <div className="card p-4">
              <div className="text-xs text-[#64748B]">Avg Order Value</div>
              <div className="text-lg font-semibold text-[#1E293B] mt-1">
                ₹{report.summary.averageOrderValue.toLocaleString('en-IN')}
              </div>
            </div>
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="card p-5">
              <h2 className="text-sm font-semibold text-[#1E293B] mb-4">Daily Revenue Trend</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={report.dailyTrend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                    <Tooltip />
                    <Line type="monotone" dataKey="revenue" stroke="#2563EB" strokeWidth={2} dot={{ r: 3 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card p-5">
              <h2 className="text-sm font-semibold text-[#1E293B] mb-4">Revenue by Category</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={report.byCategory}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="category" tick={{ fontSize: 12, fill: '#64748B' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                    <Tooltip />
                    <Bar dataKey="revenue" fill="#16A34A" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Top Products & Recent Orders */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="card overflow-hidden">
              <div className="px-4 py-3 border-b border-[#E2E8F0]">
                <h2 className="text-sm font-semibold text-[#1E293B]">Top Selling Products</h2>
              </div>
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-[#E2E8F0] text-xs font-semibold text-[#64748B]">
                  <tr>
                    <th className="px-4 py-2.5">Product</th>
                    <th className="px-4 py-2.5 text-right">Units</th>
                    <th className="px-4 py-2.5 text-right">Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {report.topProducts.map((tp) => (
                    <tr key={tp.productId}>
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-[#1E293B]">{tp.name}</div>
                        <div className="text-xs text-[#64748B] font-mono">{tp.sku}</div>
                      </td>
                      <td className="px-4 py-2.5 text-right">{tp.units}</td>
                      <td className="px-4 py-2.5 text-right font-medium">
                        ₹{tp.revenue.toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="card overflow-hidden">
              <div className="px-4 py-3 border-b border-[#E2E8F0]">
                <h2 className="text-sm font-semibold text-[#1E293B]">Recent Orders</h2>
              </div>
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-[#E2E8F0] text-xs font-semibold text-[#64748B]">
                  <tr>
                    <th className="px-4 py-2.5">Order</th>
                    <th className="px-4 py-2.5">Product</th>
                    <th className="px-4 py-2.5 text-right">Qty</th>
                    <th className="px-4 py-2.5 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {sales.slice(0, 10).map((s) => (
                    <tr key={s.id}>
                      <td className="px-4 py-2.5">
                        <div className="font-mono text-xs">{s.orderNumber}</div>
                        <div className="text-xs text-[#64748B]">
                          {new Date(s.orderDate).toLocaleDateString()}
                        </div>
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="text-[#1E293B] truncate max-w-[180px]">{s.product.name}</div>
                        <div className="text-xs text-[#64748B]">{s.channel}</div>
                      </td>
                      <td className="px-4 py-2.5 text-right">{s.quantitySold}</td>
                      <td className="px-4 py-2.5 text-right font-medium">
                        ₹{s.revenue.toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Record Sale Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="card w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-[#1E293B]">Record New Sale</h2>
              <button onClick={() => setShowModal(false)} className="text-[#64748B]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleRecordSale} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-[#64748B] mb-1">Product</label>
                <select
                  value={saleProductId}
                  onChange={(e) => setSaleProductId(e.target.value)}
                  className="input-field"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.sku} — {p.name} (Stock: {p.availableQuantity})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#64748B] mb-1">Quantity Sold</label>
                <input
                  type="number"
                  min="1"
                  required
                  value={saleQty}
                  onChange={(e) => setSaleQty(e.target.value)}
                  className="input-field"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#64748B] mb-1">Customer Name</label>
                <input
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Optional"
                  className="input-field"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#64748B] mb-1">Channel</label>
                <select
                  value={channel}
                  onChange={(e) => setChannel(e.target.value)}
                  className="input-field"
                >
                  <option value="D2C Web">D2C Web</option>
                  <option value="Mobile App">Mobile App</option>
                  <option value="Marketplace">Marketplace</option>
                  <option value="B2B Direct">B2B Direct</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="btn-primary">
                  {saving ? 'Recording...' : 'Record Sale'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
