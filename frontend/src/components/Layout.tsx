import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  Boxes,
  BarChart3,
  FileSpreadsheet,
  Sparkles,
  Bot,
  Settings,
  LogOut,
  Menu,
  X,
  Store,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const navItems = [
  { to: '/', label: 'Overview', icon: LayoutDashboard },
  { to: '/products', label: 'Products', icon: Package },
  { to: '/inventory', label: 'Inventory', icon: Boxes },
  { to: '/sales', label: 'Sales & Analytics', icon: BarChart3 },
  { to: '/excel', label: 'Excel Import/Export', icon: FileSpreadsheet },
  { to: '/assistant', label: 'AI Assistant', icon: Sparkles },
  { to: '/agents', label: 'Agent Management', icon: Bot },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  const currentPage =
    navItems.find((n) => (n.to === '/' ? location.pathname === '/' : location.pathname.startsWith(n.to)))
      ?.label || 'Dashboard';

  const roleBadgeColor =
    user?.role === 'ADMIN'
      ? 'bg-blue-50 text-[#2563EB] border-blue-200'
      : user?.role === 'INVENTORY_MANAGER'
      ? 'bg-amber-50 text-[#D97706] border-amber-200'
      : 'bg-slate-100 text-[#64748B] border-slate-200';

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-white border-r border-[#E2E8F0]">
      <div className="flex items-center gap-2.5 px-5 h-16 border-b border-[#E2E8F0]">
        <div className="w-8 h-8 rounded-md bg-[#2563EB] flex items-center justify-center text-white">
          <Store className="w-4 h-4" />
        </div>
        <div>
          <div className="text-sm font-semibold text-[#1E293B] leading-tight">Veloce Admin</div>
          <div className="text-xs text-[#64748B]">D2C Inventory & AI</div>
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-md transition-colors ${
                  isActive
                    ? 'bg-blue-50 text-[#2563EB]'
                    : 'text-[#64748B] hover:bg-slate-50 hover:text-[#1E293B]'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="p-4 border-t border-[#E2E8F0]">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="min-w-0">
            <div className="text-sm font-medium text-[#1E293B] truncate">{user?.name}</div>
            <div className="text-xs text-[#64748B] truncate">{user?.email}</div>
          </div>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className={`inline-flex px-2 py-0.5 text-xs font-medium rounded border ${roleBadgeColor}`}>
            {user?.role.replace('_', ' ')}
          </span>
          <button
            onClick={logout}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B] hover:text-[#DC2626] transition-colors"
            title="Sign out"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign out
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F8FAFC]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        <SidebarContent />
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/30"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative w-64 max-w-xs h-full z-10">
            <SidebarContent />
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-[#E2E8F0] px-4 sm:px-6 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              className="lg:hidden p-2 rounded-md text-[#64748B] hover:bg-slate-100"
              aria-label="Toggle navigation"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <h1 className="text-base sm:text-lg font-semibold text-[#1E293B]">{currentPage}</h1>
          </div>

          <div className="flex items-center gap-3 text-xs text-[#64748B]">
            <span className="hidden sm:inline">Veloce Athletics D2C</span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-green-50 text-[#16A34A] font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A]" />
              System Online
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
