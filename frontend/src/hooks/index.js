import { useCallback, useEffect, useRef, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { useAuthStore, useIoTStore, useFarmStore } from '../store';
import { iotAPI, weatherAPI, detectionsAPI, analyticsAPI, notificationsAPI, intelligenceAPI, feedbackAPI } from '../api';

// FIXED: Removed parentheses from isAuthenticated, isAdmin, isFarmer
export const useAuth = () => {
  const store = useAuthStore();
  return {
    user: store.user,
    isAuthenticated: store.isAuthenticated,
    isAdmin: store.isAdmin,
    isFarmer: store.isFarmer,
    login: store.login,
    register: store.register,
    logout: store.logout,
    isLoading: store.isLoading,
  };
};

// ============================================================
// WEATHER HOOK
// ============================================================
export const useWeather = (params = {}) => {
  const { setWeather } = useFarmStore();
  return useQuery({
    queryKey: ['weather', params],
    queryFn: async () => {
      const { data } = await weatherAPI.getCurrent(params);
      setWeather(data.data);
      return data.data;
    },
    staleTime: 1000 * 60 * 30,
    retry: false,
  });
};

// ============================================================
// IoT HOOK
// ============================================================
export const useIoT = () => {
  const store = useIoTStore();
  const qc = useQueryClient();

  const dashboardQuery = useQuery({
    queryKey: ['iot-dashboard'],
    queryFn: async () => {
      const { data } = await iotAPI.getDashboard();
      store.setDevices(Object.values(data.data.latest_readings || {}).map(r => r.device));
      store.setAggregated(data.data.aggregated || {});
      store.setActiveAlerts(data.data.ai_decisions?.filter(d => d.priority === 'critical' || d.priority === 'high') || []);
      return data.data;
    },
    refetchInterval: 1000 * 30,
    staleTime: 0,
  });

  const runAnalysis = useMutation({
    mutationFn: (params) => iotAPI.runAnalysis(params),
    onSuccess: ({ data }) => {
      toast.success('AI analysis complete! 🤖');
      qc.invalidateQueries({ queryKey: ['iot-dashboard'] });
      qc.invalidateQueries({ queryKey: ['ai-decisions'] });
      return data.data;
    },
  });

  const checkIrrigation = useMutation({
    mutationFn: (data) => iotAPI.checkIrrigation(data),
    onSuccess: ({ data }) => data.data,
  });

  return {
    dashboard: dashboardQuery.data,
    isLoading: dashboardQuery.isLoading,
    aggregated: store.aggregated,
    devices: store.devices,
    onlineCount: store.onlineCount,
    runAnalysis: runAnalysis.mutate,
    isAnalyzing: runAnalysis.isPending,
    checkIrrigation: checkIrrigation.mutate,
    getSensorValue: store.getSensorValue,
    activeAlerts: store.activeAlerts,
  };
};

// ============================================================
// AI DECISIONS HOOK (IoT)
// ============================================================
export const useAIDecisions = (params = {}) => {
  const query = useQuery({
    queryKey: ['ai-decisions', params],
    queryFn: async () => {
      const { data } = await iotAPI.getDecisions(params);
      return data.data;
    },
    staleTime: 1000 * 60 * 2,
  });

  const submitFeedback = useMutation({
    mutationFn: ({ id, feedback, status }) => iotAPI.submitFeedback(id, { feedback, status }),
    onSuccess: () => toast.success('Feedback recorded. Thank you!'),
  });

  return { ...query, submitFeedback: submitFeedback.mutate };
};

// ============================================================
// DISEASE DETECTION HOOK
// ============================================================
export const useDetection = () => {
  const [progress, setProgress] = useState(0);
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState(null);
  const { addDetection } = useFarmStore();
  const qc = useQueryClient();

  const scan = useCallback(async ({ file, cropType, notes, latitude, longitude }) => {
    setScanning(true);
    setProgress(0);
    setResult(null);
    const formData = new FormData();
    formData.append('image', file);
    formData.append('crop_type', cropType || 'unknown');
    if (notes) formData.append('notes', notes);
    if (latitude) formData.append('latitude', latitude);
    if (longitude) formData.append('longitude', longitude);
    try {
      const { data } = await detectionsAPI.create(formData, (evt) => {
        setProgress(Math.round((evt.loaded / evt.total) * 60));
      });
      setProgress(100);
      const detection = data.data;
      setResult(detection);
      addDetection(detection.detection);
      qc.invalidateQueries({ queryKey: ['detections'] });
      if (detection.summary?.disease_name) {
        toast.error(`⚠️ ${detection.summary.disease_name} detected — ${detection.summary.confidence}% confidence`);
      } else {
        toast.success('✅ Crop appears healthy!');
      }
      return detection;
    } catch (err) {
      toast.error('Scan failed. Please try again.');
      throw err;
    } finally {
      setScanning(false);
    }
  }, [addDetection, qc]);

  const historyQuery = useQuery({
    queryKey: ['detections'],
    queryFn: async () => {
      const { data } = await detectionsAPI.getAll({ limit: 50 });
      return data.data;
    },
    staleTime: 1000 * 60,
  });

  const statsQuery = useQuery({
    queryKey: ['detection-stats'],
    queryFn: async () => {
      const { data } = await detectionsAPI.getStats();
      return data.data;
    },
    staleTime: 1000 * 60 * 5,
  });

  return {
    scan, scanning, progress, result,
    history: historyQuery.data?.detections || [],
    historyLoading: historyQuery.isLoading,
    stats: statsQuery.data,
  };
};

// ============================================================
// DASHBOARD HOOK
// ============================================================
export const useDashboard = () => {
  return useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: async () => {
      const { data } = await analyticsAPI.getDashboard();
      return data.data;
    },
    staleTime: 1000 * 60 * 3,
  });
};

// ============================================================
// NOTIFICATIONS HOOK
// ============================================================
export const useNotifications = () => {
  const qc = useQueryClient();

  const query = useQuery({
    queryKey: ['notifications'],
    queryFn: async () => {
      const { data } = await notificationsAPI.getAll({ limit: 30 });
      return data.data;
    },
    refetchInterval: 1000 * 60,
  });

  const markRead = useMutation({
    mutationFn: (id) => notificationsAPI.markRead(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const markAllRead = useMutation({
    mutationFn: () => notificationsAPI.markAllRead(),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });

  return { ...query, markRead: markRead.mutate, markAllRead: markAllRead.mutate };
};

// ============================================================
// CAMERA HOOK
// ============================================================
export const useCamera = () => {
  const webcamRef = useRef(null);
  const [cameraMode, setCameraMode] = useState(false);
  const [capturedImage, setCapturedImage] = useState(null);

  const capture = useCallback(() => {
    const imageSrc = webcamRef.current?.getScreenshot();
    if (imageSrc) {
      setCapturedImage(imageSrc);
      const arr = imageSrc.split(',');
      const mime = arr[0].match(/:(.*?);/)[1];
      const bstr = atob(arr[1]);
      const u8arr = new Uint8Array(bstr.length);
      for (let i = 0; i < bstr.length; i++) u8arr[i] = bstr.charCodeAt(i);
      return new File([u8arr], 'camera-capture.jpg', { type: mime });
    }
    return null;
  }, [webcamRef]);

  const reset = () => { setCapturedImage(null); setCameraMode(false); };

  return { webcamRef, cameraMode, setCameraMode, capturedImage, capture, reset };
};

// ============================================================
// CROP SUITABILITY HOOK
// ============================================================
export const useCropSuitability = () => {
  const analyze = useMutation({
    mutationFn: (data) => iotAPI.getCropSuitability(data),
    onSuccess: () => toast.success('Crop suitability analysis complete! 🌾'),
  });

  const historyQuery = useQuery({
    queryKey: ['crop-suitability-history'],
    queryFn: async () => {
      const { data } = await iotAPI.getSuitabilityHistory();
      return data.data.analyses;
    },
    staleTime: 1000 * 60 * 10,
  });

  return {
    analyze: analyze.mutate,
    isAnalyzing: analyze.isPending,
    result: analyze.data?.data?.data,
    history: historyQuery.data || [],
  };
};

// ============================================================
// NEW: FULL INTELLIGENCE (AgriMind Core - Layer 6)
// ============================================================
export const useIntelligence = (cropType = null) => {
  const qc = useQueryClient();

  const query = useQuery({
    queryKey: ['intelligence', cropType],
    queryFn: async () => {
      try {
        const { data } = await intelligenceAPI.analyze({
          crop_type: cropType || undefined,
        });
        return data.data;
      } catch {
        return null;
      }
    },
    staleTime: 1000 * 60 * 15,
    retry: false,
  });

  const refresh = useMutation({
    mutationFn: (params) => intelligenceAPI.analyze({ ...params, force_refresh: true }),
    onSuccess: () => {
      toast.success('🧠 Full AI analysis updated!');
      qc.invalidateQueries({ queryKey: ['intelligence'] });
      qc.invalidateQueries({ queryKey: ['decisions'] });
    },
  });

  return {
    ...query,
    report: query.data,
    refresh: refresh.mutate,
    refreshing: refresh.isPending,
  };
};

// ============================================================
// NEW: DECISIONS (Decision Engine - Layer 8)
// ============================================================
export const useDecisions = (cropType = null) => {
  const qc = useQueryClient();

  const query = useQuery({
    queryKey: ['decisions', cropType],
    queryFn: async () => {
      try {
        const { data } = await intelligenceAPI.getDecisions({
          crop_type: cropType || undefined,
        });
        return data.data;
      } catch {
        return { decisions: [], decision_count: 0 };
      }
    },
    staleTime: 1000 * 60 * 15,
    refetchInterval: 1000 * 60 * 30,
  });

  const execute = useMutation({
    mutationFn: (data) => intelligenceAPI.executeDecision(data),
    onSuccess: () => {
      toast.success('✅ Decision executed!');
      qc.invalidateQueries({ queryKey: ['decisions'] });
    },
  });

  return {
    ...query,
    decisions: query.data?.decisions || [],
    criticalCount: (query.data?.decisions || []).filter(d => d.priority === 'critical').length,
    highCount: (query.data?.decisions || []).filter(d => d.priority === 'high').length,
    execute: execute.mutate,
    executing: execute.isPending,
  };
};

// ============================================================
// NEW: FARMER MEMORY (Data Lake - Layer 3)
// ============================================================
export const useFarmerMemory = () => {
  return useQuery({
    queryKey: ['farmer-memory'],
    queryFn: async () => {
      try {
        const { data } = await intelligenceAPI.getFarmerMemory();
        return data.data;
      } catch {
        return {};
      }
    },
    staleTime: 1000 * 60 * 30,
  });
};

// ============================================================
// NEW: KNOWLEDGE BASE (Layer 4)
// ============================================================
export const useKnowledge = (query = '', cropType = '') => {
  return useQuery({
    queryKey: ['knowledge', query, cropType],
    queryFn: async () => {
      if (!query && !cropType) return { results: [] };
      try {
        const { data } = await intelligenceAPI.searchKnowledge({
          q: query || undefined,
          crop_type: cropType || undefined,
        });
        return data.data;
      } catch {
        return { results: [] };
      }
    },
    enabled: !!(query || cropType),
    staleTime: 1000 * 60 * 60,
  });
};

// ============================================================
// NEW: FEEDBACK LOOP (Layer 10)
// ============================================================
export const useFeedbackLoop = () => {
  const qc = useQueryClient();

  const interventionsQ = useQuery({
    queryKey: ['interventions'],
    queryFn: async () => {
      try {
        const { data } = await feedbackAPI.getInterventions({ status: 'pending' });
        return data.data;
      } catch {
        return { interventions: [] };
      }
    },
    staleTime: 1000 * 60 * 5,
  });

  const learningQ = useQuery({
    queryKey: ['learning-stats'],
    queryFn: async () => {
      try {
        const { data } = await feedbackAPI.getLearningStats();
        return data.data;
      } catch {
        return {};
      }
    },
    staleTime: 1000 * 60 * 15,
  });

  const submitFeedback = useMutation({
    mutationFn: ({ id, data }) => feedbackAPI.submitFeedback(id, data),
    onSuccess: () => {
      toast.success('✅ Feedback recorded! AgriMind is learning from your farm.');
      qc.invalidateQueries({ queryKey: ['interventions'] });
      qc.invalidateQueries({ queryKey: ['learning-stats'] });
    },
  });

  const reportDisease = useMutation({
    mutationFn: (data) => feedbackAPI.reportDisease(data),
    onSuccess: ({ data }) => {
      toast.success(`✅ Outbreak reported! ${data?.data?.nearby_farmers_alerted || 0} farmers alerted.`);
      qc.invalidateQueries({ queryKey: ['community-reports'] });
    },
  });

  const addYield = useMutation({
    mutationFn: (data) => feedbackAPI.addYield(data),
    onSuccess: () => {
      toast.success('✅ Yield record saved! Help us improve predictions.');
      qc.invalidateQueries({ queryKey: ['farmer-memory'] });
    },
  });

  const recordPrice = useMutation({
    mutationFn: (data) => feedbackAPI.recordPrice(data),
    onSuccess: () => {
      toast.success('✅ Price recorded! Community data updated.');
      qc.invalidateQueries({ queryKey: ['market-trends'] });
    },
  });

  return {
    pendingInterventions: interventionsQ.data?.interventions || [],
    learningStats: learningQ.data || {},
    isLoadingInterventions: interventionsQ.isLoading,
    submitFeedback: submitFeedback.mutate,
    isSubmitting: submitFeedback.isPending,
    reportDisease: reportDisease.mutate,
    isReporting: reportDisease.isPending,
    addYield: addYield.mutate,
    isAddingYield: addYield.isPending,
    recordPrice: recordPrice.mutate,
    isRecordingPrice: recordPrice.isPending,
  };
};