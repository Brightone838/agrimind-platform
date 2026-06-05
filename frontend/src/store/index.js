import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { authAPI, usersAPI, iotAPI, detectionsAPI, marketplaceAPI, notificationsAPI, adminAPI } from '../api';
import toast from 'react-hot-toast';

// ──────────────────────────────────────────────────────────
// AUTH STORE
// ──────────────────────────────────────────────────────────
export const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      isLoading: false,
      isAuthenticated: false,

      login: async (credentials) => {
        set({ isLoading: true });
        try {
          const { data } = await authAPI.login(credentials);
          console.log('Login response:', data);
          
          const { accessToken, refreshToken, user } = data.data;
          
          // Create the auth store object for localStorage
          const authStoreData = {
            state: { 
              user, 
              token: accessToken, 
              refreshToken: refreshToken, 
              isAuthenticated: true 
            },
            version: 0
          };
          
          // Save to localStorage
          localStorage.setItem('agrimind-auth', JSON.stringify(authStoreData));
          
          // Verify it was saved
          const saved = localStorage.getItem('agrimind-auth');
          console.log('Saved to localStorage:', saved);
          
          set({ user, token: accessToken, isAuthenticated: true, isLoading: false });
          toast.success(`Welcome back, ${user.first_name}!`);
          return { success: true };
        } catch (error) {
          console.error('Login error:', error);
          set({ isLoading: false });
          toast.error(error.response?.data?.message || 'Login failed');
          return { success: false, error: error.response?.data?.message };
        }
      },

      register: async (userData) => {
        set({ isLoading: true });
        try {
          const { data } = await authAPI.register(userData);
          console.log('Register response:', data);
          
          const { accessToken, refreshToken, user } = data.data;
          
          const authStoreData = {
            state: { 
              user, 
              token: accessToken, 
              refreshToken: refreshToken, 
              isAuthenticated: true 
            },
            version: 0
          };
          
          localStorage.setItem('agrimind-auth', JSON.stringify(authStoreData));
          
          set({ user, token: accessToken, isAuthenticated: true, isLoading: false });
          toast.success('Account created successfully!');
          return { success: true };
        } catch (error) {
          console.error('Register error:', error);
          set({ isLoading: false });
          toast.error(error.response?.data?.message || 'Registration failed');
          return { success: false, error: error.response?.data?.message };
        }
      },

      logout: async () => {
        set({ isLoading: true });
        try {
          await authAPI.logout();
        } catch (error) {
          console.error('Logout error:', error);
        }
        localStorage.removeItem('agrimind-auth');
        set({ user: null, token: null, isAuthenticated: false, isLoading: false });
        toast.success('Logged out successfully');
      },

      refreshToken: async () => {
        const authStore = localStorage.getItem('agrimind-auth');
        let refreshToken = null;
        
        if (authStore) {
          try {
            const parsed = JSON.parse(authStore);
            refreshToken = parsed.state?.refreshToken || parsed.refreshToken;
          } catch (e) {
            console.error('Failed to parse auth store', e);
          }
        }
        
        if (!refreshToken) return false;
        try {
          const { data } = await authAPI.refreshToken({ refreshToken });
          const { accessToken, refreshToken: newRefreshToken } = data.data;
          
          const authStoreData = localStorage.getItem('agrimind-auth');
          if (authStoreData) {
            try {
              const parsed = JSON.parse(authStoreData);
              parsed.state.token = accessToken;
              parsed.state.refreshToken = newRefreshToken;
              localStorage.setItem('agrimind-auth', JSON.stringify(parsed));
            } catch (e) {}
          }
          
          set({ token: accessToken });
          return true;
        } catch (error) {
          set({ user: null, token: null, isAuthenticated: false });
          localStorage.removeItem('agrimind-auth');
          return false;
        }
      },

      updateUser: (userData) => {
        set((state) => ({ user: { ...state.user, ...userData } }));
      },
    }),
    {
      name: 'agrimind-auth',
      partialize: (state) => ({ user: state.user, token: state.token, isAuthenticated: state.isAuthenticated }),
    }
  )
);

// ──────────────────────────────────────────────────────────
// THEME STORE (FIXED - with initTheme)
// ──────────────────────────────────────────────────────────
export const useThemeStore = create((set) => ({
  dark: localStorage.getItem('theme') === 'dark',
  initTheme: () => {
    const isDark = localStorage.getItem('theme') === 'dark';
    set({ dark: isDark });
    if (isDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  },
  toggle: () => {
    const newDark = !useThemeStore.getState().dark;
    set({ dark: newDark });
    localStorage.setItem('theme', newDark ? 'dark' : 'light');
    if (newDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  },
}));

// ──────────────────────────────────────────────────────────
// NOTIFICATION STORE
// ──────────────────────────────────────────────────────────
export const useNotificationStore = create((set, get) => ({
  notifications: [],
  unreadCount: 0,
  isLoading: false,

  fetchNotifications: async (params = {}) => {
    set({ isLoading: true });
    try {
      const { data } = await notificationsAPI.getAll(params);
      const notifs = data.data.notifications || [];
      const unread = data.data.unread_count || 0;
      set({ notifications: notifs, unreadCount: unread, isLoading: false });
      return notifs;
    } catch (error) {
      console.error('Failed to fetch notifications:', error);
      set({ isLoading: false });
      return [];
    }
  },

  markAsRead: async (id) => {
    try {
      await notificationsAPI.markRead(id);
      set((state) => ({
        notifications: state.notifications.map((n) =>
          n.id === id ? { ...n, is_read: true } : n
        ),
        unreadCount: Math.max(0, state.unreadCount - 1),
      }));
    } catch (error) {
      console.error('Failed to mark as read:', error);
    }
  },

  markAllRead: async () => {
    try {
      await notificationsAPI.markAllRead();
      set((state) => ({
        notifications: state.notifications.map((n) => ({ ...n, is_read: true })),
        unreadCount: 0,
      }));
      toast.success('All notifications marked as read');
    } catch (error) {
      console.error('Failed to mark all as read:', error);
    }
  },

  addNotification: (notification) => {
    set((state) => ({
      notifications: [notification, ...state.notifications],
      unreadCount: state.unreadCount + 1,
    }));
  },
}));

// ──────────────────────────────────────────────────────────
// FARM STORE (FIXED - added missing addDetection, setWeather, detections)
// ──────────────────────────────────────────────────────────
export const useFarmStore = create((set, get) => ({
  farms: [],
  currentFarm: null,
  crops: [],
  weather: null,
  detections: [],
  isLoading: false,

  fetchFarms: async () => {
    set({ isLoading: true });
    try {
      const { data } = await usersAPI.getFarmerProfile();
      const farms = data.data || [];
      set({ farms, isLoading: false });
      return farms;
    } catch (error) {
      console.error('Failed to fetch farms:', error);
      set({ isLoading: false });
      return [];
    }
  },

  setCurrentFarm: (farm) => set({ currentFarm: farm }),
  
  setWeather: (weather) => set({ weather }),
  
  addDetection: (detection) => {
    set((state) => ({
      detections: [detection, ...(state.detections || [])],
    }));
  },
  
  setDetections: (detections) => set({ detections }),

  updateFarm: async (id, farmData) => {
    set({ isLoading: true });
    try {
      const { data } = await usersAPI.updateFarm(id, farmData);
      set((state) => ({
        farms: state.farms.map((f) => (f.id === id ? data.data : f)),
        currentFarm: state.currentFarm?.id === id ? data.data : state.currentFarm,
        isLoading: false,
      }));
      toast.success('Farm updated successfully');
      return { success: true };
    } catch (error) {
      set({ isLoading: false });
      toast.error('Failed to update farm');
      return { success: false };
    }
  },
}));

// ──────────────────────────────────────────────────────────
// IoT STORE
// ──────────────────────────────────────────────────────────
export const useIoTStore = create((set, get) => ({
  devices: [],
  dashboard: null,
  aggregated: null,
  onlineCount: 0,
  activeAlerts: [],
  isLoading: false,
  isAnalyzing: false,

  fetchDashboard: async () => {
    set({ isLoading: true });
    try {
      const { data } = await iotAPI.getDashboard();
      const dashboardData = data.data || {};
      set({
        dashboard: dashboardData,
        aggregated: dashboardData.aggregated,
        devices: dashboardData.devices || [],
        onlineCount: dashboardData.online_count || 0,
        activeAlerts: dashboardData.active_alerts || [],
        isLoading: false,
      });
      return dashboardData;
    } catch (error) {
      console.error('Failed to fetch IoT dashboard:', error);
      set({ isLoading: false });
      return null;
    }
  },

  fetchDevices: async () => {
    set({ isLoading: true });
    try {
      const { data } = await iotAPI.getDevices();
      const devices = data.data || [];
      set({ devices, isLoading: false });
      return devices;
    } catch (error) {
      console.error('Failed to fetch devices:', error);
      set({ isLoading: false });
      return [];
    }
  },

  addDevice: async (deviceData) => {
    set({ isLoading: true });
    try {
      const { data } = await iotAPI.registerDevice(deviceData);
      const newDevice = data.data;
      set((state) => ({ devices: [...state.devices, newDevice], isLoading: false }));
      toast.success('Device added successfully');
      return { success: true, device: newDevice };
    } catch (error) {
      set({ isLoading: false });
      toast.error('Failed to add device');
      return { success: false };
    }
  },

  addManualReading: async (readingData) => {
    try {
      await iotAPI.addManualReading(readingData);
      toast.success('Reading added successfully');
      return { success: true };
    } catch (error) {
      toast.error('Failed to add reading');
      return { success: false };
    }
  },

  runAnalysis: async (options = {}) => {
    set({ isAnalyzing: true });
    try {
      const { data } = await iotAPI.runAIAnalysis(options);
      toast.success('AI analysis completed!');
      set({ isAnalyzing: false });
      return data.data;
    } catch (error) {
      console.error('AI analysis failed:', error);
      toast.error('Analysis failed. Please try again.');
      set({ isAnalyzing: false });
      return null;
    }
  },

  updateDevice: (deviceId, updates) => {
    set((state) => ({
      devices: state.devices.map((d) =>
        d.id === deviceId ? { ...d, ...updates } : d
      ),
    }));
  },
}));

// ──────────────────────────────────────────────────────────
// DETECTION STORE
// ──────────────────────────────────────────────────────────
export const useDetectionStore = create((set, get) => ({
  detections: [],
  currentDetection: null,
  stats: null,
  isLoading: false,
  isScanning: false,
  progress: 0,
  result: null,

  scan: async ({ file, cropType, detectionId = null }) => {
    set({ isScanning: true, progress: 0, result: null });
    const progressInterval = setInterval(() => {
      set((state) => ({
        progress: Math.min(state.progress + 10, 90),
      }));
    }, 300);

    try {
      const formData = new FormData();
      formData.append('image', file);
      formData.append('crop_type', cropType);
      if (detectionId) formData.append('detection_id', detectionId);

      const { data } = await detectionsAPI.create(formData);
      const detection = data.data;
      set({
        result: detection,
        currentDetection: detection,
        progress: 100,
        isScanning: false,
      });
      clearInterval(progressInterval);
      toast.success('Scan complete!');
      return detection;
    } catch (error) {
      clearInterval(progressInterval);
      set({ isScanning: false, progress: 0 });
      toast.error(error.response?.data?.message || 'Scan failed');
      return null;
    }
  },

  fetchDetections: async (params = {}) => {
    set({ isLoading: true });
    try {
      const { data } = await detectionsAPI.getAll(params);
      const detections = data.data.detections || [];
      set({ detections, isLoading: false });
      return detections;
    } catch (error) {
      console.error('Failed to fetch detections:', error);
      set({ isLoading: false });
      return [];
    }
  },

  fetchStats: async () => {
    try {
      const { data } = await detectionsAPI.getStats();
      set({ stats: data.data });
      return data.data;
    } catch (error) {
      console.error('Failed to fetch stats:', error);
      return null;
    }
  },

  clearResult: () => set({ result: null, progress: 0 }),
}));

// ──────────────────────────────────────────────────────────
// MARKETPLACE STORE
// ──────────────────────────────────────────────────────────
export const useMarketplaceStore = create((set, get) => ({
  products: [],
  productDetails: null,
  orders: [],
  isLoading: false,

  fetchProducts: async (params = {}) => {
    set({ isLoading: true });
    try {
      const { data } = await marketplaceAPI.getProducts(params);
      const products = data.data.products || [];
      set({ products, isLoading: false });
      return products;
    } catch (error) {
      console.error('Failed to fetch products:', error);
      set({ isLoading: false });
      return [];
    }
  },

  fetchProduct: async (id) => {
    set({ isLoading: true });
    try {
      const { data } = await marketplaceAPI.getProduct(id);
      const product = data.data.product;
      set({ productDetails: product, isLoading: false });
      return product;
    } catch (error) {
      console.error('Failed to fetch product:', error);
      set({ isLoading: false });
      return null;
    }
  },

  fetchOrders: async () => {
    set({ isLoading: true });
    try {
      const { data } = await marketplaceAPI.getOrders();
      const orders = data.data.orders || [];
      set({ orders, isLoading: false });
      return orders;
    } catch (error) {
      console.error('Failed to fetch orders:', error);
      set({ isLoading: false });
      return [];
    }
  },

  createOrder: async (orderData) => {
    set({ isLoading: true });
    try {
      const { data } = await marketplaceAPI.createOrder(orderData);
      const order = data.data.order;
      set((state) => ({ orders: [order, ...state.orders], isLoading: false }));
      toast.success('Order placed successfully!');
      return { success: true, order };
    } catch (error) {
      set({ isLoading: false });
      toast.error(error.response?.data?.message || 'Order failed');
      return { success: false };
    }
  },

  createProduct: async (productData) => {
    set({ isLoading: true });
    try {
      const { data } = await marketplaceAPI.createProduct(productData);
      const product = data.data.product;
      set((state) => ({ products: [product, ...state.products], isLoading: false }));
      toast.success('Product listed successfully!');
      return { success: true, product };
    } catch (error) {
      set({ isLoading: false });
      toast.error(error.response?.data?.message || 'Failed to list product');
      return { success: false };
    }
  },
}));

// ──────────────────────────────────────────────────────────
// ADMIN STORE
// ──────────────────────────────────────────────────────────
export const useAdminStore = create((set, get) => ({
  stats: null,
  users: [],
  isLoading: false,

  fetchStats: async () => {
    set({ isLoading: true });
    try {
      const { data } = await adminAPI.getStats();
      const stats = data.data;
      set({ stats, isLoading: false });
      return stats;
    } catch (error) {
      console.error('Failed to fetch admin stats:', error);
      set({ isLoading: false });
      return null;
    }
  },

  fetchUsers: async (params = {}) => {
    set({ isLoading: true });
    try {
      const { data } = await adminAPI.getUsers(params);
      const users = data.data.users || [];
      set({ users, isLoading: false });
      return users;
    } catch (error) {
      console.error('Failed to fetch users:', error);
      set({ isLoading: false });
      return [];
    }
  },

  toggleUserStatus: async (userId) => {
    try {
      await adminAPI.toggleUserStatus(userId);
      set((state) => ({
        users: state.users.map((u) =>
          u.id === userId ? { ...u, is_active: !u.is_active } : u
        ),
      }));
      toast.success('User status updated');
      return { success: true };
    } catch (error) {
      toast.error('Failed to update user status');
      return { success: false };
    }
  },

  broadcast: async (broadcastData) => {
    set({ isLoading: true });
    try {
      await adminAPI.broadcast(broadcastData);
      toast.success('Broadcast sent successfully!');
      set({ isLoading: false });
      return { success: true };
    } catch (error) {
      set({ isLoading: false });
      toast.error('Failed to send broadcast');
      return { success: false };
    }
  },
}));