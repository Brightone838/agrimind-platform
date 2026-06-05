import axios from 'axios';
import toast from 'react-hot-toast';

const BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api/v1';

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

// FIXED: Read token from correct location (agrimind-auth, not agrimind_access_token)
api.interceptors.request.use((config) => {
  const authStore = localStorage.getItem('agrimind-auth');
  let token = null;
  
  if (authStore) {
    try {
      const parsed = JSON.parse(authStore);
      token = parsed.state?.token || parsed.token;
    } catch (e) {
      console.error('Failed to parse auth store', e);
    }
  }
  
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
}, (err) => Promise.reject(err));

let refreshing = false;
let refreshQueue = [];

api.interceptors.response.use(
  (res) => res,
  async (err) => {
    const original = err.config;
    if (err.response?.status === 401 && !original._retry) {
      if (refreshing) {
        return new Promise((resolve, reject) => {
          refreshQueue.push({ resolve, reject });
        }).then(token => {
          original.headers.Authorization = `Bearer ${token}`;
          return api(original);
        });
      }
      original._retry = true;
      refreshing = true;
      try {
        const authStore = localStorage.getItem('agrimind-auth');
        let refreshToken = null;
        
        if (authStore) {
          try {
            const parsed = JSON.parse(authStore);
            refreshToken = parsed.state?.refreshToken || parsed.refreshToken;
          } catch (e) {
            console.error('Failed to parse auth store for refresh', e);
          }
        }
        
        if (!refreshToken) throw new Error('No refresh token');
        const { data } = await axios.post(`${BASE_URL}/auth/refresh`, { refreshToken });
        const newToken = data.data.accessToken;
        
        // Update the auth store with new token
        if (authStore) {
          try {
            const parsed = JSON.parse(authStore);
            parsed.state.token = newToken;
            parsed.token = newToken;
            localStorage.setItem('agrimind-auth', JSON.stringify(parsed));
          } catch (e) {
            console.error('Failed to update auth store', e);
          }
        }
        
        refreshQueue.forEach(p => p.resolve(newToken));
        refreshQueue = [];
        original.headers.Authorization = `Bearer ${newToken}`;
        return api(original);
      } catch (refreshErr) {
        refreshQueue.forEach(p => p.reject(refreshErr));
        refreshQueue = [];
        localStorage.removeItem('agrimind-auth');
        window.location.href = '/login';
        return Promise.reject(refreshErr);
      } finally {
        refreshing = false;
      }
    }
    const message = err.response?.data?.message || err.message || 'An error occurred';
    if (err.response?.status !== 404) toast.error(message);
    return Promise.reject(err);
  }
);

// ============================================================
// AUTHENTICATION APIS
// ============================================================
export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  refresh: (refreshToken) => api.post('/auth/refresh', { refreshToken }),
  logout: () => api.post('/auth/logout'),
  getMe: () => api.get('/auth/me'),
  verifyEmail: (token) => api.get(`/auth/verify-email/${token}`),
  forgotPassword: (email) => api.post('/auth/forgot-password', { email }),
  resetPassword: (data) => api.post('/auth/reset-password', data),
};

// ============================================================
// USERS APIS
// ============================================================
export const usersAPI = {
  getAll: (params) => api.get('/users', { params }),
  getById: (id) => api.get(`/users/${id}`),
  update: (id, data) => api.put(`/users/${id}`, data),
  delete: (id) => api.delete(`/users/${id}`),
  getFarmerProfile: (id) => api.get(`/users/${id}/farmer-profile`),
  updateFarmerProfile: (id, data) => api.put(`/users/${id}/farmer-profile`, data),
};

// ============================================================
// DETECTIONS APIS
// ============================================================
export const detectionsAPI = {
  create: (formData, onProgress) => api.post('/detections', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 60000,
    onUploadProgress: onProgress,
  }),
  getAll: (params) => api.get('/detections', { params }),
  getById: (id) => api.get(`/detections/${id}`),
  getStats: () => api.get('/detections/stats'),
};

// ============================================================
// DISEASES APIS
// ============================================================
export const diseasesAPI = {
  getAll: () => api.get('/diseases'),
  getById: (id) => api.get(`/diseases/${id}`),
  create: (data) => api.post('/diseases', data),
  update: (id, data) => api.put(`/diseases/${id}`, data),
  delete: (id) => api.delete(`/diseases/${id}`),
};

// ============================================================
// MARKETPLACE APIS
// ============================================================
export const marketplaceAPI = {
  getProducts: (params) => api.get('/marketplace', { params }),
  getProduct: (id) => api.get(`/marketplace/${id}`),
  createProduct: (formData) => api.post('/marketplace', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }),
  updateProduct: (id, data) => api.put(`/marketplace/${id}`, data),
  deleteProduct: (id) => api.delete(`/marketplace/${id}`),
};

// ============================================================
// ORDERS APIS
// ============================================================
export const ordersAPI = {
  create: (data) => api.post('/orders', data),
  getAll: (params) => api.get('/orders', { params }),
  getById: (id) => api.get(`/orders/${id}`),
  updateStatus: (id, status) => api.patch(`/orders/${id}/status`, { status }),
  cancel: (id) => api.delete(`/orders/${id}`),
};

// ============================================================
// PAYMENTS APIS
// ============================================================
export const paymentsAPI = {
  mpesaStkPush: (data) => api.post('/payments/mpesa/stk-push', data),
  stripeCreateIntent: (order_id) => api.post('/payments/stripe/create-intent', { order_id }),
  getAll: (params) => api.get('/payments', { params }),
};

// ============================================================
// WEATHER APIS
// ============================================================
export const weatherAPI = {
  getCurrent: (params) => api.get('/weather/current', { params }),
};

// ============================================================
// IoT APIS
// ============================================================
export const iotAPI = {
  getDevices: () => api.get('/iot/devices'),
  registerDevice: (data) => api.post('/iot/devices', data),
  updateDevice: (id, data) => api.put(`/iot/devices/${id}`, data),
  deleteDevice: (id) => api.delete(`/iot/devices/${id}`),
  ingestReading: (data) => api.post('/iot/readings', data),
  addManualReading: (data) => api.post('/iot/readings/manual', data),
  getReadings: (params) => api.get('/iot/readings', { params }),
  getDashboard: () => api.get('/iot/dashboard'),
  runAnalysis: (data) => api.post('/iot/ai/analyze', data),
  getDecisions: (params) => api.get('/iot/ai/decisions', { params }),
  getActiveAlerts: () => api.get('/iot/ai/active-alerts'),
  submitFeedback: (id, data) => api.patch(`/iot/ai/decisions/${id}/feedback`, data),
  analyzeSoil: (data) => api.post('/iot/soil/analyze', data),
  getCropSuitability: (data) => api.post('/iot/crops/suitability', data),
  getSuitabilityHistory: () => api.get('/iot/crops/suitability/history'),
  getSchedules: () => api.get('/iot/irrigation'),
  createSchedule: (data) => api.post('/iot/irrigation', data),
  updateSchedule: (id, data) => api.put(`/iot/irrigation/${id}`, data),
  checkIrrigation: (data) => api.post('/iot/irrigation/check', data),
  irrigationOverride: (id, data) => api.post(`/iot/irrigation/${id}/override`, data),
  getPestRisk: () => api.get('/iot/pests/risk'),
  logPestEvent: (data) => api.post('/iot/pests/events', data),
  getTrends: (params) => api.get('/iot/analytics/trends', { params }),
  getSummary: () => api.get('/iot/analytics/summary'),
};

// ============================================================
// NOTIFICATIONS APIS
// ============================================================
export const notificationsAPI = {
  getAll: (params) => api.get('/notifications', { params }),
  markRead: (id) => api.patch(`/notifications/${id}/read`),
  markAllRead: () => api.patch('/notifications/read-all'),
  delete: (id) => api.delete(`/notifications/${id}`),
};

// ============================================================
// ANALYTICS APIS
// ============================================================
export const analyticsAPI = {
  getDashboard: () => api.get('/analytics/dashboard'),
  getDiseaseTrends: () => api.get('/analytics/disease-trends'),
  getMarket: () => api.get('/analytics/market'),
  getRevenue: () => api.get('/analytics/revenue'),
};

// ============================================================
// ADMIN APIS
// ============================================================
export const adminAPI = {
  getStats: () => api.get('/admin/stats'),
  getUsers: (params) => api.get('/admin/users', { params }),
  toggleUserStatus: (id) => api.patch(`/admin/users/${id}/status`),
  broadcast: (data) => api.post('/admin/broadcast', data),
  getReport: (params) => api.get('/admin/report', { params }),
};

// ============================================================
// STORAGE APIS
// ============================================================
export const storageAPI = {
  getAll: () => api.get('/storage'),
  create: (data) => api.post('/storage', data),
  update: (id, data) => api.put(`/storage/${id}`, data),
};

// ============================================================
// NEW: INTELLIGENCE LAYER APIS (Layers 5-8)
// ============================================================
export const intelligenceAPI = {
  analyze: (data) => api.post('/intelligence/analyze', data),
  getDecisions: (params) => api.get('/intelligence/decisions', { params }),
  executeDecision: (data) => api.post('/intelligence/decisions/execute', data),
  getFarmerMemory: () => api.get('/intelligence/memory'),
  saveCropPerformance: (data) => api.post('/intelligence/memory/crop-performance', data),
  getWeatherPatterns: (params) => api.get('/intelligence/weather/patterns', { params }),
  getDiseasePatterns: (params) => api.get('/intelligence/disease/patterns', { params }),
  getMarketTrends: (params) => api.get('/intelligence/market/trends', { params }),
  searchKnowledge: (params) => api.get('/intelligence/knowledge', { params }),
  getKnowledgeEntry: (id) => api.get(`/intelligence/knowledge/${id}`),
  rateKnowledge: (id, data) => api.post(`/intelligence/knowledge/${id}/rate`, data),
  createKnowledge: (data) => api.post('/intelligence/knowledge', data),
  getPlatform: () => api.get('/intelligence/platform'),
};

// ============================================================
// NEW: FEEDBACK LOOP APIS (Layer 10)
// ============================================================
export const feedbackAPI = {
  getInterventions: (params) => api.get('/feedback/interventions', { params }),
  createIntervention: (data) => api.post('/feedback/interventions', data),
  submitFeedback: (id, data) => api.patch(`/feedback/interventions/${id}/feedback`, data),
  getOutcomes: () => api.get('/feedback/outcomes'),
  recordOutcome: (data) => api.post('/feedback/outcomes', data),
  getYields: (params) => api.get('/feedback/yields', { params }),
  addYield: (data) => api.post('/feedback/yields', data),
  getCommunityReports: (params) => api.get('/feedback/community/diseases', { params }),
  reportDisease: (data) => api.post('/feedback/community/diseases', data),
  verifyReport: (id) => api.patch(`/feedback/community/diseases/${id}/verify`),
  getMarketPrices: (params) => api.get('/feedback/market/prices', { params }),
  recordPrice: (data) => api.post('/feedback/market/prices', data),
  getGroups: (params) => api.get('/feedback/groups', { params }),
  createGroup: (data) => api.post('/feedback/groups', data),
  joinGroup: (id) => api.post(`/feedback/groups/${id}/join`),
  broadcastGroup: (id, data) => api.post(`/feedback/groups/${id}/broadcast`, data),
  getLearningStats: () => api.get('/feedback/learning/stats'),
};

export default api;