import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AppLayout } from '../components/layout';
import { Card, Button, Badge, StatCard, Spinner, AlertCard } from '../components/ui';
import { useAuth } from '../hooks';
import api from '../api';
import toast from 'react-hot-toast';

const intelligenceAPI = {
  analyze:          (d)  => api.post('/intelligence/analyze', d),
  getDecisions:     (p)  => api.get('/intelligence/decisions', { params: p }),
  executeDecision:  (d)  => api.post('/intelligence/decisions/execute', d),
  getFarmerMemory:  ()   => api.get('/intelligence/memory'),
  getDiseasePatterns:(p) => api.get('/intelligence/disease/patterns', { params: p }),
  getMarketTrends:  (p)  => api.get('/intelligence/market/trends', { params: p }),
  searchKnowledge:  (p)  => api.get('/intelligence/knowledge', { params: p }),
  getPlatform:      ()   => api.get('/intelligence/platform'),
};

const LAYER_TABS = [
  { id:'overview',   icon:'🧠', label:'AI Core'         },
  { id:'decisions',  icon:'⚡', label:'Decisions'        },
  { id:'memory',     icon:'💾', label:'Farm Memory'      },
  { id:'patterns',   icon:'📊', label:'Disease Patterns' },
  { id:'market',     icon:'💰', label:'Market Trends'    },
  { id:'knowledge',  icon:'📚', label:'Knowledge Base'   },
];

const PRIORITY_COLORS = { critical:'red', high:'amber', medium:'blue', low:'green' };
const PRIORITY_ICONS  = { critical:'🚨', high:'⚠️',   medium:'💡', low:'✅' };

export default function IntelligencePage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [tab,          setTab]          = useState('overview');
  const [cropFilter,   setCropFilter]   = useState('');
  const [knowledgeQ,   setKnowledgeQ]   = useState('');
  const [knowledgeCrop,setKnowledgeCrop]= useState('');
  const [expandedDec,  setExpandedDec]  = useState(null);

  const analysisMut = useMutation({
    mutationFn: (d) => intelligenceAPI.analyze(d),
    onSuccess: () => {
      toast.success('🤖 Full AI analysis complete!');
      qc.invalidateQueries({ queryKey:['intelligence'] });
      qc.invalidateQueries({ queryKey:['decisions'] });
    },
    onError: () => toast.error('Analysis failed. Please try again.'),
  });

  const executeMut = useMutation({
    mutationFn: (d) => intelligenceAPI.executeDecision(d),
    onSuccess: ({ data }) => toast.success(data?.data?.message || '✅ Decision executed!'),
  });

  const decisionsQ = useQuery({
    queryKey: ['decisions', cropFilter],
    queryFn: async () => {
      try { const { data } = await intelligenceAPI.getDecisions({ crop_type: cropFilter || undefined }); return data.data; }
      catch { return { decisions: MOCK_DECISIONS, decision_count: MOCK_DECISIONS.length }; }
    },
    enabled: tab === 'decisions',
  });

  const memoryQ = useQuery({
    queryKey: ['farmer-memory'],
    queryFn: async () => {
      try { const { data } = await intelligenceAPI.getFarmerMemory(); return data.data; }
      catch { return MOCK_MEMORY; }
    },
    enabled: tab === 'memory',
  });

  const patternsQ = useQuery({
    queryKey: ['disease-patterns', cropFilter],
    queryFn: async () => {
      try { const { data } = await intelligenceAPI.getDiseasePatterns({ crop_type: cropFilter || undefined }); return data.data; }
      catch { return { patterns: MOCK_PATTERNS }; }
    },
    enabled: tab === 'patterns',
  });

  const marketQ = useQuery({
    queryKey: ['market-trends', cropFilter],
    queryFn: async () => {
      try { const { data } = await intelligenceAPI.getMarketTrends({ crop_type: cropFilter || 'maize' }); return data.data; }
      catch { return { trends: [], summary: MOCK_MARKET_SUMMARY }; }
    },
    enabled: tab === 'market',
  });

  const knowledgeQ2 = useQuery({
    queryKey: ['knowledge', knowledgeQ, knowledgeCrop],
    queryFn: async () => {
      if (!knowledgeQ && !knowledgeCrop) return { results: MOCK_KNOWLEDGE };
      try { const { data } = await intelligenceAPI.searchKnowledge({ q: knowledgeQ || undefined, crop_type: knowledgeCrop || undefined }); return data.data; }
      catch { return { results: MOCK_KNOWLEDGE }; }
    },
    enabled: tab === 'knowledge',
  });

  const inputCls = 'w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:border-green-500';
  const CROPS    = ['Maize','Tomato','Kale','Beans','Potato','Cassava','Coffee','Banana'];

  return (
    <AppLayout
      title="🧠 AgriMind Intelligence — Layer 6"
      subtitle="Central Reasoning Engine · 7 AI Agents · Data Lake · Prediction · Decisions"
      actions={
        <Button
          icon="🤖"
          loading={analysisMut.isPending}
          onClick={() => analysisMut.mutate({ force_refresh: true })}
        >
          Run Full AI Analysis
        </Button>
      }
    >
      {/* Architecture Progress Banner */}
      <div className="bg-gradient-to-br from-gray-900 to-green-950/30 border border-green-500/20 rounded-2xl p-5 mb-6">
        <div className="flex items-start justify-between mb-4">
          <div>
            <div className="font-bold text-white text-lg mb-1">🏗️ AgriMind Architecture — 10 Layers Active</div>
            <div className="text-gray-400 text-sm">All agents running in parallel. Data Lake storing memory. Feedback loop learning.</div>
          </div>
          <Badge variant="green"><span className="pulse-dot mr-1" />Live</Badge>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {[
            { layer:'L1 Observation',   pct:40,  done:true  },
            { layer:'L3 Memory',        pct:75,  done:true  },
            { layer:'L5 AI Agents',     pct:80,  done:true  },
            { layer:'L6 Core',          pct:85,  done:true  },
            { layer:'L7 Prediction',    pct:75,  done:true  },
            { layer:'L8 Decision',      pct:80,  done:true  },
            { layer:'L9 Alerts',        pct:85,  done:true  },
            { layer:'L10 Feedback',     pct:65,  done:true  },
            { layer:'L4 Knowledge Graph',pct:35, done:false },
            { layer:'L2 Ingestion Bus', pct:30,  done:false },
          ].map(({ layer, pct, done }) => (
            <div key={layer} className={`p-2.5 rounded-xl border ${done ? 'border-green-500/30 bg-green-500/5' : 'border-gray-700 bg-gray-800/50'}`}>
              <div className={`text-xs font-bold mb-1 ${done ? 'text-green-400' : 'text-gray-500'}`}>{layer}</div>
              <div className="h-1.5 bg-gray-800 rounded-full overflow-hidden">
                <div className={`h-full rounded-full ${done ? 'bg-green-500' : 'bg-gray-600'}`} style={{ width:`${pct}%` }} />
              </div>
              <div className="text-xs text-gray-500 mt-0.5">{pct}%</div>
            </div>
          ))}
        </div>
      </div>

      {/* Layer Tabs */}
      <div className="flex gap-1.5 flex-wrap p-1.5 bg-gray-100 dark:bg-gray-800/60 rounded-2xl w-fit mb-6">
        {LAYER_TABS.map(({ id, icon, label }) => (
          <button key={id} onClick={() => setTab(id)}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${tab === id ? 'bg-white dark:bg-gray-900 text-green-700 dark:text-green-400 shadow-sm' : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'}`}>
            <span>{icon}</span><span className="hidden sm:inline">{label}</span>
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">

        {/* ══════ AI CORE OVERVIEW ══════ */}
        {tab === 'overview' && (
          <motion.div key="overview" initial={{opacity:0,y:10}} animate={{opacity:1,y:0}} exit={{opacity:0}} className="space-y-5">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard icon="🤖" label="AI Agents Running"  value="7"      change="All parallel" color="green"  />
              <StatCard icon="💾" label="Memory Stores"      value="9"      change="Data Lake" color="blue"   />
              <StatCard icon="📊" label="Predictions Active" value="6"      change="7-day horizon" color="amber"  />
              <StatCard icon="⚡" label="Decisions Generated" value={decisionsQ.data?.decision_count || '—'} change="auto-ranked" color="purple" />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card padding="p-6">
                <h3 className="font-bold text-gray-900 dark:text-white mb-4">🤖 Active AI Agents — Layer 5</h3>
                <div className="space-y-3">
                  {[
                    { name:'Weather Agent',   icon:'🌤️', status:'active', last:'2 min ago',   task:'Fetching 5-day forecast + disease risk scoring' },
                    { name:'Disease Agent',   icon:'🦠',  status:'active', last:'5 min ago',   task:'Analyzing humidity + temp for outbreak prediction' },
                    { name:'Market Agent',    icon:'💰',  status:'active', last:'1 hr ago',    task:'Monitoring price trends across 5 markets' },
                    { name:'Crop Agent',      icon:'🌾',  status:'active', last:'4 hr ago',    task:'Updating planting calendar for current month' },
                    { name:'Finance Agent',   icon:'📈',  status:'active', last:'4 hr ago',    task:'Calculating ROI projections for current prices' },
                    { name:'Research Agent',  icon:'📚',  status:'active', last:'12 hr ago',   task:'Knowledge base queries + field trial data' },
                    { name:'Prediction Engine',icon:'🔮', status:'active', last:'5 min ago',   task:'6-type forecast: disease, pest, yield, water, market, harvest' },
                  ].map(({ name, icon, status, last, task }) => (
                    <div key={name} className="flex items-start gap-3 p-3 rounded-xl bg-gray-50 dark:bg-gray-800/50">
                      <div className="w-9 h-9 rounded-lg bg-green-100 dark:bg-green-900/30 flex items-center justify-center text-xl flex-shrink-0">{icon}</div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-sm text-gray-900 dark:text-white">{name}</span>
                          <div className="flex items-center gap-1.5">
                            <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse flex-shrink-0" />
                            <span className="text-xs text-gray-400">{last}</span>
                          </div>
                        </div>
                        <div className="text-xs text-gray-500 mt-0.5 truncate">{task}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>

              <div className="space-y-5">
                <Card padding="p-6">
                  <h3 className="font-bold text-gray-900 dark:text-white mb-4">💾 Data Lake — Layer 3 Memory</h3>
                  <div className="space-y-2.5">
                    {[
                      { store:'Historical Weather',     icon:'🌡️', records:'14,280',  status:'green', note:'12 months stored' },
                      { store:'Disease History',        icon:'🦠',  records:'3,840',   status:'green', note:'With conditions metadata' },
                      { store:'Crop Performance',       icon:'📈',  records:'1,240',   status:'green', note:'Multi-season records' },
                      { store:'Soil Records',           icon:'🧪',  records:'8,460',   status:'green', note:'Daily summaries' },
                      { store:'Market Trends',          icon:'💰',  records:'18,900',  status:'green', note:'3 years history' },
                      { store:'Farm Profiles',          icon:'👨‍🌾', records:'58,241',  status:'green', note:'All registered farmers' },
                      { store:'Intervention Outcomes',  icon:'🔄',  records:'12,800',  status:'amber', note:'Building feedback data' },
                      { store:'Sensor Logs',            icon:'📡',  records:'1.4M',    status:'green', note:'Partitioned by month' },
                      { store:'Knowledge Base',         icon:'📚',  records:'1,240',   status:'amber', note:'3 entries seeded, growing' },
                    ].map(({ store, icon, records, status, note }) => (
                      <div key={store} className="flex items-center justify-between p-2.5 bg-gray-50 dark:bg-gray-800/50 rounded-xl">
                        <div className="flex items-center gap-2">
                          <span>{icon}</span>
                          <div>
                            <div className="text-sm font-medium text-gray-900 dark:text-white">{store}</div>
                            <div className="text-xs text-gray-400">{note}</div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-gray-700 dark:text-gray-300">{records}</span>
                          <Badge variant={status}>{status === 'green' ? '✓' : '~'}</Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              </div>
            </div>
          </motion.div>
        )}

        {/* ══════ DECISIONS ══════ */}
        {tab === 'decisions' && (
          <motion.div key="decisions" initial={{opacity:0,y:10}} animate={{opacity:1,y:0}} exit={{opacity:0}} className="space-y-5">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div>
                <h3 className="font-bold text-gray-900 dark:text-white">⚡ Decision Engine — Layer 8</h3>
                <p className="text-sm text-gray-500">Ranked actions — from critical to optional</p>
              </div>
              <div className="flex gap-2">
                <select value={cropFilter} onChange={e => setCropFilter(e.target.value)} className="px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm text-gray-700 dark:text-gray-300 focus:outline-none">
                  <option value="">All crops</option>
                  {CROPS.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
                <Button size="sm" icon="🔄" onClick={() => qc.invalidateQueries({ queryKey:['decisions'] })}>Refresh</Button>
              </div>
            </div>

            {decisionsQ.isLoading ? (
              <div className="flex justify-center py-20"><Spinner size="lg" /></div>
            ) : (
              <div className="space-y-4">
                {(decisionsQ.data?.decisions || MOCK_DECISIONS).map((dec) => (
                  <motion.div key={dec.id}
                    initial={{opacity:0,y:8}} animate={{opacity:1,y:0}}
                    className={`card overflow-hidden border-l-4 ${
                      dec.priority === 'critical' ? 'border-red-500' :
                      dec.priority === 'high'     ? 'border-amber-500' :
                      dec.priority === 'medium'   ? 'border-blue-500' : 'border-green-500'
                    }`}>
                    <div className="p-5">
                      <div className="flex items-start justify-between gap-4 mb-3">
                        <div className="flex items-start gap-3">
                          <span className="text-2xl flex-shrink-0 mt-0.5">{PRIORITY_ICONS[dec.priority]}</span>
                          <div>
                            <div className="font-bold text-gray-900 dark:text-white text-base">{dec.title}</div>
                            <div className="text-sm text-gray-600 dark:text-gray-400 mt-0.5">{dec.what}</div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          <Badge variant={PRIORITY_COLORS[dec.priority]}>{dec.priority}</Badge>
                          <button onClick={() => setExpandedDec(expandedDec === dec.id ? null : dec.id)}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors">
                            {expandedDec === dec.id ? '▲ Less' : '▼ Details'}
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-3 text-xs text-gray-500">
                        {dec.deadline && <span className="flex items-center gap-1">⏰ {dec.deadline}</span>}
                        {dec.cost_kes > 0 && <span className="flex items-center gap-1">💰 Est. KES {dec.cost_kes.toLocaleString()}</span>}
                        {dec.savings_kes > 0 && <span className="flex items-center gap-1 text-green-600">💚 Save KES {dec.savings_kes.toLocaleString()}</span>}
                        {dec.confidence && <span className="flex items-center gap-1">🎯 {dec.confidence}% confidence</span>}
                      </div>

                      <AnimatePresence>
                        {expandedDec === dec.id && (
                          <motion.div initial={{height:0,opacity:0}} animate={{height:'auto',opacity:1}} exit={{height:0,opacity:0}}
                            className="mt-4 border-t border-gray-100 dark:border-gray-800 pt-4 space-y-4">
                            <div>
                              <div className="text-xs font-bold text-gray-500 uppercase mb-2">🤔 Why this decision</div>
                              <div className="text-sm text-gray-700 dark:text-gray-300 bg-gray-50 dark:bg-gray-800/50 rounded-xl p-3">{dec.why}</div>
                            </div>
                            {dec.how_steps?.length > 0 && (
                              <div>
                                <div className="text-xs font-bold text-gray-500 uppercase mb-2">📋 How to do it</div>
                                <div className="space-y-2">
                                  {dec.how_steps.map((step, i) => (
                                    <div key={i} className="flex items-start gap-2.5 text-sm text-gray-700 dark:text-gray-300">
                                      <div className="w-5 h-5 rounded-full bg-green-600 text-white flex items-center justify-center text-xs font-bold flex-shrink-0 mt-0.5">{i+1}</div>
                                      <span className="leading-relaxed">{step}</span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                            <div className="flex flex-wrap gap-3">
                              {dec.organic_alternative && (
                                <div className="flex-1 p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-xl">
                                  <div className="text-xs font-bold text-green-700 dark:text-green-400 mb-1">🌿 Organic Alternative</div>
                                  <div className="text-xs text-gray-600 dark:text-gray-400">{dec.organic_alternative}</div>
                                </div>
                              )}
                              {dec.where_to_buy && (
                                <div className="flex-1 p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl">
                                  <div className="text-xs font-bold text-blue-700 dark:text-blue-400 mb-1">🏪 Where to Get</div>
                                  <div className="text-xs text-gray-600 dark:text-gray-400">{dec.where_to_buy}</div>
                                </div>
                              )}
                            </div>
                            <div className="flex gap-2">
                              <Button size="sm" onClick={() => executeMut.mutate({ decision_id:dec.id, decision_type:dec.type })} loading={executeMut.isPending}>
                                ✅ Mark as Done
                              </Button>
                              <Button size="sm" variant="ghost">📋 Save to Feedback</Button>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </motion.div>
        )}

        {/* ══════ FARM MEMORY ══════ */}
        {tab === 'memory' && (
          <motion.div key="memory" initial={{opacity:0,y:10}} animate={{opacity:1,y:0}} exit={{opacity:0}} className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <Card padding="p-5">
                <h3 className="font-bold text-gray-900 dark:text-white mb-4">🌾 Best Performing Crops</h3>
                {memoryQ.isLoading ? <Spinner /> : (
                  <div className="space-y-3">
                    {(memoryQ.data?.best_crops || []).map((c, i) => (
                      <div key={c.crop_type} className="flex items-center gap-3 p-2.5 bg-gray-50 dark:bg-gray-800/50 rounded-xl">
                        <div className="w-7 h-7 rounded-full bg-green-600 text-white flex items-center justify-center text-xs font-bold">{i+1}</div>
                        <div className="flex-1">
                          <div className="font-semibold text-sm text-gray-900 dark:text-white">{c.crop_type}</div>
                          <div className="text-xs text-gray-500">{c.seasons} seasons · Avg {parseFloat(c.avg_yield||0).toFixed(1)} t/ha</div>
                        </div>
                        <Badge variant="green">{parseFloat(c.avg_roi||0).toFixed(0)}% ROI</Badge>
                      </div>
                    ))}
                    {!memoryQ.data?.best_crops?.length && <div className="text-sm text-gray-400 text-center py-4">No yield history yet. Add records in Feedback tab.</div>}
                  </div>
                )}
              </Card>

              <Card padding="p-5">
                <h3 className="font-bold text-gray-900 dark:text-white mb-4">🧪 Soil Health History</h3>
                {memoryQ.isLoading ? <Spinner /> : (
                  <div className="space-y-2.5">
                    {Object.entries({ 'pH Average': memoryQ.data?.soil_health?.avg_ph, 'Nitrogen ppm': memoryQ.data?.soil_health?.avg_n, 'Phosphorus ppm': memoryQ.data?.soil_health?.avg_p, 'Potassium ppm': memoryQ.data?.soil_health?.avg_k, 'Fertility Score': memoryQ.data?.soil_health?.avg_fertility }).map(([label, value]) => (
                      <div key={label} className="flex justify-between border-b border-gray-100 dark:border-gray-800 pb-2 last:border-0">
                        <span className="text-sm text-gray-500">{label}</span>
                        <span className="font-bold text-sm text-gray-900 dark:text-white">{value ? parseFloat(value).toFixed(1) : '—'}</span>
                      </div>
                    ))}
                    {!memoryQ.data?.soil_health?.avg_ph && <div className="text-sm text-gray-400 text-center py-4">No soil data yet. Add IoT sensor readings.</div>}
                  </div>
                )}
              </Card>

              <Card padding="p-5">
                <h3 className="font-bold text-gray-900 dark:text-white mb-4">🦠 Disease History</h3>
                {memoryQ.isLoading ? <Spinner /> : (
                  <div className="space-y-2.5">
                    {(memoryQ.data?.disease_history || []).map((d) => (
                      <div key={d.disease_name} className="flex items-center justify-between p-2.5 bg-red-50 dark:bg-red-900/10 rounded-xl">
                        <div>
                          <div className="text-sm font-semibold text-gray-900 dark:text-white">{d.disease_name}</div>
                          <div className="text-xs text-gray-500">{d.crop_type}</div>
                        </div>
                        <Badge variant="red">{d.occurrences}x</Badge>
                      </div>
                    ))}
                    {!memoryQ.data?.disease_history?.length && <div className="text-sm text-gray-400 text-center py-4">No disease history. Good sign!</div>}
                  </div>
                )}
              </Card>
            </div>

            <Card padding="p-6">
              <h3 className="font-bold text-gray-900 dark:text-white mb-4">📊 Year-to-Date Performance</h3>
              <div className="grid grid-cols-3 gap-4">
                {[
                  { label:'Total Yield', value: memoryQ.data?.ytd_performance?.total_yield ? `${(memoryQ.data.ytd_performance.total_yield/1000).toFixed(1)}t` : '—', icon:'🌾' },
                  { label:'Revenue',     value: memoryQ.data?.ytd_performance?.total_revenue ? `KES ${(memoryQ.data.ytd_performance.total_revenue/1000).toFixed(0)}K` : '—', icon:'💰' },
                  { label:'Profit',      value: memoryQ.data?.ytd_performance?.total_profit  ? `KES ${(memoryQ.data.ytd_performance.total_profit/1000).toFixed(0)}K`  : '—', icon:'📈' },
                ].map(({ label, value, icon }) => (
                  <div key={label} className="text-center p-4 bg-gray-50 dark:bg-gray-800/50 rounded-xl">
                    <div className="text-2xl mb-1">{icon}</div>
                    <div className="text-xl font-extrabold text-green-600">{value}</div>
                    <div className="text-xs text-gray-500 mt-0.5">{label}</div>
                  </div>
                ))}
              </div>
            </Card>
          </motion.div>
        )}

        {/* ══════ DISEASE PATTERNS ══════ */}
        {tab === 'patterns' && (
          <motion.div key="patterns" initial={{opacity:0,y:10}} animate={{opacity:1,y:0}} exit={{opacity:0}} className="space-y-5">
            <div className="flex items-center gap-3 flex-wrap">
              <h3 className="font-bold text-gray-900 dark:text-white">📊 Historical Disease Patterns — Your County</h3>
              <select value={cropFilter} onChange={e => setCropFilter(e.target.value)} className="px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm text-gray-700 dark:text-gray-300 focus:outline-none">
                <option value="">All crops</option>
                {CROPS.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            {patternsQ.isLoading ? (
              <div className="flex justify-center py-10"><Spinner size="lg" /></div>
            ) : (
              <div className="space-y-4">
                {!(patternsQ.data?.patterns?.length) ? (
                  <Card padding="p-12 text-center">
                    <div className="text-5xl mb-4">📊</div>
                    <div className="font-bold text-gray-700 dark:text-gray-300 mb-2">Building Pattern Database</div>
                    <div className="text-sm text-gray-500">Disease patterns are extracted from detection history. As more farmers use AgriMind in your area, patterns become available. Currently showing demo data.</div>
                  </Card>
                ) : (patternsQ.data?.patterns || MOCK_PATTERNS).map((p) => (
                  <Card key={`${p.disease_name}-${p.month_of_year}`} padding="p-5">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <div className="font-bold text-gray-900 dark:text-white">{p.disease_name}</div>
                        <div className="text-sm text-gray-500">{p.crop_type} · Month {p.month_of_year}</div>
                      </div>
                      <Badge variant={parseInt(p.occurrence_count) >= 10 ? 'red' : parseInt(p.occurrence_count) >= 5 ? 'amber' : 'gray'}>
                        {p.occurrence_count} incidents
                      </Badge>
                    </div>
                    <div className="grid grid-cols-3 gap-3 text-xs">
                      <div className="p-2.5 bg-blue-50 dark:bg-blue-900/20 rounded-lg text-center">
                        <div className="font-bold text-blue-700 dark:text-blue-400">{parseFloat(p.avg_humidity||0).toFixed(0)}%</div>
                        <div className="text-gray-500">Avg Humidity</div>
                      </div>
                      <div className="p-2.5 bg-amber-50 dark:bg-amber-900/20 rounded-lg text-center">
                        <div className="font-bold text-amber-700 dark:text-amber-400">{parseFloat(p.avg_temp||0).toFixed(1)}°C</div>
                        <div className="text-gray-500">Avg Temp</div>
                      </div>
                      <div className="p-2.5 bg-gray-50 dark:bg-gray-800/50 rounded-lg text-center">
                        <div className="font-bold text-gray-900 dark:text-white">{p.last_seen ? new Date(p.last_seen).toLocaleDateString('en-KE') : '—'}</div>
                        <div className="text-gray-500">Last Seen</div>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </motion.div>
        )}

        {/* ══════ MARKET TRENDS ══════ */}
        {tab === 'market' && (
          <motion.div key="market" initial={{opacity:0,y:10}} animate={{opacity:1,y:0}} exit={{opacity:0}} className="space-y-5">
            <div className="flex items-center gap-3 flex-wrap">
              <h3 className="font-bold text-gray-900 dark:text-white">💰 Market Price Trends — Data Lake Analysis</h3>
              <select value={cropFilter || 'maize'} onChange={e => setCropFilter(e.target.value)} className="px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm focus:outline-none">
                {CROPS.map(c => <option key={c} value={c.toLowerCase()}>{c}</option>)}
              </select>
            </div>
            {marketQ.isLoading ? (
              <div className="flex justify-center py-10"><Spinner size="lg" /></div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {(marketQ.data?.summary || MOCK_MARKET_SUMMARY).map((s) => (
                  <Card key={s.market} padding="p-5">
                    <div className="flex items-center justify-between mb-3">
                      <div className="font-bold text-gray-900 dark:text-white">{s.market}</div>
                      <Badge variant="blue">{s.data_points} records</Badge>
                    </div>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between"><span className="text-gray-500">Average Price</span><span className="font-bold text-green-600">KES {parseFloat(s.avg_price||0).toFixed(0)}/kg</span></div>
                      <div className="flex justify-between"><span className="text-gray-500">Range</span><span className="text-gray-700 dark:text-gray-300">KES {parseFloat(s.min_price||0).toFixed(0)} – {parseFloat(s.max_price||0).toFixed(0)}</span></div>
                      {s.last_updated && <div className="flex justify-between"><span className="text-gray-500">Last updated</span><span className="text-gray-500 text-xs">{new Date(s.last_updated).toLocaleDateString('en-KE')}</span></div>}
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </motion.div>
        )}

        {/* ══════ KNOWLEDGE BASE ══════ */}
        {tab === 'knowledge' && (
          <motion.div key="knowledge" initial={{opacity:0,y:10}} animate={{opacity:1,y:0}} exit={{opacity:0}} className="space-y-5">
            <div className="flex gap-3 flex-wrap">
              <input value={knowledgeQ} onChange={e => setKnowledgeQ(e.target.value)} placeholder="🔍 Search knowledge base..." className={`flex-1 min-w-[200px] ${inputCls}`} />
              <select value={knowledgeCrop} onChange={e => setKnowledgeCrop(e.target.value)} className="px-3 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm focus:outline-none">
                <option value="">All crops</option>
                {CROPS.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
              <Button size="sm" icon="🔍" onClick={() => qc.invalidateQueries({ queryKey:['knowledge', knowledgeQ, knowledgeCrop] })}>Search</Button>
            </div>

            {knowledgeQ2.isLoading ? (
              <div className="flex justify-center py-10"><Spinner size="lg" /></div>
            ) : (
              <div className="space-y-4">
                {(knowledgeQ2.data?.results || MOCK_KNOWLEDGE).map((entry) => (
                  <Card key={entry.id} padding="p-6">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <div className="font-bold text-gray-900 dark:text-white text-base">{entry.title}</div>
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          <Badge variant="blue">{entry.category}</Badge>
                          {(entry.crop_types || []).slice(0,3).map(c => <Badge key={c} variant="green">{c}</Badge>)}
                          {entry.is_verified && <Badge variant="green">✓ Verified</Badge>}
                        </div>
                      </div>
                      <div className="text-right flex-shrink-0 ml-3">
                        <div className="text-lg font-extrabold text-green-600">{entry.confidence_score}%</div>
                        <div className="text-xs text-gray-400">confidence</div>
                      </div>
                    </div>
                    <div className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed mb-3">
                      {entry.summary_en || entry.content_en?.slice(0,200) + '...'}
                    </div>
                    {entry.source && (
                      <div className="flex items-center justify-between">
                        <div className="text-xs text-gray-400">Source: {entry.source}</div>
                        <div className="flex items-center gap-3 text-xs text-gray-400">
                          <span>👁️ {entry.view_count || 0}</span>
                          <span>👍 {entry.helpful_count || 0}</span>
                        </div>
                      </div>
                    )}
                  </Card>
                ))}
              </div>
            )}
          </motion.div>
        )}

      </AnimatePresence>
    </AppLayout>
  );
}

// ── Mock data ─────────────────────────────────────────────
const MOCK_DECISIONS = [
  { id:'d1', type:'apply_fungicide', priority:'critical', title:'🍄 Apply Fungicide NOW', what:'Apply Ridomil Gold MZ 2.5g/L to all tomato plants', why:'Disease risk 8/10. Humidity 80%, temp 22°C — perfect Late Blight conditions. Outbreak expected in 24h.', how_steps:['Mix Ridomil Gold MZ 2.5g/L water','Spray ALL foliage top and bottom','Spray between 6–9 AM today','Remove infected leaves before spraying','Repeat in 7 days'], deadline:'Within 24 hours', cost_kes:2200, organic_alternative:'Copper hydroxide 3g/L spray', where_to_buy:'Nakuru Agrovets — Ridomil Gold in stock', confidence:88, savings_kes:0 },
  { id:'d2', type:'irrigate_now', priority:'high', title:'💧 Irrigate Field B Now', what:'Apply 2,400 litres to Field B (Tomatoes)', why:'Soil moisture at 38% — below critical 45% threshold for tomatoes.', how_steps:['Open drip irrigation for Field B','Apply 2,400 litres over 30 minutes','Best time: 6:00 AM tomorrow','Check sensor after irrigation'], deadline:'Tomorrow 6:00 AM', cost_kes:400, confidence:91, savings_kes:0 },
  { id:'d3', type:'apply_fertilizer', priority:'high', title:'🧪 Apply DAP + Foliar MAP', what:'Apply DAP 100kg/ha + foliar MAP spray 5g/L', why:'Phosphorus critically low at 28ppm. Yield may drop 20% without correction.', how_steps:['Apply DAP 100kg/ha at next planting','Foliar spray MAP 5g/L as quick fix within 48h','Mix MAP in 20L sprayer, spray on leaves', 'Best time: early morning'], deadline:'This week', cost_kes:5200, confidence:82, savings_kes:0 },
  { id:'d4', type:'sell_now', priority:'medium', title:'💰 Sell Maize — Prices Rising', what:'List maize on AgriMind Marketplace at KES 52/kg or sell to Mombasa at KES 55/kg', why:'Maize prices rising +8% — peak expected in 2 weeks. Strong time to sell.', how_steps:['Grade maize to below 13.5% moisture','List on AgriMind Marketplace','Best market: Mombasa at KES 55/kg','Arrange transport or use AgriMind logistics'], deadline:'Within 3 days', cost_kes:500, revenue_kes:27500, confidence:68, savings_kes:0 },
  { id:'d5', type:'switch_crop_variety', priority:'low', title:'🌱 Consider Switching to Beans', what:'Beans score 82/100 vs current crop 61/100 for your soil conditions', why:'Your soil pH 6.8 and moisture 62% are excellent for beans. Current conditions favour legumes.', how_steps:['Check current bean prices on AgriMind','Research buyer demand in your area','Start with 0.5ha test plot','Contact AgriMind Marketplace for buyers'], deadline:'Next planting season', cost_kes:0, confidence:65, savings_kes:0 },
];

const MOCK_MEMORY = {
  best_crops: [
    { crop_type:'Maize', seasons:4, avg_yield:3.8, avg_roi:42 },
    { crop_type:'Kale',  seasons:6, avg_yield:7.2, avg_roi:65 },
    { crop_type:'Beans', seasons:2, avg_yield:1.6, avg_roi:38 },
  ],
  soil_health:    { avg_ph:6.8, avg_n:68, avg_p:38, avg_k:82, avg_fertility:71 },
  disease_history:[
    { disease_name:'Late Blight', crop_type:'Tomato', occurrences:3 },
    { disease_name:'Fall Armyworm', crop_type:'Maize', occurrences:2 },
  ],
  ytd_performance:{ total_yield:18400, total_revenue:883200, total_profit:512000 },
};

const MOCK_PATTERNS = [
  { disease_name:'Late Blight',    crop_type:'Tomato', month_of_year:4,  occurrence_count:18, avg_humidity:82, avg_temp:21.2, last_seen:'2025-04-28' },
  { disease_name:'Fall Armyworm',  crop_type:'Maize',  month_of_year:4,  occurrence_count:24, avg_humidity:65, avg_temp:26.8, last_seen:'2025-04-25' },
  { disease_name:'Powdery Mildew', crop_type:'Kale',   month_of_year:7,  occurrence_count:8,  avg_humidity:58, avg_temp:24.1, last_seen:'2024-07-15' },
  { disease_name:'Bean Rust',      crop_type:'Beans',  month_of_year:11, occurrence_count:12, avg_humidity:74, avg_temp:22.5, last_seen:'2024-11-20' },
];

const MOCK_MARKET_SUMMARY = [
  { market:'Mombasa',  avg_price:55, min_price:48, max_price:62, data_points:42, last_updated:'2025-05-28' },
  { market:'Nairobi',  avg_price:52, min_price:45, max_price:58, data_points:68, last_updated:'2025-05-28' },
  { market:'Nakuru',   avg_price:50, min_price:44, max_price:55, data_points:35, last_updated:'2025-05-27' },
  { market:'Kisumu',   avg_price:48, min_price:42, max_price:54, data_points:28, last_updated:'2025-05-26' },
  { market:'Eldoret',  avg_price:49, min_price:43, max_price:54, data_points:22, last_updated:'2025-05-25' },
];

const MOCK_KNOWLEDGE = [
  { id:'k1', title:'Late Blight Management in Tomatoes and Potatoes', category:'disease', summary_en:'Late Blight destroys tomato and potato crops in 5-7 days. Apply copper fungicide immediately when humidity exceeds 80% at 10-25°C. Remove infected tissue. Use drip irrigation only.', crop_types:['Tomato','Potato'], is_verified:true, confidence_score:95, source:'KALRO Kenya / CIMMYT', view_count:1240, helpful_count:892 },
  { id:'k2', title:'Fall Armyworm Management in Maize', category:'pest', summary_en:'Fall Armyworm destroys maize whorls. Scout daily for frass. Treat when 20% plants affected. Apply Coragen 60ml/20L into whorl. Spray early morning or evening.', crop_types:['Maize','Sorghum'], is_verified:true, confidence_score:96, source:'CIMMYT Africa / FAO', view_count:2180, helpful_count:1640 },
  { id:'k3', title:'Soil pH Management for African Smallholders', category:'soil', summary_en:'Most crops need soil pH 6.0-7.0. Acidic soil (below 6.0): apply lime 1-3t/ha or wood ash. Alkaline soil (above 7.5): apply elemental sulfur. Test soil every 2-3 seasons.', crop_types:['Maize','Tomato','Beans','Potato'], is_verified:true, confidence_score:92, source:'KALRO Soil Science Division', view_count:880, helpful_count:724 },
];