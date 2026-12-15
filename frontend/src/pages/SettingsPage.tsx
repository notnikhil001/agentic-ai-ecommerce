import React, { useState } from 'react';
import { Globe, Download, Play, CheckCircle2, Shield } from 'lucide-react';
import { api, getApiErrorMessage } from '../lib/api';
import { useAuth } from '../context/AuthContext';

interface SetupResult {
  summary: {
    brandName: string;
    brandUrl: string;
    brandMetadata: {
      reachable: boolean;
      detectedTitle?: string;
      note: string;
    };
    catalogCount: number;
    importStats: { created: number; updated: number };
    shopifyPublishResult: {
      attempted: boolean;
      status: string;
      publishedCount: number;
      details: string;
    };
  };
  exports: {
    shopifyCsv: string;
    shopifyApiPayloads: unknown[];
    agenticJsonConfig: unknown;
    mcpConfig: unknown;
  };
}

export default function SettingsPage() {
  const { user, hasRole } = useAuth();
  const isAdmin = hasRole('ADMIN');

  const [brandUrl, setBrandUrl] = useState('https://www.nike.com');
  const [brandName, setBrandName] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [publishToShopify, setPublishToShopify] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<SetupResult | null>(null);

  const handleRunSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setRunning(true);
    setError('');
    setResult(null);
    try {
      const formData = new FormData();
      formData.append('brandUrl', brandUrl);
      if (brandName) formData.append('brandName', brandName);
      formData.append('publishToShopify', String(publishToShopify));
      if (file) formData.append('file', file);

      const res = await api.post('/setup/run', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setResult(res.data);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setRunning(false);
    }
  };

  const downloadShopifyCsv = () => {
    if (!result) return;
    const blob = new Blob([result.exports.shopifyCsv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${result.summary.brandName.toLowerCase().replace(/\s+/g, '-')}-shopify-import.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Account & RBAC Card */}
      <div className="card p-6">
        <div className="flex items-center gap-2 mb-3">
          <Shield className="w-5 h-5 text-[#2563EB]" />
          <h2 className="text-base font-semibold text-[#1E293B]">Account & Role Permissions</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
          <div className="p-3 rounded-md bg-slate-50 border border-[#E2E8F0]">
            <div className="text-xs text-[#64748B]">Signed in as</div>
            <div className="font-medium text-[#1E293B] mt-0.5">{user?.name}</div>
            <div className="text-xs text-[#64748B]">{user?.email}</div>
          </div>
          <div className="p-3 rounded-md bg-slate-50 border border-[#E2E8F0]">
            <div className="text-xs text-[#64748B]">Assigned Role</div>
            <div className="font-semibold text-[#2563EB] mt-0.5">{user?.role}</div>
          </div>
          <div className="p-3 rounded-md bg-slate-50 border border-[#E2E8F0]">
            <div className="text-xs text-[#64748B]">Access Scope</div>
            <div className="text-xs text-[#1E293B] mt-1">
              {user?.role === 'ADMIN'
                ? 'Full access: Products, Inventory, Sales, Excel, Agents, Brand Setup.'
                : user?.role === 'INVENTORY_MANAGER'
                ? 'Products CRUD, Inventory adjustments, Excel import/export.'
                : 'Read-only dashboards, analytics, and report downloads.'}
            </div>
          </div>
        </div>
      </div>

      {/* Reusable Brand Setup Workflow */}
      <div className="card p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Globe className="w-5 h-5 text-[#2563EB]" />
          <h2 className="text-base font-semibold text-[#1E293B]">
            Reusable Brand Setup & Shopify Export Workflow
          </h2>
        </div>
        <p className="text-sm text-[#64748B]">
          Enter any D2C brand URL and optionally upload a product catalog (.xlsx/.csv) to normalize data into PostgreSQL, generate a Shopify-compatible CSV & API payload, and produce Agentic JSON + MCP configurations.
        </p>

        {!isAdmin ? (
          <div className="p-4 rounded-md bg-slate-50 border border-[#E2E8F0] text-sm text-[#64748B]">
            Only Administrators can run the Brand Setup Workflow.
          </div>
        ) : (
          <form onSubmit={handleRunSetup} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#64748B] mb-1">
                  Brand Website URL *
                </label>
                <input
                  type="url"
                  required
                  value={brandUrl}
                  onChange={(e) => setBrandUrl(e.target.value)}
                  placeholder="https://www.nike.com"
                  className="input-field"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#64748B] mb-1">
                  Brand Name Override (optional)
                </label>
                <input
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  placeholder="e.g. Veloce Athletics"
                  className="input-field"
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <div>
                <label className="block text-xs font-medium text-[#64748B] mb-1">
                  Catalog File (optional .xlsx / .csv — uses current DB catalog if omitted)
                </label>
                <input
                  type="file"
                  accept=".xlsx,.csv"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                  className="text-xs text-[#64748B]"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-[#1E293B] cursor-pointer mt-2 sm:mt-4">
                <input
                  type="checkbox"
                  checked={publishToShopify}
                  onChange={(e) => setPublishToShopify(e.target.checked)}
                />
                <span>Publish to Shopify API (requires SHOPIFY_* env vars)</span>
              </label>
            </div>

            <button type="submit" disabled={running} className="btn-primary">
              <Play className="w-4 h-4" />
              {running ? 'Running Setup Workflow...' : 'Run Brand Setup Workflow'}
            </button>
          </form>
        )}

        {error && (
          <div className="p-3 rounded-md bg-red-50 border border-red-200 text-sm text-[#DC2626]">
            {error}
          </div>
        )}

        {result && (
          <div className="mt-4 pt-4 border-t border-[#E2E8F0] space-y-4">
            <div className="p-4 rounded-md bg-green-50 border border-green-200 text-sm text-[#16A34A] flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold">
                  Setup complete for {result.summary.brandName} ({result.summary.catalogCount} products)
                </div>
                <div className="text-xs mt-1">{result.summary.brandMetadata.note}</div>
                <div className="text-xs mt-0.5">{result.summary.shopifyPublishResult.details}</div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button onClick={downloadShopifyCsv} className="btn-secondary">
                <Download className="w-4 h-4 text-[#2563EB]" /> Download Shopify Product Import CSV
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div>
                <div className="text-xs font-semibold text-[#64748B] mb-1">
                  Generated Agentic JSON Config
                </div>
                <pre className="p-3 rounded-md bg-slate-50 border border-[#E2E8F0] text-xs font-mono overflow-x-auto max-h-56">
                  {JSON.stringify(result.exports.agenticJsonConfig, null, 2)}
                </pre>
              </div>
              <div>
                <div className="text-xs font-semibold text-[#64748B] mb-1">
                  Generated MCP Client Config (mcp.json)
                </div>
                <pre className="p-3 rounded-md bg-slate-50 border border-[#E2E8F0] text-xs font-mono overflow-x-auto max-h-56">
                  {JSON.stringify(result.exports.mcpConfig, null, 2)}
                </pre>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
