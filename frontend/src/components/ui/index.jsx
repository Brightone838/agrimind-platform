import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useEffect } from 'react';

// ══════════════════════════════════════════════════════════
// BUTTON
// ══════════════════════════════════════════════════════════
export const Button = ({
  children, variant = 'primary', size = 'md',
  loading = false, disabled = false, icon, className = '', onClick, type = 'button', fullWidth
}) => {
  const base = 'inline-flex items-center justify-center gap-2 font-semibold rounded-full transition-all duration-200 cursor-pointer border-none select-none';
  const variants = {
    primary: 'bg-gradient-to-br from-green-500 to-green-700 text-white shadow-sm-green hover:shadow-md-green hover:-translate-y-0.5',
    outline: 'border-2 border-green-600 text-green-700 dark:text-green-400 bg-transparent hover:bg-green-600 hover:text-white',
    ghost:   'text-gray-600 dark:text-gray-400 bg-transparent hover:bg-gray-100 dark:hover:bg-gray-800 rounded-xl',
    danger:  'bg-red-600 text-white hover:bg-red-700 shadow-sm',
    white:   'bg-white text-green-700 shadow-md hover:shadow-lg hover:-translate-y-0.5',
  };
  const sizes = {
    xs: 'px-3 py-1 text-xs',
    sm: 'px-4 py-1.5 text-sm',
    md: 'px-5 py-2.5 text-sm',
    lg: 'px-7 py-3.5 text-base',
  };
  return (
    <button
      type={type} onClick={onClick}
      disabled={disabled || loading}
      className={`${base} ${variants[variant]} ${sizes[size]} ${fullWidth ? 'w-full' : ''} ${(disabled || loading) ? 'opacity-60 cursor-not-allowed' : ''} ${className}`}
    >
      {loading && <Spinner size="sm" color="current" />}
      {!loading && icon && <span>{icon}</span>}
      {children}
    </button>
  );
};

// ══════════════════════════════════════════════════════════
// SPINNER
// ══════════════════════════════════════════════════════════
export const Spinner = ({ size = 'md', color = 'green' }) => {
  const sizes = { sm: 'w-4 h-4', md: 'w-6 h-6', lg: 'w-10 h-10' };
  const colors = {
    green:   'border-green-600 border-t-transparent',
    white:   'border-white border-t-transparent',
    current: 'border-current border-t-transparent',
  };
  return (
    <div className={`${sizes[size]} border-2 ${colors[color]} rounded-full animate-spin`} />
  );
};

// ══════════════════════════════════════════════════════════
// CARD
// ══════════════════════════════════════════════════════════
export const Card = ({ children, className = '', hover = false, padding = 'p-6' }) => (
  <div className={`card ${padding} ${hover ? 'card-hover' : ''} ${className}`}>
    {children}
  </div>
);

// ══════════════════════════════════════════════════════════
// BADGE
// ══════════════════════════════════════════════════════════
export const Badge = ({ children, variant = 'gray', dot = false }) => {
  const variants = {
    green:  'badge-green',
    red:    'badge-red',
    amber:  'badge-amber',
    blue:   'badge-blue',
    purple: 'badge-purple',
    gray:   'badge-gray',
  };
  return (
    <span className={`badge ${variants[variant]}`}>
      {dot && (
        <span className={`w-1.5 h-1.5 rounded-full ${
          variant === 'green' ? 'bg-green-500' :
          variant === 'red'   ? 'bg-red-500'   : 'bg-amber-500'
        }`} />
      )}
      {children}
    </span>
  );
};

// ══════════════════════════════════════════════════════════
// MODAL
// ══════════════════════════════════════════════════════════
export const Modal = ({ open, onClose, title, children, size = 'md' }) => {
  const sizes = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' };

  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape' && onClose) onClose(); };
    if (open) document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        >
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
          <motion.div
            className={`relative w-full ${sizes[size]} bg-white dark:bg-gray-900 rounded-2xl shadow-xl border border-gray-200 dark:border-gray-700 z-10`}
            initial={{ opacity: 0, scale: 0.95, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 16 }}
          >
            {title && (
              <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-gray-700">
                <h3 className="text-lg font-bold text-gray-900 dark:text-white">{title}</h3>
                <button
                  onClick={onClose}
                  className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500 transition-colors"
                >
                  ✕
                </button>
              </div>
            )}
            <div className="p-6">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

// ══════════════════════════════════════════════════════════
// SENSOR GAUGE — circular progress ring
// ══════════════════════════════════════════════════════════
export const SensorGauge = ({ value, max = 100, label, unit = '%', color = '#16a34a', size = 80, icon }) => {
  const r      = (size / 2) - 8;
  const circ   = 2 * Math.PI * r;
  const pct    = Math.min(Math.max((value || 0) / max, 0), 1);
  const offset = circ * (1 - pct);
  return (
    <div className="flex flex-col items-center gap-1">
      <div style={{ width: size, height: size, position: 'relative' }}>
        <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
          <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="#e5e7eb" strokeWidth="7" />
          <circle
            cx={size/2} cy={size/2} r={r} fill="none"
            stroke={color} strokeWidth="7" strokeLinecap="round"
            strokeDasharray={circ} strokeDashoffset={offset}
            style={{ transition: 'stroke-dashoffset 1s ease' }}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span style={{ fontSize: size > 70 ? 14 : 11, fontWeight: 800, color }}>
            {value ?? '—'}{unit}
          </span>
        </div>
      </div>
      {icon  && <span className="text-xl">{icon}</span>}
      {label && <span className="text-xs text-gray-500 dark:text-gray-400 text-center font-medium">{label}</span>}
    </div>
  );
};

// ══════════════════════════════════════════════════════════
// METRIC BAR
// ══════════════════════════════════════════════════════════
export const MetricBar = ({ label, value, max = 100, color = 'bg-green-500', unit = '%', status }) => {
  const pct = Math.min(Math.max((value / max) * 100, 0), 100);
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between text-sm">
        <span className="text-gray-600 dark:text-gray-400 font-medium">{label}</span>
        <div className="flex items-center gap-2">
          {status && <Badge variant={status}>{status}</Badge>}
          <span className="font-bold text-gray-900 dark:text-white">{value}{unit}</span>
        </div>
      </div>
      <div className="metric-bar">
        <div className={`metric-fill ${color}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════
// STAT CARD
// ══════════════════════════════════════════════════════════
export const StatCard = ({ icon, label, value, change, changeUp = true, color = 'green' }) => {
  const colors = {
    green:  { bg: 'bg-green-100 dark:bg-green-900/30',   glow: 'bg-green-400'  },
    amber:  { bg: 'bg-amber-100 dark:bg-amber-900/30',   glow: 'bg-amber-400'  },
    blue:   { bg: 'bg-blue-100 dark:bg-blue-900/30',     glow: 'bg-blue-400'   },
    purple: { bg: 'bg-purple-100 dark:bg-purple-900/30', glow: 'bg-purple-400' },
    red:    { bg: 'bg-red-100 dark:bg-red-900/30',       glow: 'bg-red-400'    },
  };
  const c = colors[color] || colors.green;
  return (
    <div className="stat-card">
      <div className={`absolute top-0 right-0 w-20 h-20 rounded-full opacity-5 -translate-y-4 translate-x-4 ${c.glow}`} />
      <div className={`w-11 h-11 rounded-xl ${c.bg} flex items-center justify-center text-xl mb-4`}>
        {icon}
      </div>
      <div className="text-2xl font-extrabold tracking-tight text-gray-900 dark:text-white">{value}</div>
      <div className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{label}</div>
      {change && (
        <div className={`inline-flex items-center gap-1 mt-2 text-xs font-semibold px-2 py-0.5 rounded-md ${
          changeUp
            ? 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-400'
            : 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-400'
        }`}>
          {changeUp ? '▲' : '▼'} {change}
        </div>
      )}
    </div>
  );
};

// ══════════════════════════════════════════════════════════
// ALERT CARD
// ══════════════════════════════════════════════════════════
export const AlertCard = ({ priority = 'medium', title, message, actions = [], onDismiss }) => {
  const styles = {
    critical: { wrap: 'alert-critical', titleColor: 'text-red-700 dark:text-red-400',     icon: '🚨' },
    high:     { wrap: 'alert-high',     titleColor: 'text-amber-700 dark:text-amber-400', icon: '⚠️' },
    medium:   { wrap: 'alert-info',     titleColor: 'text-blue-700 dark:text-blue-400',   icon: '💡' },
    low:      { wrap: 'alert-success',  titleColor: 'text-green-700 dark:text-green-400', icon: '✅' },
  };
  const s = styles[priority] || styles.medium;
  return (
    <div className={`${s.wrap} relative`}>
      {onDismiss && (
        <button
          onClick={onDismiss}
          className="absolute top-3 right-3 text-gray-400 hover:text-gray-600 transition-colors"
        >
          ✕
        </button>
      )}
      <div className={`font-bold text-sm mb-1 flex items-center gap-2 ${s.titleColor}`}>
        <span>{s.icon}</span>{title}
      </div>
      <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">{message}</p>
      {actions.length > 0 && (
        <div className="flex gap-2 flex-wrap mt-3">
          {actions.map((a, i) => (
            <button key={i} onClick={a.onClick} className="btn-primary btn-sm text-xs">
              {a.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

// ══════════════════════════════════════════════════════════
// EMPTY STATE
// ══════════════════════════════════════════════════════════
export const EmptyState = ({ icon = '📭', title, message, action }) => (
  <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
    <div className="text-5xl mb-4">{icon}</div>
    <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">{title}</h3>
    <p className="text-sm text-gray-500 dark:text-gray-400 mb-6 max-w-sm">{message}</p>
    {action && <Button onClick={action.onClick}>{action.label}</Button>}
  </div>
);