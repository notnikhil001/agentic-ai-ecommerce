import React, { useEffect, useState } from 'react';
import { SlidersHorizontal, ArrowUpDown, X } from 'lucide-react';
import { api, getApiErrorMessage } from '../lib/api';
import { InventoryMovement, Product } from '../types';
import { useAuth } from '../context/AuthContext';

export default function InventoryPage() {
  const { hasRole } = useAuth();
  const canAdjust = hasRole('ADMIN', 'INVENTORY_MANAGER');

  const [items, setItems] = useState<Product[]>([]);
  const [summary, setSummary] = useState({
    totalSkus: 0,
    totalUnits: 0,
    inventoryValue: 0,
    lowStockCount: 0,
    outOfStockCount: 0,
  });
  const [movements, setMovements] = useState<InventoryMovement[]>([]);
  const [filter, setFilter] = useState<'all' | 'low-stock' | 'out-of-stock' | 'healthy'>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [adjustTarget, setAdjustTarget] = useState<Product | null>(null);
  const [adjustType, setAdjustType] = useState<'ADD' | 'REDUCE' | 'SET'>('ADD');
  const [adjustQty, setAdjustQty] = useState('10');
  const [adjustReason, setAdjustReason] = useState('');
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [invRes, movRes] = await Promise.all([
        api.get('/inventory', { params: { filter } }),
        api.get('/inventory/movements', { params: { limit: 25 } }),
      ]);
      setItems(invRes.data.data);
      setSummary(invRes.data.summary);
      setMovements(movRes.data.data);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [filter]);

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget) return;
    setSaving(true);
    setError('');
    setSuccessMsg('');
    try {
      const res = await api.post('/inventory/adjust', {
        productId: adjustTarget.id,
        type: adjustType,
        quantity: Number(adjustQty),
        reason: adjustReason || undefined,
      });
      setSuccessMsg(res.data.message);
      setAdjustTarget(null);
      setAdjustReason('');
      loadData();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card p-4">
          <div className="text-xs font-medium text-[#64748B]">Total Units</div>
          <div className="text-xl font-semibold text-[#1E293B] mt-1">
            {summary.totalUnits.toLocaleString('en-IN')}
          </div>
        </div>
        <div className="card p-4">
          <div className="text-xs font-medium text-[#64748B]">Inventory Value</div>
          <div className="text-xl font-semibold text-[#1E293B] mt-1">
            ₹{summary.inventoryValue.toLocaleString('en-IN')}
          </div>
        </div>
        <div className="card p-4">
          <div className="text-xs font-medium text-[#D97706]">Low Stock SKUs</div>
          <div className="text-xl font-semibold text-[#D97706] mt-1">{summary.lowStockCount}</div>
        </div>
        <div className="card p-4">
          <div className="text-xs font-medium text-[#DC2626]">Out of Stock SKUs</div>
          <div className="text-xl font-semibold text-[#DC2626] mt-1">{summary.outOfStockCount}</div>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-md bg-red-50 border border-red-200 text-sm text-[#DC2626]">
          {error}
        </div>
      )}
      {successMsg && (
        <div className="p-3 rounded-md bg-green-50 border border-green-200 text-sm text-[#16A34A]">
          {successMsg}
        </div>
      )}

      {/* Filter Tabs + Stock Table */}
      <div className="card overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            {(['all', 'low-stock', 'out-of-stock', 'healthy'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setFilter(tab)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  filter === tab
                    ? 'bg-[#2563EB] text-white'
                    : 'text-[#64748B] hover:bg-slate-100'
                }`}
              >
                {tab === 'all'
                  ? 'All Stock'
                  : tab === 'low-stock'
                  ? 'Low Stock'
                  : tab === 'out-of-stock'
                  ? 'Out of Stock'
                  : 'Healthy'}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-[#E2E8F0] text-xs font-semibold text-[#64748B] uppercase">
              <tr>
                <th className="px-4 py-3">SKU</th>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3 text-right">Available</th>
                <th className="px-4 py-3 text-right">Reorder Level</th>
                <th className="px-4 py-3">Status</th>
                {canAdjust && <th className="px-4 py-3 text-right">Adjust</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[#64748B]">
                    Loading inventory...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[#64748B]">
                    No inventory items in this view.
                  </td>
                </tr>
              ) : (
                items.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs">{p.sku}</td>
                    <td className="px-4 py-3 font-medium text-[#1E293B]">{p.name}</td>
                    <td className="px-4 py-3 text-[#64748B]">{p.category}</td>
                    <td className="px-4 py-3 text-right font-semibold">{p.availableQuantity}</td>
                    <td className="px-4 py-3 text-right text-[#64748B]">{p.reorderLevel}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 text-xs font-medium rounded ${
                          p.availableQuantity === 0
                            ? 'bg-red-50 text-[#DC2626]'
                            : p.availableQuantity <= p.reorderLevel
                            ? 'bg-amber-50 text-[#D97706]'
                            : 'bg-green-50 text-[#16A34A]'
                        }`}
                      >
                        {p.availableQuantity === 0
                          ? 'Out of Stock'
                          : p.availableQuantity <= p.reorderLevel
                          ? 'Low Stock'
                          : 'In Stock'}
                      </span>
                    </td>
                    {canAdjust && (
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => {
                            setAdjustTarget(p);
                            setAdjustType('ADD');
                            setAdjustQty('10');
                          }}
                          className="btn-secondary px-2.5 py-1 text-xs"
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5" /> Adjust
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Movement History */}
      <div className="card overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E2E8F0] flex items-center gap-2">
          <ArrowUpDown className="w-4 h-4 text-[#64748B]" />
          <h2 className="text-sm font-semibold text-[#1E293B]">Inventory Movement History</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-[#E2E8F0] text-xs font-semibold text-[#64748B] uppercase">
              <tr>
                <th className="px-4 py-2.5">Date</th>
                <th className="px-4 py-2.5">SKU</th>
                <th className="px-4 py-2.5">Type</th>
                <th className="px-4 py-2.5 text-right">Change</th>
                <th className="px-4 py-2.5 text-right">New Qty</th>
                <th className="px-4 py-2.5">Reason</th>
                <th className="px-4 py-2.5">By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {movements.map((m) => (
                <tr key={m.id}>
                  <td className="px-4 py-2.5 text-xs text-[#64748B]">
                    {new Date(m.createdAt).toLocaleString()}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-xs">{m.product?.sku}</td>
                  <td className="px-4 py-2.5 text-xs font-medium">{m.type}</td>
                  <td
                    className={`px-4 py-2.5 text-right font-semibold text-xs ${
                      m.quantityChange >= 0 ? 'text-[#16A34A]' : 'text-[#DC2626]'
                    }`}
                  >
                    {m.quantityChange >= 0 ? `+${m.quantityChange}` : m.quantityChange}
                  </td>
                  <td className="px-4 py-2.5 text-right text-xs">{m.newQty}</td>
                  <td className="px-4 py-2.5 text-xs text-[#64748B]">{m.reason || '-'}</td>
                  <td className="px-4 py-2.5 text-xs text-[#64748B]">{m.performedBy || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Adjust Stock Modal */}
      {adjustTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="card w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-[#1E293B]">
                Adjust Stock: {adjustTarget.sku}
              </h2>
              <button onClick={() => setAdjustTarget(null)} className="text-[#64748B]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-[#64748B] mb-4">
              {adjustTarget.name} — Current stock: <strong>{adjustTarget.availableQuantity}</strong>
            </p>
            <form onSubmit={handleAdjustSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-[#64748B] mb-1">Adjustment Type</label>
                <select
                  value={adjustType}
                  onChange={(e) => setAdjustType(e.target.value as 'ADD' | 'REDUCE' | 'SET')}
                  className="input-field"
                >
                  <option value="ADD">Add Stock (+)</option>
                  <option value="REDUCE">Reduce Stock (-)</option>
                  <option value="SET">Set Exact Quantity (=)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#64748B] mb-1">Quantity</label>
                <input
                  type="number"
                  min="0"
                  required
                  value={adjustQty}
                  onChange={(e) => setAdjustQty(e.target.value)}
                  className="input-field"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#64748B] mb-1">Reason (optional)</label>
                <input
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                  placeholder="e.g. Warehouse restock, damaged units"
                  className="input-field"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button type="button" onClick={() => setAdjustTarget(null)} className="btn-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="btn-primary">
                  {saving ? 'Updating...' : 'Apply Adjustment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
