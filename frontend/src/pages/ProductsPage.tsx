import React, { useEffect, useState } from 'react';
import { Plus, Search, Pencil, Trash2, Eye, X, ChevronLeft, ChevronRight } from 'lucide-react';
import { api, getApiErrorMessage } from '../lib/api';
import { Product } from '../types';
import { useAuth } from '../context/AuthContext';

const emptyForm = {
  name: '',
  sku: '',
  brand: 'Veloce Athletics',
  category: 'Footwear',
  description: '',
  price: '',
  costPrice: '',
  availableQuantity: '0',
  reorderLevel: '10',
  status: 'ACTIVE' as Product['status'],
};

export default function ProductsPage() {
  const { hasRole } = useAuth();
  const canEdit = hasRole('ADMIN', 'INVENTORY_MANAGER');
  const canDelete = hasRole('ADMIN');

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('ALL');
  const [status, setStatus] = useState('ALL');
  const [sortBy, setSortBy] = useState('createdAt');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [detailProduct, setDetailProduct] = useState<Product | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const fetchProducts = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/products', {
        params: {
          search: search || undefined,
          category: category !== 'ALL' ? category : undefined,
          status: status !== 'ALL' ? status : undefined,
          sortBy,
          page,
          limit: 10,
        },
      });
      setProducts(res.data.data);
      setCategories(res.data.categories || []);
      setTotalPages(res.data.pagination?.totalPages || 1);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, [category, status, sortBy, page]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchProducts();
  };

  const openCreate = () => {
    setSelectedProduct(null);
    setForm(emptyForm);
    setModalMode('create');
  };

  const openEdit = (p: Product) => {
    setSelectedProduct(p);
    setForm({
      name: p.name,
      sku: p.sku,
      brand: p.brand,
      category: p.category,
      description: p.description || '',
      price: String(p.price),
      costPrice: String(p.costPrice),
      availableQuantity: String(p.availableQuantity),
      reorderLevel: String(p.reorderLevel),
      status: p.status,
    });
    setModalMode('edit');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccessMsg('');
    try {
      const payload = {
        ...form,
        price: Number(form.price),
        costPrice: Number(form.costPrice || 0),
        availableQuantity: Number(form.availableQuantity || 0),
        reorderLevel: Number(form.reorderLevel || 10),
      };

      if (modalMode === 'create') {
        await api.post('/products', payload);
        setSuccessMsg(`Created product "${form.name}" (${form.sku.toUpperCase()}).`);
      } else if (modalMode === 'edit' && selectedProduct) {
        await api.put(`/products/${selectedProduct.id}`, payload);
        setSuccessMsg(`Updated product "${form.name}".`);
      }

      setModalMode(null);
      fetchProducts();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    setError('');
    try {
      await api.delete(`/products/${deleteTarget.id}`);
      setSuccessMsg(`Deleted "${deleteTarget.name}" (${deleteTarget.sku}).`);
      setDeleteTarget(null);
      fetchProducts();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="card p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <form onSubmit={handleSearchSubmit} className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, SKU, brand..."
              className="input-field pl-9"
            />
          </div>
          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
            className="input-field w-auto"
          >
            <option value="ALL">All Categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="input-field w-auto"
          >
            <option value="ALL">All Status</option>
            <option value="ACTIVE">Active</option>
            <option value="DRAFT">Draft</option>
            <option value="ARCHIVED">Archived</option>
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="input-field w-auto"
          >
            <option value="createdAt">Newest First</option>
            <option value="name">Name (A-Z)</option>
            <option value="price">Price</option>
            <option value="availableQuantity">Stock Level</option>
          </select>
          <button type="submit" className="btn-secondary">
            Search
          </button>
        </form>

        {canEdit && (
          <button onClick={openCreate} className="btn-primary shrink-0">
            <Plus className="w-4 h-4" /> Add Product
          </button>
        )}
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

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-[#E2E8F0] text-xs font-semibold text-[#64748B] uppercase">
              <tr>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">SKU</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3 text-right">Price</th>
                <th className="px-4 py-3 text-right">Stock</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[#64748B]">
                    Loading products...
                  </td>
                </tr>
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[#64748B]">
                    No products match your filters.
                  </td>
                </tr>
              ) : (
                products.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-medium text-[#1E293B]">{p.name}</div>
                      <div className="text-xs text-[#64748B]">{p.brand}</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[#1E293B]">{p.sku}</td>
                    <td className="px-4 py-3 text-[#64748B]">{p.category}</td>
                    <td className="px-4 py-3 text-right font-medium text-[#1E293B]">
                      ₹{p.price.toLocaleString('en-IN')}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span
                        className={`inline-flex px-2 py-0.5 text-xs font-medium rounded ${
                          p.availableQuantity === 0
                            ? 'bg-red-50 text-[#DC2626]'
                            : p.availableQuantity <= p.reorderLevel
                            ? 'bg-amber-50 text-[#D97706]'
                            : 'bg-green-50 text-[#16A34A]'
                        }`}
                      >
                        {p.availableQuantity}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 text-xs font-medium rounded bg-slate-100 text-[#64748B]">
                        {p.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => setDetailProduct(p)}
                          className="p-1.5 text-[#64748B] hover:text-[#2563EB] rounded"
                          title="View details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {canEdit && (
                          <button
                            onClick={() => openEdit(p)}
                            className="p-1.5 text-[#64748B] hover:text-[#2563EB] rounded"
                            title="Edit product"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                        )}
                        {canDelete && (
                          <button
                            onClick={() => setDeleteTarget(p)}
                            className="p-1.5 text-[#64748B] hover:text-[#DC2626] rounded"
                            title="Delete product"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-4 py-3 border-t border-[#E2E8F0] flex items-center justify-between text-xs text-[#64748B]">
          <span>
            Page {page} of {Math.max(1, totalPages)}
          </span>
          <div className="flex items-center gap-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="btn-secondary px-2.5 py-1 text-xs"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Prev
            </button>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="btn-secondary px-2.5 py-1 text-xs"
            >
              Next <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Create / Edit Modal */}
      {modalMode && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="card w-full max-w-lg max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-[#1E293B]">
                {modalMode === 'create' ? 'Add New Product' : `Edit ${selectedProduct?.sku}`}
              </h2>
              <button onClick={() => setModalMode(null)} className="text-[#64748B] hover:text-[#1E293B]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#64748B] mb-1">Product Name *</label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#64748B] mb-1">SKU *</label>
                  <input
                    required
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#64748B] mb-1">Brand</label>
                  <input
                    value={form.brand}
                    onChange={(e) => setForm({ ...form, brand: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#64748B] mb-1">Category *</label>
                  <input
                    required
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#64748B] mb-1">Selling Price (₹) *</label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    required
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#64748B] mb-1">Cost Price (₹)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.costPrice}
                    onChange={(e) => setForm({ ...form, costPrice: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#64748B] mb-1">Available Quantity</label>
                  <input
                    type="number"
                    min="0"
                    value={form.availableQuantity}
                    onChange={(e) => setForm({ ...form, availableQuantity: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#64748B] mb-1">Reorder Level</label>
                  <input
                    type="number"
                    min="0"
                    value={form.reorderLevel}
                    onChange={(e) => setForm({ ...form, reorderLevel: e.target.value })}
                    className="input-field"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#64748B] mb-1">Status</label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value as Product['status'] })}
                  className="input-field"
                >
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="DRAFT">DRAFT</option>
                  <option value="ARCHIVED">ARCHIVED</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#64748B] mb-1">Description</label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="input-field"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button type="button" onClick={() => setModalMode(null)} className="btn-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="btn-primary">
                  {saving ? 'Saving...' : 'Save Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Details Modal */}
      {detailProduct && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="card w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-[#1E293B]">{detailProduct.name}</h2>
              <button onClick={() => setDetailProduct(null)} className="text-[#64748B]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-[#64748B]">SKU</dt>
                <dd className="font-mono font-medium">{detailProduct.sku}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#64748B]">Brand</dt>
                <dd>{detailProduct.brand}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#64748B]">Category</dt>
                <dd>{detailProduct.category}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#64748B]">Price / Cost</dt>
                <dd>₹{detailProduct.price} / ₹{detailProduct.costPrice}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#64748B]">Stock / Reorder</dt>
                <dd>{detailProduct.availableQuantity} / {detailProduct.reorderLevel}</dd>
              </div>
              {detailProduct.description && (
                <div className="pt-2 border-t border-[#E2E8F0]">
                  <dt className="text-[#64748B] text-xs mb-1">Description</dt>
                  <dd className="text-[#1E293B]">{detailProduct.description}</dd>
                </div>
              )}
            </dl>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="card w-full max-w-sm p-6">
            <h2 className="text-base font-semibold text-[#1E293B] mb-2">Delete Product?</h2>
            <p className="text-sm text-[#64748B] mb-4">
              Are you sure you want to permanently delete <strong>{deleteTarget.name}</strong> ({deleteTarget.sku})?
            </p>
            <div className="flex justify-end gap-2">
              <button onClick={() => setDeleteTarget(null)} className="btn-secondary">
                Cancel
              </button>
              <button onClick={handleDelete} disabled={saving} className="btn-danger">
                {saving ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
