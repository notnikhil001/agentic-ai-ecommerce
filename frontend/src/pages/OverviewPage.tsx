import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Package,
  Boxes,
  AlertTriangle,
  IndianRupee,
  Bot,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { api, getApiErrorMessage } from '../lib/api';

interface DashboardData {
  kpis: {
    totalProducts: number;
    totalUnits: number;
    inventoryValue: number;
    lowStockCount: number;
    outOfStockCount: number;
    revenue30d: number;
    totalRevenueAll: number;
    orders30d: number;
    activeAgentsCount: number;
  };
  lowStockAlerts: Array<{
    id: string;
    name: string;
    sku: string;
    availableQuantity: number;
    reorderLevel: number;
  }>;
  recentMovements: Array<{
    id: string;
    type: string;
    quantityChange: number;
    newQty: number;
    reason?: string;
    createdAt: string;
    product: { name: string; sku: string };
  }>;
  inventoryByCategory: Array<{ category: string; units: number; value: number }>;
  monthlyRevenue: Array<{ month: string; revenue: number; orders: number }>;
}

const CHART_COLORS = ['#2563EB', '#16A34A', '#D97706', '#64748B'];

export default function OverviewPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/dashboard');
      setData(res.data);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="card p-5 h-28 animate-pulse bg-slate-100" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="card p-6 text-center">
        <p className="text-sm text-[#DC2626] mb-3">{error || 'Unable to load dashboard'}</p>
        <button onClick={loadDashboard} className="btn-secondary">
          <RefreshCw className="w-4 h-4" /> Retry
        </button>
      </div>
    );
  }

  const { kpis } = data;

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-[#64748B]">30-Day Revenue</span>
            <IndianRupee className="w-4 h-4 text-[#2563EB]" />
          </div>
          <div className="text-2xl font-semibold text-[#1E293B] mt-2">
            ₹{kpis.revenue30d.toLocaleString('en-IN')}
          </div>
          <div className="text-xs text-[#64748B] mt-1">{kpis.orders30d} completed orders</div>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-[#64748B]">Catalog & Stock</span>
            <Package className="w-4 h-4 text-[#16A34A]" />
          </div>
          <div className="text-2xl font-semibold text-[#1E293B] mt-2">
            {kpis.totalProducts} SKUs
          </div>
          <div className="text-xs text-[#64748B] mt-1">
            {kpis.totalUnits.toLocaleString('en-IN')} units (₹{kpis.inventoryValue.toLocaleString('en-IN')})
          </div>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-[#64748B]">Stock Alerts</span>
            <AlertTriangle className="w-4 h-4 text-[#D97706]" />
          </div>
          <div className="text-2xl font-semibold text-[#1E293B] mt-2">
            {kpis.lowStockCount + kpis.outOfStockCount}
          </div>
          <div className="text-xs text-[#64748B] mt-1">
            {kpis.outOfStockCount} out of stock, {kpis.lowStockCount} low stock
          </div>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-[#64748B]">Active AI Agents</span>
            <Bot className="w-4 h-4 text-[#2563EB]" />
          </div>
          <div className="text-2xl font-semibold text-[#1E293B] mt-2">
            {kpis.activeAgentsCount}
          </div>
          <div className="text-xs text-[#64748B] mt-1">Connected via JSON API & MCP</div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="card p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-[#1E293B]">Monthly Revenue</h2>
            <Link to="/sales" className="text-xs font-medium text-[#2563EB] hover:underline flex items-center gap-1">
              View full analytics <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.monthlyRevenue}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 12, fill: '#64748B' }} />
                <Tooltip />
                <Bar dataKey="revenue" fill="#2563EB" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-[#1E293B]">Inventory by Category</h2>
            <Boxes className="w-4 h-4 text-[#64748B]" />
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.inventoryByCategory}
                  dataKey="units"
                  nameKey="category"
                  cx="50%"
                  cy="50%"
                  innerRadius={45}
                  outerRadius={80}
                  paddingAngle={3}
                >
                  {data.inventoryByCategory.map((_, idx) => (
                    <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-2 gap-2 mt-2">
            {data.inventoryByCategory.map((c, idx) => (
              <div key={c.category} className="flex items-center gap-2 text-xs text-[#64748B]">
                <span
                  className="w-2.5 h-2.5 rounded-sm shrink-0"
                  style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                />
                <span className="truncate">{c.category} ({c.units})</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#1E293B]">Low & Out-of-Stock Alerts</h2>
            <Link to="/inventory" className="text-xs font-medium text-[#2563EB] hover:underline">
              Manage stock
            </Link>
          </div>
          <div className="divide-y divide-[#E2E8F0]">
            {data.lowStockAlerts.length === 0 ? (
              <div className="p-6 text-sm text-[#64748B] text-center">All products are well stocked.</div>
            ) : (
              data.lowStockAlerts.map((item) => (
                <div key={item.id} className="px-5 py-3 flex items-center justify-between text-sm">
                  <div>
                    <div className="font-medium text-[#1E293B]">{item.name}</div>
                    <div className="text-xs text-[#64748B]">{item.sku}</div>
                  </div>
                  <span
                    className={`px-2 py-0.5 text-xs font-medium rounded ${
                      item.availableQuantity === 0
                        ? 'bg-red-50 text-[#DC2626]'
                        : 'bg-amber-50 text-[#D97706]'
                    }`}
                  >
                    {item.availableQuantity === 0
                      ? 'Out of stock'
                      : `${item.availableQuantity} left (reorder ${item.reorderLevel})`}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="card overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#1E293B]">Recent Inventory Movements</h2>
            <Link to="/inventory" className="text-xs font-medium text-[#2563EB] hover:underline">
              View history
            </Link>
          </div>
          <div className="divide-y divide-[#E2E8F0]">
            {data.recentMovements.length === 0 ? (
              <div className="p-6 text-sm text-[#64748B] text-center">No recent movements.</div>
            ) : (
              data.recentMovements.map((m) => (
                <div key={m.id} className="px-5 py-3 flex items-center justify-between text-sm">
                  <div className="min-w-0 pr-3">
                    <div className="font-medium text-[#1E293B] truncate">{m.product.name}</div>
                    <div className="text-xs text-[#64748B] truncate">
                      {m.product.sku} • {m.reason || m.type}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div
                      className={`text-xs font-semibold ${
                        m.quantityChange >= 0 ? 'text-[#16A34A]' : 'text-[#DC2626]'
                      }`}
                    >
                      {m.quantityChange >= 0 ? `+${m.quantityChange}` : m.quantityChange}
                    </div>
                    <div className="text-xs text-[#64748B]">New: {m.newQty}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
