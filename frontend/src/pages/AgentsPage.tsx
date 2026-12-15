import React, { useEffect, useState } from 'react';
import { Bot, Plus, Copy, Check, Trash2, ShieldOff, ShieldCheck, X } from 'lucide-react';
import { api, getApiErrorMessage } from '../lib/api';
import { Agent } from '../types';
import { useAuth } from '../context/AuthContext';

const ALL_PERMISSIONS = [
  'products:read',
  'products:write',
  'inventory:read',
  'inventory:write',
  'sales:read',
  'dashboard:read',
];

export default function AgentsPage() {
  const { hasRole } = useAuth();
  const isAdmin = hasRole('ADMIN');

  const [agents, setAgents] = useState<Agent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [selectedPerms, setSelectedPerms] = useState<string[]>([
    'products:read',
    'inventory:read',
    'sales:read',
    'dashboard:read',
  ]);
  const [saving, setSaving] = useState(false);
  const [newKey, setNewKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const loadAgents = async () => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/agents');
      setAgents(res.data.data);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAgents();
  }, [isAdmin]);

  const togglePerm = (perm: string) => {
    setSelectedPerms((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await api.post('/agents', {
        name,
        description,
        permissions: selectedPerms,
      });
      setNewKey(res.data.apiKey);
      setShowCreate(false);
      setName('');
      setDescription('');
      loadAgents();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (agent: Agent) => {
    try {
      await api.patch(`/agents/${agent.id}`, { isActive: !agent.isActive });
      loadAgents();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const handleDelete = async (agent: Agent) => {
    if (!window.confirm(`Delete agent "${agent.name}"?`)) return;
    try {
      await api.delete(`/agents/${agent.id}`);
      loadAgents();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const copyKey = () => {
    if (!newKey) return;
    navigator.clipboard.writeText(newKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!isAdmin) {
    return (
      <div className="card p-6 text-sm text-[#64748B]">
        Only Administrators can create and manage external AI agents and API keys.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[#1E293B]">External AI Agents & API Keys</h2>
          <p className="text-sm text-[#64748B]">
            Generate scoped API keys for external AI agents and MCP clients. Keys are hashed with SHA-256 and shown once.
          </p>
        </div>
        <button onClick={() => setShowCreate(true)} className="btn-primary shrink-0">
          <Plus className="w-4 h-4" /> Create Agent
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-md bg-red-50 border border-red-200 text-sm text-[#DC2626]">
          {error}
        </div>
      )}

      {/* One-time API Key Banner */}
      {newKey && (
        <div className="card p-5 border-blue-200 bg-blue-50/60">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-semibold text-[#1E293B]">
              New Agent API Key Generated (Copy Now)
            </h3>
            <button onClick={() => setNewKey(null)} className="text-xs text-[#64748B] hover:text-[#1E293B]">
              Dismiss
            </button>
          </div>
          <p className="text-xs text-[#64748B] mb-2">
            For security, this key is stored as a cryptographic hash and cannot be viewed again.
          </p>
          <div className="flex items-center gap-2">
            <code className="flex-1 px-3 py-2 bg-white border border-[#E2E8F0] rounded text-xs font-mono text-[#1E293B] break-all">
              {newKey}
            </code>
            <button onClick={copyKey} className="btn-secondary shrink-0">
              {copied ? <Check className="w-4 h-4 text-[#16A34A]" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>
      )}

      {/* Agents Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-[#E2E8F0] text-xs font-semibold text-[#64748B] uppercase">
              <tr>
                <th className="px-4 py-3">Agent</th>
                <th className="px-4 py-3">Key Prefix</th>
                <th className="px-4 py-3">Permissions</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Last Used</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[#64748B]">
                    Loading agents...
                  </td>
                </tr>
              ) : agents.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[#64748B]">
                    No agents created yet.
                  </td>
                </tr>
              ) : (
                agents.map((a) => (
                  <tr key={a.id}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2 font-medium text-[#1E293B]">
                        <Bot className="w-4 h-4 text-[#2563EB]" />
                        {a.name}
                      </div>
                      {a.description && (
                        <div className="text-xs text-[#64748B] mt-0.5">{a.description}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">{a.keyPrefix}••••••••</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {a.permissions.map((p) => (
                          <span
                            key={p}
                            className="px-1.5 py-0.5 text-[11px] bg-slate-100 text-[#1E293B] rounded"
                          >
                            {p}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 text-xs font-medium rounded ${
                          a.isActive
                            ? 'bg-green-50 text-[#16A34A]'
                            : 'bg-red-50 text-[#DC2626]'
                        }`}
                      >
                        {a.isActive ? 'Active' : 'Revoked'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#64748B]">
                      {a.lastUsedAt ? new Date(a.lastUsedAt).toLocaleString() : 'Never'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => handleToggleActive(a)}
                          className="p-1.5 text-[#64748B] hover:text-[#2563EB] rounded"
                          title={a.isActive ? 'Revoke agent' : 'Reactivate agent'}
                        >
                          {a.isActive ? (
                            <ShieldOff className="w-4 h-4" />
                          ) : (
                            <ShieldCheck className="w-4 h-4" />
                          )}
                        </button>
                        <button
                          onClick={() => handleDelete(a)}
                          className="p-1.5 text-[#64748B] hover:text-[#DC2626] rounded"
                          title="Delete agent"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Quick Test Reference */}
      <div className="card p-5 space-y-2">
        <h3 className="text-sm font-semibold text-[#1E293B]">Agentic JSON API Quick Example</h3>
        <pre className="p-3 rounded-md bg-slate-50 border border-[#E2E8F0] text-xs font-mono text-[#1E293B] overflow-x-auto">
{`curl -H "x-api-key: agk_demo_veloce_readonly_2026" http://localhost:4000/api/agent/products`}
        </pre>
      </div>

      {/* Create Agent Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="card w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-[#1E293B]">Create New AI Agent</h2>
              <button onClick={() => setShowCreate(false)} className="text-[#64748B]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#64748B] mb-1">Agent Name *</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Inventory Restock Bot"
                  className="input-field"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#64748B] mb-1">Description</label>
                <input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional purpose"
                  className="input-field"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#64748B] mb-2">Permissions</label>
                <div className="grid grid-cols-2 gap-2">
                  {ALL_PERMISSIONS.map((perm) => (
                    <label
                      key={perm}
                      className="flex items-center gap-2 text-xs text-[#1E293B] p-2 rounded border border-[#E2E8F0] cursor-pointer hover:bg-slate-50"
                    >
                      <input
                        type="checkbox"
                        checked={selectedPerms.includes(perm)}
                        onChange={() => togglePerm(perm)}
                      />
                      <span>{perm}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowCreate(false)} className="btn-secondary">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || selectedPerms.length === 0}
                  className="btn-primary"
                >
                  {saving ? 'Creating...' : 'Generate Key'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
