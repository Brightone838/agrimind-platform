import React, { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuthStore, useThemeStore, useNotificationStore } from '../../store';
import { Badge } from '../ui';
import { motion, AnimatePresence } from 'framer-motion';

// ══════════════════════════════════════════════════════════
// NAVBAR
// ══════════════════════════════════════════════════════════
export const Navbar = ({ onMenuToggle }) => {
  const navigate = useNavigate();
  const { user, logout, isAuthenticated } = useAuthStore();
  const { dark, toggle }   = useThemeStore();
  const { unreadCount }    = useNotificationStore();
  const [profileOpen, setProfileOpen] = useState(false);

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 h-[68px] px-4 lg:px-8 flex items-center justify-between bg-white/90 dark:bg-gray-950/90 backdrop-blur-xl border-b border-gray-200 dark:border-gray-800 transition-colors">

      {/* Left */}
      <div className="flex items-center gap-3">
        <button
          className="lg:hidden w-9 h-9 flex items-center justify-center rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900"
          onClick={onMenuToggle}
        >
          ☰
        </button>
        <Link to="/" className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-green-500 to-green-800 flex items-center justify-center text-xl shadow-sm-green">
            🌿
          </div>
          <div>
            <div className="text-lg font-extrabold tracking-tight text-gray-900 dark:text-white leading-none">
              Agri<span className="text-green-600">Mind</span>
            </div>
            <div className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">
              AI Smart Agriculture
            </div>
          </div>
        </Link>
      </div>

      {/* Right */}
      <div className="flex items-center gap-2">
        <button
          onClick={toggle}
          className="w-9 h-9 flex items-center justify-center rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-base transition-colors hover:border-green-400"
          title="Toggle dark mode"
        >
          {dark ? '☀️' : '🌙'}
        </button>

        {/* FIXED: Removed parentheses - isAuthenticated is a boolean, not a function */}
        {isAuthenticated ? (
          <>
            {/* Notifications bell */}
            <button
              onClick={() => navigate('/dashboard')}
              className="relative w-9 h-9 flex items-center justify-center rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900"
            >
              🔔
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 w-4 h-4 bg-red-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            {/* Profile dropdown */}
            <div className="relative">
              <button
                onClick={() => setProfileOpen(!profileOpen)}
                className="flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-full border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 hover:border-green-400 transition-all"
              >
                <div className="w-7 h-7 rounded-full bg-gradient-to-br from-green-500 to-green-700 flex items-center justify-center text-white text-xs font-bold">
                  {user?.first_name?.[0]}{user?.last_name?.[0]}
                </div>
                <span className="text-sm font-semibold text-gray-700 dark:text-gray-300 hidden sm:block">
                  {user?.first_name}
                </span>
                <span className="text-gray-400 text-xs">▾</span>
              </button>

              <AnimatePresence>
                {profileOpen && (
                  <motion.div
                    initial={{ opacity:0, scale:0.95, y:-8 }}
                    animate={{ opacity:1, scale:1, y:0 }}
                    exit={{ opacity:0, scale:0.95, y:-8 }}
                    className="absolute right-0 top-12 w-56 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-2xl shadow-xl z-50 overflow-hidden"
                  >
                    <div className="px-4 py-3 border-b border-gray-100 dark:border-gray-800">
                      <div className="font-bold text-sm text-gray-900 dark:text-white">
                        {user?.first_name} {user?.last_name}
                      </div>
                      <div className="text-xs text-gray-500">{user?.email}</div>
                      <Badge variant={user?.role === 'admin' ? 'purple' : 'green'} className="mt-1">
                        {user?.role}
                      </Badge>
                    </div>
                    {[
                      { label:'👤 My Profile',      path:'/profile'      },
                      { label:'📊 Dashboard',       path:'/dashboard'    },
                      { label:'🧠 AI Intelligence', path:'/intelligence' },
                      { label:'🔄 Feedback Loop',   path:'/feedback'     },
                      ...(user?.role === 'admin'
                        ? [{ label:'⚙️ Admin Panel', path:'/admin' }]
                        : []
                      ),
                    ].map(({ label, path }) => (
                      <button
                        key={path}
                        onClick={() => { navigate(path); setProfileOpen(false); }}
                        className="w-full text-left px-4 py-2.5 text-sm text-gray-700 dark:text-gray-300 hover:bg-green-50 dark:hover:bg-green-900/20 hover:text-green-700 transition-colors"
                      >
                        {label}
                      </button>
                    ))}
                    <div className="border-t border-gray-100 dark:border-gray-800">
                      <button
                        onClick={() => { logout(); navigate('/'); }}
                        className="w-full text-left px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                      >
                        🚪 Sign Out
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </>
        ) : (
          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate('/login')}
              className="btn-outline btn-sm hidden sm:flex"
            >
              Sign In
            </button>
            <button
              onClick={() => navigate('/register')}
              className="btn-primary btn-sm"
            >
              Get Started
            </button>
          </div>
        )}
      </div>
    </nav>
  );
};

// ══════════════════════════════════════════════════════════
// NAV ITEM
// ══════════════════════════════════════════════════════════
const NavItem = ({ to, icon, label, badge, badgeVariant = 'red', onClick }) => {
  const location = useLocation();
  const navigate  = useNavigate();
  const isActive  = location.pathname === to;

  return (
    <button
      onClick={() => { if (onClick) onClick(); if (to) navigate(to); }}
      className={`s-link ${isActive ? 'active' : ''}`}
    >
      <span className={`w-8 h-8 rounded-lg flex items-center justify-center text-base transition-all ${isActive ? 'bg-white/20' : 'bg-gray-100 dark:bg-gray-800'}`}>
        {icon}
      </span>
      <span className="flex-1 text-left">{label}</span>
      {badge !== undefined && badge > 0 && (
        <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
          badgeVariant === 'red' ? 'bg-red-500 text-white' : 'bg-amber-400 text-gray-900'
        } ${isActive ? '!bg-white/25 !text-white' : ''}`}>
          {badge}
        </span>
      )}
    </button>
  );
};

// ══════════════════════════════════════════════════════════
// SIDEBAR
// ══════════════════════════════════════════════════════════
export const Sidebar = ({ open, onClose }) => {
  const { user }  = useAuthStore();

  const sections = [
    {
      label: 'Overview',
      items: [
        { to:'/dashboard',    icon:'📊', label:'Dashboard'      },
        { to:'/detection',    icon:'🔬', label:'AI Detection'   },
        { to:'/iot',          icon:'📡', label:'IoT Sensors'    },
        { to:'/smart-farm',   icon:'🌱', label:'Smart Farm'     },
      ],
    },
    {
      label: 'AI Intelligence',
      items: [
        { to:'/intelligence', icon:'🧠', label:'AI Core'        },
        { to:'/feedback',     icon:'🔄', label:'Feedback Loop'  },
        { to:'/chat',         icon:'🤖', label:'AI Assistant'   },
      ],
    },
    {
      label: 'Commerce',
      items: [
        { to:'/marketplace',  icon:'🛒', label:'Marketplace'   },
        { to:'/storage',      icon:'🏭', label:'Storage'       },
      ],
    },
    {
      label: 'Account',
      items: [
        { to:'/profile',      icon:'👤', label:'Profile'       },
        ...(user?.role === 'admin'
          ? [{ to:'/admin',   icon:'⚙️', label:'Admin Panel'  }]
          : []
        ),
      ],
    },
  ];

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          onClick={onClose}
        />
      )}

      <aside className={`
        fixed top-[68px] left-0 bottom-0 z-40 w-[252px]
        bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-800
        flex flex-col overflow-y-auto transition-transform duration-300
        ${open ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
      `}>
        <div className="flex-1 px-3 py-4 space-y-6">
          {sections.map((section) => (
            <div key={section.label}>
              <div className="px-3 mb-2 text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                {section.label}
              </div>
              <div className="space-y-0.5">
                {section.items.map((item) => (
                  <NavItem key={item.to} {...item} onClick={onClose} />
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Upgrade card */}
        <div className="px-3 py-4 border-t border-gray-100 dark:border-gray-800">
          <div className="bg-gradient-to-br from-green-50 to-green-100 dark:from-green-900/30 dark:to-green-800/20 border border-green-200 dark:border-green-800/50 rounded-xl p-4">
            <div className="text-sm font-bold text-gray-900 dark:text-white mb-1">
              🌟 Upgrade to Pro
            </div>
            <div className="text-xs text-gray-500 dark:text-gray-400 mb-3">
              Unlimited scans · Satellite monitoring · Priority AI
            </div>
            <button className="btn-primary w-full justify-center text-xs py-2">
              Upgrade — KES 499/mo
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};

// ══════════════════════════════════════════════════════════
// MOBILE BOTTOM NAV
// ══════════════════════════════════════════════════════════
export const MobileNav = () => {
  const location = useLocation();
  const navigate  = useNavigate();

  const items = [
    { to:'/dashboard',    icon:'📊', label:'Home'       },
    { to:'/detection',    icon:'🔬', label:'Scan'       },
    { to:'/intelligence', icon:'🧠', label:'AI'         },
    { to:'/marketplace',  icon:'🛒', label:'Market'     },
    { to:'/feedback',     icon:'🔄', label:'Feedback'   },
  ];

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 bg-white dark:bg-gray-900 border-t border-gray-200 dark:border-gray-800 px-2 pb-safe lg:hidden">
      <div className="flex justify-around">
        {items.map(({ to, icon, label }) => {
          const active = location.pathname === to;
          return (
            <button
              key={to}
              onClick={() => navigate(to)}
              className={`flex flex-col items-center gap-1 py-2 px-3 rounded-xl transition-all ${
                active ? 'text-green-600' : 'text-gray-500 dark:text-gray-400'
              }`}
            >
              <span className="text-xl">{icon}</span>
              <span className={`text-[10px] font-semibold ${active ? 'text-green-600' : ''}`}>
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════
// APP LAYOUT
// ══════════════════════════════════════════════════════════
export const AppLayout = ({ children, title, subtitle, actions }) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950">
      <Navbar onMenuToggle={() => setSidebarOpen(!sidebarOpen)} />
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <MobileNav />

      <main className="lg:ml-[252px] pt-[68px] min-h-screen pb-20 lg:pb-0">
        <div className="p-4 lg:p-7">
          {(title || actions) && (
            <div className="flex items-start justify-between mb-6 flex-wrap gap-4">
              <div>
                {title    && (
                  <h1 className="text-2xl font-extrabold tracking-tight text-gray-900 dark:text-white">
                    {title}
                  </h1>
                )}
                {subtitle && (
                  <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{subtitle}</p>
                )}
              </div>
              {actions && (
                <div className="flex items-center gap-2 flex-wrap">{actions}</div>
              )}
            </div>
          )}
          {children}
        </div>
      </main>
    </div>
  );
};