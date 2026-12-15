import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Store, Lock, Mail, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getApiErrorMessage } from '../lib/api';

const DEMO_ACCOUNTS = [
  { label: 'Admin', email: 'admin@veloce.local', pass: 'Admin@123', desc: 'Full access' },
  { label: 'Inventory Manager', email: 'manager@veloce.local', pass: 'Manager@123', desc: 'Products & stock' },
  { label: 'Analyst', email: 'analyst@veloce.local', pass: 'Analyst@123', desc: 'Read-only reports' },
];

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('admin@veloce.local');
  const [password, setPassword] = useState('Admin@123');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-11 h-11 rounded-lg bg-[#2563EB] text-white mb-3">
            <Store className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-semibold text-[#1E293B]">Veloce Admin</h1>
          <p className="text-sm text-[#64748B] mt-1">
            Agentic E-Commerce & Inventory Management
          </p>
        </div>

        <div className="card p-6">
          <h2 className="text-base font-semibold text-[#1E293B] mb-4">Sign in to your account</h2>

          {error && (
            <div className="mb-4 p-3 rounded-md bg-red-50 border border-red-200 flex items-start gap-2 text-sm text-[#DC2626]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-[#1E293B] mb-1">Email</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#64748B] absolute left-3 top-2.5" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="input-field pl-9"
                  placeholder="admin@veloce.local"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#1E293B] mb-1">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#64748B] absolute left-3 top-2.5" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="input-field pl-9"
                  placeholder="••••••••"
                />
              </div>
            </div>

            <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5">
              {submitting ? 'Signing in...' : 'Sign in'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-[#E2E8F0]">
            <p className="text-xs font-medium text-[#64748B] uppercase tracking-wide mb-2.5">
              Demo Evaluation Accounts
            </p>
            <div className="grid grid-cols-1 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => {
                    setEmail(acc.email);
                    setPassword(acc.pass);
                    setError('');
                  }}
                  className="flex items-center justify-between px-3 py-2 text-left text-xs rounded-md border border-[#E2E8F0] hover:bg-slate-50 transition-colors"
                >
                  <div>
                    <span className="font-semibold text-[#1E293B]">{acc.label}</span>
                    <span className="text-[#64748B] ml-2">{acc.email}</span>
                  </div>
                  <span className="text-[#2563EB] font-medium">{acc.desc}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
