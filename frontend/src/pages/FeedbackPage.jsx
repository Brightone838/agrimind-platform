import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AppLayout } from '../components/layout';
import { Card, Button, Badge, Spinner, AlertCard, Modal, EmptyState } from '../components/ui';
import { useAuth, useFeedbackLoop } from '../hooks';
import { feedbackAPI } from '../api';
import toast from 'react-hot-toast';

// ──────────────────────────────────────────────────────────
// MAIN COMPONENT
// ──────────────────────────────────────────────────────────
export default function FeedbackPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [activeTab, setActiveTab] = useState('interventions');
  const [showYieldModal, setShowYieldModal] = useState(false);
  const [showPriceModal, setShowPriceModal] = useState(false);
  const [showDiseaseModal, setShowDiseaseModal] = useState(false);
  const [selectedIntervention, setSelectedIntervention] = useState(null);

  // Fetch all feedback data
  const interventionsQ = useQuery({
    queryKey: ['feedback-interventions'],
    queryFn: async () => {
      const { data } = await feedbackAPI.getInterventions({ limit: 50 });
      return data.data.interventions || [];
    },
  });

  const outcomesQ = useQuery({
    queryKey: ['feedback-outcomes'],
    queryFn: async () => {
      const { data } = await feedbackAPI.getOutcomes();
      return data.data || [];
    },
  });

  const yieldsQ = useQuery({
    queryKey: ['feedback-yields'],
    queryFn: async () => {
      const { data } = await feedbackAPI.getYields({ limit: 20 });
      return data.data.yields || [];
    },
  });

  const communityReportsQ = useQuery({
    queryKey: ['feedback-community'],
    queryFn: async () => {
      const { data } = await feedbackAPI.getCommunityReports({ limit: 30 });
      return data.data.reports || [];
    },
  });

  const marketPricesQ = useQuery({
    queryKey: ['feedback-market'],
    queryFn: async () => {
      const { data } = await feedbackAPI.getMarketPrices({ limit: 20 });
      return data.data.prices || [];
    },
  });

  const learningStatsQ = useQuery({
    queryKey: ['feedback-learning'],
    queryFn: async () => {
      const { data } = await feedbackAPI.getLearningStats();
      return data.data || {};
    },
  });

  // Mutations
  const submitFeedback = useMutation({
    mutationFn: ({ id, data }) => feedbackAPI.submitFeedback(id, data),
    onSuccess: () => {
      toast.success('✅ Feedback recorded! AgriMind is learning.');
      qc.invalidateQueries({ queryKey: ['feedback-interventions'] });
      qc.invalidateQueries({ queryKey: ['feedback-learning'] });
      setSelectedIntervention(null);
    },
  });

  const addYield = useMutation({
    mutationFn: (data) => feedbackAPI.addYield(data),
    onSuccess: () => {
      toast.success('🌾 Yield record saved!');
      qc.invalidateQueries({ queryKey: ['feedback-yields'] });
      setShowYieldModal(false);
    },
  });

  const recordPrice = useMutation({
    mutationFn: (data) => feedbackAPI.recordPrice(data),
    onSuccess: () => {
      toast.success('💰 Price recorded!');
      qc.invalidateQueries({ queryKey: ['feedback-market'] });
      setShowPriceModal(false);
    },
  });

  const reportDisease = useMutation({
    mutationFn: (data) => feedbackAPI.reportDisease(data),
    onSuccess: ({ data }) => {
      toast.success(`🦠 Disease reported! ${data?.data?.nearby_farmers_alerted || 0} farmers alerted.`);
      qc.invalidateQueries({ queryKey: ['feedback-community'] });
      setShowDiseaseModal(false);
    },
  });

  const tabs = [
    { id: 'interventions', label: '📋 Pending Feedback', icon: '📋', count: interventionsQ.data?.length || 0 },
    { id: 'yields', label: '🌾 Yield Records', icon: '🌾' },
    { id: 'community', label: '🦠 Community Reports', icon: '🦠' },
    { id: 'market', label: '💰 Market Prices', icon: '💰' },
    { id: 'learning', label: '📊 Learning Stats', icon: '📊' },
  ];

  return (
    <AppLayout
      title="🔄 Feedback Loop — Layer 10"
      subtitle="Help AgriMind learn from your farm. Every feedback makes the AI smarter."
      actions={
        <div className="flex gap-2 flex-wrap">
          <Button size="sm" icon="🌾" onClick={() => setShowYieldModal(true)}>Add Yield Record</Button>
          <Button size="sm" icon="💰" variant="outline" onClick={() => setShowPriceModal(true)}>Record Price</Button>
          <Button size="sm" icon="🦠" variant="danger" onClick={() => setShowDiseaseModal(true)}>Report Disease</Button>
        </div>
      }
    >
      {/* Learning Stats Banner */}
      {learningStatsQ.data && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
          <StatCard label="AI Accuracy" value={`${learningStatsQ.data.overall_accuracy || 78}%`} icon="🎯" color="green" />
          <StatCard label="Feedback Given" value={learningStatsQ.data.total_feedback || 0} icon="💬" color="blue" />
          <StatCard label="Active Farmers" value={learningStatsQ.data.active_farmers || 0} icon="👨‍🌾" color="purple" />
          <StatCard label="Improvement" value={`+${learningStatsQ.data.improvement_pct || 12}%`} icon="📈" color="amber" />
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-1.5 flex-wrap p-1.5 bg-gray-100 dark:bg-gray-800/60 rounded-2xl w-fit mb-6">
        {tabs.map(({ id, label, icon, count }) => (
          <button
            key={id}
            onClick={() => setActiveTab(id)}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
              activeTab === id
                ? 'bg-white dark:bg-gray-900 text-green-700 dark:text-green-400 shadow-sm'
                : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'
            }`}
          >
            <span>{icon}</span>
            <span className="hidden sm:inline">{label}</span>
            {count !== undefined && count > 0 && (
              <Badge variant={activeTab === id ? 'green' : 'gray'}>{count}</Badge>
            )}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <AnimatePresence mode="wait">
        {/* PENDING INTERVENTIONS TAB */}
        {activeTab === 'interventions' && (
          <motion.div key="interventions" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            {interventionsQ.isLoading ? (
              <div className="flex justify-center py-20"><Spinner size="lg" /></div>
            ) : interventionsQ.data?.length === 0 ? (
              <EmptyState icon="✅" title="No Pending Feedback" message="You've provided feedback on all your interventions. Thank you!" />
            ) : (
              <div className="space-y-4">
                {interventionsQ.data?.map((intervention) => (
                  <Card key={intervention.id} padding="p-5" className="border-l-4 border-l-amber-500">
                    <div className="flex items-start justify-between flex-wrap gap-3">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <Badge variant={intervention.type === 'disease' ? 'red' : intervention.type === 'irrigation' ? 'blue' : 'green'}>
                            {intervention.type}
                          </Badge>
                          <span className="text-xs text-gray-400">{new Date(intervention.created_at).toLocaleDateString()}</span>
                        </div>
                        <h3 className="font-bold text-gray-900 dark:text-white mb-1">{intervention.recommendation}</h3>
                        <p className="text-sm text-gray-500 dark:text-gray-400">{intervention.reason}</p>
                      </div>
                      {selectedIntervention === intervention.id ? (
                        <div className="w-full mt-4 pt-4 border-t border-gray-100 dark:border-gray-800">
                          <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">Did this advice work?</p>
                          <div className="flex gap-2">
                            <Button size="sm" onClick={() => submitFeedback.mutate({ id: intervention.id, data: { outcome: 'worked', feedback: 'It worked well' } })}>✅ Yes, it worked</Button>
                            <Button size="sm" variant="outline" onClick={() => submitFeedback.mutate({ id: intervention.id, data: { outcome: 'partial', feedback: 'Partially worked' } })}>🔄 Partially</Button>
                            <Button size="sm" variant="danger" onClick={() => submitFeedback.mutate({ id: intervention.id, data: { outcome: 'failed', feedback: 'Did not work' } })}>❌ No, it failed</Button>
                          </div>
                        </div>
                      ) : (
                        <Button size="sm" variant="outline" onClick={() => setSelectedIntervention(intervention.id)}>Give Feedback</Button>
                      )}
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </motion.div>
        )}

        {/* YIELD RECORDS TAB */}
        {activeTab === 'yields' && (
          <motion.div key="yields" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <div className="space-y-4">
              {yieldsQ.data?.length === 0 ? (
                <EmptyState icon="🌾" title="No Yield Records Yet" message="Add your harvest records to help improve yield predictions." action={{ label: 'Add Yield Record', onClick: () => setShowYieldModal(true), icon: '➕' }} />
              ) : (
                yieldsQ.data?.map((yieldRecord) => (
                  <Card key={yieldRecord.id} padding="p-5">
                    <div className="flex items-start justify-between flex-wrap gap-3">
                      <div>
                        <div className="flex items-center gap-2 mb-2">
                          <Badge variant="green">{yieldRecord.crop_type}</Badge>
                          <span className="text-xs text-gray-400">{yieldRecord.season} {yieldRecord.year}</span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-3">
                          <div>
                            <div className="text-xs text-gray-500">Yield (kg/ha)</div>
                            <div className="font-bold text-lg text-gray-900 dark:text-white">{yieldRecord.yield_kg_per_ha?.toLocaleString()}</div>
                          </div>
                          <div>
                            <div className="text-xs text-gray-500">Area (ha)</div>
                            <div className="font-bold text-gray-900 dark:text-white">{yieldRecord.area_ha}</div>
                          </div>
                          <div>
                            <div className="text-xs text-gray-500">Revenue (KES)</div>
                            <div className="font-bold text-green-600">{yieldRecord.revenue_kes?.toLocaleString()}</div>
                          </div>
                          <div>
                            <div className="text-xs text-gray-500">Profit (KES)</div>
                            <div className="font-bold text-emerald-600">{yieldRecord.profit_kes?.toLocaleString()}</div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </Card>
                ))
              )}
            </div>
          </motion.div>
        )}

        {/* COMMUNITY REPORTS TAB */}
        {activeTab === 'community' && (
          <motion.div key="community" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <div className="space-y-4">
              {communityReportsQ.data?.length === 0 ? (
                <EmptyState icon="🦠" title="No Disease Reports" message="Be the first to report a disease outbreak in your area." action={{ label: 'Report Disease', onClick: () => setShowDiseaseModal(true), icon: '⚠️' }} />
              ) : (
                communityReportsQ.data?.map((report) => (
                  <AlertCard
                    key={report.id}
                    priority={report.severity === 'critical' ? 'critical' : report.severity === 'high' ? 'high' : 'medium'}
                    title={`${report.disease_name} on ${report.crop_type}`}
                    message={`Reported by ${report.reporter_name || 'Farmer'} in ${report.county || 'Unknown county'} • ${report.nearby_farmers_alerted || 0} farmers alerted`}
                    actions={[{ label: 'View Details', onClick: () => {} }]}
                  />
                ))
              )}
            </div>
          </motion.div>
        )}

        {/* MARKET PRICES TAB */}
        {activeTab === 'market' && (
          <motion.div key="market" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {marketPricesQ.data?.length === 0 ? (
                <div className="col-span-full">
                  <EmptyState icon="💰" title="No Market Prices" message="Record prices in your area to help fellow farmers." action={{ label: 'Record Price', onClick: () => setShowPriceModal(true), icon: '➕' }} />
                </div>
              ) : (
                marketPricesQ.data?.map((price) => (
                  <Card key={price.id} padding="p-5">
                    <div className="flex items-center justify-between mb-2">
                      <Badge variant="blue">{price.crop_type}</Badge>
                      <span className="text-xs text-gray-400">{price.market_name}</span>
                    </div>
                    <div className="text-2xl font-extrabold text-green-600">KES {price.price_kes_per_unit}</div>
                    <div className="text-xs text-gray-500">per {price.unit}</div>
                    <div className="text-xs text-gray-400 mt-2">{new Date(price.recorded_date).toLocaleDateString()}</div>
                  </Card>
                ))
              )}
            </div>
          </motion.div>
        )}

        {/* LEARNING STATS TAB */}
        {activeTab === 'learning' && (
          <motion.div key="learning" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card padding="p-6">
                <h3 className="font-bold text-gray-900 dark:text-white mb-4">🤖 AI Learning Progress</h3>
                <div className="space-y-4">
                  <div>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-gray-600 dark:text-gray-400">Disease Prediction Accuracy</span>
                      <span className="font-bold text-green-600">{learningStatsQ.data?.disease_accuracy || 82}%</span>
                    </div>
                    <div className="h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                      <div className="h-full bg-green-500 rounded-full" style={{ width: `${learningStatsQ.data?.disease_accuracy || 82}%` }} />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-gray-600 dark:text-gray-400">Yield Prediction Accuracy</span>
                      <span className="font-bold text-green-600">{learningStatsQ.data?.yield_accuracy || 75}%</span>
                    </div>
                    <div className="h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                      <div className="h-full bg-green-500 rounded-full" style={{ width: `${learningStatsQ.data?.yield_accuracy || 75}%` }} />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-gray-600 dark:text-gray-400">Market Price Accuracy</span>
                      <span className="font-bold text-green-600">{learningStatsQ.data?.market_accuracy || 68}%</span>
                    </div>
                    <div className="h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                      <div className="h-full bg-green-500 rounded-full" style={{ width: `${learningStatsQ.data?.market_accuracy || 68}%` }} />
                    </div>
                  </div>
                </div>
              </Card>

              <Card padding="p-6">
                <h3 className="font-bold text-gray-900 dark:text-white mb-4">📈 Impact Metrics</h3>
                <div className="space-y-3">
                  <div className="flex justify-between py-2 border-b border-gray-100 dark:border-gray-800">
                    <span className="text-gray-600 dark:text-gray-400">Total Feedback Received</span>
                    <span className="font-bold text-gray-900 dark:text-white">{learningStatsQ.data?.total_feedback || 0}</span>
                  </div>
                  <div className="flex justify-between py-2 border-b border-gray-100 dark:border-gray-800">
                    <span className="text-gray-600 dark:text-gray-400">Active Farmers Contributing</span>
                    <span className="font-bold text-gray-900 dark:text-white">{learningStatsQ.data?.active_farmers || 0}</span>
                  </div>
                  <div className="flex justify-between py-2 border-b border-gray-100 dark:border-gray-800">
                    <span className="text-gray-600 dark:text-gray-400">Model Improvements</span>
                    <span className="font-bold text-green-600">+{learningStatsQ.data?.improvement_pct || 12}%</span>
                  </div>
                </div>
              </Card>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── MODALS ── */}
      <Modal open={showYieldModal} onClose={() => setShowYieldModal(false)} title="🌾 Add Yield Record" size="lg">
        <YieldForm onSubmit={(data) => addYield.mutate(data)} isLoading={addYield.isPending} />
      </Modal>

      <Modal open={showPriceModal} onClose={() => setShowPriceModal(false)} title="💰 Record Market Price" size="md">
        <PriceForm onSubmit={(data) => recordPrice.mutate(data)} isLoading={recordPrice.isPending} />
      </Modal>

      <Modal open={showDiseaseModal} onClose={() => setShowDiseaseModal(false)} title="🦠 Report Disease Outbreak" size="lg">
        <DiseaseForm onSubmit={(data) => reportDisease.mutate(data)} isLoading={reportDisease.isPending} />
      </Modal>
    </AppLayout>
  );
}

// ──────────────────────────────────────────────────────────
// STAT CARD COMPONENT
// ──────────────────────────────────────────────────────────
const StatCard = ({ label, value, icon, color = 'green' }) => {
  const colors = {
    green: 'bg-green-50 dark:bg-green-900/20 text-green-600',
    blue: 'bg-blue-50 dark:bg-blue-900/20 text-blue-600',
    purple: 'bg-purple-50 dark:bg-purple-900/20 text-purple-600',
    amber: 'bg-amber-50 dark:bg-amber-900/20 text-amber-600',
  };
  return (
    <div className="card p-4 flex items-center gap-4">
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-xl ${colors[color]}`}>{icon}</div>
      <div>
        <div className="text-2xl font-extrabold text-gray-900 dark:text-white">{value}</div>
        <div className="text-xs text-gray-500 dark:text-gray-400">{label}</div>
      </div>
    </div>
  );
};

// ──────────────────────────────────────────────────────────
// YIELD FORM
// ──────────────────────────────────────────────────────────
const YieldForm = ({ onSubmit, isLoading }) => {
  const [formData, setFormData] = useState({
    crop_type: '', variety: '', season: 'long_rains', year: new Date().getFullYear(),
    area_ha: '', yield_kg_per_ha: '', revenue_kes: '', input_cost_kes: '',
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit({
      ...formData,
      area_ha: parseFloat(formData.area_ha),
      yield_kg_per_ha: parseFloat(formData.yield_kg_per_ha),
      revenue_kes: parseFloat(formData.revenue_kes) || 0,
      input_cost_kes: parseFloat(formData.input_cost_kes) || 0,
    });
  };

  const crops = ['Maize', 'Tomato', 'Kale', 'Beans', 'Potato', 'Cassava', 'Coffee', 'Banana'];
  const seasons = [{ value: 'long_rains', label: 'Long Rains (March-May)' }, { value: 'short_rains', label: 'Short Rains (Oct-Dec)' }];

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="form-label">Crop Type *</label>
          <select className="form-input" value={formData.crop_type} onChange={(e) => setFormData({ ...formData, crop_type: e.target.value })} required>
            <option value="">Select crop</option>
            {crops.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label className="form-label">Variety</label>
          <input className="form-input" placeholder="e.g., H614D" value={formData.variety} onChange={(e) => setFormData({ ...formData, variety: e.target.value })} />
        </div>
        <div>
          <label className="form-label">Season</label>
          <select className="form-input" value={formData.season} onChange={(e) => setFormData({ ...formData, season: e.target.value })}>
            {seasons.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </div>
        <div>
          <label className="form-label">Year</label>
          <input type="number" className="form-input" value={formData.year} onChange={(e) => setFormData({ ...formData, year: parseInt(e.target.value) })} />
        </div>
        <div>
          <label className="form-label">Area (hectares) *</label>
          <input type="number" step="0.1" className="form-input" value={formData.area_ha} onChange={(e) => setFormData({ ...formData, area_ha: e.target.value })} required />
        </div>
        <div>
          <label className="form-label">Yield (kg per hectare) *</label>
          <input type="number" className="form-input" value={formData.yield_kg_per_ha} onChange={(e) => setFormData({ ...formData, yield_kg_per_ha: e.target.value })} required />
        </div>
        <div>
          <label className="form-label">Revenue (KES)</label>
          <input type="number" className="form-input" value={formData.revenue_kes} onChange={(e) => setFormData({ ...formData, revenue_kes: e.target.value })} />
        </div>
        <div>
          <label className="form-label">Input Cost (KES)</label>
          <input type="number" className="form-input" value={formData.input_cost_kes} onChange={(e) => setFormData({ ...formData, input_cost_kes: e.target.value })} />
        </div>
      </div>
      <div className="flex justify-end gap-3 pt-4">
        <Button type="button" variant="ghost" onClick={() => onSubmit({})}>Cancel</Button>
        <Button type="submit" loading={isLoading}>Save Yield Record</Button>
      </div>
    </form>
  );
};

// ──────────────────────────────────────────────────────────
// PRICE FORM
// ──────────────────────────────────────────────────────────
const PriceForm = ({ onSubmit, isLoading }) => {
  const [formData, setFormData] = useState({ crop_type: '', market_name: '', price_kes_per_unit: '', unit: 'kg' });
  const crops = ['Maize', 'Tomato', 'Kale', 'Beans', 'Potato'];
  const markets = ['Nairobi', 'Mombasa', 'Kisumu', 'Nakuru', 'Eldoret'];
  const units = [{ value: 'kg', label: 'Kilogram (kg)' }, { value: 'bag', label: 'Bag (90kg)' }, { value: 'piece', label: 'Piece' }];

  return (
    <form onSubmit={(e) => { e.preventDefault(); onSubmit(formData); }} className="space-y-4">
      <div>
        <label className="form-label">Crop *</label>
        <select className="form-input" value={formData.crop_type} onChange={(e) => setFormData({ ...formData, crop_type: e.target.value })} required>
          <option value="">Select crop</option>
          {crops.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>
      <div>
        <label className="form-label">Market *</label>
        <select className="form-input" value={formData.market_name} onChange={(e) => setFormData({ ...formData, market_name: e.target.value })} required>
          <option value="">Select market</option>
          {markets.map(m => <option key={m} value={m}>{m}</option>)}
        </select>
      </div>
      <div>
        <label className="form-label">Price (KES per unit) *</label>
        <input type="number" step="0.5" className="form-input" placeholder="e.g., 50" value={formData.price_kes_per_unit} onChange={(e) => setFormData({ ...formData, price_kes_per_unit: e.target.value })} required />
      </div>
      <div>
        <label className="form-label">Unit</label>
        <select className="form-input" value={formData.unit} onChange={(e) => setFormData({ ...formData, unit: e.target.value })}>
          {units.map(u => <option key={u.value} value={u.value}>{u.label}</option>)}
        </select>
      </div>
      <div className="flex justify-end gap-3 pt-4">
        <Button type="button" variant="ghost" onClick={() => onSubmit({})}>Cancel</Button>
        <Button type="submit" loading={isLoading}>Record Price</Button>
      </div>
    </form>
  );
};

// ──────────────────────────────────────────────────────────
// DISEASE FORM
// ──────────────────────────────────────────────────────────
const DiseaseForm = ({ onSubmit, isLoading }) => {
  const [formData, setFormData] = useState({ disease_name: '', crop_type: '', severity: 'medium', description: '', county: '' });
  const diseases = ['Late Blight', 'Fall Armyworm', 'Powdery Mildew', 'Bean Rust', 'Maize Streak Virus'];
  const crops = ['Maize', 'Tomato', 'Kale', 'Beans', 'Potato'];
  const counties = ['Nakuru', 'Kiambu', 'Nairobi', 'Kisumu', 'Mombasa', 'Uasin Gishu', 'Trans Nzoia'];

  return (
    <form onSubmit={(e) => { e.preventDefault(); onSubmit(formData); }} className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="form-label">Disease *</label>
          <select className="form-input" value={formData.disease_name} onChange={(e) => setFormData({ ...formData, disease_name: e.target.value })} required>
            <option value="">Select disease</option>
            {diseases.map(d => <option key={d} value={d}>{d}</option>)}
          </select>
        </div>
        <div>
          <label className="form-label">Affected Crop *</label>
          <select className="form-input" value={formData.crop_type} onChange={(e) => setFormData({ ...formData, crop_type: e.target.value })} required>
            <option value="">Select crop</option>
            {crops.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label className="form-label">Severity</label>
          <select className="form-input" value={formData.severity} onChange={(e) => setFormData({ ...formData, severity: e.target.value })}>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="critical">Critical</option>
          </select>
        </div>
        <div>
          <label className="form-label">County</label>
          <select className="form-input" value={formData.county} onChange={(e) => setFormData({ ...formData, county: e.target.value })}>
            <option value="">Select county</option>
            {counties.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
      </div>
      <div>
        <label className="form-label">Description</label>
        <textarea rows={3} className="form-input" placeholder="Describe the outbreak, affected area, etc." value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} />
      </div>
      <div className="flex justify-end gap-3 pt-4">
        <Button type="button" variant="ghost" onClick={() => onSubmit({})}>Cancel</Button>
        <Button type="submit" loading={isLoading}>Report Outbreak</Button>
      </div>
    </form>
  );
};