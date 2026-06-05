import React, { useEffect, Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuthStore, useThemeStore, useNotificationStore, useIoTStore } from './store';
import { io } from 'socket.io-client';
import toast from 'react-hot-toast';

// ── Lazy page imports ─────────────────────────────────────
const LandingPage      = lazy(() => import('./pages/LandingPage'));
const AuthPage         = lazy(() => import('./pages/AuthPage'));
const DashboardPage    = lazy(() => import('./pages/DashboardPage'));
const DetectionPage    = lazy(() => import('./pages/DetectionPage'));
const IoTPage          = lazy(() => import('./pages/IoTPage'));
const SmartFarmPage    = lazy(() => import('./pages/SmartFarmPage'));
const MarketplacePage  = lazy(() => import('./pages/MarketplacePage'));
const StoragePage      = lazy(() => import('./pages/StoragePage'));
const ChatbotPage      = lazy(() => import('./pages/ChatbotPage'));
const AdminPage        = lazy(() => import('./pages/AdminPage'));
const ProfilePage      = lazy(() => import('./pages/ProfilePage'));
const FeedbackPage     = lazy(() => import('./pages/FeedbackPage'));
const IntelligencePage = lazy(() => import('./pages/IntelligencePage'));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 1000 * 60 * 2 },
    mutations: { retry: 0 },
  },
});

// ── Route guards ──────────────────────────────────────────
// FIXED: isAuthenticated and isAdmin are BOOLEANS, not functions
const PrivateRoute = ({ children, adminOnly = false }) => {
  const { isAuthenticated, isAdmin } = useAuthStore();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (adminOnly && !isAdmin) return <Navigate to="/dashboard" replace />;
  return children;
};

// ── Page loader ───────────────────────────────────────────
const PageLoader = () => (
  <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-950">
    <div className="flex flex-col items-center gap-4">
      <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-green-500 to-green-700 flex items-center justify-center text-2xl animate-spin-slow">
        🌿
      </div>
      <p className="text-sm font-medium text-gray-500 dark:text-gray-400">
        Loading AgriMind...
      </p>
    </div>
  </div>
);

let socket = null;

const initSocket = (token, stores) => {
  const WS_URL = process.env.REACT_APP_WS_URL || 'http://localhost:5000';
  if (socket?.connected) return socket;

  socket = io(WS_URL, {
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnectionAttempts: 5,
    reconnectionDelay:    2000,
  });

  socket.on('connect',    () => console.log('🔗 AgriMind real-time connected'));
  socket.on('disconnect', () => console.log('⚡ Real-time disconnected'));

  socket.on('notification', (notif) => {
    stores.addNotification(notif);
    const icon = notif.priority === 'critical' ? '🚨'
               : notif.priority === 'high'     ? '⚠️' : '🔔';
    toast(notif.message, { icon, duration: 5000 });
  });

  socket.on('broadcast', ({ title, message }) => {
    toast(`${title}: ${message}`, { icon: '📢', duration: 6000 });
  });

  socket.on('sensor_reading', ({ deviceId, reading }) => {
    stores.updateReading(deviceId, reading);
  });

  socket.on('ai_decision', (decision) => {
    stores.addAIDecision(decision);
  });

  socket.on('ai_alert', ({ priority, summary }) => {
    toast(summary, {
      icon: priority === 'critical' ? '🚨' : '🤖',
      duration: 8000,
    });
  });

  socket.on('new_order', ({ orderNumber, amount }) =>
    toast(`🛒 New order ${orderNumber} — KES ${amount?.toLocaleString()}`, { duration: 5000 }));

  socket.on('order_status', ({ status }) =>
    toast(`📦 Order status updated: ${status}`, { icon: '📦' }));

  socket.on('payment_success', ({ amount }) =>
    toast(`✅ Payment received — KES ${amount?.toLocaleString()}`, { icon: '💰', duration: 6000 }));

  socket.on('irrigation_override', ({ action }) =>
    toast(`💧 Irrigation ${action === 'start' ? 'started' : 'stopped'} manually`, { icon: '💧' }));

  socket.on('disease_alert', ({ disease_name, crop_type, distance_km }) =>
    toast(`⚠️ ${disease_name} outbreak ${distance_km}km away — check your ${crop_type}!`, {
      icon: '🦠', duration: 8000,
    }));

  return socket;
};

export const getSocket = () => socket;

export default function App() {
  const { accessToken, user }      = useAuthStore();
  const { initTheme }              = useThemeStore();
  const { addNotification }        = useNotificationStore();
  const { updateReading, addAIDecision } = useIoTStore();

  useEffect(() => { 
    if (initTheme) {
      initTheme(); 
    }
  }, [initTheme]);

  useEffect(() => {
    if (accessToken && user) {
      initSocket(accessToken, { addNotification, updateReading, addAIDecision });
    }
    return () => {
      if (socket?.connected) { socket.disconnect(); socket = null; }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken]);

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Suspense fallback={<PageLoader />}>
          <Routes>
            {/* Public */}
            <Route path="/"          element={<LandingPage />} />
            <Route path="/login"     element={<AuthPage mode="login" />} />
            <Route path="/register"  element={<AuthPage mode="register" />} />
            <Route path="/verify-email/:token"   element={<AuthPage mode="verify" />} />
            <Route path="/reset-password/:token" element={<AuthPage mode="reset" />} />

            {/* Protected */}
            <Route path="/dashboard"    element={<PrivateRoute><DashboardPage /></PrivateRoute>} />
            <Route path="/detection"    element={<PrivateRoute><DetectionPage /></PrivateRoute>} />
            <Route path="/iot"          element={<PrivateRoute><IoTPage /></PrivateRoute>} />
            <Route path="/smart-farm"   element={<PrivateRoute><SmartFarmPage /></PrivateRoute>} />
            <Route path="/marketplace"  element={<PrivateRoute><MarketplacePage /></PrivateRoute>} />
            <Route path="/storage"      element={<PrivateRoute><StoragePage /></PrivateRoute>} />
            <Route path="/chat"         element={<PrivateRoute><ChatbotPage /></PrivateRoute>} />
            <Route path="/profile"      element={<PrivateRoute><ProfilePage /></PrivateRoute>} />
            <Route path="/feedback"     element={<PrivateRoute><FeedbackPage /></PrivateRoute>} />
            <Route path="/intelligence" element={<PrivateRoute><IntelligencePage /></PrivateRoute>} />

            {/* Admin only */}
            <Route path="/admin" element={<PrivateRoute adminOnly><AdminPage /></PrivateRoute>} />

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>

        <Toaster
          position="top-right"
          toastOptions={{
            duration: 4000,
            style: {
              borderRadius:  '12px',
              fontFamily:    'Space Grotesk, Inter, sans-serif',
              fontSize:      '14px',
              fontWeight:    '500',
            },
            success: { iconTheme: { primary: '#16a34a', secondary: '#fff' } },
            error:   { iconTheme: { primary: '#dc2626', secondary: '#fff' } },
          }}
        />
      </BrowserRouter>
    </QueryClientProvider>
  );
}